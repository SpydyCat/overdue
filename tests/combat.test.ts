import { describe, expect, it } from 'vitest';
import { armorZone, CONFIG } from '../src/config';
import { makeCharacter } from '../src/logic/character';
import { DEFAULT_ROUND, spawnBullet, stepBullet } from '../src/logic/combat';
import { armorHit, armorPenalties, armorSet } from '../src/logic/armor';
import { ARMOR } from '../src/data/armor';
import { segmentRectT } from '../src/logic/geometry';
import { Rng } from '../src/logic/rng';
import { applyHit, canSprint, FMJ_HIT, noWounds, stumble, useMedkit, woundedMoveParams } from '../src/logic/wounds';
import { computeStats, starterBuild } from '../src/logic/weapons';
import { combatCfg } from './helpers';

const W = CONFIG.wounds;

describe('geometry', () => {
  it('segment vs rect', () => {
    const r = { x: 10, y: -5, w: 10, h: 10 };
    expect(segmentRectT({ x: 0, y: 0 }, { x: 20, y: 0 }, r)).toBeCloseTo(0.5);
    expect(segmentRectT({ x: 0, y: 20 }, { x: 20, y: 20 }, r)).toBeNull();
    expect(segmentRectT({ x: 0, y: 0 }, { x: 5, y: 0 }, r)).toBeNull();
  });
});

describe('bullets', () => {
  it('stop at walls', () => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    const target = makeCharacter('t', 'enemy', { x: 200, y: 0 }, Math.PI, 14, 0);
    const wall = { x: 100, y: -50, w: 32, h: 100 };
    const b = spawnBullet(shooter, 0, 1600);
    const ev = stepBullet(b, 0.5, [wall], [shooter, target], combatCfg(), new Rng(1), () => 's');
    expect(ev).toHaveLength(1);
    expect(ev[0].type).toBe('wall');
    expect(ev[0].point.x).toBeCloseTo(100);
    expect(target.alive).toBe(true);
  });

  it('never hit their owner and hit the first body in line', () => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    const near = makeCharacter('a', 'enemy', { x: 100, y: 0 }, Math.PI, 14, 0);
    const far = makeCharacter('b', 'enemy', { x: 200, y: 0 }, Math.PI, 14, 0);
    const b = spawnBullet(shooter, 0, 1600);
    const ev = stepBullet(b, 0.5, [], [far, shooter, near], combatCfg(), new Rng(3), () => 's');
    const hit = ev.find((e) => e.type === 'hit');
    expect(hit && hit.type === 'hit' && hit.target.id).toBe('a');
    expect(b.alive).toBe(false);
  });

  it('same seed resolves the same hit', () => {
    const run = (seed: number) => {
      const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const t = makeCharacter('t', 'enemy', { x: 150, y: 3 }, 1, 14, 0);
      const ev = stepBullet(spawnBullet(shooter, 0, 1600), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
      return ev.map((e) => (e.type === 'hit' ? e.zone.id : e.type)).join();
    };
    for (let s = 0; s < 20; s++) expect(run(s)).toBe(run(s));
  });

  it('head and chest hits kill, limb hits do not', () => {
    const rng = new Rng(1);
    for (const kind of ['arm', 'leg'] as const) {
      const w = noWounds();
      for (let i = 0; i < 10; i++) expect(applyHit(w, kind, kind, FMJ_HIT, W, rng).lethal).toBe(false);
      expect(w[kind]).toBe(W[kind].maxPoints);
    }
    expect(applyHit(noWounds(), 'head', 'head', FMJ_HIT, W, rng).lethal).toBe(true);
    expect(applyHit(noWounds(), 'chest', 'chest', FMJ_HIT, W, rng).lethal).toBe(true);
  });

  it('heavier rounds wound limbs harder, hollow points bleed more', () => {
    const rng = new Rng(1);
    const light = noWounds();
    const heavy = noWounds();
    applyHit(light, 'leg', 'legL', { severity: 1, bleed: 1, lessLethal: false }, W, rng);
    applyHit(heavy, 'leg', 'legL', { severity: 3, bleed: 1.5, lessLethal: false }, W, rng);
    expect(heavy.leg).toBe(3 * light.leg);
    expect(heavy.bleed).toBeCloseTo(4.5 * light.bleed);
  });

  it('less-lethal rounds knock down instead of killing, and never bleed', () => {
    const rng = new Rng(1);
    const w = noWounds();
    const ll = { severity: 1, bleed: 0, lessLethal: true };
    expect(applyHit(w, 'chest', 'chest', ll, W, rng)).toEqual({ lethal: false, dropWeapon: false, knockdown: true, sedate: false });
    expect(applyHit(w, 'stomach', 'stomach', ll, W, rng).knockdown).toBe(true);
    expect(w.stomach).toBe(0);
    applyHit(w, 'leg', 'legL', ll, W, rng);
    expect(w.bleed).toBe(0);
  });
});

describe('stomach and darts', () => {
  it('gut shots are survivable until the last one, and each slows you and stops sprinting', () => {
    const rng = new Rng(1);
    const w = noWounds();
    const base = { maxSpeed: 100, acceleration: 100, deceleration: 100 };
    for (let i = 1; i < W.stomach.lethalHits; i++) {
      expect(applyHit(w, 'stomach', 'stomach', FMJ_HIT, W, rng).lethal).toBe(false);
      expect(w.stomach).toBe(i);
    }
    expect(w.bleed).toBeGreaterThan(0);
    expect(canSprint(w)).toBe(false);
    expect(woundedMoveParams(base, w, W).maxSpeed).toBeLessThan(100);
    expect(applyHit(w, 'stomach', 'stomach', FMJ_HIT, W, rng).lethal).toBe(true);
  });

  it('a gut-shot death says which hit it was', () => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    for (let seed = 0; seed < 200; seed++) {
      const t = makeCharacter('t', 'enemy', { x: 150, y: 0 }, Math.PI, 14, 0);
      t.wounds.stomach = W.stomach.lethalHits - 1;
      const ev = stepBullet(spawnBullet(shooter, 0, 1600), 0.5, [], [t], combatCfg(), new Rng(seed), () => 'you');
      const hit = ev.find((e) => e.type === 'hit');
      if (hit?.type === 'hit' && hit.zone.kind === 'stomach') {
        expect(t.alive).toBe(false);
        expect(t.deathCause?.startsWith("Gut shot (3 of 3) by you")).toBe(true);
        return;
      }
    }
    throw new Error('no stomach hit in 200 tries');
  });

  it('chest armor covers the stomach', () => {
    for (let seed = 0; seed < 200; seed++) {
      const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const t = makeCharacter('t', 'enemy', { x: 150, y: 0 }, Math.PI, 14, 0, armorSet([{ id: 'chest_4' }]));
      const ev = stepBullet(spawnBullet(shooter, 0, 1600, { ...DEFAULT_ROUND, pv: 1 }), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
      const e = ev.find((x) => x.type === 'blocked' || x.type === 'hit');
      if (e && 'zone' in e && e.zone.kind === 'stomach') {
        expect(e.type).toBe('blocked');
        return;
      }
    }
    throw new Error('no stomach hit in 200 tries');
  });

  it('a tranquilizer dart sedates without wounding; armor stops it', () => {
    const w = noWounds();
    const dart = { severity: 1, bleed: 0, lessLethal: true, tranq: true };
    expect(applyHit(w, 'leg', 'legL', dart, W, new Rng(1))).toEqual({ lethal: false, dropWeapon: false, knockdown: false, sedate: true });
    expect(w.leg).toBe(0);
    expect(w.zones).toEqual([]);
    const stats = computeStats({ ...starterBuild('pistol'), ammo: 'tranq' });
    expect(stats.tranq).toBe(true);
    expect(stats.pv).toBe(0);
    expect(stats.noise).toBeLessThan(computeStats(starterBuild('pistol')).noise);
    expect(armorHit({ id: 'x', stops: 1, durability: 2, max: 2 }, stats.pv).absorbed).toBe(true);
  });

  it('a medkit stops bleeding and heals gut shots first', () => {
    const w = noWounds();
    Object.assign(w, { stomach: 2, leg: 2, arm: 1, torso: 1, bleed: 4, zones: ['stomach', 'legL', 'armR'] });
    useMedkit(w, 3);
    expect(w).toMatchObject({ stomach: 0, leg: 1, arm: 1, torso: 0, bleed: 0 });
    expect(w.zones).toEqual(['legL', 'armR']);
  });
});

describe('armor', () => {
  const shoot = (pv: number, armorIds: { id: string; durability?: number }[]) => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    const t = makeCharacter('t', 'enemy', { x: 150, y: 0 }, Math.PI, 14, 0, armorSet(armorIds));
    // Every zone armored, so whichever zone is hit has a piece.
    const ev = stepBullet(spawnBullet(shooter, 0, 1600, { ...DEFAULT_ROUND, pv }), 0.5, [], [t], combatCfg(), new Rng(4), () => 's');
    return { ev: ev.find((e) => e.type === 'hit' || e.type === 'blocked')!, t };
  };
  const full = (tier: number) => ['head', 'chest', 'arm', 'leg'].map((z) => ({ id: `${z}_${tier}` }));

  it('penetration at or below Stops is absorbed and costs durability', () => {
    const { ev, t } = shoot(2, full(2));
    expect(ev.type).toBe('blocked');
    expect(t.alive).toBe(true);
    const z = armorZone(ev.type === 'blocked' ? ev.zone.kind : 'head');
    expect(t.armor[z]!.durability).toBe(t.armor[z]!.max - 1);
  });

  it('penetration above Stops pierces, and still costs durability', () => {
    const { ev, t } = shoot(3, full(2));
    expect(ev.type).toBe('hit');
    const z = armorZone(ev.type === 'hit' ? ev.zone.kind : 'head');
    expect(t.armor[z]!.durability).toBe(t.armor[z]!.max - 1);
  });

  it('a chest hit the armor stops still leaves a torso wound (bleeding)', () => {
    let torso = 0;
    for (let seed = 0; seed < 40 && torso === 0; seed++) {
      const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const t = makeCharacter('t', 'enemy', { x: 150, y: 0 }, Math.PI, 14, 0, armorSet(full(4)));
      const ev = stepBullet(spawnBullet(shooter, 0, 1600, { ...DEFAULT_ROUND, pv: 1 }), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
      const e = ev.find((x) => x.type === 'blocked');
      if (e && e.type === 'blocked' && (e.zone.kind === 'chest' || e.zone.kind === 'stomach')) torso = t.wounds.torso;
    }
    expect(torso).toBe(1);
  });

  it('broken armor protects nothing', () => {
    const { ev } = shoot(1, full(4).map((a) => ({ ...a, durability: 0 })));
    expect(ev.type).toBe('hit');
  });

  it('less-lethal (penetration 0) is stopped by any armor', () => {
    expect(armorHit({ id: 'x', stops: 1, durability: 1, max: 1 }, 0).absorbed).toBe(true);
  });

  it('speed and noise penalties add up and are capped', () => {
    const t1 = armorPenalties(full(1).map((a) => a.id));
    expect(t1.speedMul).toBeCloseTo(0.97);
    expect(t1.noiseMul).toBeCloseTo(1.12);
    const t4 = armorPenalties(full(4).map((a) => a.id));
    expect(t4.speedMul).toBeCloseTo(0.65);
    expect(t4.noiseMul).toBeCloseTo(1.9);
    expect(t4.swayMul).toBeCloseTo(1.1);
    const silly = armorPenalties(['chest_4', 'chest_4', 'chest_4', 'chest_4']);
    expect(silly.speedMul).toBeCloseTo(0.55);
    expect(silly.noiseMul).toBeCloseTo(2.2);
  });

  it('full sets cost what the reference says', () => {
    const cost = (tier: number) => ARMOR.filter((a) => a.tier === tier).reduce((s, a) => s + a.cost, 0);
    expect([cost(1), cost(2), cost(3), cost(4)]).toEqual([420, 1360, 3400, 7300]);
  });
});

describe('wounds', () => {
  it('leg wounds slow you down', () => {
    const w = noWounds();
    w.leg = 4; // points: e.g. two 5.56 hits
    expect(woundedMoveParams(CONFIG.player, w, W).maxSpeed).toBeLessThan(CONFIG.player.maxSpeed * 0.6);
  });

  it('leg wounds make you stumble sideways', () => {
    const w = noWounds();
    w.leg = 3;
    const rng = new Rng(5);
    let kicks = 0;
    for (let i = 0; i < 600; i++) {
      const k = stumble({ x: 150, y: 0 }, w, W, rng, 1 / 60);
      if (k) {
        kicks++;
        expect(k.x).toBeCloseTo(0);
      }
    }
    expect(kicks).toBeGreaterThan(0);
    expect(stumble({ x: 150, y: 0 }, noWounds(), W, rng, 1)).toBeNull();
  });
});

