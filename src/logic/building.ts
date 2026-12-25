// Procedural buildings: a grid of cells is split into rooms, each filled from a prefab, and
// neighbouring rooms are joined with doors along a random spanning tree plus a few extra loops.
// The building stands in an outdoor yard where the player starts. The objective goes in a room
// at one end of the building and the entrances go in outside rooms at the other end, so getting
// to the objective means crossing the building. A layout where any entrance still ends up close to
// it (a gas station that is all one room) is thrown away and drawn again. No Phaser here.
//
// Random streams (see logic/seed.ts):
//   layout  <- base code only:          rooms, doors, objective spot, entrances, yard, spawn, exit
//              (layout-2, layout-3, ... when the one before put the objective too near a way in)
//   guards  <- base code + difficulty:  guard count, posts, patrols
//   tiers   <- base code + difficulty:  who each guard is (tweaker, grunt, ...)
//   civilians <- base code only:        whether there are any, and where
//   site    <- base code only:          setting, road, fuel bay, parking lot, cars, pumps
//   hide, dumpster <- base code only:   closets, and the dumpster outside
// so changing the difficulty or mission tag keeps the same building.
import type { BuildingTypeData, SettingId, SiteSpec } from '../data/buildingTypes';
import type { PrefabData } from '../data/prefabs';
import type { CameraSpawn, GuardSpawn, LockSpawn, RoomData } from '../data/rooms';
import { TIER_ORDER, type EnemyTierId } from '../data/enemyTiers';
import type { RoleId } from '../data/specialists';
import { pickTier } from './enemyTier';
import { pickRole } from './specialists';
import { Rng } from './rng';
import { deriveSeed, formatSeed, type SeedInfo } from './seed';
import { itemPlace, SIDES, type HideSpot } from './placing';
import type { StoryMap } from './plan';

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
  /** How far every entrance must be from the objective; a layout that breaks this is drawn again. */
  objectiveFar: ObjectiveFar;
  outdoorCover: readonly [number, number];
  coverClearance: number;
  /** Size labels by cell count: up to `small` cells is Small, up to `medium` Medium, else Large. */
  sizes?: { small: number; medium: number };
  /** Chance each room gets a closet to stash a body in (0 or unset: none). */
  hideSpotChance?: number;
  /** Prefabs that never get one: corridors, and rooms that are really a yard. */
  noClosets?: readonly string[];
  /** Closets stay more than this many tiles from any door. */
  closetDoorGap?: number;
  /** Chance of a dumpster outside, which hides a body too. */
  dumpsterChance?: number;
  /** Guard dogs in the yard stay at least this many tiles from where you come in. */
  dogSpawnClear?: number;
  /** Roads, lots and water around the building (unset: a plain yard). */
  site?: SiteParams;
}

export interface ObjectiveFar {
  rooms: number; // doors walked through from the entrance's room to the objective's
  walk: number; // tiles walked from the entrance to the objective
  share: number; // that walk, as a share of the longest walk to the objective from anywhere inside
  straight: number; // tiles in a straight line, through walls
  tries: number; // layouts to draw before settling for the best one
}

export interface SiteParams {
  roadWidth: number;
  highwayWidth: number;
  water: number;
  stationWidth: number;
  stationHeight: number;
  lotDepth: number;
  forecourt: number;
  roadCars: readonly [number, number];
  parkedChance: number;
}

export type Side = 'left' | 'right' | 'top' | 'bottom';

/** A road along one side of the map, running off both ends. `at` is its first tile from that edge. */
export interface SiteRoad {
  side: Side;
  at: number;
  width: number;
  highway: boolean;
}

/** What a piece of outdoor cover is, so it can be drawn as one thing (it blocks like any cover). */
export type PieceKind = 'car' | 'police' | 'pump' | 'canopy' | 'scenery' | 'block' | 'dumpster';
export interface SitePiece {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PieceKind;
}

export interface Site {
  setting: SettingId;
  road: SiteRoad | null;
  /** The fuel bay stamp (data/art.ts): its top-left tile, mirrored when the road is on the right. */
  station: { x: number; y: number; flip: boolean } | null;
  /** Paved ground (lots, forecourts): x, y, w, h in tiles. */
  paved: [number, number, number, number][];
  /** Walls outside the building are water (a highway site). */
  water: boolean;
  pieces: SitePiece[];
}

/** Which tile across the road (0 at the map edge) a map tile is, or -1 if it is not on the road. */
export function roadIndex(road: SiteRoad, W: number, H: number, x: number, y: number): number {
  const k = road.side === 'left' ? x : road.side === 'right' ? W - 1 - x : road.side === 'top' ? y : H - 1 - y;
  return k >= road.at && k < road.at + road.width ? k - road.at : -1;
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
  roles?: Readonly<Partial<Record<RoleId, number>>>; // chance each guard is a specialist (data/specialists.ts)
  cameras?: readonly [number, number]; // security cameras, min and max
  locks?: number; // chance each door is locked
  security?: number; // chance the objective room has security doors (and one guard a keycard)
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
  /** The piece of furniture nearest the objective: an item you came for lies on it. */
  item?: Tile;
  /** Closets and dumpsters a body can be stashed in, out of sight. */
  hideSpots: HideSpot[];
  /** Rooms walked from the objective room to each room, through inside doors. */
  depth: Map<number, number>;
  spawn: Tile;
  exit: Tile;
  /** Top-left tile of the building's outer wall (unset: outdoorMargin on both axes). */
  origin?: Tile;
  /** Roads, lots and water around it (unset: a plain yard). */
  site?: Site;
  /** A hand-built map's lights, in tiles (unset: a lamp per room cell, from the code). */
  lamps?: { x: number; y: number; street?: boolean }[];
  /** A hand-built story map (logic/plan.ts). */
  story?: StoryMap;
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
  /** Prefabs the camera console prefers to sit in. */
  consoleRooms?: readonly string[];
}

/** How far the nearest entrance is from the objective, each way of measuring (see ObjectiveFar). */
export function objectiveDistance(b: Building): Omit<ObjectiveFar, 'tries'> {
  // An item lies on the furniture beside the objective spot: whichever of the two is nearer counts.
  const beside = b.item ? SIDES.map(([dx, dy]): Tile => [b.item![0] + dx, b.item![1] + dy]).filter(([x, y]) => b.data.rows[y]?.[x] === '.') : [];
  const from = [b.objective, ...beside].map((t) => distanceFrom(b, t));
  const least = (k: 'rooms' | 'walk' | 'share' | 'straight') => Math.min(...from.map((d) => d[k]));
  return { rooms: least('rooms'), walk: least('walk'), share: least('share'), straight: least('straight') };
}

function distanceFrom(b: Building, at: Tile): Omit<ObjectiveFar, 'tries'> {
  // Tiles walked from there to everywhere inside; the yard is not part of it.
  const rows = b.data.rows;
  const W = rows[0].length;
  const steps = new Int32Array(W * rows.length).fill(-1);
  const queue = [at[1] * W + at[0]];
  steps[queue[0]] = 0;
  let longest = 1;
  for (let i = 0; i < queue.length; i++) {
    // (Inside is walled off from the edge of the map, so a step never leaves the grid.)
    const d = steps[queue[i]] + 1;
    for (const n of [queue[i] + 1, queue[i] - 1, queue[i] + W, queue[i] - W]) {
      const c = rows[Math.floor(n / W)]?.[n % W];
      if ((c !== '.' && c !== 'D') || steps[n] >= 0) continue;
      steps[n] = d;
      longest = d;
      queue.push(n);
    }
  }
  const nearest = (f: (e: Building['entrances'][number]) => number) => Math.min(...b.entrances.map(f));
  const walk = nearest((e) => Math.max(0, steps[e.tile[1] * W + e.tile[0]]));
  return {
    rooms: nearest((e) => b.depth.get(e.room) ?? 0),
    walk,
    share: walk / longest,
    straight: nearest((e) => Math.hypot(e.tile[0] - at[0], e.tile[1] - at[1])),
  };
}

/**
 * The building of a seed. Layouts are drawn until every entrance is far from the objective, which
 * depends on the layout alone, so the difficulty and mission tags still keep the building.
 */
export function generateBuilding(
  seed: SeedInfo,
  base: BuildingParams,
  diff: DifficultyParams,
  allPrefabs: readonly PrefabData[],
  opts: GenerateOptions = {},
): Building {
  const far = base.objectiveFar;
  let best: Building | null = null;
  let bestWalk = -1;
  for (let n = 1; n <= Math.max(1, far.tries); n++) {
    const b = drawBuilding(seed, n, base, diff, allPrefabs, opts);
    const d = objectiveDistance(b);
    if (d.rooms >= far.rooms && d.walk >= far.walk && d.share >= far.share && d.straight >= far.straight) return b;
    if (d.walk > bestWalk) (best = b), (bestWalk = d.walk);
  }
  return best!;
}

/** One go at a seed's building: `attempt` 1 is the plain layout stream. */
function drawBuilding(
  seed: SeedInfo,
  attempt: number,
  base: BuildingParams,
  diff: DifficultyParams,
  allPrefabs: readonly PrefabData[],
  opts: GenerateOptions,
): Building {
  const first = new Rng(deriveSeed(seed.base, 'layout'));
  // The building type comes first from the layout stream, so it is part of the code's building
  // (and the same however often the layout is drawn again).
  const type = opts.types?.length ? first.weighted(opts.types, (t) => t.weight) : null;
  const layout = attempt === 1 ? first : new Rng(deriveSeed(seed.base, `layout-${attempt}`));
  const p: BuildingParams = {
    ...base,
    ...(type?.cols ? { cols: type.cols } : {}),
    ...(type?.rows ? { rows: type.rows } : {}),
    ...(type?.shapeWeights ? { shapeWeights: type.shapeWeights } : {}),
    ...(type?.extraDoorChance !== undefined ? { extraDoorChance: type.extraDoorChance } : {}),
  };
  const uses = type ? [type.id, ...(type.prefabTypes ?? [])] : [];
  const prefabs = type ? allPrefabs.filter((pf) => pf.types.some((t) => uses.includes(t))) : allPrefabs;
  const civ = { chance: type?.civilianChance ?? opts.civ?.chance ?? 0, count: type?.civilianCount ?? opts.civ?.count ?? ([0, 0] as const) };
  const cols = layout.int(p.cols[0], p.cols[1]);
  const rows = layout.int(p.rows[0], p.rows[1]);
  const M = p.outdoorMargin;
  const BW = cols * p.cellW + 1; // building size in tiles
  const BH = rows * p.cellH + 1;
  // The site has its own stream, so the rooms of a code do not depend on it.
  const sRng = new Rng(deriveSeed(seed.base, 'site'));
  const plan = type?.site && p.site ? planSite(type.site, p.site, M, BW >= BH, sRng) : null;
  const [mL, mT, mR, mB] = plan?.margins ?? [M, M, M, M];
  const ox = mL; // the building's top-left tile
  const oy = mT;
  const W = BW + mL + mR;
  const H = BH + mT + mB;
  const marginOn = (out: Tile) => (out[0] < 0 ? mL : out[0] > 0 ? mR : out[1] < 0 ? mT : mB);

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
      const x0 = ox + cx * p.cellW + 1;
      const y0 = oy + cy * p.cellH + 1;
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

  /** Every tile inside a room's walls, its furniture too. */
  const insideOf = (r: PlacedRoom): Tile[] => {
    const out: Tile[] = [];
    for (let y = oy + r.cy * p.cellH + 1; y < oy + (r.cy + r.h) * p.cellH; y++) for (let x = ox + r.cx * p.cellW + 1; x < ox + (r.cx + r.w) * p.cellW; x++) out.push([x, y]);
    return out;
  };

  // ---- tiles: yard all round, solid building, rooms carved out
  const grid: string[][] = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => (x >= ox && x < ox + BW && y >= oy && y < oy + BH ? '#' : ',')),
  );
  const site = plan ? layOutSite(plan, grid, W, H, [ox, oy, BW, BH], p.site!) : undefined;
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
        const x = ox + (cx + 1) * p.cellW;
        for (let y = oy + cy * p.cellH + p.doorMargin; y <= oy + (cy + 1) * p.cellH - p.doorMargin; y++) {
          if (isFloor(x - 1, y) && isFloor(x + 1, y)) addCandidate(a, owner[cy][cx + 1], [x, y]);
        }
      }
      if (cy + 1 < rows && owner[cy + 1][cx] !== a) {
        const y = oy + (cy + 1) * p.cellH;
        for (let x = ox + cx * p.cellW + p.doorMargin; x <= ox + (cx + 1) * p.cellW - p.doorMargin; x++) {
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
        if (cy === 0) for (const x of xs(ox + cx * p.cellW)) spots.push({ tile: [x, oy], out: [0, -1] });
        if (cy === rows - 1) for (const x of xs(ox + cx * p.cellW)) spots.push({ tile: [x, oy + BH - 1], out: [0, 1] });
        if (cx === 0) for (const y of ys(oy + cy * p.cellH)) spots.push({ tile: [ox, y], out: [-1, 0] });
        if (cx === cols - 1) for (const y of ys(oy + cy * p.cellH)) spots.push({ tile: [ox + BW - 1, y], out: [1, 0] });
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
  const wayIn = entrances[0];
  const [dx, dy] = wayIn.out;
  const back = Math.min(marginOn(wayIn.out), M) - 2;
  const spawn: Tile = [wayIn.tile[0] + dx * back, wayIn.tile[1] + dy * back];
  const exit: Tile = [spawn[0] + (dy !== 0 ? 2 : 0), spawn[1] + (dx !== 0 ? 2 : 0)];

  // ---- outdoor cover, kept away from the building walls so there is always a way round
  const fromBuilding = ([x, y]: Tile) =>
    Math.max(ox - x, x - (ox + BW - 1), oy - y, y - (oy + BH - 1), 0);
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
  /** Put a piece of cover down if it fits, leaves a way round the building and blocks no part of the yard. */
  const tryCover = (x: number, y: number, w: number, h: number, kind: PieceKind): boolean => {
    const tiles: Tile[] = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) tiles.push([x + i, y + j]);
    if (tiles.some((t) => grid[t[1]]?.[t[0]] !== ',' || fromBuilding(t) <= p.coverClearance || nearMarker(t))) return false;
    for (const [tx, ty] of tiles) grid[ty][tx] = '%';
    if (!yardConnected()) {
      for (const [tx, ty] of tiles) grid[ty][tx] = ',';
      return false;
    }
    site?.pieces.push({ x, y, w, h, kind });
    return true;
  };
  if (site && plan) placeSiteCover(site, plan, p.site!, [ox, oy, BW, BH], W, H, sRng, tryCover);
  const onPaved = ([x, y]: Tile) => !!site?.paved.some(([px, py, pw, ph]) => x >= px && x < px + pw && y >= py && y < py + ph);
  const coverCount = layout.int(p.outdoorCover[0], p.outdoorCover[1]);
  for (let placed = 0, tries = 0; placed < coverCount && tries < coverCount * 20; tries++) {
    const [w, h] = layout.pick([[1, 1], [2, 1], [1, 2], [2, 2]] as const);
    const x = layout.int(0, W - w);
    const y = layout.int(0, H - h);
    if (onPaved([x, y]) || onPaved([x + w - 1, y + h - 1])) continue; // lots and forecourts stay tidy
    if (tryCover(x, y, w, h, w * h === 1 ? 'scenery' : w * h === 4 ? 'block' : 'car')) placed++;
  }

  // ---- a dumpster: at the back of the parking lot, or against the building's wall on the side away
  // from where you come in. Its own stream, after the rest of the cover, which stays where it was.
  const hideSpots: HideSpot[] = [];
  const bRng = new Rng(deriveSeed(seed.base, 'dumpster'));
  if (bRng.next() < (p.dumpsterChance ?? 0)) {
    const options: { spot: HideSpot; against: boolean }[] = [];
    const add = (x: number, y: number, out: Tile, against: boolean) =>
      options.push({ spot: { kind: 'dumpster', x, y, w: out[1] ? 2 : 1, h: out[1] ? 1 : 2, out }, against });
    if (type?.site.parking && site) {
      const vertical = site.road?.side === 'left' || site.road?.side === 'right';
      for (const [px, py, pw, ph] of site.paved) {
        if (vertical) for (let x = px; x < px + pw - 1; x++) add(x, py, [0, 1], false), add(x, py + ph - 1, [0, -1], false);
        else for (let y = py; y < py + ph - 1; y++) add(px, y, [1, 0], false), add(px + pw - 1, y, [-1, 0], false);
      }
    }
    const lot = options.length;
    const road = site?.road?.side;
    for (let x = ox + 1; x < ox + BW - 2; x++) {
      if (road !== 'top') add(x, oy - 1, [0, -1], true);
      if (road !== 'bottom') add(x, oy + BH, [0, 1], true);
    }
    for (let y = oy + 1; y < oy + BH - 2; y++) {
      if (road !== 'left') add(ox - 1, y, [-1, 0], true);
      if (road !== 'right') add(ox + BW, y, [1, 0], true);
    }
    const tilesOf = (s: HideSpot): Tile[] => (s.w === 2 ? [[s.x, s.y], [s.x + 1, s.y]] : [[s.x, s.y], [s.x, s.y + 1]]);
    const clear = ({ spot, against }: (typeof options)[number]) =>
      tilesOf(spot).every(
        (t) =>
          grid[t[1]]?.[t[0]] === ',' &&
          grid[t[1] + spot.out[1]]?.[t[0] + spot.out[0]] === ',' && // room to stand in front of it
          (against || fromBuilding(t) > p.coverClearance) &&
          !entrances.some((e) => Math.max(Math.abs(e.tile[0] - t[0]), Math.abs(e.tile[1] - t[1])) <= 3) &&
          Math.hypot(t[0] - spawn[0], t[1] - spawn[1]) > 6 &&
          !nearMarker(t),
      );
    const fromSpawn = (o: (typeof options)[number]) => Math.hypot(o.spot.x - spawn[0], o.spot.y - spawn[1]);
    /** The far ones first, in no order among themselves. */
    const byDistance = (list: typeof options) => {
      const fit = list.filter(clear).sort((a, b) => fromSpawn(b) - fromSpawn(a));
      const farOnes = Math.ceil(fit.length / 3);
      return [...bRng.shuffle(fit.slice(0, farOnes)), ...fit.slice(farOnes)];
    };
    for (const { spot } of [...byDistance(options.slice(0, lot)), ...byDistance(options.slice(lot))]) {
      const tiles = tilesOf(spot);
      for (const [x, y] of tiles) grid[y][x] = '%';
      if (yardConnected()) {
        site?.pieces.push({ x: spot.x, y: spot.y, w: spot.w, h: spot.h, kind: 'dumpster' });
        hideSpots.push(spot);
        break;
      }
      for (const [x, y] of tiles) grid[y][x] = ',';
    }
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

  // ---- closets to stash bodies in, built into a wall of the room, clear of its doors: never out on
  // the floor or in a corridor. Their own stream from the code, so they belong to the building.
  const hRng = new Rng(deriveSeed(seed.base, 'hide'));
  const roomTile = new Set(rooms.flatMap((r) => insideOf(r).map(key)));
  const isWallTile = (x: number, y: number) => grid[y]?.[x] === '#' && x >= ox && x < ox + BW && y >= oy && y < oy + BH && !roomTile.has(key([x, y]));
  const gap = p.closetDoorGap ?? 2;
  const againstWall = ([x, y]: Tile) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx] === '#');
  for (const r of rooms) {
    if (hRng.next() >= (p.hideSpotChance ?? 0)) continue;
    if (p.noClosets?.includes(r.prefab)) continue;
    const options: HideSpot[] = [];
    for (const t of r.floor) {
      if (taken.has(key(t))) continue;
      for (const [dx, dy] of SIDES) {
        const [x, y] = [t[0] + dx, t[1] + dy];
        // Unbroken wall either side of it, no door close by, and no other closet back to back with it.
        if (![-1, 0, 1].every((i) => isWallTile(x + (dy ? i : 0), y + (dx ? i : 0)))) continue;
        if (allDoors.some(([ex, ey]) => Math.max(Math.abs(ex - x), Math.abs(ey - y)) <= gap)) continue;
        if (hideSpots.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) <= 1)) continue;
        options.push({ kind: 'closet', x, y, w: 1, h: 1, out: [-dx, -dy] });
      }
    }
    if (!options.length) continue;
    hideSpots.push(hRng.pick(options));
  }

  // ---- guards: one always watches the objective, the rest spread over the building
  const xg = seed.params.includes('XGRD') && opts.extraGuards ? opts.extraGuards : null;
  const gRng = new Rng(deriveSeed(seed.base, `guards-${seed.difficulty}${xg ? '-XGRD' : ''}`));
  const capped = Math.min(diff.maxGuards ?? Infinity, Math.max(diff.minGuards, Math.round(rooms.length * diff.guardsPerRoom)));
  const count = Math.round(capped * (xg?.mul ?? 1) * (opts.coop?.guardMul ?? 1) * (type?.guardMul ?? 1)) + (xg?.add ?? 0);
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
    // Some places have their own people (the slums: all tweakers), or tougher ones (the cartel).
    const shift = (t: EnemyTierId) => TIER_ORDER[Math.max(0, Math.min(TIER_ORDER.length - 1, TIER_ORDER.indexOf(t) + (type?.tierShift ?? 0)))];
    for (const g of guards) g.tier = shift(pickTier(type?.tiers ?? diff.tiers, tRng));
    // Co-op toughens guards from a separate stream, so solo buildings stay exactly the same.
    if (opts.coop && opts.coop.tierUp > 0) {
      const up = new Rng(deriveSeed(seed.base, `coop-tiers-${seed.difficulty}`));
      for (const g of guards) {
        const i = TIER_ORDER.indexOf(g.tier as EnemyTierId);
        if (up.next() < opts.coop.tierUp && i >= 0 && i < TIER_ORDER.length - 1) g.tier = TIER_ORDER[i + 1];
      }
    }
  }
  // Specialists: their own stream after the tiers, one roll per guard, so who anyone is never
  // depends on the role chances. Marksmen only take a post (no patrol route).
  if (diff.roles) {
    const rRng = new Rng(deriveSeed(seed.base, `roles-${seed.difficulty}`));
    for (const g of guards) {
      const role = pickRole(diff.roles, g.tier as EnemyTierId | undefined, !g.route, rRng);
      if (role) g.role = role;
    }
  }

  // ---- guard dogs: their own stream, after everyone else, so nobody else moves. About half are
  // loose in the yard (never close to where you come in), the rest inside, mostly walking a beat.
  if (type?.dogs) {
    const dRng = new Rng(deriveSeed(seed.base, 'dogs'));
    const n = dRng.int(type.dogs[0], type.dogs[1]);
    const yardN = Math.floor(n / 2);
    const bx0 = ox - 4;
    const by0 = oy - 4;
    const yard: Tile[] = [];
    for (let y = Math.max(1, by0); y < Math.min(H - 1, oy + BH + 4); y++) {
      for (let x = Math.max(1, bx0); x < Math.min(W - 1, ox + BW + 4); x++) {
        if (grid[y][x] !== ',' || Math.hypot(x - spawn[0], y - spawn[1]) < (p.dogSpawnClear ?? 12)) continue;
        yard.push([x, y]);
      }
    }
    const inside = dRng.shuffle(rooms.flatMap((r) => plainFloor(r).map((t) => ({ t, room: r.id }))));
    const yardSpots = dRng.shuffle(yard);
    const dogs: GuardSpawn[] = [];
    for (const t of yardSpots) {
      if (dogs.length >= yardN) break;
      if (taken.has(key(t))) continue;
      taken.add(key(t));
      const far = yardSpots.filter((u) => { const d = Math.hypot(u[0] - t[0], u[1] - t[1]); return d > 6 && d < 16; }); // a beat along one side
      dogs.push({ tile: t, facing: dRng.pick([0, 90, 180, 270]), tier: 'dog', ...(far.length ? { route: [t, dRng.pick(far)] } : {}) });
    }
    for (const { t, room } of inside) {
      if (dogs.length >= n) break;
      if (taken.has(key(t))) continue;
      taken.add(key(t));
      const to = neighbours(room);
      const dog: GuardSpawn = { tile: t, facing: dRng.pick([0, 90, 180, 270]), tier: 'dog' };
      if (to.length && dRng.next() < 0.7) dog.route = [t, dRng.pick(plainFloor(rooms[dRng.pick(to)]))];
      dogs.push(dog);
    }
    guards.push(...dogs);
  }

  // ---- security cameras: their own stream, last, so nothing else moves. Each watches a room from
  // one of its corners, pointing at the middle of the room. The console that loops them all sits
  // against a wall in a security room if the building has one.
  const cameras: CameraSpawn[] = [];
  let consoleAt: Tile | undefined;
  if (diff.cameras && diff.cameras[1] > 0) {
    const kRng = new Rng(deriveSeed(seed.base, `cameras-${seed.difficulty}`));
    const n = Math.round(kRng.int(diff.cameras[0], diff.cameras[1]) * (type?.cameraMul ?? 1));
    const wall = (x: number, y: number) => grid[y]?.[x] === '#';
    const corner = ([x, y]: Tile) => (wall(x - 1, y) || wall(x + 1, y)) && (wall(x, y - 1) || wall(x, y + 1));
    for (const r of kRng.shuffle([...rooms])) {
      if (cameras.length >= n) break;
      const corners = r.floor.filter((t) => corner(t) && !nearDoor(t));
      if (!corners.length) continue;
      const t = kRng.pick(corners);
      const cx = r.floor.reduce((s, f) => s + f[0], 0) / r.floor.length;
      const cy = r.floor.reduce((s, f) => s + f[1], 0) / r.floor.length;
      cameras.push({ tile: t, facing: Math.round((Math.atan2(cy - t[1], cx - t[0]) * 180) / Math.PI) });
    }
    if (cameras.length) {
      const hidden = new Set(hideSpots.map((s) => key([s.x + s.out[0], s.y + s.out[1]]))); // in front of a closet
      const prefer = rooms.filter((r) => opts.consoleRooms?.includes(r.prefab));
      const others = rooms.filter((r) => r.id !== objectiveRoom);
      for (const r of kRng.shuffle(prefer.length ? prefer : others.length ? others : rooms)) {
        const spots = r.floor.filter((t) => againstWall(t) && !nearDoor(t) && !taken.has(key(t)) && !hidden.has(key(t)));
        if (!spots.length) continue;
        consoleAt = kRng.pick(spots);
        taken.add(key(consoleAt));
        break;
      }
    }
  }

  // ---- locks: their own stream, last of all. Doors are locked at random (never every way in), and
  // sometimes every door into the objective room is a security door. Then one guard the player can
  // reach without going through it carries the keycard.
  const locks: LockSpawn[] = [];
  if (diff.locks || diff.security) {
    const lRng = new Rng(deriveSeed(seed.base, `locks-${seed.difficulty}`));
    const roomOf = new Map<string, number>();
    for (const r of rooms) for (const t of r.floor) roomOf.set(key(t), r.id);
    // Rooms you can walk to from outside without passing through the objective room.
    const reach = new Set<number>();
    const queue = entrances.map((e) => e.room).filter((r) => r !== objectiveRoom);
    for (const r of queue) reach.add(r);
    while (queue.length) {
      const r = queue.shift()!;
      for (const n of neighbours(r)) if (n !== objectiveRoom && !reach.has(n)) (reach.add(n), queue.push(n));
    }
    const secure = lRng.next() < (diff.security ?? 0);
    const holders = guards.filter((g) => g.tier !== 'dog' && reach.has(roomOf.get(key(g.tile)) ?? -1));
    const holder = secure && holders.length ? lRng.pick(holders) : null;
    if (holder) holder.keycard = true;
    links.forEach(([a, b], i) => {
      const roll = lRng.next(); // one roll per door, whatever happens
      if (holder && (a === objectiveRoom || b === objectiveRoom)) locks.push({ tile: doors[i], security: true });
      else if (roll < (diff.locks ?? 0)) locks.push({ tile: doors[i] });
    });
    const outside = entrances.map((e) => ({ e, roll: lRng.next() }));
    const lockedOut = outside.filter(({ e, roll }) => !(holder && e.room === objectiveRoom) && roll < (diff.locks ?? 0));
    if (lockedOut.length === outside.length) lockedOut.shift(); // one way in is always open
    for (const { e } of outside) {
      if (holder && e.room === objectiveRoom) locks.push({ tile: e.tile, security: true });
      else if (lockedOut.some((x) => x.e === e)) locks.push({ tile: e.tile });
    }
  }

  const inObjRoom = new Set(insideOf(objRoom).map(key));
  const item = itemPlace(grid, objective, (x, y) => grid[y]?.[x] === '#' && inObjRoom.has(key([x, y])))?.item;

  grid[spawn[1]][spawn[0]] = 'P';
  grid[exit[1]][exit[0]] = 'X';
  return {
    data: {
      id: formatSeed(seed),
      rows: grid.map((r) => r.join('')),
      guards,
      objective,
      civilians,
      cameras,
      ...(consoleAt ? { console: consoleAt } : {}),
      ...(locks.length ? { locks } : {}),
    },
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
    ...(item ? { item } : {}),
    hideSpots,
    depth,
    spawn,
    exit,
    origin: [ox, oy],
    ...(site ? { site } : {}),
  };
}

// ---------------------------------------------------------------- site

interface SitePlan {
  spec: SiteSpec;
  setting: SettingId;
  road: SiteRoad | null;
  margins: [number, number, number, number]; // left, top, right, bottom
}

/**
 * Setting, road side and yard sizes: decided before the grid exists, since they size the map.
 * The road runs along a long side of the building (a fuel bay needs it down the left or right).
 */
function planSite(spec: SiteSpec, sp: SiteParams, M: number, wide: boolean, rng: Rng): SitePlan {
  const entries = Object.entries(spec.settings).filter(([, w]) => (w ?? 0) > 0) as [SettingId, number][];
  const setting = entries.length ? rng.weighted(entries, ([, w]) => w)[0] : 'lot';
  const highway = setting === 'highway';
  const hasRoad = highway || !!spec.station || rng.next() < (spec.road ?? 0);
  const margins: [number, number, number, number] = highway ? [sp.water + M, sp.water + M, sp.water + M, sp.water + M] : [M, M, M, M];
  if (!hasRoad) return { spec, setting, road: null, margins };
  const side: Side = rng.pick(spec.station || !wide ? (['left', 'right'] as const) : (['top', 'bottom'] as const));
  const road: SiteRoad = highway
    ? { side, at: sp.water - 1, width: sp.highwayWidth, highway: true } // the bridge's own water edge is the inner water tile
    : { side, at: 0, width: sp.roadWidth, highway: false };
  const beyond = road.at + road.width;
  const depth = highway
    ? beyond + sp.forecourt
    : spec.station
      ? sp.stationWidth + 4
      : spec.parking
        ? beyond + sp.lotDepth + 2
        : beyond + M;
  margins[['left', 'top', 'right', 'bottom'].indexOf(side)] = depth;
  return { spec, setting, road, margins };
}

type Box = [number, number, number, number]; // building x, y, w, h in tiles

/** Water, the highway's edge and the fuel bay go into the grid before the rooms are joined up. */
function layOutSite(plan: SitePlan, grid: string[][], W: number, H: number, box: Box, sp: SiteParams): Site {
  const [ox, oy, BW, BH] = box;
  const { road } = plan;
  const water = plan.setting === 'highway';
  const site: Site = { setting: plan.setting, road, station: null, paved: [], water, pieces: [] };
  const inBuilding = (x: number, y: number) => x >= ox && x < ox + BW && y >= oy && y < oy + BH;
  if (water) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (inBuilding(x, y)) continue;
        const k = road ? roadIndex(road, W, H, x, y) : -1;
        const ring = x < sp.water || y < sp.water || x >= W - sp.water || y >= H - sp.water;
        // The highway runs off the map through the water; its outer edge tile is water too.
        if ((ring && k < 1) || k === 0) grid[y][x] = '#';
      }
    }
  }
  if (!road) return site;
  const vertical = road.side === 'left' || road.side === 'right';
  // Paved ground between the road and the building, the length of the building and a bit.
  const beyond = road.at + road.width;
  const pave = (from: number, to: number) => {
    // from/to: distance from the road's map edge, as [from, to)
    const a0 = vertical ? oy - 2 : ox - 2;
    const len = (vertical ? BH : BW) + 4;
    const near = road.side === 'left' || road.side === 'top';
    const lo = near ? from : (vertical ? W : H) - to;
    site.paved.push(vertical ? [lo, a0, to - from, len] : [a0, lo, len, to - from]);
  };
  if (road.highway) pave(beyond, beyond + sp.forecourt);
  else if (plan.spec.parking) pave(beyond, beyond + sp.lotDepth + 2);

  if (plan.spec.station) {
    // The fuel bay sits beside the building; its pump island is cover.
    const flip = road.side === 'right';
    const x = flip ? W - sp.stationWidth : 0;
    const y = Math.max(0, Math.min(H - sp.stationHeight, oy + Math.floor(BH / 2) - Math.floor(sp.stationHeight / 2)));
    site.station = { x, y, flip };
    const cx = flip ? x + sp.stationWidth - 1 - 7 : x + 5; // stamp columns 5..7, row 9
    for (let i = 0; i < 3; i++) grid[y + 9][cx + i] = '%';
    site.pieces.push({ x: cx, y: y + 9, w: 3, h: 1, kind: 'canopy' });
  }
  return site;
}

/** Cars in the lot and on the road, and pump islands: before the random cover, from the site stream. */
function placeSiteCover(
  site: Site,
  plan: SitePlan,
  sp: SiteParams,
  box: Box,
  W: number,
  H: number,
  rng: Rng,
  tryCover: (x: number, y: number, w: number, h: number, kind: PieceKind) => boolean,
): void {
  const road = site.road;
  if (!road) return;
  const [ox, oy, BW, BH] = box;
  const vertical = road.side === 'left' || road.side === 'right';
  /** Map tile from (distance from the road's map edge, position along the road). */
  const at = (k: number, t: number): Tile =>
    road.side === 'left' ? [k, t] : road.side === 'right' ? [W - 1 - k, t] : road.side === 'top' ? [t, k] : [t, H - 1 - k];
  /** Place a piece `across` x `along` tiles whose nearest corner to the road edge is at (k, t). */
  const put = (k: number, t: number, across: number, along: number, kind: PieceKind) => {
    const [ax, ay] = at(k, t);
    const [bx, by] = at(k + across - 1, t + along - 1);
    return tryCover(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax) + 1, Math.abs(by - ay) + 1, kind);
  };
  const wallK = vertical ? (road.side === 'left' ? ox : W - ox - BW) : road.side === 'top' ? oy : H - oy - BH; // building's distance from the edge
  const span: [number, number] = vertical ? [oy, oy + BH] : [ox, ox + BW];

  if (plan.spec.parking) {
    // A row of bays nose-in to the building, one car-width apart.
    const kind: PieceKind = plan.spec.parking === 'police' ? 'police' : 'car';
    for (let t = span[0] + 1; t < span[1] - 1; t += 2) {
      if (rng.next() < sp.parkedChance) put(wallK - 4, t, 2, 1, kind);
    }
  }
  if (plan.spec.pumps) {
    // Two pump islands across the forecourt, beside the middle of the building.
    const mid = Math.floor((span[0] + span[1]) / 2);
    for (const t of [mid - 3, mid + 3]) put(road.at + road.width + 1, t, 3, 1, 'pump');
  }
  // Abandoned cars in the lanes.
  const lanes = road.highway ? [road.at + 2, road.at + 3] : [road.at + 1, road.at + 2];
  const len = vertical ? H : W;
  const n = rng.int(sp.roadCars[0], sp.roadCars[1]);
  for (let i = 0, tries = 0; i < n && tries < 20; tries++) {
    if (put(rng.pick(lanes), rng.int(0, len - 2), 1, 2, plan.spec.parking === 'police' && rng.next() < 0.5 ? 'police' : 'car')) i++;
  }
}
