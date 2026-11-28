// A freed hostage following the player. No Phaser here.
import type { Vec2 } from './movement';

export interface EscortConfig {
  followDistance: number; // px, stops when this close to the leader
  speed: number; // px/s
  repathDistance: number; // px the leader must move before re-planning
  waypointReach: number; // px
}

export interface Escort {
  path: Vec2[];
  goal: Vec2 | null;
}

export const newEscort = (): Escort => ({ path: [], goal: null });

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Velocity for this frame. `findPath` excludes the start point and ends at the goal. */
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
  while (e.path.length && dist(pos, e.path[0]) <= cfg.waypointReach) e.path.shift();
  const next = e.path[0];
  if (!next) return { x: 0, y: 0 };
  const d = dist(pos, next);
  const s = cfg.speed * speedMul;
  return { x: ((next.x - pos.x) / d) * s, y: ((next.y - pos.y) / d) * s };
}
