import { describe, expect, it } from 'vitest';
import { BUILDING_TYPES } from '../src/data/buildingTypes';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { ENEMY_KITS } from '../src/data/enemyLoadouts';
import { ENEMY_ARMOR_MAX, ENEMY_TIERS, TIER_ORDER, type EnemyTierId } from '../src/data/enemyTiers';
import { DIFFICULTIES, type DifficultyCode } from '../src/data/missionTags';
import {
  coordinateSquads,
  makeAlert,
  makeGuard,
  propagateAlerts,
  shareContacts,
  updateGuard,
  type AiWorld,
  type Guard,
} from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { findCover } from '../src/logic/cover';
import { tierArmor, tierSummary, tierType, tierWeapons } from '../src/logic/enemyTier';
import { breakingPoint } from '../src/logic/morale';
import type { Vec2 } from '../src/logic/movement';
import { Rng } from '../src/logic/rng';
import { baseCode } from '../src/logic/seed';
import { applyHit, noWounds } from '../src/logic/wounds';
import { building } from './helpers';

const AI = CONFIG.ai;
const DT = 1 / 60;
const DIFFS = Object.keys(DIFFICULTIES) as DifficultyCode[];
const isPistol = (id: string) => id === 'sidearm' || id === 'pdw' || id === 'merc_pdw';
const armorTotal = (ids: string[]) => ids.reduce((s, id) => s + Number(id.split('_')[1]), 0);

const typed = (tier: EnemyTierId) => tierType(ENEMY_TYPES.guard, ENEMY_TIERS[tier]);
function guardOf(tier: EnemyTierId, pos: Vec2, facing = 0, id = 'g'): Guard {
  return makeGuard(makeCharacter(id, 'enemy', pos, facing, 14, 0), id, typed(tier), 0.2, []);
}

/** A wall along x = 100 from y = -1000 to y = 40: hide behind it at x > 100, lean out below y = 40. */
const wallWorld = (rng = new Rng(1)): AiWorld => {
  const blocked = (a: Vec2, b: Vec2) => {
    if ((a.x - 100) * (b.x - 100) >= 0) return false;
    const t = (100 - a.x) / (b.x - a.x);
    return a.y + t * (b.y - a.y) < 40;
  };
  return {
    los: (a, b) => !blocked(a, b),
    clearShot: () => true,
    findPath: (_from, to) => [to],
    randomFloorNear: (c, r) => ({ x: c.x + rng.range(-r, r), y: c.y + rng.range(-r, r) }),
    exitPoint: (from) => ({ x: from.x + 500, y: from.y }),
    findCover: (from, threat, radius) =>
      findCover(from, threat, radius, {
        tileSize: 32,
        isFloor: () => true,
        los: (a, b) => !blocked(a, b),
        reachable: () => true,
      }),
    rng,
  };
};

function step(g: Guard, target: { pos: Vec2; alive: boolean }, world: AiWorld): ReturnType<typeof updateGuard> {
  const out = updateGuard(g, target, world, AI, DT);
  g.char.pos = { x: g.char.pos.x + out.velocity.x * DT, y: g.char.pos.y + out.velocity.y * DT };
  return out;
}

describe('enemy tiers: data', () => {
  it('get better in order: faster reactions, tighter aim, steadier nerves, tougher guts', () => {
    const t = TIER_ORDER.map((id) => ENEMY_TIERS[id]);
    for (let i = 1; i < t.length; i++) {
      expect(t[i].perception.reactionTime!).toBeLessThan(t[i - 1].perception.reactionTime!);
      expect(t[i].perception.extraSpread!).toBeLessThan(t[i - 1].perception.extraSpread!);
      expect(t[i].nerve.base).toBeGreaterThan(t[i - 1].nerve.base);
      expect(t[i].stomachHits).toBeGreaterThanOrEqual(t[i - 1].stomachHits);
    }
    expect(ENEMY_TIERS.tweaker.stomachHits).toBeLessThan(CONFIG.wounds.stomach.lethalHits);
    expect(ENEMY_TIERS.grunt.stomachHits).toBeGreaterThan(CONFIG.wounds.stomach.lethalHits);
  });

  it('even grunts and mercs react slower than a quick player (about 0.25 s)', () => {
    for (const id of TIER_ORDER) expect(ENEMY_TIERS[id].perception.reactionTime!).toBeGreaterThan(0.25);
  });

  it('tactics match the brief', () => {
    const tk = ENEMY_TIERS;
    expect(tk.tweaker.tactics.cover).toBe(0);
    expect(tk.tweaker.tactics.shareIntel).toBe(false);
    expect(tk.wage.tactics.warnChance).toBeGreaterThan(0.7);
    expect(tk.wage.tactics.cover).toBeGreaterThan(tk.grunt.tactics.cover);
    expect(tk.grunt.tactics.dynamicCover && tk.grunt.tactics.peek && tk.grunt.tactics.shareIntel).toBe(true);
    expect(tk.grunt.tactics.squad).toBe(false);
    expect(tk.merc.tactics.squad && tk.merc.tactics.peek && tk.merc.tactics.dynamicCover).toBe(true);
  });
});

describe('enemy tiers: gear', () => {
  it('armor never passes the cap and mercs always wear at least their minimum', () => {
    for (const d of DIFFS) {
      for (const id of TIER_ORDER) for (const a of tierArmor(ENEMY_KITS[d], ENEMY_TIERS[id])) expect(Number(a.split('_')[1])).toBeLessThanOrEqual(ENEMY_ARMOR_MAX);
      const merc = tierArmor(ENEMY_KITS[d], ENEMY_TIERS.merc);
      for (const min of ENEMY_TIERS.merc.gear.armorMin!) {
        const [zone, t] = min.split('_');
        const worn = merc.find((a) => a.startsWith(`${zone}_`));
        expect(worn && Number(worn.split('_')[1]), `${d} ${zone}`).toBeGreaterThanOrEqual(Number(t));
      }
    }
  });

  it('within a difficulty, better tiers wear more armor', () => {
    for (const d of DIFFS) {
      const totals = TIER_ORDER.map((id) => armorTotal(tierArmor(ENEMY_KITS[d], ENEMY_TIERS[id])));
      for (let i = 1; i < totals.length; i++) expect(totals[i], d).toBeGreaterThanOrEqual(totals[i - 1]);
    }
  });

  it('gear scales with the difficulty for every tier', () => {
    for (const id of TIER_ORDER) {
      const totals = DIFFS.map((d) => armorTotal(tierArmor(ENEMY_KITS[d], ENEMY_TIERS[id])));
      for (let i = 1; i < totals.length; i++) expect(totals[i], id).toBeGreaterThanOrEqual(totals[i - 1]);
      expect(totals[totals.length - 1], id).toBeGreaterThan(totals[0]);
    }
  });

  it('tweakers carry pistols, grunts long guns, mercs the good kit', () => {
    for (const d of DIFFS) {
      expect(tierWeapons(ENEMY_KITS[d], ENEMY_TIERS.tweaker, isPistol).every(([id]) => id === 'sidearm')).toBe(true);
      expect(tierWeapons(ENEMY_KITS[d], ENEMY_TIERS.grunt, isPistol).every(([id]) => !isPistol(id))).toBe(true);
      expect(tierWeapons(ENEMY_KITS[d], ENEMY_TIERS.merc, isPistol).map(([id]) => id)).toContain('operator');
    }
  });
});

describe('enemy tiers: who turns up', () => {
  // The difficulty's own mix: leave out places with their own crowd (the slums, the cartel) and dogs.
  const ownCrowd = new Set(BUILDING_TYPES.filter((t) => t.tiers || t.tierShift).map((t) => t.id));
  const tiersAt = (d: DifficultyCode) =>
    Array.from({ length: 60 }, (_, i) => building(`${baseCode(i * 7919 + 3)}-${d}-SSNT-NLL`))
      .filter((b) => !ownCrowd.has(b.type))
      .flatMap((b) => b.data.guards.map((g) => g.tier!).filter((t) => t !== 'dog'));
  const share = (list: string[], id: string) => list.filter((t) => t === id).length / list.length;

  it('every guard gets a tier from the difficulty mix', () => {
    for (const d of DIFFS) {
      const allowed = Object.keys(CONFIG.difficulty[d].tiers);
      for (const t of tiersAt(d)) expect(allowed).toContain(t);
    }
  });

  it('easy jobs are mostly tweakers, the hardest mostly mercs', () => {
    expect(share(tiersAt('RKE'), 'tweaker')).toBeGreaterThan(0.6);
    expect(share(tiersAt('PSB'), 'merc')).toBeGreaterThan(0.5);
    expect(share(tiersAt('PSB'), 'tweaker')).toBe(0);
  });

  it('tiers do not move anyone: posts are the same with or without them', () => {
    const base = baseCode(4242);
    const withTiers = building(`${base}-HRD-SSNT-NLL`).data.guards.map((g) => g.tile);
    // The tier stream is separate, so the guard posts match the posts drawn before tiers existed.
    expect(building(`${base}-HRD-RSCU-NLL`).data.guards.map((g) => g.tile)).toEqual(withTiers);
  });

  it('summarises a crew for recon', () => {
    expect(tierSummary(['merc', 'tweaker', 'tweaker', undefined])).toBe('2 tweak, 1 merc');
  });
});

describe('enemy tiers: toughness and nerve', () => {
  it('a tier sets how many gut shots kill', () => {
    const hit = { severity: 1, bleed: 1, lessLethal: false };
    const twoShots = noWounds();
    applyHit(twoShots, 'stomach', 'stomach', hit, CONFIG.wounds, new Rng(1), ENEMY_TIERS.tweaker.stomachHits);
    expect(applyHit(twoShots, 'stomach', 'stomach', hit, CONFIG.wounds, new Rng(1), ENEMY_TIERS.tweaker.stomachHits).lethal).toBe(true);
    const grunt = noWounds();
    for (let i = 0; i < 3; i++) expect(applyHit(grunt, 'stomach', 'stomach', hit, CONFIG.wounds, new Rng(1), ENEMY_TIERS.grunt.stomachHits).lethal).toBe(false);
  });

  it('tweakers break at a weaker reputation than mercs, either way', () => {
    for (const scale of [-40, 40]) {
      expect(breakingPoint(scale, CONFIG.morale, typed('tweaker').nerve)).toBeGreaterThan(breakingPoint(scale, CONFIG.morale, typed('merc').nerve));
    }
    // A tweaker's typical morale is already under the breaking point at a middling reputation.
    expect(ENEMY_TIERS.tweaker.nerve.base).toBeLessThan(breakingPoint(40, CONFIG.morale, typed('tweaker').nerve));
    expect(ENEMY_TIERS.merc.nerve.base).toBeGreaterThan(breakingPoint(100, CONFIG.morale, typed('merc').nerve));
  });
});

describe('enemy tiers: tactics', () => {
  const player = { pos: { x: 0, y: 0 }, alive: true };

  it('a cover user runs behind the wall instead of standing in the open', () => {
    const world = wallWorld();
    const g = guardOf('wage', { x: 160, y: 120 }, Math.PI);
    g.type = { ...g.type, tactics: { ...g.type.tactics!, cover: 1 } };
    makeAlert(g, player.pos, true);
    for (let i = 0; i < 60; i++) step(g, player, world);
    expect(g.coverSpot).not.toBeNull();
    expect(world.los(g.coverSpot!.cover, player.pos)).toBe(false);
    expect(world.los(g.coverSpot!.peek, player.pos)).toBe(true);
    for (let i = 0; i < 120; i++) step(g, player, world);
    expect(g.coverPhase).not.toBe('move');
  });

  it('cover users lean out and shoot, then duck back', () => {
    const world = wallWorld();
    const g = guardOf('grunt', { x: 160, y: 120 }, Math.PI);
    g.type = { ...g.type, tactics: { ...g.type.tactics!, cover: 1 } };
    makeAlert(g, player.pos, true);
    const phases = new Set<string>();
    let shots = 0;
    for (let i = 0; i < 60 * 12; i++) {
      if (step(g, player, world).fire) shots++;
      if (g.coverSpot) phases.add(g.coverPhase);
    }
    expect(phases).toContain('hide');
    expect(phases).toContain('peek');
    expect(shots).toBeGreaterThan(0);
  });

  it('tweakers never take cover', () => {
    const world = wallWorld();
    const g = guardOf('tweaker', { x: 160, y: 120 }, Math.PI);
    makeAlert(g, player.pos, true);
    for (let i = 0; i < 120; i++) step(g, player, world);
    expect(g.coverSpot).toBeNull();
  });

  it('tweakers rarely tell anyone; grunts always do', () => {
    const rng = new Rng(5);
    let tweakerWarned = 0;
    let gruntWarned = 0;
    for (let i = 0; i < 200; i++) {
      for (const [tier, add] of [['tweaker', (n: number) => (tweakerWarned += n)], ['grunt', (n: number) => (gruntWarned += n)]] as const) {
        const src = guardOf(tier, { x: 0, y: 0 });
        const ally = guardOf('wage', { x: 50, y: 0 }, 0, 'b');
        makeAlert(src, { x: 300, y: 0 }, true);
        add(propagateAlerts([src, ally], AI.allyAlertRadius, rng).length);
      }
    }
    expect(tweakerWarned).toBeLessThan(50);
    expect(gruntWarned).toBe(200);
  });

  it('grunts with radios keep allies posted on where you are', () => {
    const seer = guardOf('grunt', { x: 0, y: 0 });
    const blind = guardOf('grunt', { x: 100, y: 0 }, 0, 'b');
    const loner = guardOf('tweaker', { x: 100, y: 50 }, 0, 'c');
    for (const g of [seer, blind, loner]) makeAlert(g, { x: 10, y: 10 }, false);
    seer.seesTarget = true;
    seer.lastKnown = { x: 400, y: 300 };
    shareContacts([seer, blind, loner], AI.shareRadius);
    expect(blind.lastKnown).toEqual({ x: 400, y: 300 });
    expect(loner.lastKnown).toEqual({ x: 10, y: 10 });
  });

  it('careful guards slow down near where they lost you and keep their gun on it', () => {
    const open = wallWorld();
    const g = guardOf('grunt', { x: 400, y: 400 }, 0);
    g.usesCover = false;
    makeAlert(g, { x: 400 + AI.peek.range - 40, y: 400 }, true);
    const out = step(g, { pos: { x: 9999, y: 9999 }, alive: true }, open);
    expect(Math.hypot(out.velocity.x, out.velocity.y)).toBeCloseTo(AI.runSpeed * AI.peek.speedMul, 0);
    const rusher = guardOf('tweaker', { x: 400, y: 400 }, Math.PI);
    makeAlert(rusher, { x: 400 + AI.peek.range - 40, y: 400 }, true);
    const r = step(rusher, { pos: { x: 9999, y: 9999 }, alive: true }, open);
    expect(Math.hypot(r.velocity.x, r.velocity.y)).toBeCloseTo(AI.runSpeed, 0);
  });

  it('a guard pre-aimed at a corner fires sooner when you step out', () => {
    const shotAfter = (tier: EnemyTierId) => {
      const g = guardOf(tier, { x: 0, y: 500 }, 0);
      g.usesCover = false;
      g.type = { ...g.type, reactionTime: 0.5, turnSpeed: 50 };
      makeAlert(g, { x: 200, y: 500 }, true);
      g.reaction = 0;
      for (let i = 0; i < 120; i++) {
        const out = updateGuard(g, { pos: { x: 200, y: 500 }, alive: true }, wallWorld(), AI, DT);
        if (out.fire) return i;
      }
      return Infinity;
    };
    expect(shotAfter('merc')).toBeLessThan(shotAfter('wage'));
  });

  it('mercs bound: half move while half hold, and they swap', () => {
    const world = wallWorld();
    const team = [0, 1, 2, 3].map((i) => guardOf('merc', { x: i * 30, y: 500 }, 0, `m${i}`));
    for (const g of team) makeAlert(g, { x: 600, y: 500 }, false);
    coordinateSquads(team, world, AI, DT);
    const first = team.map((g) => g.bound);
    expect(first.filter((b) => b === 'move')).toHaveLength(2);
    expect(first.filter((b) => b === 'hold')).toHaveLength(2);
    for (let t = 0; t < AI.squad.boundTime + 0.1; t += DT) coordinateSquads(team, world, AI, DT);
    expect(team.map((g) => g.bound)).toEqual(first.map((b) => (b === 'move' ? 'hold' : 'move')));
    // A holder stays put and covers.
    const holder = team.find((g) => g.bound === 'hold')!;
    const out = updateGuard(holder, { pos: { x: 9999, y: 9999 }, alive: true }, world, AI, DT);
    expect(out.velocity).toEqual({ x: 0, y: 0 });
  });

  it('searching mercs stack on the lead\'s spot instead of wandering off', () => {
    const world = wallWorld();
    const lead = guardOf('merc', { x: 0, y: 500 }, 0, 'lead');
    const mate = guardOf('merc', { x: 40, y: 500 }, 0, 'mate');
    for (const g of [lead, mate]) {
      makeAlert(g, { x: 0, y: 500 }, false);
      g.state = 'search';
      g.searchTimer = 10;
    }
    lead.focus = { x: 300, y: 500 };
    coordinateSquads([lead, mate], world, AI, DT);
    expect(mate.squadFollow).toBe(true);
    expect(Math.hypot(mate.focus!.x - 300, mate.focus!.y - 500)).toBeLessThanOrEqual(AI.squad.spread * Math.SQRT2 + 1);
    // Grunts work with allies but do not stack up like this.
    const g1 = guardOf('grunt', { x: 0, y: 500 }, 0, 'g1');
    const g2 = guardOf('grunt', { x: 40, y: 500 }, 0, 'g2');
    for (const g of [g1, g2]) {
      makeAlert(g, { x: 0, y: 500 }, false);
      g.state = 'search';
    }
    coordinateSquads([g1, g2], world, AI, DT);
    expect(g2.squadFollow).toBe(false);
  });
});
