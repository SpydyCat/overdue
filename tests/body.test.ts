import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { resolveHit, shapeContains, visibleAreas, type ZoneDef } from '../src/logic/body';
import { Rng } from '../src/logic/rng';
import { areas, hitDistribution, zones } from './helpers';

describe('body zones', () => {
  it('shape containment respects padding', () => {
    const rect = { type: 'rect', x: 0, y: 0, w: 4, h: 4 } as const;
    expect(shapeContains(rect, { x: 2.5, y: 0 })).toBe(false);
    expect(shapeContains(rect, { x: 2.5, y: 0 }, 1)).toBe(true);
    const circ = { type: 'circle', x: 0, y: 0, r: 2 } as const;
    expect(shapeContains(circ, { x: 1.9, y: 0 })).toBe(true);
  });

  it('visible area only credits the topmost layer', () => {
    const stack: ZoneDef[] = [
      { id: 'bottom', kind: 'chest', layer: 0, shape: { type: 'rect', x: 0, y: 0, w: 10, h: 10 } },
      { id: 'top', kind: 'head', layer: 1, shape: { type: 'rect', x: 0, y: 0, w: 4, h: 10 } },
    ];
    const a = visibleAreas(stack, 0.25);
    expect(a.get('top')).toBeCloseTo(40, 0);
    expect(a.get('bottom')).toBeCloseTo(60, 0);
  });

  it('every configured zone has some visible area', () => {
    for (const z of zones) expect(areas.get(z.id)).toBeGreaterThan(0);
  });

  it('picks only among zones overlapping the impact point, weighted by visible area', () => {
    const rng = new Rng(1);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) {
      const r = resolveHit(zones, areas, { x: 0.5, y: 0 }, CONFIG.body.impactRadius, rng);
      counts[r.zone!.id] = (counts[r.zone!.id] ?? 0) + 1;
    }
    expect(counts.armL).toBeUndefined();
    expect(counts.chest).toBeGreaterThan(counts.head);
  });

  it('centre-mass hits are split between the chest and the stomach', () => {
    const rng = new Rng(3);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 6000; i++) {
      const r = resolveHit(zones, areas, { x: rng.range(-3, 3), y: rng.range(-3, 3) }, CONFIG.body.impactRadius, rng);
      if (r.zone) counts[r.zone.kind] = (counts[r.zone.kind] ?? 0) + 1;
    }
    // Before the stomach existed, about 80% of these were chest hits.
    expect(counts.chest / 6000).toBeLessThan(0.4);
    expect(counts.stomach).toBeGreaterThan(counts.chest * 0.8);
  });

  it('a point outside every zone is a graze', () => {
    const r = resolveHit(zones, areas, { x: -13, y: 13 }, CONFIG.body.impactRadius, new Rng(1));
    expect(r.zone).toBeNull();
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
