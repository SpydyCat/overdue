import { describe, expect, it } from 'vitest';
import { inputDirection, stepVelocity } from '../src/logic/movement';

const none = { up: false, down: false, left: false, right: false };
const params = { maxSpeed: 200, acceleration: 1000, deceleration: 2000 };

describe('movement', () => {
  it('normalises diagonals', () => {
    const d = inputDirection({ ...none, up: true, right: true });
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });

  it('opposite keys cancel', () => {
    expect(inputDirection({ ...none, left: true, right: true })).toEqual({ x: 0, y: 0 });
  });

  it('accelerates up to max speed and no further', () => {
    let v = { x: 0, y: 0 };
    v = stepVelocity(v, { ...none, right: true }, params, 0.1);
    expect(v.x).toBeCloseTo(100);
    for (let i = 0; i < 10; i++) v = stepVelocity(v, { ...none, right: true }, params, 0.1);
    expect(v.x).toBeCloseTo(200);
  });

  it('decelerates to a stop without overshooting', () => {
    let v = { x: 200, y: 0 };
    v = stepVelocity(v, none, params, 0.05);
    expect(v.x).toBeCloseTo(100);
    v = stepVelocity(v, none, params, 1);
    expect(v).toEqual({ x: 0, y: 0 });
  });

  it('diagonal top speed equals straight top speed', () => {
    let v = { x: 0, y: 0 };
    for (let i = 0; i < 20; i++) v = stepVelocity(v, { ...none, down: true, left: true }, params, 0.1);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(200);
  });
});
