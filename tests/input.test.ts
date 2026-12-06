import { describe, expect, it } from 'vitest';
import { applyDeadzone, menuDirection, repeatFires, stickAimPoint } from '../src/logic/input';
import { inputDirection, stepVelocity } from '../src/logic/movement';

const none = { up: false, down: false, left: false, right: false };

describe('gamepad input', () => {
  it('ignores small stick pushes and rescales the rest', () => {
    expect(applyDeadzone(0.1, 0.1, 0.2)).toEqual({ x: 0, y: 0 });
    const edge = applyDeadzone(0.21, 0, 0.2);
    expect(edge.x).toBeGreaterThan(0);
    expect(edge.x).toBeLessThan(0.05);
    expect(applyDeadzone(1, 0, 0.2).x).toBeCloseTo(1);
    // A corner push on a square-gated pad still reads at most 1.
    const corner = applyDeadzone(1, 1, 0.2);
    expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1);
  });

  it('puts the crosshair out along the stick', () => {
    const p = stickAimPoint({ x: 100, y: 100 }, Math.PI / 2, 150);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(250);
  });

  it('turns a stick into one menu direction', () => {
    expect(menuDirection({ x: 0.3, y: 0.2 })).toEqual({ x: 0, y: 0 });
    expect(menuDirection({ x: 0.9, y: 0.4 })).toEqual({ x: 1, y: 0 });
    expect(menuDirection({ x: 0.2, y: -0.8 })).toEqual({ x: 0, y: -1 });
  });

  it('repeats a held direction after a delay', () => {
    const dt = 0.05;
    let fires = 0;
    for (let t = dt; t <= 1.0001; t += dt) if (repeatFires(t, dt, 0.4, 0.12)) fires++;
    // Once at the start, then at 0.4, 0.52, 0.64, 0.76, 0.88, 1.0.
    expect(fires).toBe(7);
  });

  it('walks slower on a half-pushed stick, and the stick wins over keys', () => {
    expect(inputDirection({ ...none, stick: { x: 0.5, y: 0 } })).toEqual({ x: 0.5, y: 0 });
    expect(inputDirection({ ...none, left: true, stick: { x: 0, y: 1 } })).toEqual({ x: 0, y: 1 });
    // A centred stick leaves the keys alone.
    expect(inputDirection({ ...none, left: true, stick: { x: 0, y: 0 } })).toEqual({ x: -1, y: 0 });
    const v = stepVelocity({ x: 0, y: 0 }, { ...none, stick: { x: 0.5, y: 0 } }, { maxSpeed: 200, acceleration: 1e6, deceleration: 1e6 }, 1);
    expect(v.x).toBeCloseTo(100);
  });
});
