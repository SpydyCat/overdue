// What the player can see: a cone ahead plus a small ring of awareness all round, both cut off by
// walls and closed doors. Used to hide people you cannot see and to draw the fog. No Phaser here.
import { hasLineOfSight, segmentWallsT, wrapAngle } from './geometry';
import type { Vec2 } from './movement';
import type { Rect } from './room';

export interface VisionConfig {
  fov: number; // rad, full cone width
  range: number; // px the cone reaches
  nearRadius: number; // px you notice anyone around you, even behind you
  rayStep: number; // rad between rays when building the polygon
}

/** Blockers that could matter within `reach` of `o` (cheap bounding-box filter). */
export function nearbyBlockers(o: Vec2, reach: number, blockers: readonly Rect[]): Rect[] {
  return blockers.filter((r) => r.x - reach <= o.x && o.x <= r.x + r.w + reach && r.y - reach <= o.y && o.y <= r.y + r.h + reach);
}

function inCone(o: Vec2, facing: number, p: Vec2, cfg: VisionConfig, slack: number): boolean {
  const d = Math.hypot(p.x - o.x, p.y - o.y);
  if (d <= cfg.nearRadius + slack) return true;
  if (d > cfg.range + slack) return false;
  const extra = slack > 0 ? Math.asin(Math.min(1, slack / d)) : 0;
  return Math.abs(wrapAngle(Math.atan2(p.y - o.y, p.x - o.x) - facing)) <= cfg.fov / 2 + extra;
}

/**
 * Can you see someone at `p` with body radius `radius`? They must be in the cone (or right next to
 * you), and a straight line from your eyes must reach their centre or either side of their body.
 */
export function canSee(o: Vec2, facing: number, p: Vec2, radius: number, cfg: VisionConfig, blockers: readonly Rect[]): boolean {
  if (!inCone(o, facing, p, cfg, radius)) return false;
  if (hasLineOfSight(o, p, blockers)) return true;
  const d = Math.hypot(p.x - o.x, p.y - o.y) || 1;
  const nx = (-(p.y - o.y) / d) * radius * 0.8;
  const ny = ((p.x - o.x) / d) * radius * 0.8;
  return hasLineOfSight(o, { x: p.x + nx, y: p.y + ny }, blockers) || hasLineOfSight(o, { x: p.x - nx, y: p.y - ny }, blockers);
}

/**
 * The visible area as a polygon (world coordinates, going round once): rays out to the cone's
 * range inside the cone and to the near radius outside it, each stopped by the first blocker.
 * Extra rays are cast just either side of every blocker corner so wall edges come out sharp.
 */
export function visionPolygon(o: Vec2, facing: number, cfg: VisionConfig, blockers: readonly Rect[]): Vec2[] {
  const near = nearbyBlockers(o, cfg.range, blockers);
  const half = cfg.fov / 2;
  const angles: number[] = [];
  // The cone, in even steps, and its two edges.
  const n = Math.max(2, Math.ceil(cfg.fov / cfg.rayStep));
  for (let i = 0; i <= n; i++) angles.push(-half + (cfg.fov * i) / n);
  // The ring behind you, coarser.
  const back = Math.PI * 2 - cfg.fov;
  const m = Math.max(4, Math.ceil(back / (cfg.rayStep * 4)));
  for (let i = 1; i < m; i++) angles.push(half + (back * i) / m);
  // Corners inside the cone.
  const eps = 0.0015;
  for (const r of near) {
    for (const c of [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x, y: r.y + r.h }, { x: r.x + r.w, y: r.y + r.h }]) {
      if (Math.hypot(c.x - o.x, c.y - o.y) > cfg.range) continue;
      const a = wrapAngle(Math.atan2(c.y - o.y, c.x - o.x) - facing);
      if (Math.abs(a) > half) continue;
      angles.push(Math.max(-half, a - eps), Math.min(half, a + eps));
    }
  }
  angles.sort((p, q) => {
    // Order going round from the left edge of the cone, through the cone, then round the back.
    const k = (a: number) => (a < -half ? a + Math.PI * 2 : a);
    return k(p) - k(q);
  });
  const pts: Vec2[] = [];
  for (const rel of angles) {
    const inside = Math.abs(wrapAngle(rel)) <= half + 1e-9;
    const reach = inside ? cfg.range : cfg.nearRadius;
    const a = facing + rel;
    const end = { x: o.x + Math.cos(a) * reach, y: o.y + Math.sin(a) * reach };
    const t = segmentWallsT(o, end, near) ?? 1;
    pts.push({ x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t });
  }
  return pts;
}

/**
 * The vision polygon pushed `pad` px further out along each ray, so the walls that stopped the
 * rays fall inside it. Used to show only the walls you can actually see.
 */
export function padPolygon(o: Vec2, pts: readonly Vec2[], pad: number): Vec2[] {
  return pts.map((p) => {
    const d = Math.hypot(p.x - o.x, p.y - o.y) || 1;
    return { x: p.x + ((p.x - o.x) / d) * pad, y: p.y + ((p.y - o.y) / d) * pad };
  });
}
