// Small 2D geometry helpers. No Phaser here.
import type { Vec2 } from './movement';
import type { Rect } from './room';

/**
 * Where segment a->b first enters `rect`, as a fraction t in [0, 1], or null if it misses.
 * Slab method. A segment starting inside the rect returns 0.
 */
export function segmentRectT(a: Vec2, b: Vec2, rect: Rect): number | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let tMin = 0;
  let tMax = 1;
  const slabs: [number, number, number, number][] = [
    [a.x, dx, rect.x, rect.x + rect.w],
    [a.y, dy, rect.y, rect.y + rect.h],
  ];
  for (const [p, d, lo, hi] of slabs) {
    if (d === 0) {
      if (p < lo || p > hi) return null;
      continue;
    }
    let t1 = (lo - p) / d;
    let t2 = (hi - p) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin;
}

/** First fraction t along a->b that hits any wall, or null. */
export function segmentWallsT(a: Vec2, b: Vec2, walls: readonly Rect[]): number | null {
  let best: number | null = null;
  for (const w of walls) {
    const t = segmentRectT(a, b, w);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

/** True when nothing in `walls` blocks the straight line between a and b. */
export function hasLineOfSight(a: Vec2, b: Vec2, walls: readonly Rect[]): boolean {
  return segmentWallsT(a, b, walls) === null;
}

/**
 * Where segment a->b enters a circle, as fraction t, plus the point on the segment closest
 * to the centre (used as the impact point). Null when the segment misses the circle.
 */
export function segmentCircle(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  r: number,
): { tEnter: number; closest: Vec2 } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(a.x - c.x, a.y - c.y) <= r ? { tEnter: 0, closest: { ...a } } : null;
  const tClosest = ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2;
  const px = a.x + dx * tClosest;
  const py = a.y + dy * tClosest;
  const d2 = (px - c.x) ** 2 + (py - c.y) ** 2;
  if (d2 > r * r) return null;
  const half = Math.sqrt((r * r - d2) / len2);
  const tEnter = tClosest - half;
  const tExit = tClosest + half;
  if (tExit < 0 || tEnter > 1) return null;
  // The impact point is the deepest point the bullet reaches along its whole line through the body;
  // a fast bullet may skip over it inside one frame, which is fine.
  return { tEnter: Math.max(0, tEnter), closest: { x: px, y: py } };
}

/** Rotate a world-space offset into a frame facing `angle` (+x forward). */
export function toLocal(offset: Vec2, angle: number): Vec2 {
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  return { x: offset.x * c - offset.y * s, y: offset.x * s + offset.y * c };
}

export function toWorld(local: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: local.x * c - local.y * s, y: local.x * s + local.y * c };
}

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  while (a <= -Math.PI) a += Math.PI * 2;
  while (a > Math.PI) a -= Math.PI * 2;
  return a;
}

/** Turn `from` toward `to` by at most `maxStep` radians. */
export function turnToward(from: number, to: number, maxStep: number): number {
  const d = wrapAngle(to - from);
  if (Math.abs(d) <= maxStep) return to;
  return wrapAngle(from + Math.sign(d) * maxStep);
}

/** Is `p` inside the polygon (even-odd rule)? */
export function pointInPolygon(p: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
