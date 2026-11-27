// Layered body zones and hit resolution. No Phaser here.
import type { ZoneKind } from '../config';
import type { Rng } from './rng';
import type { Vec2 } from './movement';

export type ZoneShape =
  | { type: 'circle'; x: number; y: number; r: number }
  | { type: 'ellipse'; x: number; y: number; rx: number; ry: number }
  | { type: 'rect'; x: number; y: number; w: number; h: number }; // x, y = centre

export interface ZoneDef {
  id: string;
  kind: ZoneKind;
  layer: number;
  shape: ZoneShape;
}

/** True if `p` lies within `pad` px of the shape (pad = 0 for a plain containment test). */
export function shapeContains(shape: ZoneShape, p: Vec2, pad = 0): boolean {
  const dx = p.x - shape.x;
  const dy = p.y - shape.y;
  switch (shape.type) {
    case 'circle':
      return dx * dx + dy * dy <= (shape.r + pad) ** 2;
    case 'ellipse': {
      const rx = shape.rx + pad;
      const ry = shape.ry + pad;
      return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
    }
    case 'rect': {
      const ox = Math.max(0, Math.abs(dx) - shape.w / 2);
      const oy = Math.max(0, Math.abs(dy) - shape.h / 2);
      return ox * ox + oy * oy <= pad * pad;
    }
  }
}

function shapeBounds(shape: ZoneShape): { x0: number; y0: number; x1: number; y1: number } {
  switch (shape.type) {
    case 'circle':
      return { x0: shape.x - shape.r, y0: shape.y - shape.r, x1: shape.x + shape.r, y1: shape.y + shape.r };
    case 'ellipse':
      return { x0: shape.x - shape.rx, y0: shape.y - shape.ry, x1: shape.x + shape.rx, y1: shape.y + shape.ry };
    case 'rect':
      return { x0: shape.x - shape.w / 2, y0: shape.y - shape.h / 2, x1: shape.x + shape.w / 2, y1: shape.y + shape.h / 2 };
  }
}

/**
 * Visible area of each zone seen from above: for every sample point, only the topmost
 * zone covering it gets credit. Estimated on a grid with spacing `step`.
 */
export function visibleAreas(zones: readonly ZoneDef[], step: number): Map<string, number> {
  const areas = new Map<string, number>(zones.map((z) => [z.id, 0]));
  if (zones.length === 0) return areas;
  const b = zones.map((z) => shapeBounds(z.shape));
  const x0 = Math.min(...b.map((r) => r.x0));
  const y0 = Math.min(...b.map((r) => r.y0));
  const x1 = Math.max(...b.map((r) => r.x1));
  const y1 = Math.max(...b.map((r) => r.y1));
  const byLayer = [...zones].sort((p, q) => q.layer - p.layer);
  const cell = step * step;
  for (let y = y0 + step / 2; y < y1; y += step) {
    for (let x = x0 + step / 2; x < x1; x += step) {
      const top = byLayer.find((z) => shapeContains(z.shape, { x, y }));
      if (top) areas.set(top.id, areas.get(top.id)! + cell);
    }
  }
  return areas;
}

export interface HitResolution {
  zone: ZoneDef | null; // null = the bullet grazed past without touching any zone
  candidates: { id: string; weight: number }[];
  impactLocal: Vec2;
}

/**
 * Resolve a bullet impact. `impactLocal` is the impact point in the character's local frame.
 * Every zone within `impactRadius` of it is a candidate; one is picked at random weighted by
 * its visible area, so overlapping stacks favour the zone you can see most of.
 */
export function resolveHit(
  zones: readonly ZoneDef[],
  areas: ReadonlyMap<string, number>,
  impactLocal: Vec2,
  impactRadius: number,
  rng: Rng,
): HitResolution {
  const candidates = zones
    .filter((z) => shapeContains(z.shape, impactLocal, impactRadius))
    .map((z) => ({ zone: z, weight: areas.get(z.id) ?? 0 }))
    .filter((c) => c.weight > 0);
  const total = candidates.reduce((s, c) => s + c.weight, 0);
  const summary = candidates.map((c) => ({ id: c.zone.id, weight: c.weight }));
  if (total <= 0) return { zone: null, candidates: summary, impactLocal };
  let roll = rng.next() * total;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll < 0) return { zone: c.zone, candidates: summary, impactLocal };
  }
  return { zone: candidates[candidates.length - 1].zone, candidates: summary, impactLocal };
}
