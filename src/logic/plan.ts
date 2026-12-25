// Hand-built mission maps: the floor plans in LEVELS.md, turned into the map format the game plays
// on (data/rooms.ts) and a Building like the generator's. No Phaser here. The plans are the source
// of truth; data/levels.ts adds what a plan cannot show (who each guard is, which rooms are lit,
// patrols, scripted lines).
//
// Plan characters (the legend at the top of LEVELS.md) become map characters:
//   #  wall               =  furniture (blocks like a wall, drawn as furniture)
//   .  indoor floor       ,  outdoor ground        _  paving (outdoor)
//   %  outdoor cover      ~  water                 :  glass, fence or bars
//   D  door               L  locked door           S  security door     W  window (a door)
//   U  crawl gap (ground)                          1-9, 0  room names (floor)
// Water and glass block movement but not sight or shots. On the map, see-through tiles outdoors
// stay ':' and indoors become ';', so the light knows which is which. Markers (P Q X O g k M H R z
// d v C K F A c !) stand on floor and become the lists the map carries.
import type { CameraSpawn, GuardSpawn, LockSpawn, RoomData } from '../data/rooms';
import type { Building, BuildingSize } from './building';
import { itemPlace, SIDES, type HideSpot } from './placing';

export type Tile = [number, number];

export interface Plan {
  id: string;
  title: string;
  rows: string[];
  /** Room names by digit. */
  key: Record<string, string>;
}

/** Every plan in a markdown text: fenced blocks whose info string is "plan <id> <title>". */
export function parsePlans(md: string): Plan[] {
  const plans: Plan[] = [];
  const re = /^```plan (\S+) ?(.*)\r?\n([\s\S]*?)^```/gm;
  for (let m; (m = re.exec(md)); ) {
    const [, id, title, body] = m;
    const lines = body.replace(/\r/g, '').split('\n');
    const blank = lines.findIndex((l) => l.trim() === '');
    const rows = blank < 0 ? lines.filter((l) => l.length) : lines.slice(0, blank);
    const key: Record<string, string> = {};
    for (const l of blank < 0 ? [] : lines.slice(blank + 1)) {
      const k = /^\s*(\d)\s+(.+?)\s*$/.exec(l);
      if (k) key[k[1]] = k[2];
    }
    plans.push({ id, title: title.trim(), rows, key });
  }
  return plans;
}

/** One guard's details the plan cannot show. Keyed in a level by its plan tile, "x,y". */
export interface GuardNote {
  facing?: number; // degrees, 0 = east, 90 = south
  route?: Tile[];
  tier?: string;
  role?: string;
  /** Lets you be while you look like a customer (see levels.ts publicRooms). */
  passive?: boolean;
}

/** What data/levels.ts says about a plan. */
export interface LevelSpec {
  plan: string; // plan id in LEVELS.md
  code: string; // seed base code
  name: string; // the place, for the board card
  /** Tiers dealt out in turn to the plain guards (g, k, z). */
  tiers: string[];
  /** Tier for the marksman, heavy and riot shield (default: the last of `tiers`). */
  roleTier?: string;
  /** Room digits whose lights are on. */
  lit?: string;
  /** Outdoor lights: street lamps, floodlights, neon. */
  lamps?: Tile[];
  guards?: Record<string, GuardNote>;
  /** Camera facings by tile, "x,y" (default: down the longest open line). */
  cameras?: Record<string, number>;
  /** Rooms where a passive guard lets you be (digits; "out" for anywhere outdoors). */
  publicRooms?: string;
  moments?: Moments;
  /** The epilogue: only death counts, nobody gives up, and the HUD counts who is left. */
  lockdown?: boolean;
  /** The finale: the target is Baal, who cannot be hurt until you reach him. */
  finale?: boolean;
  /** The gun lockers (A) stay shut on this level. */
  lockersShut?: boolean;
}

/** Lines that come up during a level. `{name}` is Hoshea or Joshua. */
export interface Moments {
  start?: string; // when the mission starts, after the brief
  near?: string; // walking up to the plan's ! mark
  camera?: string; // the first camera you see
  free?: string; // untying the hostage
  extract?: string; // the hostage reaches the extraction
  detonate?: string; // the charge goes off
  bug?: string; // the bug is planted
  /** Walking into a room (digit) for the first time; `unseen` only if no guard is after you. */
  enter?: { room: string; text: string; unseen?: boolean };
}

/** The parts of a story map that only story levels have. */
export interface StoryMap {
  level: string; // plan id
  /** Room digit for each tile (row-major, '.' for none); outdoors is ','. */
  roomGrid: string;
  roomNames: Record<string, string>;
  fuses: Tile[];
  lockers: Tile[];
  marks: Tile[]; // the ! marks
  starts: { P: Tile; Q: Tile | null };
}

const WALLS = new Set(['#', '=', '%']);
const SEE_THROUGH = new Set([':', '~']);
const FLOORS = new Set(['.', ',', '_']);
const OUTDOOR = new Set([',', '_', '%', '~', ':']);
const GUARD_MARKS = new Set(['g', 'k', 'M', 'H', 'R', 'z', 'd']);
const ROLE_OF: Record<string, string> = { M: 'marksman', H: 'heavy', R: 'shield' };
const DIRS: Tile[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

const key = ([x, y]: Tile) => `${x},${y}`;

/**
 * A plan as a Building. `start` picks the second start (Q) when the plan has one. Throws if the
 * level's notes do not fit the plan (a note on a tile with no guard, a route through a wall).
 */
export function planBuilding(plan: Plan, spec: LevelSpec, start: 'P' | 'Q' = 'P'): Building & { story: StoryMap } {
  const src = plan.rows;
  const H = src.length;
  const W = src[0]?.length ?? 0;
  src.forEach((r, y) => {
    if (r.length !== W) throw new Error(`plan ${plan.id}: row ${y} is ${r.length} wide, expected ${W}`);
  });
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? src[y][x] : '#');
  const isFloorCh = (c: string) => FLOORS.has(c);

  /** The floor a marker or label stands on: the commonest floor around it. */
  const floorUnder = (x: number, y: number): string => {
    for (let r = 1; r <= 3; r++) {
      const count: Record<string, number> = {};
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const c = at(x + dx, y + dy);
        if (isFloorCh(c)) count[c] = (count[c] ?? 0) + 1;
      }
      const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
      if (best) return best[0];
    }
    return '.';
  };

  /** Indoors or out, for a see-through tile: by the floor around it. */
  const outdoorsAround = (x: number, y: number): boolean => {
    let out = 0;
    let inside = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const c = at(x + dx, y + dy);
      if (c === '.') inside++;
      else if (c === ',' || c === '_') out++;
    }
    return out >= inside;
  };

  const rows: string[][] = [];
  const guardsAt: { tile: Tile; mark: string }[] = [];
  const civilians: Tile[] = [];
  const camerasAt: Tile[] = [];
  const hideAt: Tile[] = [];
  const locks: LockSpawn[] = [];
  const doors: Tile[] = [];
  const fuses: Tile[] = [];
  const lockers: Tile[] = [];
  const marks: Tile[] = [];
  let consoleAt: Tile | undefined;
  let objective: Tile | undefined;
  let P: Tile | null = null;
  let Q: Tile | null = null;
  let X: Tile | null = null;

  for (let y = 0; y < H; y++) {
    const line: string[] = [];
    for (let x = 0; x < W; x++) {
      const c = src[y][x];
      const t: Tile = [x, y];
      let out = c;
      if (WALLS.has(c) || isFloorCh(c)) out = c;
      else if (SEE_THROUGH.has(c)) out = c === ':' && !outdoorsAround(x, y) ? ';' : c;
      else if (c === 'D' || c === 'L' || c === 'S' || c === 'W') {
        out = 'D';
        doors.push(t);
        if (c === 'L') locks.push({ tile: t });
        if (c === 'S') locks.push({ tile: t, security: true });
      } else if (c === 'U') out = floorUnder(x, y) === '.' ? '.' : ',';
      else {
        out = floorUnder(x, y);
        if (/\d/.test(c)) {
          // a room name: floor
        } else if (GUARD_MARKS.has(c)) guardsAt.push({ tile: t, mark: c });
        else if (c === 'P') P = t;
        else if (c === 'Q') Q = t;
        else if (c === 'X') X = t;
        else if (c === 'O') objective = t;
        else if (c === 'v') civilians.push(t);
        else if (c === 'C') camerasAt.push(t);
        else if (c === 'K') consoleAt = t;
        else if (c === 'c') hideAt.push(t);
        else if (c === 'F') fuses.push(t);
        else if (c === 'A') lockers.push(t);
        else if (c === '!') marks.push(t);
        else throw new Error(`plan ${plan.id}: unknown "${c}" at ${x},${y}`);
      }
      line.push(out);
    }
    rows.push(line);
  }
  if (!P) throw new Error(`plan ${plan.id} has no start (P)`);
  if (!X) throw new Error(`plan ${plan.id} has no extraction (X)`);
  const spawn: Tile = start === 'Q' && Q ? Q : P;
  // A plan with nothing to take (the epilogue: kill everyone) keeps its objective at the start.
  if (!objective) objective = spawn;

  // ---- hiding places: indoors a closet in the wall beside the mark, outdoors a dumpster (solid, two
  // tiles) with its back to it.
  const hideSpots = hideAt.map(([x, y]): HideSpot => {
    const back = SIDES.find(([dx, dy]) => rows[y + dy]?.[x + dx] === '#');
    if (!back) throw new Error(`plan ${plan.id}: the hide spot at ${x},${y} is not against a wall`);
    const out: Tile = [-back[0] || 0, -back[1] || 0];
    if (rows[y][x] === '.') return { kind: 'closet', x: x + back[0], y: y + back[1], w: 1, h: 1, out };
    const [ax, ay] = back[1] ? [1, 0] : [0, 1];
    const room = [1, -1].find((i) => FLOORS.has(src[y + ay * i]?.[x + ax * i]) && rows[y + ay * i + back[1]]?.[x + ax * i + back[0]] === '#');
    if (!room) throw new Error(`plan ${plan.id}: no room for a dumpster at ${x},${y}`);
    for (const i of [0, room]) rows[y + ay * i][x + ax * i] = '%';
    return { kind: 'dumpster', x: Math.min(x, x + ax * room), y: Math.min(y, y + ay * room), w: 1 + ax, h: 1 + ay, out };
  });
  // What you came for lies on the furniture beside its mark.
  const item = itemPlace(rows, objective, (x, y) => rows[y]?.[x] === '=')?.item;

  const solid = (x: number, y: number) => {
    const c = rows[y]?.[x];
    return c === undefined || WALLS.has(c) || SEE_THROUGH.has(c) || c === ';';
  };
  const blocksSight = (x: number, y: number) => {
    const c = rows[y]?.[x];
    return c === undefined || WALLS.has(c) || c === 'D';
  };
  /** Down the longest open line from a tile (sight passes glass and water), in degrees. */
  const openFacing = ([x, y]: Tile): number => {
    let best = 0;
    let bestLen = -1;
    DIRS.forEach(([dx, dy], i) => {
      let n = 0;
      while (n < 14 && !blocksSight(x + dx * (n + 1), y + dy * (n + 1))) n++;
      if (n > bestLen) {
        bestLen = n;
        best = i * 45;
      }
    });
    return best;
  };

  // ---- rooms: each label's tiles, flooded indoors through floor (not doors or walls)
  const roomGrid: string[] = Array.from({ length: W * H }, (_, i) => (OUTDOOR.has(rows[Math.floor(i / W)][i % W]) ? ',' : '.'));
  const roomTiles: Record<string, Tile[]> = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = src[y][x];
    if (!/\d/.test(d) || rows[y][x] !== '.') continue;
    const tiles: Tile[] = [];
    const todo: Tile[] = [[x, y]];
    const seen = new Set([key([x, y])]);
    while (todo.length) {
      const [cx, cy] = todo.pop()!;
      tiles.push([cx, cy]);
      roomGrid[cy * W + cx] = d;
      for (const [dx, dy] of DIRS.filter((_, i) => i % 2 === 0)) {
        const nx = cx + dx;
        const ny = cy + dy;
        const k = key([nx, ny]);
        if (seen.has(k) || solid(nx, ny) || rows[ny][nx] === 'D' || OUTDOOR.has(rows[ny][nx])) continue;
        seen.add(k);
        todo.push([nx, ny]);
      }
    }
    roomTiles[d] = tiles;
  }

  // ---- guards
  const notes = spec.guards ?? {};
  const marked = new Set(guardsAt.map((g) => key(g.tile)));
  for (const k of Object.keys(notes)) if (!marked.has(k)) throw new Error(`level ${plan.id}: guard note at ${k}, but no guard stands there`);
  let dealt = 0;
  const roleTier = spec.roleTier ?? spec.tiers[spec.tiers.length - 1];
  const guards: GuardSpawn[] = guardsAt.map(({ tile, mark }) => {
    const note = notes[key(tile)] ?? {};
    for (const r of note.route ?? []) if (solid(r[0], r[1])) throw new Error(`level ${plan.id}: route of the guard at ${key(tile)} goes through ${key(r)}`);
    const facing = note.facing ?? openFacing(tile);
    const route = note.route?.length ? { route: [tile, ...note.route] } : {};
    if (mark === 'd') return { tile, facing, tier: 'dog', ...route };
    const role = note.role ?? ROLE_OF[mark];
    const tier = note.tier ?? (role ? roleTier : spec.tiers[dealt++ % spec.tiers.length]);
    return {
      tile,
      facing,
      tier,
      ...(role ? { role } : {}),
      ...route,
      ...(mark === 'k' ? { keycard: true } : {}),
      ...(mark === 'z' ? { asleep: true } : {}),
      ...(note.passive ? { passive: true } : {}),
    };
  });

  rows[spawn[1]][spawn[0]] = 'P';
  rows[X[1]][X[0]] = 'X';
  const cameras: CameraSpawn[] = camerasAt.map((t) => ({ tile: t, facing: spec.cameras?.[key(t)] ?? openFacing(t) }));
  const data: RoomData = {
    id: plan.id,
    rows: rows.map((r) => r.join('')),
    guards,
    objective,
    civilians,
    cameras,
    ...(consoleAt ? { console: consoleAt } : {}),
    locks,
  };

  // ---- lights: ceiling lamps over each lit room, every few tiles; the level's outdoor lamps
  const lamps: { x: number; y: number; street?: boolean }[] = [];
  for (const d of spec.lit ?? '') {
    const tiles = roomTiles[d];
    if (!tiles) throw new Error(`level ${plan.id}: lit room ${d} is not indoors on the plan`);
    const xs = tiles.map((t) => t[0]);
    const ys = tiles.map((t) => t[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const inRoom = new Set(tiles.map(key));
    const step = 5;
    const nx = Math.max(1, Math.round((x1 - x0 + 1) / step));
    const ny = Math.max(1, Math.round((y1 - y0 + 1) / step));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const lx = Math.round(x0 + ((i + 0.5) * (x1 - x0 + 1)) / nx - 0.5);
      const ly = Math.round(y0 + ((j + 0.5) * (y1 - y0 + 1)) / ny - 0.5);
      // On the room's floor if the middle is furniture or outside it: the nearest tile that is.
      let best: Tile = [lx, ly];
      if (!inRoom.has(key(best))) {
        let bd = Infinity;
        for (const t of tiles) {
          const dd = (t[0] - lx) ** 2 + (t[1] - ly) ** 2;
          if (dd < bd) {
            bd = dd;
            best = t;
          }
        }
      }
      lamps.push({ x: best[0], y: best[1] });
    }
  }
  for (const [x, y] of spec.lamps ?? []) lamps.push({ x, y, street: true });

  const men = guards.filter((g) => g.tier !== 'dog').length;
  const size: BuildingSize = men <= 6 ? 'Small' : men <= 12 ? 'Medium' : 'Large';
  return {
    data,
    cols: 0,
    rows: 0,
    rooms: [],
    links: [],
    doors,
    entrances: [],
    objectiveRoom: -1,
    type: 'story',
    typeName: spec.name,
    size,
    objective,
    ...(item ? { item } : {}),
    hideSpots,
    depth: new Map(),
    spawn,
    exit: X,
    lamps,
    story: {
      level: plan.id,
      roomGrid: roomGrid.join(''),
      roomNames: plan.key,
      fuses,
      lockers,
      marks,
      starts: { P, Q },
    },
  };
}

/** The room digit at a tile of a story map ('.' for none, ',' outdoors). */
export function roomAt(s: StoryMap, cols: number, x: number, y: number): string {
  return s.roomGrid[y * cols + x] ?? ',';
}
