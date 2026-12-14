// Turns ASCII room data into wall rectangles, doors, spawn and exit points. No Phaser here.
import type { RoomData } from '../data/rooms';
import type { Vec2 } from './movement';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Door {
  col: number;
  row: number;
  centre: Vec2;
  rect: Rect; // the whole tile, which blocks movement, sight and bullets while closed
  /** True when the door sits in a vertical wall line (you walk through it left-right). */
  inVerticalWall: boolean;
  /** Locked (pick it, kick it or blow it), or a security door (the keycard or a door charge). */
  lock?: 'locked' | 'security';
}

export interface Room {
  id: string;
  cols: number;
  rows: number;
  widthPx: number;
  heightPx: number;
  walls: Rect[]; // in pixels: block movement, sight and shots
  /** Glass, fences and water (hand-built maps): block movement but not sight or shots. */
  glass: Rect[];
  /** Everything that blocks movement: walls and glass, for physics and paths. */
  solid: Rect[];
  doors: Door[];
  spawn: Vec2; // pixel centre of spawn tile
  exit: Rect | null; // extraction tile
  guards: { pos: Vec2; facing: number; route: Vec2[]; tier?: string; role?: string; keycard?: boolean; asleep?: boolean; passive?: boolean }[]; // pixels and radians
  objective: Vec2 | null;
  civilians: Vec2[];
  /** Security cameras, pushed against the walls of their corner (pixels and radians). */
  cameras: { pos: Vec2; facing: number }[];
  console: Vec2 | null;
  /** Points on the edge of the map, where anyone fleeing leaves. */
  exits: Vec2[];
  /** Outdoor cover tiles, which block like walls but are drawn differently. */
  cover: Rect[];
  /** Blocks movement (walls, furniture, cover, glass, water). */
  isWall(col: number, row: number): boolean;
  isOutdoors(col: number, row: number): boolean;
}

const OUTDOOR_CHARS = new Set([',', '%', 'P', 'X', '_', '~', ':']);
const WALL_CHARS = new Set(['#', '%', '=']);
const GLASS_CHARS = new Set([':', ';', '~']);

/**
 * Legend: # wall, = furniture, % outdoor cover (all block like a wall), ',' outdoor ground, _
 * paving, ~ water, : and ; glass or fence (block movement only), D door, P player spawn and X
 * extraction (both outdoors), anything else indoor floor.
 */
export function parseRoom(data: RoomData, tileSize: number): Room {
  const rows = data.rows.length;
  const cols = data.rows[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new Error(`room ${data.id} is empty`);
  data.rows.forEach((r, i) => {
    if (r.length !== cols) throw new Error(`room ${data.id} row ${i} has width ${r.length}, expected ${cols}`);
  });

  const grid = data.rows.map((r) => [...r].map((c) => WALL_CHARS.has(c)));
  const glassGrid = data.rows.map((r) => [...r].map((c) => GLASS_CHARS.has(c)));
  const solidGrid = grid.map((r, y) => r.map((w, x) => w || glassGrid[y][x]));
  const isWall = (c: number, r: number) => r < 0 || r >= rows || c < 0 || c >= cols || solidGrid[r][c];
  // A door sits in a wall line when the tiles either side block (glass counts: a cell door).
  const isOutdoors = (c: number, r: number) => OUTDOOR_CHARS.has(data.rows[r]?.[c] ?? '');
  const cover: Rect[] = [];
  const tileCentre = (c: number, r: number): Vec2 => ({ x: (c + 0.5) * tileSize, y: (r + 0.5) * tileSize });

  let spawn: Vec2 | null = null;
  let exit: Rect | null = null;
  const doors: Door[] = [];
  const locks = new Map((data.locks ?? []).map((l) => [`${l.tile[0]},${l.tile[1]}`, l.security ? ('security' as const) : ('locked' as const)]));
  data.rows.forEach((line, row) =>
    [...line].forEach((ch, col) => {
      if (ch === 'P') spawn = tileCentre(col, row);
      if (ch === 'X') exit = { x: col * tileSize, y: row * tileSize, w: tileSize, h: tileSize };
      if (ch === '%') cover.push({ x: col * tileSize, y: row * tileSize, w: tileSize, h: tileSize });
      if (ch === 'D') {
        doors.push({
          col,
          row,
          centre: tileCentre(col, row),
          rect: { x: col * tileSize, y: row * tileSize, w: tileSize, h: tileSize },
          inVerticalWall: isWall(col, row - 1) && isWall(col, row + 1),
          ...(locks.has(`${col},${row}`) ? { lock: locks.get(`${col},${row}`) } : {}),
        });
      }
    }),
  );
  if (!spawn) throw new Error(`room ${data.id} has no spawn (P)`);

  const floor = ([c, r]: [number, number], what: string): Vec2 => {
    if (isWall(c, r)) throw new Error(`room ${data.id}: ${what} tile ${c},${r} is not floor`);
    return tileCentre(c, r);
  };
  const guards = data.guards.map((g) => ({
    pos: floor(g.tile, 'guard'),
    facing: (g.facing * Math.PI) / 180,
    route: (g.route ?? []).map((t) => floor(t, 'route')),
    ...(g.tier ? { tier: g.tier } : {}),
    ...(g.role ? { role: g.role } : {}),
    ...(g.keycard ? { keycard: true } : {}),
    ...(g.asleep ? { asleep: true } : {}),
    ...(g.passive ? { passive: true } : {}),
  }));
  const objective = data.objective ? floor(data.objective, 'objective') : null;
  const civilians = (data.civilians ?? []).map((t) => floor(t, 'civilian'));
  const cameras = (data.cameras ?? []).map(({ tile: [c, r], facing }) => {
    const p = floor([c, r], 'camera');
    const push = tileSize * 0.38;
    return {
      pos: { x: p.x + (isWall(c - 1, r) ? -push : isWall(c + 1, r) ? push : 0), y: p.y + (isWall(c, r - 1) ? -push : isWall(c, r + 1) ? push : 0) },
      facing: (facing * Math.PI) / 180,
    };
  });
  const consoleAt = data.console ? floor(data.console, 'console') : null;
  const exits: Vec2[] = [];
  for (let c = 0; c < cols; c++) for (const r of [0, rows - 1]) if (!isWall(c, r)) exits.push(tileCentre(c, r));
  for (let r = 1; r < rows - 1; r++) for (const c of [0, cols - 1]) if (!isWall(c, r)) exits.push(tileCentre(c, r));

  const px = (r: Rect): Rect => ({ x: r.x * tileSize, y: r.y * tileSize, w: r.w * tileSize, h: r.h * tileSize });
  const walls = mergeWalls(grid).map(px);
  const glass = mergeWalls(glassGrid).map(px);
  return {
    id: data.id,
    cols,
    rows,
    widthPx: cols * tileSize,
    heightPx: rows * tileSize,
    walls,
    glass,
    solid: glass.length ? [...walls, ...glass] : walls,
    doors,
    spawn,
    exit,
    guards,
    objective,
    civilians,
    cameras,
    console: consoleAt,
    exits,
    cover,
    isWall,
    isOutdoors,
  };
}

/**
 * Greedy merge of wall tiles into as few rectangles as possible
 * (fewer physics bodies, and no seams to snag on).
 */
export function mergeWalls(grid: boolean[][]): Rect[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const used = grid.map((r) => r.map(() => false));
  const rects: Rect[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!grid[y][x] || used[y][x]) continue;
      let w = 1;
      while (x + w < cols && grid[y][x + w] && !used[y][x + w]) w++;
      let h = 1;
      outer: while (y + h < rows) {
        for (let i = 0; i < w; i++) if (!grid[y + h][x + i] || used[y + h][x + i]) break outer;
        h++;
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used[y + j][x + i] = true;
      rects.push({ x, y, w, h });
    }
  }
  return rects;
}
