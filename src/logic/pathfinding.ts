// Grid A* plus path smoothing. No Phaser here.
import { segmentWallsT } from './geometry';
import type { Vec2 } from './movement';
import type { Rect } from './room';

export interface Grid {
  cols: number;
  rows: number;
  isWall(col: number, row: number): boolean;
}

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
] as const;

/** A* over tiles, 8 directions, no cutting wall corners. Returns tile coords or null if unreachable. */
export function findTilePath(grid: Grid, from: [number, number], to: [number, number]): [number, number][] | null {
  const [sx, sy] = from;
  const [tx, ty] = to;
  const blocked = (x: number, y: number) => x < 0 || y < 0 || x >= grid.cols || y >= grid.rows || grid.isWall(x, y);
  if (blocked(sx, sy) || blocked(tx, ty)) return null;
  const key = (x: number, y: number) => y * grid.cols + x;
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - tx);
    const dy = Math.abs(y - ty);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const g = new Map<number, number>([[key(sx, sy), 0]]);
  const came = new Map<number, number>();
  const closed = new Set<number>();
  // Binary heap of [f, x, y].
  const heap: [number, number, number][] = [[h(sx, sy), sx, sy]];
  const push = (n: [number, number, number]) => {
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  while (heap.length) {
    const [, x, y] = pop();
    const k = key(x, y);
    if (closed.has(k)) continue;
    if (x === tx && y === ty) {
      const out: [number, number][] = [[x, y]];
      let c = k;
      while (came.has(c)) {
        c = came.get(c)!;
        out.push([c % grid.cols, Math.floor(c / grid.cols)]);
      }
      return out.reverse();
    }
    closed.add(k);
    for (const [dx, dy, cost] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (blocked(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (blocked(x + dx, y) || blocked(x, y + dy))) continue;
      const nk = key(nx, ny);
      const ng = g.get(k)! + cost;
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        came.set(nk, k);
        push([ng + h(nx, ny), nx, ny]);
      }
    }
  }
  return null;
}

/** True if a body of `radius` can slide straight from a to b without touching a wall. */
export function clearPath(a: Vec2, b: Vec2, walls: readonly Rect[], radius: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return true;
  const nx = (-dy / len) * radius;
  const ny = (dx / len) * radius;
  for (const s of [0, 1, -1]) {
    const o = { x: nx * s, y: ny * s };
    if (segmentWallsT({ x: a.x + o.x, y: a.y + o.y }, { x: b.x + o.x, y: b.y + o.y }, walls) !== null) return false;
  }
  return true;
}

/** Drop waypoints that can be skipped in a straight line (string pulling). */
export function smoothPath(points: Vec2[], walls: readonly Rect[], radius: number): Vec2[] {
  if (points.length <= 2) return points;
  const out = [points[0]];
  let i = 0;
  while (i < points.length - 1) {
    let j = points.length - 1;
    while (j > i + 1 && !clearPath(points[i], points[j], walls, radius)) j--;
    out.push(points[j]);
    i = j;
  }
  return out;
}

/**
 * World-space path from `from` to `to`, smoothed, excluding the start point.
 * The last point is `to` itself. Null if unreachable.
 */
export function findPath(
  grid: Grid,
  walls: readonly Rect[],
  tileSize: number,
  from: Vec2,
  to: Vec2,
  clearance: number,
): Vec2[] | null {
  const t = (p: Vec2): [number, number] => [Math.floor(p.x / tileSize), Math.floor(p.y / tileSize)];
  const tiles = findTilePath(grid, t(from), t(to));
  if (!tiles) return null;
  const pts: Vec2[] = tiles.map(([x, y]) => ({ x: (x + 0.5) * tileSize, y: (y + 0.5) * tileSize }));
  pts[0] = { ...from };
  pts[pts.length - 1] = { ...to };
  return smoothPath(pts, walls, clearance).slice(1);
}
