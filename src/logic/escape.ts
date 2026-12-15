// Running away: which way off the map, given who you are running from. No Phaser here.
//
// A guard who breaks in a firefight should not sprint past the man he is running from. We try the
// nearest exit in each of a few directions, path to each, and keep only routes that never bring
// him closer to the threat than he already is (or the safe radius, whichever is smaller). The
// shortest of those wins. If none qualifies he is cornered.
import type { Vec2 } from './movement';

export interface EscapeConfig {
  safeRadius: number; // px: a route may not come closer than this to the threat (or than he already is)
  slack: number; // px of tolerance on that
  directions: number; // how many sectors around him to take an exit candidate from
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Closest a polyline (from `start` through `path`) comes to `p`. */
export function closestApproach(start: Vec2, path: Vec2[], p: Vec2): number {
  let best = dist(start, p);
  let a = start;
  for (const b of path) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y));
    a = b;
  }
  return best;
}

function pathLength(start: Vec2, path: Vec2[]): number {
  let len = 0;
  let a = start;
  for (const b of path) {
    len += dist(a, b);
    a = b;
  }
  return len;
}

/** The nearest exit in each of `n` sectors around `from`. */
export function exitCandidates(from: Vec2, exits: Vec2[], n: number): Vec2[] {
  const best: (Vec2 | null)[] = new Array(n).fill(null);
  const bestD: number[] = new Array(n).fill(Infinity);
  for (const e of exits) {
    const a = Math.atan2(e.y - from.y, e.x - from.x);
    const s = Math.min(n - 1, Math.floor(((a + Math.PI) / (Math.PI * 2)) * n));
    const d = dist(from, e);
    if (d < bestD[s]) (bestD[s] = d), (best[s] = e);
  }
  return best.filter((e): e is Vec2 => !!e);
}

/**
 * Where to run. With no threat known: the exit with the shortest path. Otherwise the shortest path
 * that keeps clear of the threat; null if every way out goes past it (cornered), or none is reachable.
 */
export function chooseEscape(
  from: Vec2,
  threat: Vec2 | null,
  exits: Vec2[],
  findPath: (a: Vec2, b: Vec2) => Vec2[] | null,
  cfg: EscapeConfig,
): Vec2 | null {
  const need = threat ? Math.min(cfg.safeRadius, dist(from, threat)) - cfg.slack : -Infinity;
  let best: Vec2 | null = null;
  let bestLen = Infinity;
  for (const e of exitCandidates(from, exits, cfg.directions)) {
    const path = findPath(from, e);
    if (!path || path.length === 0) continue;
    if (threat && closestApproach(from, path, threat) < need) continue;
    const len = pathLength(from, path);
    if (len < bestLen) (bestLen = len), (best = e);
  }
  return best;
}
