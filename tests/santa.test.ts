import { describe, expect, it } from 'vitest';
import SANTA_MD from '../SANTA_LEVELS.md?raw';
import { santaBuilding } from '../src/buildingFor';
import { CONFIG } from '../src/config';
import { CREDITS } from '../src/data/credits';
import { ENEMY_TIERS } from '../src/data/enemyTiers';
import { LOOK_ROW } from '../src/data/looks';
import { MUSIC } from '../src/data/music';
import { CRASH_LAYOUT, CRASH_STATIONS } from '../src/data/places';
import { SANTA_ENDINGS, SANTA_INTRO, SANTA_JOBS, SANTA_JOB_BY_ID, SANTA_SPEAKERS, SANTA_VILLAGE, type SantaLine } from '../src/data/santaCampaign';
import { SANTA_LEVELS, SANTA_LEVEL_BY_PLAN } from '../src/data/santaLevels';
import { PART } from '../src/data/weaponParts';
import { makeCharacter } from '../src/logic/character';
import { spawnBullet, stepBullet, type CombatConfig } from '../src/logic/combat';
import { parsePlace } from '../src/logic/place';
import { parsePlans } from '../src/logic/plan';
import { Rng } from '../src/logic/rng';
import { footprint } from '../src/logic/santaPlan';
import { newSantaRun } from '../src/logic/santaRun';
import {
  addSpirit,
  claimRadius,
  finishSantaJob,
  giftDamage,
  hurtMachine,
  inBeam,
  isSantaState,
  makeDrone,
  makeMachine,
  newSanta,
  shielded,
  stepDrone,
  stepHazard,
  type Hazard,
} from '../src/logic/santa';
import { buildCaliber, buildProblems, computeStats } from '../src/logic/weapons';
import { applyHit, chestKills, FMJ_HIT, noWounds, type Wounds } from '../src/logic/wounds';

const S = CONFIG.santa;
const T = CONFIG.tileSize;
const maps = Object.fromEntries(SANTA_LEVELS.map((l) => [l.plan, santaBuilding(l.code)]));

/** Tiles you can walk to from the start, machines standing. */
function reach(plan: string): Set<string> {
  const { building, props } = maps[plan];
  const rows = building.data.rows;
  const blocked = new Set(props.machines.filter((m) => m.kind !== 'truck').flatMap((m) => footprint(m.kind, m.tile).map(String)));
  const open = (x: number, y: number) => rows[y]?.[x] !== undefined && rows[y][x] !== '#' && !blocked.has(`${x},${y}`);
  const seen = new Set([String(building.spawn)]);
  for (const k of seen) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (open(x + dx, y + dy)) seen.add(`${x + dx},${y + dy}`);
  }
  return seen;
}

describe('Santa Vs the IDF: the campaign', () => {
  it('has a job, a level and a plan for each of the eleven, in the same order', () => {
    expect(SANTA_JOBS).toHaveLength(11);
    expect(SANTA_LEVELS.map((l) => l.plan)).toEqual(SANTA_JOBS.map((j) => j.id));
    expect(parsePlans(SANTA_MD).map((p) => p.id)).toEqual(SANTA_JOBS.map((j) => j.id));
    expect(Object.keys(SANTA_JOB_BY_ID)).toHaveLength(11);
  });

  it('plays tracks that exist, and uses every one made for it', () => {
    const used = new Set([...SANTA_JOBS.flatMap((j) => [j.music.calm, j.music.fight]), ...Object.values(SANTA_ENDINGS).map((e) => e.music)]);
    for (const id of used) expect(MUSIC[id], id).toBeTruthy();
    // The hub and the intro have the other two.
    for (const id of Object.keys(MUSIC).filter((k) => k.startsWith('santa-') && !['santa-menu', 'santa-third-party'].includes(k))) expect([...used], id).toContain(id);
  });

  it('has a name for everyone who speaks', () => {
    const lines: SantaLine[] = [
      ...SANTA_INTRO.flat(),
      ...SANTA_JOBS.flatMap((j) => [...j.talk, ...j.memory.lines]),
      ...SANTA_LEVELS.flatMap((l) => [...l.chatter, ...l.steps.flatMap((s) => s.say ?? []), ...(l.extract ?? []), ...(l.boss?.falls ?? [])]),
      ...Object.values(SANTA_VILLAGE).flatMap((v) => Object.values(v).flat()),
      ...Object.values(SANTA_ENDINGS).flatMap((e) => e.pages.flatMap((p) => p.lines)),
    ];
    for (const l of lines) {
      expect(SANTA_SPEAKERS[l.who], l.text).toBeTruthy();
      expect(l.text.trim()).not.toBe('');
    }
  });

  it('credits the special contributors', () => {
    const text = JSON.stringify(CREDITS.find((s) => s.title.includes('Santa')));
    for (const n of ['Raven Vector', 'MrGoostavo', 'SpydyCat', '@guardsoc', '@ricko1747', '@Século19', '@milkman7459', '@FENNEXFIELD', '@Warhawk198']) expect(text).toContain(n);
  });

  it('the crash site can be walked, with everyone in it', () => {
    const p = parsePlace(CRASH_LAYOUT, CRASH_STATIONS, T);
    expect(p.stations.map((s) => s.id).sort()).toEqual(CRASH_STATIONS.map((s) => s.id).sort());
    for (const who of ['santa', 'rebrand', 'yusuf', 'salma', 'hana', 'lina']) expect(LOOK_ROW[who], who).toBeGreaterThan(0);
  });
});

describe('Santa Vs the IDF: the levels', () => {
  for (const spec of SANTA_LEVELS) {
    it(`${spec.plan}: everything a step asks for is there and can be reached`, () => {
      const { building, props } = maps[spec.plan];
      const kinds = props.machines.map((m) => m.kind);
      const ok = reach(spec.plan);
      for (const s of spec.steps) {
        const g = s.goal;
        if (g.kind === 'break') for (const k of g.machines) expect(kinds, k).toContain(k);
        if (g.kind === 'take') expect(props.pickups.filter((p) => p.kind === g.what).length).toBeGreaterThanOrEqual(g.n);
        if (g.kind === 'boss') expect(props.boss.length).toBeGreaterThan(0);
        if (g.kind === 'convoy') expect(kinds).toContain('truck');
        if (s.wave) {
          expect(props.waves.length).toBeGreaterThan(0);
          for (const t of s.wave.tiers) expect(ENEMY_TIERS[t as keyof typeof ENEMY_TIERS], t).toBeTruthy();
        }
      }
      expect(props.pickups.filter((p) => p.kind === 'memory')).toHaveLength(1);
      for (const p of props.pickups) expect(ok.has(String(p.tile)), `${p.kind} ${p.tile}`).toBe(true);
      for (const t of [...props.boss, ...props.waves]) expect(ok.has(String(t)), String(t)).toBe(true);
      // Something to stand next to beside every machine.
      for (const m of props.machines.filter((x) => x.kind !== 'truck')) {
        expect(footprint(m.kind, m.tile).some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ok.has(`${x + dx},${y + dy}`))), `${m.kind} ${m.tile}`).toBe(true);
      }
      expect(ok.has(String(building.exit))).toBe(true);
    });

    it(`${spec.plan}: nobody stands on top of where you start`, () => {
      const { building } = maps[spec.plan];
      expect(building.data.guards.length).toBeGreaterThan(0);
      for (const g of building.data.guards) expect(Math.hypot(g.tile[0] - building.spawn[0], g.tile[1] - building.spawn[1]), String(g.tile)).toBeGreaterThan(5);
    });
  }

  it('what shields something can itself be broken', () => {
    for (const l of SANTA_LEVELS) for (const by of Object.values(l.shields ?? {})) for (const k of by ?? []) expect(maps[l.plan].props.machines.some((m) => m.kind === k), `${l.plan} ${k}`).toBe(true);
    expect(SANTA_LEVEL_BY_PLAN.santa4.podiumNeeds).toBeLessThanOrEqual(maps.santa4.props.pickups.filter((p) => p.kind === 'evidence').length);
  });
});

describe('Santa Vs the IDF: the run', () => {
  const run = newSantaRun('ABCDEF', { ...CONFIG.run } as never, () => 1, CONFIG.shop, S);

  it('starts with a rifle and a present launcher, both of them legal builds he owns', () => {
    expect(run.santa).toEqual(newSanta());
    expect(buildCaliber(run.kit.builds.primary).id).toBe('556');
    expect(buildCaliber(run.kit.builds.secondary).id).toBe('present');
    for (const b of Object.values(run.kit.builds)) {
      expect(buildProblems(b)).toEqual([]);
      for (const p of Object.values(b.parts)) expect(run.kit.owned, p).toContain(p);
    }
    expect(computeStats(run.kit.builds.secondary).blast).toBeTruthy();
    expect(run.kit.ammo['present:gift']).toBe(8 * S.ammoBoxes);
  });

  it('nobody can buy the launcher', () => {
    expect(PART.ch_present.cost).toBeNull();
    expect(PART.ch_present.starter).toBeFalsy();
  });

  it('a job done moves on and pays; a job lost keeps only the memory', () => {
    const s = newSanta();
    const r = { job: 'santa1', success: false, memory: true, machines: 2, spared: 1, killed: 3 };
    expect(finishSantaJob(s, r, S)).toBe(0);
    expect(s).toMatchObject({ job: 0, memories: ['santa1'], killed: 0 });
    expect(finishSantaJob(s, { ...r, success: true }, S)).toBe(S.jobAid + 2 * S.machineAid + S.sparedAid);
    expect(s).toMatchObject({ job: 1, memories: ['santa1'], spared: 1, killed: 3 });
    expect(isSantaState(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect(isSantaState({ job: 'x' })).toBe(false);
  });
});

describe('Santa Vs the IDF: machines and attacks', () => {
  it('a shield holds until what makes it is broken', () => {
    const radar = makeMachine(0, 'radar', { x: 0, y: 0 });
    const l = makeMachine(1, 'launcher', { x: 99, y: 0 });
    const rule = { launcher: ['radar'] } as const;
    expect(shielded(l, [radar, l], rule)).toBe(true);
    expect(hurtMachine(l, 9999, 'blast', true)).toBe('shield');
    expect(l.hp).toBe(l.max);
    radar.hp = 0;
    expect(shielded(l, [radar, l], rule)).toBe(false);
    expect(hurtMachine(l, 9999, 'blast', false)).toBe('broke');
  });

  it('every machine that has to be broken can be, with bullets alone if it comes to that', () => {
    for (const l of SANTA_LEVELS) {
      for (const s of l.steps) {
        if (s.goal.kind !== 'break') continue;
        for (const k of s.goal.machines) expect(makeMachine(0, k, { x: 0, y: 0 }).data.bulletMul, k).toBeGreaterThan(0);
      }
    }
  });

  it('a present does less the further off it lands', () => {
    const m = makeMachine(0, 'core', { x: 0, y: 0 });
    const reachOf = { lethal: 1.2, wound: 2.6 };
    const at = (d: number) => giftDamage(m, { x: 1.5 * T + d * T, y: 0 }, reachOf, T, S.giftDamage);
    expect([at(0), at(1), at(3)]).toEqual([S.giftDamage.near, S.giftDamage.far, 0]);
  });

  it('a strike warns, lands once, and is over', () => {
    const h: Hazard = { kind: 'strike', pos: { x: 0, y: 0 }, t: 0, warn: 1, lethal: 1, wound: 2, label: '' };
    const seen = Array.from({ length: 14 }, () => stepHazard(h, 0.1, { x: 0, y: 0 }));
    expect(seen.filter((p) => p === 'fire')).toHaveLength(1);
    expect(seen[0]).toBe('warn');
    expect(seen[seen.length - 1]).toBe('over');
  });

  it('every attack gives a running player time to get clear', () => {
    const run = CONFIG.player.maxSpeed / T; // tiles per second
    expect(S.strike.warn * run).toBeGreaterThan(S.strike.wound);
    expect(S.orbital.lock * run).toBeGreaterThan(S.orbital.wound - 0.1);
    expect(S.beam.warn * run).toBeGreaterThan(1);
    expect(S.drone.freeze * run).toBeGreaterThan(S.drone.wound);
  });

  it('the orbital laser walks slower than you do', () => {
    expect(S.orbital.speed).toBeLessThan(CONFIG.player.maxSpeed / T);
  });

  it('a beam hits what stands in its line and nothing beside it', () => {
    const h = { kind: 'beam', from: { x: 0, y: 0 }, angle: 0, length: 300, t: 0, warn: 1, fire: 0.3, width: 10, label: '' } as const;
    expect(inBeam({ ...h }, { x: 100, y: 8 }, 10)).toBe(true);
    expect(inBeam({ ...h }, { x: 100, y: 30 }, 10)).toBe(false);
    expect(inBeam({ ...h }, { x: 340, y: 0 }, 10)).toBe(false);
  });

  it('a drone locks before it dives, and misses someone who stepped aside', () => {
    const d = makeDrone(0, { x: 0, y: 0 });
    const me = { x: 5 * T, y: 0 };
    expect(stepDrone(d, 0.1, me, false, S.drone, T)).toBe('fly'); // it has to see you
    expect(stepDrone(d, 0.1, me, true, S.drone, T)).toBe('locked');
    while (d.phase === 'lock') stepDrone(d, 0.05, me, true, S.drone, T);
    const aside = { x: 5 * T, y: 3 * T };
    let res = '';
    while (res !== 'boom') res = stepDrone(d, 0.02, aside, true, S.drone, T);
    expect(Math.hypot(d.pos.x - aside.x, d.pos.y - aside.y)).toBeGreaterThan(S.drone.wound * T);
  });

  it('claims grow and stop growing; Spirit stays between nothing and full', () => {
    expect(claimRadius(5, S.claim)).toBeGreaterThan(claimRadius(0, S.claim));
    expect(claimRadius(999, S.claim)).toBe(S.claim.max);
    expect(addSpirit(95, 30, 100)).toBe(100);
    expect(addSpirit(5, -30, 100)).toBe(0);
  });

  it('Santa takes one chest shot and not two, a dressing buys another, and a head shot still kills', () => {
    const hit = (w: Wounds, zone: 'chest' | 'head') => applyHit(w, zone, zone, FMJ_HIT, CONFIG.wounds, new Rng(1), undefined, S.chestWound).lethal;
    const w = noWounds();
    expect(chestKills(w, S.chestWound, CONFIG.wounds)).toBe(false);
    expect(hit(w, 'chest')).toBe(false);
    expect(w.torso).toBe(S.chestWound);
    expect(w.bleed).toBeGreaterThan(0);
    expect(chestKills(w, S.chestWound, CONFIG.wounds)).toBe(true);
    w.torso = 0; // dressed
    expect(hit(w, 'chest')).toBe(false);
    expect(hit(w, 'chest')).toBe(true);
    expect(hit(noWounds(), 'head')).toBe(true);
    // Everyone else dies of the first one, as ever.
    expect(applyHit(noWounds(), 'chest', 'chest', FMJ_HIT, CONFIG.wounds, new Rng(1)).lethal).toBe(true);
  });

  it('a bullet follows the same rule: the first chest shot leaves him standing', () => {
    const cfg = { zones: [{ id: 'chest', kind: 'chest', layer: 1, shape: { type: 'circle', x: 0, y: 0, r: 14 } }], impactScatter: 0, lineWeight: CONFIG.body.lineWeight, wounds: CONFIG.wounds, ballistics: CONFIG.ballistics } as unknown as CombatConfig;
    const shots = (chestWound?: number) => {
      const c = makeCharacter('player', 'player', { x: 100, y: 0 }, 0, CONFIG.player.hitRadius, 0);
      c.chestWound = chestWound;
      const from = makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, CONFIG.enemy.hitRadius, 0);
      let n = 0;
      while (c.alive && n < 9) {
        n++;
        const b = spawnBullet(from, 0, 1200);
        for (let i = 0; i < 30 && b.alive; i++) stepBullet(b, 1 / 60, [], [c], cfg, new Rng(n), () => 'g');
      }
      return n;
    };
    expect([shots(), shots(S.chestWound)]).toEqual([1, 2]);
  });
});
