// Layered body zones and hit resolution: a hit draws a line across the body and picks one of the
// zones it crosses. No Phaser here.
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

/**
 * Where the line from a to b runs through a shape: the stretch inside it as [t0, t1] (0 at a, 1 at
 * b), or null if it misses.
 */
export function lineThrough(shape: ZoneShape, a: Vec2, b: Vec2): [number, number] | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (shape.type !== 'rect') {
    // An ellipse (a circle is one): scale it to the unit circle and solve the quadratic.
    const rx = shape.type === 'circle' ? shape.r : shape.rx;
    const ry = shape.type === 'circle' ? shape.r : shape.ry;
    const px = (a.x - shape.x) / rx;
    const py = (a.y - shape.y) / ry;
    const qx = dx / rx;
    const qy = dy / ry;
    const A = qx * qx + qy * qy;
    const B = 2 * (px * qx + py * qy);
    const C = px * px + py * py - 1;
    if (A === 0) return C <= 0 ? [0, 1] : null;
    const disc = B * B - 4 * A * C;
    if (disc <= 0) return null;
    const root = Math.sqrt(disc);
    const t0 = Math.max(0, (-B - root) / (2 * A));
    const t1 = Math.min(1, (-B + root) / (2 * A));
    return t1 > t0 ? [t0, t1] : null;
  }
  // A rectangle: clip the line to each pair of sides in turn.
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [
    [a.x, dx, shape.x - shape.w / 2, shape.x + shape.w / 2],
    [a.y, dy, shape.y - shape.h / 2, shape.y + shape.h / 2],
  ]) {
    if (Math.abs(d) < 1e-12) {
      if (p < lo || p > hi) return null;
      continue;
    }
    let ta = (lo - p) / d;
    let tb = (hi - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}

export interface HitResolution {
  zone: ZoneDef | null; // null = the line passed the body without crossing any zone (a graze)
  /** Every zone the line crossed, with its weight (the length of line inside it, times its kind's weight). */
  candidates: { id: string; weight: number }[];
  /** Where the line enters the zone that was hit (the character's local frame). */
  impactLocal: Vec2;
}

/**
 * Resolve a hit along a line drawn across the body, from a to b in the character's local frame
 * (facing +x). Every zone the line crosses can be the one hit, with a chance in proportion to the
 * length of line inside it times its kind's `weight` (1 if not given); exactly one is hit, or none
 * if it crosses nothing.
 */
export function resolveLineHit(zones: readonly ZoneDef[], a: Vec2, b: Vec2, rng: Rng, weight: Partial<Record<ZoneKind, number>> = {}): HitResolution {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const crossed = zones
    .map((z) => ({ zone: z, span: lineThrough(z.shape, a, b) }))
    .filter((c): c is { zone: ZoneDef; span: [number, number] } => c.span !== null)
    .map((c) => ({ ...c, weight: (c.span[1] - c.span[0]) * len * (weight[c.zone.kind] ?? 1) }))
    .filter((c) => c.weight > 0);
  const candidates = crossed.map((c) => ({ id: c.zone.id, weight: c.weight }));
  const total = crossed.reduce((s, c) => s + c.weight, 0);
  if (total <= 0) return { zone: null, candidates, impactLocal: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  let roll = rng.next() * total;
  const pick = crossed.find((c) => (roll -= c.weight) < 0) ?? crossed[crossed.length - 1];
  const t = pick.span[0];
  return { zone: pick.zone, candidates, impactLocal: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } };
}

/**
 * The line a hit is resolved along, in the character's local frame: through the point `through`
 * (local), running the way `dir` (local, any length), long enough to cross the whole body
 * (`reach` px either side).
 */
export function hitLine(through: Vec2, dir: Vec2, reach: number): [Vec2, Vec2] {
  const l = Math.hypot(dir.x, dir.y) || 1;
  const ux = (dir.x / l) * reach;
  const uy = (dir.y / l) * reach;
  return [
    { x: through.x - ux, y: through.y - uy },
    { x: through.x + ux, y: through.y + uy },
  ];
}
