import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { hearNoise, makeAlert, makeGuard, propagateAlerts, updateGuard, type AiWorld, type Guard } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { frighten, makeCivilian, updateCivilian, type CivilianWorld } from '../src/logic/civilian';
import {
  applyShift,
  breakingPoint,
  noConduct,
  scaleLabel,
  scaleShift,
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

  it('Fear makes them run, Professionalism makes them surrender', () => {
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
    const professional = 100;
    shakeMorale(g, 5, professional, M, rng, world(rng));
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

describe('the Fear / Professionalism scale', () => {
  it('kills push towards Fear, civilians far more; mercy pushes towards Professionalism', () => {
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

  it('a few violent missions get you a feared reputation; a few clean ones a professional one', () => {
    let fear = 0;
    let pro = 0;
    for (let i = 0; i < 3; i++) {
      fear = applyShift(fear, scaleShift({ ...noConduct(), combatantKills: 6 }, true, S), S);
      pro = applyShift(pro, scaleShift({ ...noConduct(), surrenders: 2, nonLethal: 2 }, true, S), S);
    }
    expect(scaleLabel(fear)).toMatch(/Feared|Ruthless/);
    expect(scaleLabel(pro)).toMatch(/[Pp]rofessional/);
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

  it('panic: Fear makes them flee screaming, Professionalism makes them cower', () => {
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
