// A freed hostage: following the player until they see the extraction, then running for it. No Phaser here.
import type { Vec2 } from './movement';
import type { Rect } from './room';

export interface EscortConfig {
  followDistance: number; // px, stops when this close to the leader
  speed: number; // px/s
  repathDistance: number; // px the leader must move before re-planning
  waypointReach: number; // px
}

export interface Escort {
  path: Vec2[];
  goal: Vec2 | null;
  running: boolean; // has seen the extraction and is running for it, no longer following anyone
}

export const newEscort = (): Escort => ({ path: [], goal: null, running: false });

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export const inRect = (p: Vec2, r: Rect): boolean => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/** Velocity towards the first waypoint not yet reached, or zero at the end of the path. */
function steer(e: Escort, pos: Vec2, reach: number, speed: number): Vec2 {
  while (e.path.length && dist(pos, e.path[0]) <= reach) e.path.shift();
  const next = e.path[0];
  if (!next) return { x: 0, y: 0 };
  const d = dist(pos, next);
  return { x: ((next.x - pos.x) / d) * speed, y: ((next.y - pos.y) / d) * speed };
}

/** Following: velocity for this frame. `findPath` excludes the start point and ends at the goal. */
export function updateEscort(
  e: Escort,
  pos: Vec2,
  leader: Vec2,
  findPath: (from: Vec2, to: Vec2) => Vec2[] | null,
  cfg: EscortConfig,
  speedMul = 1,
): Vec2 {
  if (dist(pos, leader) <= cfg.followDistance) {
    e.path = [];
    e.goal = null;
    return { x: 0, y: 0 };
  }
  if (!e.goal || dist(e.goal, leader) > cfg.repathDistance || e.path.length === 0) {
    e.path = findPath(pos, leader) ?? [];
    e.goal = { ...leader };
  }
  return steer(e, pos, cfg.waypointReach, cfg.speed * speedMul);
}

/**
 * Whether someone at `pos` can see the rect: its centre, or a point just inside one of its corners,
 * within `range` px and with a clear line to it.
 */
export function seesRect(pos: Vec2, r: Rect, range: number, los: (a: Vec2, b: Vec2) => boolean): boolean {
  const i = Math.min(r.w, r.h) / 4;
  const points = [
    { x: r.x + r.w / 2, y: r.y + r.h / 2 },
    { x: r.x + i, y: r.y + i },
    { x: r.x + r.w - i, y: r.y + i },
    { x: r.x + i, y: r.y + r.h - i },
    { x: r.x + r.w - i, y: r.y + r.h - i },
  ];
  return points.some((p) => dist(pos, p) <= range && los(pos, p));
}

/** From now on they run for the extraction instead of following. */
export function startRun(e: Escort): void {
  e.running = true;
  e.path = [];
  e.goal = null;
}

/** Running for the extraction: velocity along a path to its centre, zero once inside it. */
export function updateRun(
  e: Escort,
  pos: Vec2,
  exit: Rect,
  findPath: (from: Vec2, to: Vec2) => Vec2[] | null,
  cfg: { runSpeed: number; waypointReach: number },
  speedMul = 1,
): Vec2 {
  if (inRect(pos, exit)) {
    e.path = [];
    return { x: 0, y: 0 };
  }
  if (!e.goal || e.path.length === 0) {
    e.goal = { x: exit.x + exit.w / 2, y: exit.y + exit.h / 2 };
    e.path = findPath(pos, e.goal) ?? [];
  }
  return steer(e, pos, cfg.waypointReach, cfg.runSpeed * speedMul);
}
