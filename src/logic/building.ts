// Procedural buildings: a grid of cells is split into rooms, each filled from a prefab, and
// neighbouring rooms are joined with doors along a random spanning tree plus a few extra loops.
// No Phaser here.
//
// Random streams (see logic/seed.ts):
//   layout  <- base code only:          grid, rooms, prefabs, doors, start, exit
//   loot    <- base code only:          loot placement
//   guards  <- base code + difficulty:  guard count, posts, patrols
// so changing the difficulty or mission tag keeps the same building.
import type { LootData } from '../data/loot';
import type { PrefabData } from '../data/prefabs';
import type { GuardSpawn, LootSpawn, RoomData } from '../data/rooms';
import { Rng } from './rng';
import { deriveSeed, formatSeed, type SeedInfo } from './seed';

export interface BuildingParams {
  cellW: number;
  cellH: number;
  cols: readonly [number, number];
  rows: readonly [number, number];
  shapeWeights: Readonly<Record<string, number>>;
  extraDoorChance: number;
  lootChance: number;
  doorMargin: number;
}

export interface DifficultyParams {
  guardsPerRoom: number;
  patrolChance: number;
  minGuards: number;
}

type Tile = [number, number];

export interface PlacedRoom {
  id: number;
  cx: number; // cell position and size
  cy: number;
  w: number;
  h: number;
  prefab: string;
  floor: Tile[];
  guardSpots: Tile[];
  lootSpots: Tile[];
}

export interface Building {
  data: RoomData;
  cols: number; // cells
  rows: number;
  rooms: PlacedRoom[];
  links: [number, number][]; // room pairs joined by a door
  doors: Tile[];
  startRoom: number;
  exitRoom: number;
  start: Tile;
  exit: Tile;
}

/** Mirror a prefab's rows. */
export function transformPrefab(rows: readonly string[], flipX: boolean, flipY: boolean): string[] {
  const r = flipY ? [...rows].reverse() : [...rows];
  return flipX ? r.map((line) => [...line].reverse().join('')) : r;
}

export function generateBuilding(
  seed: SeedInfo,
  p: BuildingParams,
  diff: DifficultyParams,
  prefabs: readonly PrefabData[],
  lootTable: readonly LootData[],
): Building {
  const layout = new Rng(deriveSeed(seed.base, 'layout'));
  const cols = layout.int(p.cols[0], p.cols[1]);
  const rows = layout.int(p.rows[0], p.rows[1]);

  // ---- split the cell grid into rooms
  const shapes = Object.entries(p.shapeWeights)
    .map(([k, weight]) => {
      const [w, h] = k.split('x').map(Number);
      return { w, h, weight };
    })
    .filter((s) => s.weight > 0 && prefabs.some((pf) => pf.size[0] === s.w && pf.size[1] === s.h));
  if (!shapes.some((s) => s.w === 1 && s.h === 1)) throw new Error('need at least one 1x1 prefab');

  const owner: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(-1));
  const rooms: PlacedRoom[] = [];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (owner[cy][cx] !== -1) continue;
      const fits = shapes.filter((s) => {
        if (cx + s.w > cols || cy + s.h > rows) return false;
        for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) if (owner[cy + j][cx + i] !== -1) return false;
        return true;
      });
      const shape = layout.weighted(fits, (s) => s.weight);
      const prefab = layout.pick(prefabs.filter((pf) => pf.size[0] === shape.w && pf.size[1] === shape.h));
      const lines = transformPrefab(prefab.rows, layout.next() < 0.5, layout.next() < 0.5);
      const room: PlacedRoom = { id: rooms.length, cx, cy, w: shape.w, h: shape.h, prefab: prefab.id, floor: [], guardSpots: [], lootSpots: [] };
      const x0 = cx * p.cellW + 1;
      const y0 = cy * p.cellH + 1;
      lines.forEach((line, j) =>
        [...line].forEach((ch, i) => {
          if (ch === '#') return;
          const t: Tile = [x0 + i, y0 + j];
          room.floor.push(t);
          if (ch === 'g') room.guardSpots.push(t);
          if (ch === '$') room.lootSpots.push(t);
        }),
      );
      for (let j = 0; j < shape.h; j++) for (let i = 0; i < shape.w; i++) owner[cy + j][cx + i] = room.id;
      rooms.push(room);
    }
  }

  // ---- tiles
  const W = cols * p.cellW + 1;
  const H = rows * p.cellH + 1;
  const grid: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('#'));
  for (const r of rooms) for (const [x, y] of r.floor) grid[y][x] = '.';
  // Inside a multi-cell room the internal cell walls are floor too: the prefab covers them.

  // ---- where doors could go between each pair of touching rooms
  const candidates = new Map<string, Tile[]>();
  const addCandidate = (a: number, b: number, t: Tile) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key)!.push(t);
  };
  const isFloor = (x: number, y: number) => grid[y]?.[x] === '.';
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const a = owner[cy][cx];
      if (cx + 1 < cols && owner[cy][cx + 1] !== a) {
        const x = (cx + 1) * p.cellW;
        for (let y = cy * p.cellH + p.doorMargin; y <= (cy + 1) * p.cellH - p.doorMargin; y++) {
          if (isFloor(x - 1, y) && isFloor(x + 1, y)) addCandidate(a, owner[cy][cx + 1], [x, y]);
        }
      }
      if (cy + 1 < rows && owner[cy + 1][cx] !== a) {
        const y = (cy + 1) * p.cellH;
        for (let x = cx * p.cellW + p.doorMargin; x <= (cx + 1) * p.cellW - p.doorMargin; x++) {
          if (isFloor(x, y - 1) && isFloor(x, y + 1)) addCandidate(a, owner[cy + 1][cx], [x, y]);
        }
      }
    }
  }
  const pairs = [...candidates.keys()].map((k) => k.split(',').map(Number) as [number, number]);

  // ---- spanning tree (randomised Prim) so everything is connected, then a few loops
  const links: [number, number][] = [];
  const inTree = new Set([layout.int(0, rooms.length - 1)]);
  while (inTree.size < rooms.length) {
    const frontier = pairs.filter(([a, b]) => inTree.has(a) !== inTree.has(b));
    if (frontier.length === 0) throw new Error(`building ${formatSeed(seed)} cannot be connected`);
    const pick = layout.pick(frontier);
    links.push(pick);
    inTree.add(pick[0]).add(pick[1]);
  }
  for (const pr of pairs) {
    if (links.some(([a, b]) => a === pr[0] && b === pr[1])) continue;
    if (layout.next() < p.extraDoorChance) links.push(pr);
  }
  const doors: Tile[] = links.map(([a, b]) => layout.pick(candidates.get(`${a},${b}`)!));
  for (const [x, y] of doors) grid[y][x] = 'D';

  // ---- start on the outside of the building, extraction in the room furthest away
  const neighbours = (id: number) => links.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  const perimeter = rooms.filter((r) => r.cx === 0 || r.cy === 0 || r.cx + r.w === cols || r.cy + r.h === rows);
  const startRoom = layout.pick(perimeter).id;
  const depth = new Map([[startRoom, 0]]);
  const queue = [startRoom];
  while (queue.length) {
    const id = queue.shift()!;
    for (const n of neighbours(id)) if (!depth.has(n)) (depth.set(n, depth.get(id)! + 1), queue.push(n));
  }
  const maxDepth = Math.max(...depth.values());
  const exitRoom =
    rooms.length === 1 ? startRoom : layout.pick(rooms.filter((r) => depth.get(r.id) === maxDepth && r.id !== startRoom)).id;
  const plainFloor = (r: PlacedRoom) => r.floor.filter(([x, y]) => !r.guardSpots.some(([gx, gy]) => gx === x && gy === y));
  const start = layout.pick(plainFloor(rooms[startRoom]));
  const exit = layout.pick(plainFloor(rooms[exitRoom]).filter(([x, y]) => x !== start[0] || y !== start[1]));
  const key = ([x, y]: Tile) => `${x},${y}`;
  const taken = new Set([key(start), key(exit)]);

  // ---- loot
  const lootRng = new Rng(deriveSeed(seed.base, 'loot'));
  const loot: LootSpawn[] = [];
  for (const r of rooms) {
    if (r.id === startRoom || r.lootSpots.length === 0 || lootRng.next() >= p.lootChance) continue;
    const tile = lootRng.pick(r.lootSpots);
    if (taken.has(key(tile))) continue;
    taken.add(key(tile));
    loot.push({ tile, item: lootRng.weighted(lootTable, (l) => l.weight).id });
  }

  // ---- guards
  const gRng = new Rng(deriveSeed(seed.base, `guards-${seed.difficulty}`));
  const eligible = rooms.filter((r) => r.id !== startRoom);
  const nearDoor = ([x, y]: Tile) => doors.some(([dx, dy]) => Math.abs(dx - x) <= 1 && Math.abs(dy - y) <= 1);
  const count = Math.max(diff.minGuards, Math.round(eligible.length * diff.guardsPerRoom));
  const posts = [
    ...gRng.shuffle(eligible.flatMap((r) => r.guardSpots.map((t) => ({ t, room: r.id })))),
    ...gRng.shuffle(eligible.flatMap((r) => r.floor.filter((t) => !nearDoor(t)).map((t) => ({ t, room: r.id })))),
  ];
  const guards: GuardSpawn[] = [];
  for (const post of posts) {
    if (guards.length >= count) break;
    if (taken.has(key(post.t))) continue;
    taken.add(key(post.t));
    const guard: GuardSpawn = { tile: post.t, facing: gRng.pick([0, 90, 180, 270]) };
    const patrolTo = neighbours(post.room).filter((n) => n !== startRoom);
    if (patrolTo.length && gRng.next() < diff.patrolChance) {
      const dest = gRng.pick(plainFloor(rooms[gRng.pick(patrolTo)]).filter((t) => !nearDoor(t)));
      guard.route = [post.t, dest];
    }
    guards.push(guard);
  }

  grid[start[1]][start[0]] = 'P';
  grid[exit[1]][exit[0]] = 'X';
  return {
    data: { id: formatSeed(seed), rows: grid.map((r) => r.join('')), guards, loot },
    cols,
    rows,
    rooms,
    links,
    doors,
    startRoom,
    exitRoom,
    start,
    exit,
  };
}
