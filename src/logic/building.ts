// Procedural buildings: a grid of cells is split into rooms, each filled from a prefab, and
// neighbouring rooms are joined with doors along a random spanning tree plus a few extra loops.
// The building stands in an outdoor yard where the player starts. The objective goes in a room
// at one end of the building and the entrances go in outside rooms at the other end, so getting
// to the objective means crossing the building. No Phaser here.
//
// Random streams (see logic/seed.ts):
//   layout  <- base code only:          rooms, doors, objective spot, entrances, yard, spawn, exit
//   guards  <- base code + difficulty:  guard count, posts, patrols
//   tiers   <- base code + difficulty:  who each guard is (tweaker, grunt, ...)
//   civilians <- base code only:        whether there are any, and where
// so changing the difficulty or mission tag keeps the same building.
import type { BuildingTypeData } from '../data/buildingTypes';
import type { PrefabData } from '../data/prefabs';
import type { GuardSpawn, RoomData } from '../data/rooms';
import { TIER_ORDER, type EnemyTierId } from '../data/enemyTiers';
import { pickTier } from './enemyTier';
import { Rng } from './rng';
import { deriveSeed, formatSeed, type SeedInfo } from './seed';

export interface BuildingParams {
  cellW: number;
  cellH: number;
  cols: readonly [number, number];
  rows: readonly [number, number];
  shapeWeights: Readonly<Record<string, number>>;
  extraDoorChance: number;
  doorMargin: number;
  outdoorMargin: number;
  entrances: readonly [number, number];
  entranceMinDepth: number;
  outdoorCover: readonly [number, number];
  coverClearance: number;
  /** Size labels by cell count: up to `small` cells is Small, up to `medium` Medium, else Large. */
  sizes?: { small: number; medium: number };
  /** Chance each room gets a closet to stash a body in (0 or unset: none). */
  hideSpotChance?: number;
}

export type BuildingSize = 'Small' | 'Medium' | 'Large';

export function buildingSize(cells: number, sizes = { small: 6, medium: 12 }): BuildingSize {
  return cells <= sizes.small ? 'Small' : cells <= sizes.medium ? 'Medium' : 'Large';
}

export interface DifficultyParams {
  guardsPerRoom: number;
  patrolChance: number;
  minGuards: number;
  maxGuards?: number;
  tiers?: Readonly<Record<string, number>>; // enemy tier weights (data/enemyTiers.ts)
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
  objectiveSpots: Tile[];
}

export interface Building {
  data: RoomData;
  cols: number; // cells
  rows: number;
  rooms: PlacedRoom[];
  links: [number, number][]; // room pairs joined by an inside door
  doors: Tile[]; // inside doors
  entrances: { tile: Tile; room: number }[]; // doors from the yard into the building
  objectiveRoom: number;
  type: string;
  typeName: string;
  size: BuildingSize;
  objective: Tile;
  /** Closets where a body can be stashed out of sight (floor tiles against a wall). */
  hideSpots: Tile[];
  /** Rooms walked from the objective room to each room, through inside doors. */
  depth: Map<number, number>;
  spawn: Tile;
  exit: Tile;
}

/** Mirror a prefab's rows. */
export function transformPrefab(rows: readonly string[], flipX: boolean, flipY: boolean): string[] {
  const r = flipY ? [...rows].reverse() : [...rows];
  return flipX ? r.map((line) => [...line].reverse().join('')) : r;
}

const key = ([x, y]: Tile) => `${x},${y}`;

export interface GenerateOptions {
  civ?: { chance: number; count: readonly [number, number] };
  types?: readonly BuildingTypeData[]; // building types to pick from (by the seed code)
  extraGuards?: { mul: number; add: number }; // the XGRD contract modifier
  /** Co-op: more guards (guard count multiplier) and a chance each guard is one tier tougher. */
  coop?: { guardMul: number; tierUp: number };
}

export function generateBuilding(
  seed: SeedInfo,
  base: BuildingParams,
  diff: DifficultyParams,
  allPrefabs: readonly PrefabData[],
  opts: GenerateOptions = {},
): Building {
  const layout = new Rng(deriveSeed(seed.base, 'layout'));
  // The building type comes first from the layout stream, so it is part of the code's building.
  const type = opts.types?.length ? layout.weighted(opts.types, (t) => t.weight) : null;
  const p: BuildingParams = {
    ...base,
    ...(type?.cols ? { cols: type.cols } : {}),
    ...(type?.rows ? { rows: type.rows } : {}),
    ...(type?.shapeWeights ? { shapeWeights: type.shapeWeights } : {}),
    ...(type?.extraDoorChance !== undefined ? { extraDoorChance: type.extraDoorChance } : {}),
  };
  const uses = type ? [type.id, ...(type.prefabTypes ?? [])] : [];
  const prefabs = type ? allPrefabs.filter((pf) => pf.types.some((t) => uses.includes(t))) : allPrefabs;
  const civ = { chance: type?.civilianChance ?? opts.civ?.chance ?? 0, count: opts.civ?.count ?? ([0, 0] as const) };
  const cols = layout.int(p.cols[0], p.cols[1]);
  const rows = layout.int(p.rows[0], p.rows[1]);
  const M = p.outdoorMargin;
  const BW = cols * p.cellW + 1; // building size in tiles
  const BH = rows * p.cellH + 1;
  const W = BW + 2 * M;
  const H = BH + 2 * M;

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
      const room: PlacedRoom = {
        id: rooms.length,
        cx,
        cy,
        w: shape.w,
        h: shape.h,
        prefab: prefab.id,
        floor: [],
        guardSpots: [],
        objectiveSpots: [],
      };
      const x0 = M + cx * p.cellW + 1;
      const y0 = M + cy * p.cellH + 1;
      lines.forEach((line, j) =>
        [...line].forEach((ch, i) => {
          if (ch === '#') return;
          const t: Tile = [x0 + i, y0 + j];
          room.floor.push(t);
          if (ch === 'g') room.guardSpots.push(t);
          if (ch === 'o') room.objectiveSpots.push(t);
        }),
      );
      for (let j = 0; j < shape.h; j++) for (let i = 0; i < shape.w; i++) owner[cy + j][cx + i] = room.id;
      rooms.push(room);
    }
  }

  // ---- tiles: yard all round, solid building, rooms carved out
  const grid: string[][] = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => (x >= M && x < M + BW && y >= M && y < M + BH ? '#' : ',')),
  );
  for (const r of rooms) for (const [x, y] of r.floor) grid[y][x] = '.';
  const isFloor = (x: number, y: number) => grid[y]?.[x] === '.';

  // ---- where inside doors could go between each pair of touching rooms
  const candidates = new Map<string, Tile[]>();
  const addCandidate = (a: number, b: number, t: Tile) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    if (!candidates.has(k)) candidates.set(k, []);
    candidates.get(k)!.push(t);
  };
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const a = owner[cy][cx];
      if (cx + 1 < cols && owner[cy][cx + 1] !== a) {
        const x = M + (cx + 1) * p.cellW;
        for (let y = M + cy * p.cellH + p.doorMargin; y <= M + (cy + 1) * p.cellH - p.doorMargin; y++) {
          if (isFloor(x - 1, y) && isFloor(x + 1, y)) addCandidate(a, owner[cy][cx + 1], [x, y]);
        }
      }
      if (cy + 1 < rows && owner[cy + 1][cx] !== a) {
        const y = M + (cy + 1) * p.cellH;
        for (let x = M + cx * p.cellW + p.doorMargin; x <= M + (cx + 1) * p.cellW - p.doorMargin; x++) {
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

  const neighbours = (id: number) => links.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
  const bfs = (from: number) => {
    const depth = new Map([[from, 0]]);
    const queue = [from];
    while (queue.length) {
      const id = queue.shift()!;
      for (const n of neighbours(id)) if (!depth.has(n)) (depth.set(n, depth.get(id)! + 1), queue.push(n));
    }
    return depth;
  };

  // ---- objective at one end of the building: the room furthest from a random outside room
  const perimeter = rooms.filter((r) => r.cx === 0 || r.cy === 0 || r.cx + r.w === cols || r.cy + r.h === rows);
  const fromSide = bfs(layout.pick(perimeter).id);
  const far = Math.max(...fromSide.values());
  const objectiveRoom = layout.pick(rooms.filter((r) => fromSide.get(r.id) === far)).id;
  const objRoom = rooms[objectiveRoom];
  const objective = layout.pick(objRoom.objectiveSpots.length ? objRoom.objectiveSpots : objRoom.floor);

  // ---- entrances in outside rooms at the other end
  const depth = bfs(objectiveRoom);
  const maxDepth = Math.max(...depth.values());
  const minDepth = Math.ceil(p.entranceMinDepth * maxDepth);
  /** Spots on a room's outside walls where a door would join floor to yard, with its outward direction. */
  const outsideWallSpots = (r: PlacedRoom) => {
    const spots: { tile: Tile; out: Tile }[] = [];
    for (let j = 0; j < r.h; j++) {
      for (let i = 0; i < r.w; i++) {
        const cx = r.cx + i;
        const cy = r.cy + j;
        const xs = (from: number) => Array.from({ length: p.cellW - 2 * p.doorMargin + 1 }, (_, k) => from + p.doorMargin + k);
        const ys = (from: number) => Array.from({ length: p.cellH - 2 * p.doorMargin + 1 }, (_, k) => from + p.doorMargin + k);
        if (cy === 0) for (const x of xs(M + cx * p.cellW)) spots.push({ tile: [x, M], out: [0, -1] });
        if (cy === rows - 1) for (const x of xs(M + cx * p.cellW)) spots.push({ tile: [x, M + BH - 1], out: [0, 1] });
        if (cx === 0) for (const y of ys(M + cy * p.cellH)) spots.push({ tile: [M, y], out: [-1, 0] });
        if (cx === cols - 1) for (const y of ys(M + cy * p.cellH)) spots.push({ tile: [M + BW - 1, y], out: [1, 0] });
      }
    }
    return spots.filter(({ tile: [x, y], out: [ox, oy] }) => isFloor(x - ox, y - oy) && grid[y + oy]?.[x + ox] === ',');
  };
  const entranceRooms = layout
    .shuffle(perimeter.filter((r) => r.id !== objectiveRoom && depth.get(r.id)! >= minDepth))
    .filter((r) => outsideWallSpots(r).length > 0)
    .slice(0, layout.int(p.entrances[0], p.entrances[1]));
  if (entranceRooms.length === 0) entranceRooms.push(...perimeter.filter((r) => outsideWallSpots(r).length > 0).slice(0, 1));
  const entrances = entranceRooms.map((r) => {
    const spot = layout.pick(outsideWallSpots(r));
    grid[spot.tile[1]][spot.tile[0]] = 'D';
    return { tile: spot.tile, room: r.id, out: spot.out };
  });

  // ---- spawn out in the yard in front of the first entrance, extraction beside it
  const first = entrances[0];
  const [ox, oy] = first.out;
  const back = M - 2;
  const spawn: Tile = [first.tile[0] + ox * back, first.tile[1] + oy * back];
  const exit: Tile = [spawn[0] + (oy !== 0 ? 2 : 0), spawn[1] + (ox !== 0 ? 2 : 0)];

  // ---- outdoor cover, kept away from the building walls so there is always a way round
  const fromBuilding = ([x, y]: Tile) =>
    Math.max(M - x, x - (M + BW - 1), M - y, y - (M + BH - 1), 0);
  const nearMarker = ([x, y]: Tile) => [spawn, exit].some(([mx, my]) => Math.abs(mx - x) <= 1 && Math.abs(my - y) <= 1);
  /** True if every yard tile can still be reached from the spawn (cover can wall off corners). */
  const yardConnected = () => {
    const seen = new Uint8Array(W * H);
    const stack = [spawn[1] * W + spawn[0]]; // the spawn is still plain ',' at this point
    seen[stack[0]] = 1;
    let reached = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % W;
      const y = (i - x) / W;
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (n < 0 || seen[n] || grid[(n - (n % W)) / W][n % W] !== ',') continue;
        seen[n] = 1;
        reached++;
        stack.push(n);
      }
    }
    let total = 0;
    for (const row of grid) for (const c of row) if (c === ',') total++;
    return reached === total;
  };
  const coverCount = layout.int(p.outdoorCover[0], p.outdoorCover[1]);
  for (let placed = 0, tries = 0; placed < coverCount && tries < coverCount * 20; tries++) {
    const [w, h] = layout.pick([[1, 1], [2, 1], [1, 2], [2, 2]] as const);
    const x = layout.int(0, W - w);
    const y = layout.int(0, H - h);
    const tiles: Tile[] = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) tiles.push([x + i, y + j]);
    if (tiles.some((t) => grid[t[1]][t[0]] !== ',' || fromBuilding(t) <= p.coverClearance || nearMarker(t))) continue;
    for (const [tx, ty] of tiles) grid[ty][tx] = '%';
    if (!yardConnected()) {
      for (const [tx, ty] of tiles) grid[ty][tx] = ',';
      continue;
    }
    placed++;
  }

  const allDoors = [...doors, ...entrances.map((e) => e.tile)];
  const nearDoor = ([x, y]: Tile) => allDoors.some(([dx, dy]) => Math.abs(dx - x) <= 1 && Math.abs(dy - y) <= 1);
  const taken = new Set([key(objective)]);
  // ---- civilians (before guards, so they depend on the seed code only, not the difficulty)
  const cRng = new Rng(deriveSeed(seed.base, 'civilians'));
  const civilians: Tile[] = [];
  if (cRng.next() < civ.chance) {
    const n = cRng.int(civ.count[0], civ.count[1]);
    for (const t of cRng.shuffle(rooms.flatMap((r) => r.floor.filter((f) => !nearDoor(f))))) {
      if (civilians.length >= n) break;
      if (taken.has(key(t))) continue;
      taken.add(key(t));
      civilians.push(t);
    }
  }

  // ---- closets to stash bodies in: their own stream from the code, so they belong to the building
  const hRng = new Rng(deriveSeed(seed.base, 'hide'));
  const hideSpots: Tile[] = [];
  const againstWall = ([x, y]: Tile) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx] === '#');
  for (const r of rooms) {
    if (hRng.next() >= (p.hideSpotChance ?? 0)) continue;
    const options = r.floor.filter((t) => againstWall(t) && !nearDoor(t) && !taken.has(key(t)));
    if (!options.length) continue;
    const t = hRng.pick(options);
    hideSpots.push(t);
  }

  // ---- guards: one always watches the objective, the rest spread over the building
  const xg = seed.params.includes('XGRD') && opts.extraGuards ? opts.extraGuards : null;
  const gRng = new Rng(deriveSeed(seed.base, `guards-${seed.difficulty}${xg ? '-XGRD' : ''}`));
  const capped = Math.min(diff.maxGuards ?? Infinity, Math.max(diff.minGuards, Math.round(rooms.length * diff.guardsPerRoom)));
  const count = Math.round(capped * (xg?.mul ?? 1) * (opts.coop?.guardMul ?? 1)) + (xg?.add ?? 0);
  const postsIn = (rs: PlacedRoom[]) => [
    ...gRng.shuffle(rs.flatMap((r) => r.guardSpots.map((t) => ({ t, room: r.id })))),
    ...gRng.shuffle(rs.flatMap((r) => r.floor.filter((t) => !nearDoor(t)).map((t) => ({ t, room: r.id })))),
  ];
  const posts = [...postsIn([objRoom]).filter((p) => !taken.has(key(p.t))).slice(0, 1), ...postsIn(rooms)];
  const plainFloor = (r: PlacedRoom) =>
    r.floor.filter((t) => !nearDoor(t) && !r.guardSpots.some((g) => g[0] === t[0] && g[1] === t[1]));
  const guards: GuardSpawn[] = [];
  for (const post of posts) {
    if (guards.length >= count) break;
    if (taken.has(key(post.t))) continue;
    taken.add(key(post.t));
    const guard: GuardSpawn = { tile: post.t, facing: gRng.pick([0, 90, 180, 270]) };
    const patrolTo = neighbours(post.room);
    const watchesObjective = guards.length === 0; // the first guard holds the objective room
    if (!watchesObjective && patrolTo.length && gRng.next() < diff.patrolChance) {
      guard.route = [post.t, gRng.pick(plainFloor(rooms[gRng.pick(patrolTo)]))];
    }
    guards.push(guard);
  }
  // Who they are comes from its own stream, so tier weights can change without moving anyone.
  if (diff.tiers) {
    const tRng = new Rng(deriveSeed(seed.base, `tiers-${seed.difficulty}`));
    for (const g of guards) g.tier = pickTier(diff.tiers, tRng);
    // Co-op toughens guards from a separate stream, so solo buildings stay exactly the same.
    if (opts.coop && opts.coop.tierUp > 0) {
      const up = new Rng(deriveSeed(seed.base, `coop-tiers-${seed.difficulty}`));
      for (const g of guards) {
        const i = TIER_ORDER.indexOf(g.tier as EnemyTierId);
        if (up.next() < opts.coop.tierUp && i >= 0 && i < TIER_ORDER.length - 1) g.tier = TIER_ORDER[i + 1];
      }
    }
  }

  grid[spawn[1]][spawn[0]] = 'P';
  grid[exit[1]][exit[0]] = 'X';
  return {
    data: { id: formatSeed(seed), rows: grid.map((r) => r.join('')), guards, objective, civilians },
    cols,
    rows,
    rooms,
    links,
    doors,
    entrances: entrances.map(({ tile, room }) => ({ tile, room })),
    objectiveRoom,
    type: type?.id ?? 'office',
    typeName: type?.name ?? 'Office',
    size: buildingSize(cols * rows, p.sizes),
    objective,
    hideSpots,
    depth,
    spawn,
    exit,
  };
}
