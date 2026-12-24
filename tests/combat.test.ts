import { describe, expect, it } from 'vitest';
import { armorZone, CONFIG } from '../src/config';
import { makeCharacter } from '../src/logic/character';
import { DEFAULT_ROUND, hitDamage, spawnBullet, stepBullet, vitalOutcomes, woundSeverity, type RoundInfo } from '../src/logic/combat';
import { armorHit, armorPenalties, armorSet } from '../src/logic/armor';
import { ARMOR, ARMOR_SLOWS } from '../src/data/armor';
import { AMMO_AVAILABLE, AMMO_VARIANTS, CALIBERS } from '../src/data/calibers';
import { PARTS } from '../src/data/weaponParts';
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

  it('an arm hit knocks the gun out of his hands, if he has one in them', () => {
    const cfg = { ...combatCfg(), wounds: { ...W, arm: { ...W.arm, dropChance: 1 } } };
    let arms = 0;
    for (let seed = 0; seed < 200; seed++) {
      for (const armed of [true, false]) {
        const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
        // Facing the shooter, a little off to one side: in line with an arm held out in front.
        const t = makeCharacter('t', 'enemy', { x: 150, y: seed % 2 ? 8.5 : -8.5 }, Math.PI, 14, 0);
        t.armed = armed;
        const hit = stepBullet(spawnBullet(shooter, 0, 1600), 0.5, [], [t], cfg, new Rng(seed), () => 's').find((e) => e.type === 'hit');
        if (!hit || hit.type !== 'hit') continue;
        if (hit.zone.kind !== 'arm') {
          expect(hit.dropWeapon).toBe(false);
          expect(t.armed).toBe(armed);
          continue;
        }
        arms++;
        expect(hit.dropWeapon).toBe(armed); // nothing to knock away from empty hands
        expect(t.armed).toBe(false);
      }
    }
    expect(arms).toBeGreaterThan(10);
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
      const ev = stepBullet(spawnBullet(shooter, 0, 1600, DEFAULT_ROUND), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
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
    expect(stats.noise).toBeLessThan(computeStats(starterBuild('pistol')).noise);
    expect(armorHit({ id: 'x', slows: 180, durability: 2, max: 2 }, stats.velocity, stats.armorMul, true).velocity).toBe(0);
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
  const RIFLE = { ...DEFAULT_ROUND, power: 40, velocity: 900 }; // 5.56 FMJ from a 16 in barrel: 360 damage
  const shoot = (round: RoundInfo, armorIds: { id: string; durability?: number }[], seed = 4) => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    const t = makeCharacter('t', 'enemy', { x: 150, y: 0 }, Math.PI, 14, 0, armorSet(armorIds));
    // Every zone armored, so whichever zone is hit has a piece.
    const ev = stepBullet(spawnBullet(shooter, 0, 1600, round), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
    return { ev: ev.find((e) => e.type === 'hit' || e.type === 'blocked')!, t };
  };
  const full = (tier: number) => ['head', 'chest', 'arm', 'leg'].map((z) => ({ id: `${z}_${tier}` }));
  const B = CONFIG.ballistics;

  it('armor slows the bullet; too slow to do harm and it holds, still costing durability', () => {
    const { ev, t } = shoot(DEFAULT_ROUND, full(2)); // 9mm against steel plates
    expect(ev.type).toBe('blocked');
    expect(t.alive).toBe(true);
    const z = armorZone(ev.type === 'blocked' ? ev.zone.kind : 'head');
    expect(t.armor[z]!.durability).toBe(t.armor[z]!.max - 1);
  });

  it('a fast enough bullet gets through with less damage, and still costs durability', () => {
    const { ev, t } = shoot(RIFLE, full(2));
    expect(ev.type).toBe('hit');
    expect(ev.type === 'hit' && ev.damage).toBeCloseTo(hitDamage(40, 900 - 520));
    const z = armorZone(ev.type === 'hit' ? ev.zone.kind : 'head');
    expect(t.armor[z]!.durability).toBe(t.armor[z]!.max - 1);
  });

  it('a chest shot that kills a bare target is held by heavy armor', () => {
    const out = vitalOutcomes(RIFLE, [1, 2, 3, 4].map((t) => ARMOR_SLOWS[t]), B.lethalDamage);
    expect(out.map((o) => o.lethal)).toEqual([true, true, true, false, false]);
    for (let seed = 0; seed < 40; seed++) {
      const { ev, t } = shoot(RIFLE, full(4), seed);
      expect(ev.type).toBe('blocked');
      expect(t.alive).toBe(true);
    }
  });

  it('armor piercing loses less speed to armor; hollow points lose more', () => {
    const slows = [ARMOR_SLOWS[3]];
    expect(vitalOutcomes(RIFLE, slows, B.lethalDamage)[1].lethal).toBe(false);
    expect(vitalOutcomes({ ...RIFLE, power: 32, armorMul: 0.6 }, slows, B.lethalDamage)[1].lethal).toBe(true);
    expect(vitalOutcomes({ ...RIFLE, power: 48, armorMul: 1.5 }, [ARMOR_SLOWS[2]], B.lethalDamage)[1].lethal).toBe(false);
  });

  it('every bare-skin hit from a real round clears the lethal damage; only birdshot, breaching powder and presents (their blast does it) fall short', () => {
    for (const p of PARTS.filter((x) => x.slot === 'chambering')) {
      const family = CALIBERS[p.caliber!].family;
      // The shortest barrel each family is likely to see: an 8 in rifle, a 2.5 in pistol, a 6 in sawn-off.
      const base = starterBuild(family === 'pistol' ? 'pistol' : 'rifle');
      const barrel = base.parts.barrel; // the standard profile runs 2.5 to 20 in
      const short = family === 'rifle' ? 8 : family === 'pistol' ? 2.5 : 6;
      for (const ammo of AMMO_AVAILABLE[p.caliber!].filter((v) => !AMMO_VARIANTS[v].lessLethal && v !== 'ap')) {
        const s = computeStats({ ...base, parts: { ...base.parts, chambering: p.id, barrel }, barrelIn: short, ammo });
        if (ammo === 'bird' || ammo === 'breach' || ammo === 'gift') expect(s.damage, ammo).toBeLessThan(B.lethalDamage);
        else expect(s.damage, `${p.caliber} ${ammo}`).toBeGreaterThanOrEqual(B.lethalDamage);
      }
    }
  });

  it('a pellet too weak to kill wounds the torso instead', () => {
    const w = noWounds();
    const out = applyHit(w, 'chest', 'chest', { severity: 1, bleed: 0.6, lessLethal: false, weak: true }, W, new Rng(1));
    expect(out.lethal).toBe(false);
    expect(w.torso).toBe(1);
    expect(w.bleed).toBeCloseTo(0.3);
  });

  it('limb wound severity follows the damage that got through', () => {
    expect([woundSeverity(150, B.woundSteps), woundSeverity(250, B.woundSteps), woundSeverity(450, B.woundSteps)]).toEqual([1, 2, 3]);
    expect(woundSeverity(computeStats(starterBuild('pistol')).damage, B.woundSteps)).toBe(1); // 9mm
    expect(woundSeverity(computeStats(starterBuild('rifle')).damage, B.woundSteps)).toBe(2); // 5.56
  });

  it('a chest hit the armor stops still leaves a torso wound (bleeding)', () => {
    let torso = 0;
    for (let seed = 0; seed < 40 && torso === 0; seed++) {
      const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const t = makeCharacter('t', 'enemy', { x: 150, y: 0 }, Math.PI, 14, 0, armorSet(full(4)));
      const ev = stepBullet(spawnBullet(shooter, 0, 1600, DEFAULT_ROUND), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
      const e = ev.find((x) => x.type === 'blocked');
      if (e && e.type === 'blocked' && (e.zone.kind === 'chest' || e.zone.kind === 'stomach')) torso = t.wounds.torso;
    }
    expect(torso).toBe(1);
  });

  it('broken armor protects nothing', () => {
    const { ev } = shoot(DEFAULT_ROUND, full(4).map((a) => ({ ...a, durability: 0 })));
    expect(ev.type).toBe('hit');
  });

  it('less-lethal rounds are stopped by any armor', () => {
    expect(armorHit({ id: 'x', slows: 180, durability: 1, max: 1 }, 300, 1, true).velocity).toBe(0);
    const { ev } = shoot({ ...DEFAULT_ROUND, lessLethal: true, bleed: 0 }, full(1));
    expect(ev.type).toBe('blocked');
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

