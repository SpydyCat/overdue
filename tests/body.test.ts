import { describe, expect, it } from 'vitest';
import { hitLine, lineThrough, resolveLineHit, shapeContains, type ZoneDef } from '../src/logic/body';
import { Rng } from '../src/logic/rng';
import { hitDistribution, zones } from './helpers';

const count = (n: number, f: (rng: Rng) => string | null, seed = 1): Record<string, number> => {
  const rng = new Rng(seed);
  const out: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const k = f(rng) ?? 'graze';
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
};

describe('body zones', () => {
  it('shape containment respects padding', () => {
    const rect = { type: 'rect', x: 0, y: 0, w: 4, h: 4 } as const;
    expect(shapeContains(rect, { x: 2.5, y: 0 })).toBe(false);
    expect(shapeContains(rect, { x: 2.5, y: 0 }, 1)).toBe(true);
    const circ = { type: 'circle', x: 0, y: 0, r: 2 } as const;
    expect(shapeContains(circ, { x: 1.9, y: 0 })).toBe(true);
  });

  it('finds the stretch of a line inside each kind of shape', () => {
    const a = { x: -10, y: 0 };
    const b = { x: 10, y: 0 };
    expect(lineThrough({ type: 'circle', x: 0, y: 0, r: 5 }, a, b)).toEqual([0.25, 0.75]);
    const e = lineThrough({ type: 'ellipse', x: 0, y: 0, rx: 2, ry: 8 }, a, b)!;
    expect(e[0]).toBeCloseTo(0.4);
    expect(e[1]).toBeCloseTo(0.6);
    expect(lineThrough({ type: 'rect', x: 5, y: 0, w: 4, h: 2 }, a, b)).toEqual([0.65, 0.85]);
    expect(lineThrough({ type: 'rect', x: 0, y: 3, w: 4, h: 2 }, a, b)).toBeNull(); // passes beside it
    expect(lineThrough({ type: 'circle', x: 0, y: 6, r: 5 }, a, b)).toBeNull();
    // A diagonal line through a square corner to corner.
    const d = lineThrough({ type: 'rect', x: 0, y: 0, w: 2, h: 2 }, { x: -2, y: -2 }, { x: 2, y: 2 })!;
    expect(d[0]).toBeCloseTo(0.25);
    expect(d[1]).toBeCloseTo(0.75);
  });

  it('hits only zones the line crosses, one at a time, by the length of line inside each', () => {
    const row: ZoneDef[] = [
      { id: 'short', kind: 'arm', layer: 0, shape: { type: 'rect', x: -6, y: 0, w: 2, h: 2 } },
      { id: 'long', kind: 'chest', layer: 0, shape: { type: 'rect', x: 3, y: 0, w: 6, h: 2 } },
      { id: 'off', kind: 'head', layer: 2, shape: { type: 'circle', x: 0, y: 5, r: 2 } },
    ];
    const n = 8000;
    const c = count(n, (rng) => resolveLineHit(row, { x: -10, y: 0 }, { x: 10, y: 0 }, rng).zone?.id ?? null);
    expect(c.off).toBeUndefined();
    expect(c.graze).toBeUndefined();
    expect(c.long / n).toBeCloseTo(0.75, 1);
    expect(c.short / n).toBeCloseTo(0.25, 1);
  });

  it('the impact is where the line enters the zone that was hit', () => {
    const one: ZoneDef[] = [{ id: 'z', kind: 'chest', layer: 0, shape: { type: 'circle', x: 0, y: 0, r: 4 } }];
    const r = resolveLineHit(one, { x: -10, y: 0 }, { x: 10, y: 0 }, new Rng(1));
    expect(r.zone?.id).toBe('z');
    expect(r.impactLocal.x).toBeCloseTo(-4);
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0].weight).toBeCloseTo(8);
  });

  it('a line that crosses no zone is a graze', () => {
    const [a, b] = hitLine({ x: -13, y: 13 }, { x: 1, y: 1 }, 16);
    expect(resolveLineHit(zones, a, b, new Rng(1)).zone).toBeNull();
  });

  it('a shot from the side through the shoulders can hit either arm, the torso or the head', () => {
    // Across the body at the shoulders' line (local y), from the left.
    const c = count(6000, (rng) => resolveLineHit(zones, { x: 6, y: -16 }, { x: 6, y: 16 }, rng).zone?.id ?? null);
    expect(c.armL).toBeGreaterThan(0);
    expect(c.armR).toBeGreaterThan(0);
    expect(c.stomach).toBeGreaterThan(0);
    expect(c.head).toBeUndefined(); // the head is not on that line
  });

  it('overall, torso hits are far more common than head hits, and every zone can be hit', () => {
    const d = hitDistribution(6000, 42);
    expect(d.chest + d.stomach).toBeGreaterThan(d.head * 3);
    expect(d.stomach).toBeGreaterThan(0);
    expect(d.head).toBeGreaterThan(0);
    expect(d.arm).toBeGreaterThan(0);
    expect(d.leg).toBeGreaterThan(0);
  });
});
