// Walkable places between missions (the flat in survival mode, Redwell in extraction mode), as pure
// data: an ASCII layout becomes wall rectangles, a spawn point and stations you can walk up to and
// use. No Phaser here, so it can be tested without the canvas.
import type { Rect } from './room';
import type { Vec2 } from './movement';

/**
 * Layout characters:
 *   '#' wall (solid)        '.' indoor floor        ',' outdoor ground
 *   '~' solid scenery outside (rocks, fences)       '=' solid furniture inside
 *   'P' where you start (floor)
 *   any letter: a station's footprint (solid; you use it from next to it)
 */
export interface StationDef {
  /** Layout letter. */
  char: string;
  id: string;
  /** Shown over it and in the "E" prompt. */
  label: string;
  /** Prop colour (placeholder art). */
  color: number;
}

export interface Station {
  id: string;
  label: string;
  color: number;
  rect: Rect; // px
  centre: Vec2; // px
}

export interface PlaceMap {
  cols: number;
  rows: number;
  tile: number;
  /** Wall and scenery rectangles in px (merged along rows). */
  walls: Rect[];
  stations: Station[];
  spawn: Vec2;
  /** What each tile is (outside the layout counts as wall). */
  kind: (x: number, y: number) => TileKind;
}

export type TileKind = 'wall' | 'floor' | 'ground' | 'scenery' | 'furniture' | 'station';

/** Parse a layout. Every row must be the same length. Throws on a malformed layout. */
export function parsePlace(rows: readonly string[], defs: readonly StationDef[], tile: number): PlaceMap {
  const H = rows.length;
  const W = rows[0]?.length ?? 0;
  if (!H || !W) throw new Error('empty place layout');
  rows.forEach((r, i) => {
    if (r.length !== W) throw new Error(`place row ${i} is ${r.length} wide, expected ${W}`);
  });
  const byChar = new Map(defs.map((d) => [d.char, d]));
  const ch = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? rows[y][x] : '#');
  const kind = (x: number, y: number): TileKind => {
    const c = ch(x, y);
    if (c === '#') return 'wall';
    if (c === '~') return 'scenery';
    if (c === '=') return 'furniture';
    if (c === ',') return 'ground';
    if (c === '.' || c === 'P') return 'floor';
    if (byChar.has(c)) return 'station';
    throw new Error(`unknown place tile '${c}' at ${x},${y}`);
  };

  // Solid tiles, merged into horizontal runs so the physics has few bodies.
  const walls: Rect[] = [];
  for (let y = 0; y < H; y++) {
    let start = -1;
    for (let x = 0; x <= W; x++) {
      const k = x < W ? kind(x, y) : 'floor';
      const solid = k === 'wall' || k === 'scenery' || k === 'furniture';
      if (solid && start < 0) start = x;
      if (!solid && start >= 0) {
        walls.push({ x: start * tile, y: y * tile, w: (x - start) * tile, h: tile });
        start = -1;
      }
    }
  }

  // Stations: the bounding box of each letter (one footprint per letter).
  const stations: Station[] = [];
  for (const d of defs) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rows[y][x] === d.char) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    if (x1 < 0) continue; // not placed in this layout
    const rect = { x: x0 * tile, y: y0 * tile, w: (x1 - x0 + 1) * tile, h: (y1 - y0 + 1) * tile };
    stations.push({ id: d.id, label: d.label, color: d.color, rect, centre: { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 } });
  }

  let spawn: Vec2 | null = null;
  for (let y = 0; y < H && !spawn; y++) {
    const x = rows[y].indexOf('P');
    if (x >= 0) spawn = { x: (x + 0.5) * tile, y: (y + 0.5) * tile };
  }
  if (!spawn) throw new Error('place layout has no P (spawn)');
  return { cols: W, rows: H, tile, walls, stations, spawn, kind };
}

/** Distance from a point to the nearest edge of a rectangle (0 inside it). */
export function distToRect(p: Vec2, r: Rect): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

/** The station you can use from where you stand: the closest one within `reach` px of its edge. */
export function stationInReach(map: PlaceMap, pos: Vec2, reach: number, usable: (s: Station) => boolean = () => true): Station | null {
  let best: Station | null = null;
  let bestD = reach;
  for (const s of map.stations) {
    if (!usable(s)) continue;
    const d = distToRect(pos, s.rect);
    if (d <= bestD) (best = s), (bestD = d);
  }
  return best;
}
