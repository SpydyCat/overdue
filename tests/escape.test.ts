import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { breakGuard, makeAlert, makeGuard, updateGuard, type AiWorld } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { chooseEscape, closestApproach } from '../src/logic/escape';
import type { Vec2 } from '../src/logic/movement';
import { Rng } from '../src/logic/rng';

const ESC = CONFIG.ai.escape;
const straight = (_a: Vec2, b: Vec2) => [b];
/** Exits every 32 px round the edge of a 1000 x 1000 field. */
const edge: Vec2[] = [];
for (let i = 16; i < 1000; i += 32) edge.push({ x: i, y: 0 }, { x: i, y: 1000 }, { x: 0, y: i }, { x: 1000, y: i });

describe('choosing a way out', () => {
  it('measures how close a route passes', () => {
    expect(closestApproach({ x: 0, y: 0 }, [{ x: 100, y: 0 }], { x: 50, y: 30 })).toBeCloseTo(30);
  });

  it('with you far behind him, he takes the nearest exit', () => {
    const goal = chooseEscape({ x: 100, y: 500 }, { x: 600, y: 500 }, edge, straight, ESC)!;
    expect(goal.x).toBe(0);
  });

  it('never runs past you, even when the nearest exit is behind you', () => {
    const from = { x: 150, y: 500 };
    const you = { x: 60, y: 500 };
    const goal = chooseEscape(from, you, edge, straight, ESC)!;
    expect(goal).not.toBeNull();
    expect(closestApproach(from, [goal], you)).toBeGreaterThanOrEqual(Math.hypot(from.x - you.x, from.y - you.y) - ESC.slack);
    expect(goal.x).toBeGreaterThan(0); // not the west edge, the far side of you
  });

  it('cornered: the only way out is past you', () => {
    expect(chooseEscape({ x: 150, y: 500 }, { x: 60, y: 500 }, [{ x: 0, y: 500 }], straight, ESC)).toBeNull();
  });
});

describe('a guard who breaks', () => {
  const world = (exits: Vec2[]): AiWorld => ({
    los: () => true,
    clearShot: () => true,
    findPath: straight,
    randomFloorNear: (c) => c,
    exitPoint: (from) => exits.reduce((a, b) => (Math.hypot(a.x - from.x, a.y - from.y) < Math.hypot(b.x - from.x, b.y - from.y) ? a : b)),
    escapeRoute: (from, threat) => chooseEscape(from, threat, exits, straight, ESC),
    rng: new Rng(1),
  });
  const guardAt = (pos: Vec2, facing: number) =>
    makeGuard(makeCharacter('g', 'enemy', pos, facing, 14, 0), 'G', ENEMY_TYPES.guard, 0.2, []);

  it('backs off facing you, then runs the other way, never past you and never shooting', () => {
    const you = { x: 60, y: 500 };
    const g = guardAt({ x: 150, y: 500 }, Math.PI);
    makeAlert(g, you, false);
    const w = world(edge);
    breakGuard(g, 'flee', w);
    const start = Math.hypot(g.char.pos.x - you.x, g.char.pos.y - you.y);
    let closest = Infinity;
    let fired = 0;
    for (let t = 0; t < 8 && !g.escaped; t += 1 / 60) {
      const out = updateGuard(g, { pos: you, alive: true }, w, CONFIG.ai, 1 / 60);
      if (t < CONFIG.ai.flee.backOff - 0.05) expect(Math.abs(g.char.facing - Math.PI)).toBeLessThan(0.3); // still facing you
      g.char.pos = { x: g.char.pos.x + out.velocity.x / 60, y: g.char.pos.y + out.velocity.y / 60 };
      closest = Math.min(closest, Math.hypot(g.char.pos.x - you.x, g.char.pos.y - you.y));
      if (out.fire) fired++;
    }
    expect(g.escaped).toBe(true);
    expect(fired).toBe(0);
    expect(closest).toBeGreaterThanOrEqual(start - ESC.slack);
  });

  it('cornered, he gives up instead', () => {
    const you = { x: 60, y: 500 };
    const g = guardAt({ x: 150, y: 500 }, Math.PI);
    makeAlert(g, you, false);
    const w = world([{ x: 0, y: 500 }]);
    breakGuard(g, 'flee', w);
    for (let t = 0; t < 2; t += 1 / 60) updateGuard(g, { pos: you, alive: true }, w, CONFIG.ai, 1 / 60);
    expect(g.state).toBe('surrender');
    expect(g.cornered).toBe(true);
    expect(g.char.armed).toBe(false);
  });
});
