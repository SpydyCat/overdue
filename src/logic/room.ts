// Turns ASCII room data into wall rectangles and spawn points. No Phaser here.
import type { RoomData } from '../data/rooms';
import type { Vec2 } from './movement';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Room {
  cols: number;
  rows: number;
  widthPx: number;
  heightPx: number;
  walls: Rect[]; // in pixels
  spawn: { x: number; y: number }; // pixel centre of spawn tile
  guards: { pos: Vec2; facing: number; route: Vec2[] }[]; // pixels and radians
  isWall(col: number, row: number): boolean;
}

export function parseRoom(data: RoomData, tileSize: number): Room {
  const rows = data.rows.length;
  const cols = data.rows[0]?.length ?? 0;
  if (rows === 0 || cols === 0) throw new Error(`room ${data.id} is empty`);
  data.rows.forEach((r, i) => {
    if (r.length !== cols) throw new Error(`room ${data.id} row ${i} has width ${r.length}, expected ${cols}`);
  });

  const grid = data.rows.map((r) => [...r].map((c) => c === '#'));
  const isWall = (c: number, r: number) => r < 0 || r >= rows || c < 0 || c >= cols || grid[r][c];

  let spawn: { x: number; y: number } | null = null;
  data.rows.forEach((r, row) => {
    const col = r.indexOf('P');
    if (col >= 0) spawn = { x: (col + 0.5) * tileSize, y: (row + 0.5) * tileSize };
  });
  if (!spawn) throw new Error(`room ${data.id} has no spawn (P)`);

  const centre = ([c, r]: [number, number]): Vec2 => {
    if (isWall(c, r)) throw new Error(`room ${data.id}: guard tile ${c},${r} is not floor`);
    return { x: (c + 0.5) * tileSize, y: (r + 0.5) * tileSize };
  };
  const guards = data.guards.map((g) => ({
    pos: centre(g.tile),
    facing: (g.facing * Math.PI) / 180,
    route: (g.route ?? []).map(centre),
  }));

  return {
    cols,
    rows,
    widthPx: cols * tileSize,
    heightPx: rows * tileSize,
    walls: mergeWalls(grid).map((r) => ({
      x: r.x * tileSize,
      y: r.y * tileSize,
      w: r.w * tileSize,
      h: r.h * tileSize,
    })),
    spawn,
    guards,
    isWall,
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
