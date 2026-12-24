import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { breakGuard, hearNoise, makeAlert, makeGuard, propagateAlerts, updateGuard, type AiWorld, type Guard } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { frighten, makeCivilian, updateCivilian, type CivilianWorld } from '../src/logic/civilian';
import {
  applyShift,
  breakingPoint,
  noConduct,
  scaleLabel,
  scaleShift,
  secondThoughts,
  shakeMorale,
  surrenderChance,
} from '../src/logic/morale';
import type { Vec2 } from '../src/logic/movement';
import { Rng } from '../src/logic/rng';
import { parseRoom } from '../src/logic/room';
import { building } from './helpers';

const M = CONFIG.morale;
const S = CONFIG.morality;
const world = (rng = new Rng(1)): AiWorld => ({
  los: () => true,
  clearShot: () => true,
  findPath: (_f, to) => [to],
  randomFloorNear: (c) => c,
  exitPoint: (from) => ({ x: from.x + 400, y: from.y }),
  rng,
});
const guard = (pos: Vec2 = { x: 0, y: 0 }): Guard => makeGuard(makeCharacter('g', 'enemy', pos, 0, 14, 0), 'G', ENEMY_TYPES.guard, 0.2, []);

describe('morale', () => {
  it('a stronger reputation either way makes guards break sooner', () => {
    expect(breakingPoint(0, M)).toBe(M.threshold);
    expect(breakingPoint(-80, M)).toBeGreaterThan(breakingPoint(0, M));
    expect(breakingPoint(80, M)).toBe(breakingPoint(-80, M));
  });

  it('Fear makes them run, Mercy makes them surrender', () => {
    expect(surrenderChance(-100, M)).toBeLessThan(0.2);
    expect(surrenderChance(100, M)).toBeGreaterThan(0.8);
    expect(surrenderChance(0, M)).toBe(M.surrenderBase);
  });

  it('enough shocks break a guard; a feared reputation sends most of them running', () => {
    let fled = 0;
    let surrendered = 0;
    for (let i = 0; i < 200; i++) {
      const g = guard();
      g.morale = 80;
      const rng = new Rng(i);
      expect(shakeMorale(g, 20, -100, M, rng, world(rng))).toBeNull(); // 60 left, breaking point 55
      const how = shakeMorale(g, 20, -100, M, rng, world(rng));
      if (how === 'flee') fled++;
      if (how === 'surrender') surrendered++;
    }
    expect(fled + surrendered).toBe(200);
    expect(fled).toBeGreaterThan(150);
  });

  it('surrendered guards drop their weapon, stop and ignore alarms', () => {
    const g = guard();
    g.morale = 10;
    const rng = new Rng(3);
    const merciful = 100;
    shakeMorale(g, 5, merciful, M, rng, world(rng));
    expect(g.state).toBe('surrender');
    expect(g.char.armed).toBe(false);
    expect(hearNoise(g, { pos: { x: 10, y: 0 }, radius: 500, source: 'player' }, CONFIG.ai)).toBe(false);
    makeAlert(g, { x: 0, y: 0 }, true);
    expect(g.state).toBe('surrender');
    const out = updateGuard(g, { pos: { x: 50, y: 0 }, alive: true }, world(), CONFIG.ai, 0.1);
    expect(out).toEqual({ velocity: { x: 0, y: 0 }, fire: false });
  });

  it('fleeing guards run for the exit, never shoot, shout the alarm, and get away', () => {
    const g = guard();
    const ally = guard({ x: 100, y: 0 });
    makeAlert(g, { x: -100, y: 0 }, false);
    g.morale = 10;
    const rng = new Rng(8);
    shakeMorale(g, 5, -100, M, new Rng(0), world(rng)); // feared: almost always flee
    expect(g.state).toBe('flee');
    let fired = 0;
    let warned = 0;
    for (let i = 0; i < 600 && !g.escaped; i++) {
      const out = updateGuard(g, { pos: { x: -60, y: 0 }, alive: true }, world(), CONFIG.ai, 1 / 60);
      g.char.pos = { x: g.char.pos.x + out.velocity.x / 60, y: g.char.pos.y + out.velocity.y / 60 };
      if (out.fire) fired++;
      warned += propagateAlerts([g, ally], 1000).length;
    }
    expect(g.escaped).toBe(true);
    expect(fired).toBe(0);
    expect(warned).toBeGreaterThan(0);
    expect(ally.state).toBe('alert');
  });
});

describe('second thoughts', () => {
  const R = M.rally;
  const backOff = CONFIG.ai.flee!.backOff;
  const dt = 1 / 60;
  const you = { pos: { x: -100, y: 0 }, alive: true };
  /** Hands up, his gun on the floor beside him. */
  const surrendered = () => {
    const g = guard();
    g.lastKnown = { ...you.pos };
    breakGuard(g, 'surrender', world());
    g.weaponAt = { x: 20, y: 0 };
    return g;
  };
  /** A frame of the scene: second thoughts, then the guard moves. */
  const step = (g: Guard, watched: boolean, rng: Rng) => {
    const t = secondThoughts(g, () => watched, dt, 0, M, backOff, rng);
    const out = updateGuard(g, you, world(rng), CONFIG.ai, dt);
    g.char.pos = { x: g.char.pos.x + out.velocity.x * dt, y: g.char.pos.y + out.velocity.y * dt };
    return t;
  };

  it('hands up and left alone, he goes back for his gun, picks it up and fights again', () => {
    const g = surrendered();
    const rng = new Rng(4);
    const thoughts: string[] = [];
    for (let i = 0; i < 60 * 60 && g.state !== 'alert'; i++) {
      const t = step(g, false, rng);
      if (t) thoughts.push(t);
      if (t === 'rearm') expect(g.unwatched).toBe(0);
    }
    expect(thoughts).toEqual(['rearm']);
    expect(g.state).toBe('alert');
    expect(g.char.armed).toBe(true);
    expect(g.rearmed).toBe(true); // the scene takes the gun off the floor
    expect(g.weaponAt).toBeNull();
    expect(Math.hypot(g.char.pos.x - 20, g.char.pos.y)).toBeLessThan(CONFIG.ai.rearm.reach);
    expect(g.morale).toBeGreaterThanOrEqual(breakingPoint(0, M) + R.margin);
    expect(g.lastKnown).toEqual(you.pos); // after where he last saw you
  });

  it('not before he has been left alone a while', () => {
    let earliest = Infinity;
    for (let seed = 0; seed < 50; seed++) {
      const g = surrendered();
      const rng = new Rng(seed);
      for (let i = 0; i < 60 * 30; i++) {
        if (step(g, false, rng) === 'rearm') {
          earliest = Math.min(earliest, i * dt);
          break;
        }
      }
    }
    expect(earliest).toBeGreaterThanOrEqual(R.after - dt);
  });

  it('watched, he keeps his hands up; tied, he has no say', () => {
    const g = surrendered();
    const rng = new Rng(1);
    for (let i = 0; i < 60 * 60; i++) expect(step(g, true, rng)).toBeNull();
    expect(g.state).toBe('surrender');
    // Looking away now and then is not enough: the clock starts again whenever you look.
    for (let i = 0; i < 60 * 60; i++) expect(step(g, i % 120 === 0, rng)).toBeNull();
    const t = surrendered();
    t.state = 'tied';
    for (let i = 0; i < 60 * 60; i++) expect(step(t, false, rng)).toBeNull();
    expect(t.state).toBe('tied');
  });

  it('seen going for his gun, his hands go back up', () => {
    const g = surrendered();
    const rng = new Rng(2);
    while (step(g, false, rng) !== 'rearm');
    expect(g.state).toBe('rearm');
    step(g, false, rng);
    expect(step(g, true, rng)).toBe('caught');
    expect(g.state).toBe('surrender');
    expect(g.char.armed).toBe(false);
    expect(g.unwatched).toBe(0);
  });

  it('with no gun to go back for, he stays put', () => {
    const g = surrendered();
    g.weaponAt = null;
    const rng = new Rng(3);
    for (let i = 0; i < 60 * 60; i++) expect(step(g, false, rng)).toBeNull();
  });

  /** Breaks and backs off; returns what he thought as he would turn to run, and his state then. */
  const runner = (seed: number, watched: boolean, armed = true) => {
    const g = guard();
    g.char.armed = armed;
    if (!armed) g.weaponAt = { x: 30, y: 0 };
    makeAlert(g, you.pos, false);
    breakGuard(g, 'flee', world());
    const rng = new Rng(seed);
    const thoughts: string[] = [];
    for (let i = 0; i < 60 * 3; i++) {
      const t = step(g, watched, rng);
      if (t) thoughts.push(t);
    }
    return { g, thoughts };
  };

  it('backing off with nobody watching, some think better of it and fight on', () => {
    let fought = 0;
    for (let seed = 0; seed < 200; seed++) {
      const { g, thoughts } = runner(seed, false);
      expect(thoughts.length).toBeLessThanOrEqual(1); // one chance, as he would turn to run
      if (thoughts[0] === 'fight') {
        fought++;
        expect(g.char.armed).toBe(true);
        expect(['alert', 'search']).toContain(g.state);
        expect(g.morale).toBeGreaterThanOrEqual(breakingPoint(0, M) + R.margin);
      } else {
        expect(g.state).toBe('flee');
      }
    }
    expect(fought).toBeGreaterThan(200 * R.fleeChance * 0.6);
    expect(fought).toBeLessThan(200 * R.fleeChance * 1.4);
  });

  it('watched as he backs off, he runs; once running, he keeps going', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { g, thoughts } = runner(seed, true);
      expect(thoughts).toEqual([]);
      expect(g.state).toBe('flee');
    }
    // Already turned and running: no second thoughts.
    const g = guard();
    makeAlert(g, you.pos, false);
    breakGuard(g, 'flee', world());
    g.stateTime = backOff + 0.1;
    const rng = new Rng(0);
    for (let i = 0; i < 600; i++) expect(secondThoughts(g, () => false, dt, 0, M, backOff, rng)).toBeNull();
  });

  it('a runner without his gun goes back for it', () => {
    let rearmed = 0;
    for (let seed = 0; seed < 100; seed++) {
      const { g, thoughts } = runner(seed, false, false);
      if (thoughts[0] !== 'rearm') continue;
      rearmed++;
      expect(g.char.armed).toBe(true); // three seconds is plenty to get to it
    }
    expect(rearmed).toBeGreaterThan(0);
  });
});

describe('the Fear / Mercy scale', () => {
  it('kills push towards Fear, civilians far more; sparing them pushes towards Mercy', () => {
    const violent = { ...noConduct(), combatantKills: 5 };
    const civ = { ...noConduct(), civilianKills: 1 };
    const clean = { ...noConduct(), surrenders: 2, nonLethal: 1 };
    expect(scaleShift(violent, true, S)).toBeLessThan(0);
    expect(scaleShift(civ, true, S)).toBeLessThan(S.combatantKill * 3);
    expect(scaleShift(clean, true, S)).toBe(2 * S.surrender + S.nonLethal + S.cleanSuccess);
    expect(scaleShift(noConduct(), false, S)).toBe(0); // no bonus for a failed job
  });

  it('stays within its limits', () => {
    expect(applyShift(-95, -20, S)).toBe(S.min);
    expect(applyShift(95, 20, S)).toBe(S.max);
  });

  it('a few violent missions get you a feared reputation; a few clean ones a merciful one', () => {
    let fear = 0;
    let pro = 0;
    for (let i = 0; i < 3; i++) {
      fear = applyShift(fear, scaleShift({ ...noConduct(), combatantKills: 6 }, true, S), S);
      pro = applyShift(pro, scaleShift({ ...noConduct(), surrenders: 2, nonLethal: 2 }, true, S), S);
    }
    expect(scaleLabel(fear)).toMatch(/Feared|Ruthless/);
    expect(scaleLabel(pro)).toMatch(/Restrained|Merciful/);
    // ... and that changes how guards break.
    expect(surrenderChance(fear, M)).toBeLessThan(0.4);
    expect(surrenderChance(pro, M)).toBeGreaterThan(0.6);
  });
});

describe('civilians', () => {
  const cfg = CONFIG.civilians;
  const cworld = (seed: number): CivilianWorld => ({
    findPath: (_f, to) => [to],
    randomFloorNear: (c) => ({ x: c.x + 30, y: c.y }),
    exitPoint: (from) => ({ x: from.x + 300, y: from.y }),
    rng: new Rng(seed),
  });
  const civ = () => makeCivilian(makeCharacter('c', 'civilian', { x: 0, y: 0 }, 0, 14, 0));

  it('wander while calm', () => {
    const c = civ();
    const w = cworld(1);
    let moved = 0;
    for (let i = 0; i < 300; i++) {
      const out = updateCivilian(c, cfg, w, 1 / 60);
      c.char.pos = { x: c.char.pos.x + out.velocity.x / 60, y: c.char.pos.y + out.velocity.y / 60 };
      moved += Math.hypot(out.velocity.x, out.velocity.y);
    }
    expect(moved).toBeGreaterThan(0);
  });

  it('panic: Fear makes them flee screaming, Mercy makes them cower', () => {
    let fleeFear = 0;
    let fleePro = 0;
    for (let i = 0; i < 200; i++) {
      const a = civ();
      frighten(a, -100, cfg, cworld(i));
      if (a.state === 'flee') fleeFear++;
      const b = civ();
      frighten(b, 100, cfg, cworld(i));
      if (b.state === 'flee') fleePro++;
    }
    expect(fleeFear).toBeGreaterThan(150);
    expect(fleePro).toBeLessThan(50);
  });

  it('fleeing civilians scream on the way out and then are gone', () => {
    const c = civ();
    c.state = 'flee';
    c.goal = { x: 300, y: 0 };
    let screams = 0;
    for (let i = 0; i < 600 && (c.state as string) !== 'escaped'; i++) {
      const out = updateCivilian(c, cfg, cworld(1), 1 / 60);
      c.char.pos = { x: c.char.pos.x + out.velocity.x / 60, y: c.char.pos.y + out.velocity.y / 60 };
      if (out.scream) screams++;
    }
    expect(c.state).toBe('escaped');
    expect(screams).toBeGreaterThan(0);
  });

  it('some buildings have civilians, placed indoors from the seed code only', () => {
    let withCivs = 0;
    for (let i = 0; i < 60; i++) {
      const base = `CIV${i}`;
      const a = building(`${base}-ESY-SSNT-NLL`);
      const b = building(`${base}-PSB-RSCU-NLL`);
      expect(b.data.civilians).toEqual(a.data.civilians);
      const room = parseRoom(a.data, 32);
      for (const c of room.civilians) expect(room.isOutdoors(Math.floor(c.x / 32), Math.floor(c.y / 32))).toBe(false);
      if (room.civilians.length) withCivs++;
      expect(room.exits.length).toBeGreaterThan(0);
    }
    expect(withCivs).toBeGreaterThan(10);
    expect(withCivs).toBeLessThan(50);
  });
});
