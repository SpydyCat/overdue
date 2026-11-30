// Finding cover for guards that fight from it. No Phaser here.
//
// A cover spot is a floor tile the threat cannot see, with a floor tile close by that it can see:
// the guard hides on the first and leans out to the second to shoot. Spots nearer the guard win,
// and spots that mean running toward the threat cost extra.
import type { CoverSpot } from './ai';
import type { Vec2 } from './movement';

export interface CoverMap {
  tileSize: number;
  isFloor(col: number, row: number): boolean;
  los(a: Vec2, b: Vec2): boolean;
  /** Can a guard walk from `a` to `b`? Checked only for the best few candidates. */
  reachable(a: Vec2, b: Vec2): boolean;
}

const PEEK_OFFSETS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [2, 0], [-2, 0], [0, 2], [0, -2],
];

export function findCover(from: Vec2, threat: Vec2, radius: number, map: CoverMap, tries = 4): CoverSpot | null {
  const ts = map.tileSize;
  const centre = (c: number, r: number): Vec2 => ({ x: (c + 0.5) * ts, y: (r + 0.5) * ts });
  const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
  const fc = Math.floor(from.x / ts);
  const fr = Math.floor(from.y / ts);
  const reach = Math.ceil(radius / ts);
  const threatDist = dist(from, threat);
  const options: { spot: CoverSpot; score: number }[] = [];
  for (let r = fr - reach; r <= fr + reach; r++) {
    for (let c = fc - reach; c <= fc + reach; c++) {
      if (!map.isFloor(c, r)) continue;
      // Keep off walls so the guard can stand there (pathfinding needs clearance).
      if (!map.isFloor(c + 1, r) || !map.isFloor(c - 1, r) || !map.isFloor(c, r + 1) || !map.isFloor(c, r - 1)) continue;
      const p = centre(c, r);
      const d = dist(from, p);
      if (d > radius) continue;
      if (dist(p, threat) < 2 * ts) continue; // not right next to them
      if (map.los(p, threat)) continue; // they can see it: not cover
      let peek: Vec2 | null = null;
      for (const [dx, dy] of PEEK_OFFSETS) {
        if (!map.isFloor(c + dx, r + dy)) continue;
        if (Math.abs(dx) === 2 && !map.isFloor(c + dx / 2, r)) continue;
        if (Math.abs(dy) === 2 && !map.isFloor(c, r + dy / 2)) continue;
        const q = centre(c + dx, r + dy);
        if (map.los(q, threat)) {
          peek = q;
          break;
        }
      }
      if (!peek) continue;
      const closer = Math.max(0, threatDist - dist(p, threat));
      options.push({ spot: { cover: p, peek }, score: d + closer * 1.5 });
    }
  }
  options.sort((a, b) => a.score - b.score);
  for (const o of options.slice(0, tries)) if (map.reachable(from, o.spot.cover)) return o.spot;
  return null;
}
