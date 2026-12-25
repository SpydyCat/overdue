import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { guardGun, makeGuard, updateGuard, type AiWorld } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { newGun, reloadLook, startReload, updateGun } from '../src/logic/firearm';
import { Rng } from '../src/logic/rng';
import { computeStats, starterBuild } from '../src/logic/weapons';
import { reloadPose } from '../src/render3d/reload';

const world: AiWorld = {
  los: () => true,
  clearShot: () => true,
  findPath: () => null,
  randomFloorNear: () => null,
  exitPoint: () => null,
  rng: new Rng(1),
};

describe('guards reload', () => {
  const setup = () => {
    const g = makeGuard(makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, 14, 0), 'g', ENEMY_TYPES.guard, 0.1, []);
    g.gun = guardGun({ capacity: 15, reload: 1.6 }, CONFIG.ai.reload);
    g.state = 'alert';
    return g;
  };
  /** Seconds of a fight at `dt` a step: when he fired, and when he was reloading. */
  const fight = (g: ReturnType<typeof setup>, seconds: number, alive = true) => {
    const dt = 1 / 60;
    const shots: number[] = [];
    let busy = 0;
    for (let t = 0; t < seconds; t += dt) {
      const out = updateGuard(g, { pos: { x: 150, y: 0 }, alive }, world, CONFIG.ai, dt);
      if (g.gun!.reloading > 0) {
        busy += dt;
        if (out.fire) expect(g.gun!.reloading).toBe(g.gun!.time); // only the shot that emptied it
      }
      if (out.fire) shots.push(t);
    }
    return { shots, busy };
  };

  it('fires what is in the magazine, stops to change it, and fires again', () => {
    const g = setup();
    expect(g.gun!.size).toBe(6);
    const { shots, busy } = fight(g, 20);
    expect(shots.length).toBeGreaterThan(7);
    const gaps = shots.slice(1).map((t, i) => t - shots[i]);
    expect(gaps[5]).toBeGreaterThanOrEqual(g.gun!.time - 0.05); // between the sixth shot and the seventh
    expect(Math.max(...gaps.slice(0, 5))).toBeLessThan(gaps[5]);
    expect(busy).toBeGreaterThan(1);
  });

  it('a guard without a magazine (as in the tests of the rest of his behaviour) never does', () => {
    const g = setup();
    g.gun = null;
    const out = updateGuard(g, { pos: { x: 150, y: 0 }, alive: true }, world, CONFIG.ai, 0.1);
    expect(out).toBeTruthy();
  });

  it('tops up while searching once half is gone, and forgets it if the gun leaves his hands', () => {
    const g = setup();
    g.state = 'search';
    g.searchTimer = 10;
    g.gun!.left = 2;
    updateGuard(g, { pos: { x: 9000, y: 0 }, alive: false }, world, CONFIG.ai, 0.1);
    expect(g.gun!.reloading).toBeGreaterThan(0);
    g.char.armed = false;
    updateGuard(g, { pos: { x: 9000, y: 0 }, alive: false }, world, CONFIG.ai, 0.1);
    expect(g.gun!.reloading).toBe(0);
    expect(g.gun!.left).toBe(2);
  });
});

describe('a reload as the body shows it', () => {
  it('runs from 0 to 1 over whatever this reload takes', () => {
    const s = computeStats(starterBuild('rifle'));
    const g = newGun(s, 90);
    expect(reloadLook(g, s)).toBeNull();
    g.mag = 3;
    expect(startReload(g, s)).toBe(true);
    expect(reloadLook(g, s)).toMatchObject({ t: 0, kind: 'mag' });
    updateGun(g, s, { down: false, pressed: false }, s.reload / 2, 1);
    expect(reloadLook(g, s)!.t).toBeCloseTo(0.5);
    updateGun(g, s, { down: false, pressed: false }, s.reload, 1);
    expect(reloadLook(g, s)).toBeNull();
    expect(g.mag).toBe(s.capacity);
  });

  it('a new magazine: the old one out and dropped, one from the pouch, home, then the bolt', () => {
    const seen: string[] = [];
    const hands: string[] = [];
    for (let t = 0; t <= 1.0001; t += 0.005) {
      const p = reloadPose({ t, kind: 'mag', rounds: 0 });
      if (seen[seen.length - 1] !== p.mag) seen.push(p.mag);
      if (hands[hands.length - 1] !== p.to) hands.push(p.to);
      expect(p.u).toBeGreaterThanOrEqual(0);
      expect(p.u).toBeLessThanOrEqual(1);
    }
    expect(seen).toEqual(['gun', 'hand', 'none', 'hand', 'gun']);
    expect(hands.indexOf('pouch')).toBeGreaterThan(hands.indexOf('away'));
    expect(hands.indexOf('rackBack')).toBeGreaterThan(hands.indexOf('pouch'));
    expect(hands[hands.length - 1]).toBe('grip');
  });

  it('a clamped pair is turned over and never let go; a cylinder takes a trip for each round', () => {
    for (let t = 0; t <= 1; t += 0.01) expect(reloadPose({ t, kind: 'swap', rounds: 0 }).mag).not.toBe('none');
    expect(reloadPose({ t: 0.99, kind: 'swap', rounds: 0 }).flip).toBe(1);
    for (const rounds of [1, 4, 6]) {
      let trips = 0;
      let was = '';
      for (let t = 0; t <= 1; t += 0.001) {
        const { to } = reloadPose({ t, kind: 'rounds', rounds });
        if (to === 'pouch' && was !== 'pouch') trips++;
        was = to;
      }
      expect(trips).toBe(rounds);
    }
  });
});
