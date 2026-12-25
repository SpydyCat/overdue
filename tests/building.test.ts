import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { DIFFICULTIES } from '../src/data/missionTags';
import { PREFABS } from '../src/data/prefabs';
import { BUILDING_TYPES } from '../src/data/buildingTypes';
import { guardCanSee, makeGuard } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { ENEMY_TYPES } from '../src/data/enemies';
import { hasLineOfSight } from '../src/logic/geometry';
import { findPath } from '../src/logic/pathfinding';
import { objectiveDistance } from '../src/logic/building';
import { Rng } from '../src/logic/rng';
import { parseRoom, type Room } from '../src/logic/room';
import { baseCode } from '../src/logic/seed';
import { building } from './helpers';

const TS = CONFIG.tileSize;
const DIFFS = Object.keys(DIFFICULTIES);
// 200 seeds spread over all the difficulties.
const SEEDS = Array.from({ length: 200 }, (_, i) => `${baseCode(i * 2654435761 + 17)}-${DIFFS[i % DIFFS.length]}-SSNT-NLL`);

/** Every non-wall tile reachable from (x, y), walking through doors. */
function flood(room: Room, start: [number, number]): Set<string> {
  const seen = new Set([start.join(',')]);
  const stack = [start];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!room.isWall(x + dx, y + dy) && !seen.has(k)) {
        seen.add(k);
        stack.push([x + dx, y + dy]);
      }
    }
  }
  return seen;
}

const tileOf = (p: { x: number; y: number }): [number, number] => [Math.floor(p.x / TS), Math.floor(p.y / TS)];

describe('prefabs', () => {
  const { cellW, cellH } = CONFIG.building;
  for (const pf of PREFABS) {
    it(`${pf.id} is well formed`, () => {
      const w = pf.size[0] * cellW - 1;
      const h = pf.size[1] * cellH - 1;
      expect(pf.rows).toHaveLength(h);
      for (const r of pf.rows) expect(r).toHaveLength(w);
      expect(pf.rows.join('').includes('o'), `${pf.id} needs an objective spot`).toBe(true);
      // Clear outer ring, so doors can go anywhere along a wall.
      pf.rows.forEach((r, y) =>
        [...r].forEach((c, x) => {
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) expect(c, `${pf.id} ${x},${y}`).not.toBe('#');
        }),
      );
      // All floor connected.
      const room = parseRoom({ id: pf.id, rows: pf.rows.map((r, y) => (y === 0 ? 'P' + r.slice(1) : r)), guards: [] }, TS);
      const floor = pf.rows.join('').replace(/#/g, '').length;
      expect(flood(room, [0, 0]).size).toBe(floor);
    });
  }

  it('every room size the generator may pick has a prefab', () => {
    for (const [shape, weight] of Object.entries(CONFIG.building.shapeWeights)) {
      if (weight > 0) expect(PREFABS.some((p) => `${p.size[0]}x${p.size[1]}` === shape), shape).toBe(true);
    }
  });
});

describe('building generation over 200 seeds', () => {
  it('the same seed always gives the same building', () => {
    for (const s of SEEDS.slice(0, 40)) expect(building(s)).toEqual(building(s));
  });

  it('every building is fully connected and the exit is reachable from the start', () => {
    for (const s of SEEDS) {
      const room = parseRoom(building(s).data, TS);
      const reach = flood(room, tileOf(room.spawn));
      const floor = room.rows * room.cols - building(s).data.rows.join('').split('').filter((c) => c === '#' || c === '%').length;
      expect(reach.size, s).toBe(floor);
      expect(reach.has(tileOf({ x: room.exit!.x, y: room.exit!.y }).join(',')), s).toBe(true);
    }
  });

  it('the player starts and extracts outdoors, and the objective is inside', () => {
    for (const s of SEEDS) {
      const b = building(s);
      const room = parseRoom(b.data, TS);
      expect(room.isOutdoors(...tileOf(room.spawn)), s).toBe(true);
      expect(room.isOutdoors(...tileOf({ x: room.exit!.x, y: room.exit!.y })), s).toBe(true);
      expect(room.isOutdoors(...tileOf(room.objective!)), s).toBe(false);
      expect(b.rooms[b.objectiveRoom].floor.some(([x, y]) => x === b.objective[0] && y === b.objective[1]), s).toBe(true);
    }
  });

  it('entrances are on the far side of the building from the objective', () => {
    let totalDepth = 0;
    let deepBuildings = 0;
    for (const s of SEEDS) {
      const b = building(s);
      const room = parseRoom(b.data, TS);
      expect(b.entrances.length, s).toBeGreaterThanOrEqual(1);
      expect(b.entrances.length, s).toBeLessThanOrEqual(CONFIG.building.entrances[1]);
      const maxDepth = Math.max(...b.depth.values());
      for (const e of b.entrances) {
        // A real door from the yard into a room.
        const [x, y] = e.tile;
        const sides = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const;
        expect(sides.some(([sx, sy]) => room.isOutdoors(sx, sy)), s).toBe(true);
        expect(sides.some(([sx, sy]) => !room.isOutdoors(sx, sy) && !room.isWall(sx, sy)), s).toBe(true);
        expect(b.depth.get(e.room)!, s).toBeGreaterThanOrEqual(Math.ceil(CONFIG.building.entranceMinDepth * maxDepth));
        totalDepth += b.depth.get(e.room)!;
      }
      if (maxDepth >= 3) deepBuildings++;
      // No way in other than the entrances: every door touching the yard is one of them.
      const yardDoors = room.doors.filter((d) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => room.isOutdoors(d.col + dx, d.row + dy)));
      expect(yardDoors.length, s).toBe(b.entrances.length);
    }
    // On average you walk through at least two rooms to reach the objective.
    expect(totalDepth / SEEDS.reduce((n, s) => n + building(s).entrances.length, 0)).toBeGreaterThanOrEqual(2);
    expect(deepBuildings).toBeGreaterThan(SEEDS.length / 2);
  });

  it('no entrance is ever close to the objective, in any building type', () => {
    const far = CONFIG.building.objectiveFar;
    const seen: Record<string, number> = {};
    // The first is a gas station that used to be one room with the documents by its door.
    const seeds = ['8GPQGV-MDM-NTLB-NLL', ...Array.from({ length: 1500 }, (_, i) => `${baseCode(i * 7919 + 5)}-MDM-NTLB-NLL`)];
    for (const s of seeds) {
      const b = building(s);
      const d = objectiveDistance(b);
      expect(d.rooms, `${s} ${b.type} rooms`).toBeGreaterThanOrEqual(far.rooms);
      expect(d.walk, `${s} ${b.type} walk`).toBeGreaterThanOrEqual(far.walk);
      expect(d.share, `${s} ${b.type} share`).toBeGreaterThanOrEqual(far.share);
      expect(d.straight, `${s} ${b.type} straight`).toBeGreaterThanOrEqual(far.straight);
      seen[b.type] = (seen[b.type] ?? 0) + 1;
    }
    for (const t of BUILDING_TYPES) expect(seen[t.id] ?? 0, t.id).toBeGreaterThan(20);
  });

  it('a layout drawn again is still the same for every difficulty and mission', () => {
    const a = building('8GPQGV-RKE-NTLB-NLL');
    for (const tags of ['MDM-SSNT-NLL', 'PSB-RSCU-XGRD', 'HRD-DSTYR-BLKT']) {
      const b = building(`8GPQGV-${tags}`);
      expect(b.type).toBe('gas-station');
      expect(b.data.rows).toEqual(a.data.rows);
      expect(b.objective).toEqual(a.objective);
    }
  });

  it('guards stand indoors, one always holds the objective room, and none can see the start', () => {
    const type = ENEMY_TYPES.guard;
    for (const s of SEEDS) {
      const b = building(s);
      const room = parseRoom(b.data, TS);
      const blockers = [...room.walls, ...room.doors.map((d) => d.rect)]; // doors start closed
      const world = {
        los: (a: { x: number; y: number }, c: { x: number; y: number }) => hasLineOfSight(a, c, blockers),
        clearShot: () => true,
        findPath: () => null,
        randomFloorNear: () => null,
        exitPoint: () => null,
        rng: new Rng(1),
      };
      const objectiveTiles = new Set(b.rooms[b.objectiveRoom].floor.map((t) => t.join(',')));
      const holder = b.data.guards.find((g) => objectiveTiles.has(g.tile.join(',')));
      expect(holder, `${s} nobody guards the objective`).toBeDefined();
      expect(holder!.route, `${s} objective guard wanders off`).toBeUndefined();
      const seen = new Set<string>();
      for (const g of room.guards) {
        const t = tileOf(g.pos).join(',');
        if (g.tier !== 'dog') expect(room.isOutdoors(...tileOf(g.pos)), `${s} guard outdoors`).toBe(false); // dogs roam the yard
        expect(seen.has(t), `${s} two guards on ${t}`).toBe(false);
        seen.add(t);
        const guard = makeGuard(makeCharacter('g', 'enemy', g.pos, g.facing, 14, 0), 'g', type, 0.2, g.route);
        expect(guardCanSee(guard, room.spawn, world, CONFIG.ai), s).toBe(false);
      }
      const diff = CONFIG.difficulty[s.split('-')[1] as keyof typeof CONFIG.difficulty];
      expect(room.guards.length, s).toBeGreaterThanOrEqual(diff.minGuards);
    }
  });

  it('patrol routes are walkable', () => {
    for (const s of SEEDS.slice(0, 60)) {
      const room = parseRoom(building(s).data, TS);
      for (const g of room.guards) {
        for (let i = 0; i < g.route.length; i++) {
          const path = findPath(room, room.walls, TS, g.route[i], g.route[(i + 1) % g.route.length], CONFIG.pathfinding.clearance);
          expect(path, s).not.toBeNull();
        }
      }
    }
  });

  it('changing the difficulty or mission tag keeps the layout and objective, and only the guards change', () => {
    let fewer = 0;
    for (let i = 0; i < 50; i++) {
      const base = baseCode(i * 7919 + 3);
      const easy = building(`${base}-ESY-SSNT-NLL`);
      const hard = building(`${base}-PSB-NTLB-NLL`);
      expect(hard.data.rows).toEqual(easy.data.rows);
      expect(hard.data.objective).toEqual(easy.data.objective);
      expect(hard.entrances).toEqual(easy.entrances);
      expect(building(`${base}-ESY-DSTYR-NLL`).data.guards).toEqual(easy.data.guards);
      if (easy.data.guards.length < hard.data.guards.length) fewer++;
    }
    expect(fewer).toBe(50);
  });

  it('produces varied buildings', () => {
    const layouts = new Set(SEEDS.map((s) => building(s).data.rows.join('\n')));
    expect(layouts.size).toBeGreaterThan(190);
  });
});

describe('building types and modifiers', () => {
  it('each difficulty caps its guard count, with extra guards on top', () => {
    for (const s of SEEDS) {
      const b = building(s);
      const d = CONFIG.difficulty[s.split('-')[1] as keyof typeof CONFIG.difficulty];
      const mul = BUILDING_TYPES.find((t) => t.id === b.type)?.guardMul ?? 1; // the slums and the cartel keep more
      expect(b.data.guards.filter((g) => g.tier !== 'dog').length, s).toBeLessThanOrEqual(Math.round(d.maxGuards * mul));
    }
    const x = CONFIG.modifiers.extraGuards;
    const big = building(`${baseCode(17)}-PSB-SSNT-XGRD`);
    expect(big.data.guards.length).toBeLessThanOrEqual(Math.round(CONFIG.difficulty.PSB.maxGuards * x.mul) + x.add);
  });

  it('every building type comes up, and they differ', () => {
    const byType: Record<string, number[]> = {};
    for (const s of SEEDS) {
      const b = building(s);
      (byType[b.type] ??= []).push(b.rooms.length);
    }
    expect(Object.keys(byType).sort()).toEqual(BUILDING_TYPES.map((t) => t.id).sort());
    const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(avg(byType.mansion)).toBeGreaterThan(avg(byType.warehouse)); // many small rooms vs big floors
    expect(avg(byType.safehouse)).toBeLessThan(avg(byType.office));
    expect(avg(byType.compound)).toBeGreaterThan(avg(byType.safehouse));
  });

  it('only uses prefabs made for the building type (or the types it borrows from)', () => {
    for (const s of SEEDS.slice(0, 60)) {
      const b = building(s);
      const t = BUILDING_TYPES.find((x) => x.id === b.type)!;
      const uses = [t.id, ...(t.prefabTypes ?? [])];
      for (const r of b.rooms) expect(PREFABS.find((p) => p.id === r.prefab)!.types.some((x) => uses.includes(x)), `${s} ${r.prefab}`).toBe(true);
    }
  });

  it('extra guards (XGRD) adds guards without changing the building', () => {
    for (let i = 0; i < 30; i++) {
      const base = baseCode(i * 31 + 5);
      const plain = building(`${base}-MDM-SSNT-NLL`);
      const extra = building(`${base}-MDM-SSNT-XGRD`);
      expect(extra.data.rows).toEqual(plain.data.rows);
      expect(extra.data.guards.length).toBeGreaterThan(plain.data.guards.length);
    }
  });
});

describe('sites: settings, roads, lots and water', () => {
  const sited = SEEDS.map((s) => ({ s, b: building(s) })).filter(({ b }) => b.site);

  it('every setting comes up, and every building has a site', () => {
    expect(sited.length).toBe(SEEDS.length);
    expect(new Set(sited.map(({ b }) => b.site!.setting))).toEqual(new Set(['lot', 'summer', 'desert', 'winter', 'highway']));
  });

  it('the site belongs to the code: other tags keep it', () => {
    for (let i = 0; i < 30; i++) {
      const base = baseCode(i * 131 + 7);
      const a = building(`${base}-ESY-SSNT-NLL`);
      const b = building(`${base}-PSB-DSTYR-XGRD`);
      expect(b.site).toEqual(a.site);
      expect(b.data.rows).toEqual(a.data.rows);
    }
  });

  it('every piece of site cover is cover, and every cover tile is in a piece', () => {
    for (const { s, b } of sited) {
      const tiles = new Set<string>();
      for (const p of b.site!.pieces) {
        for (let j = 0; j < p.h; j++) {
          for (let i = 0; i < p.w; i++) {
            expect(b.data.rows[p.y + j][p.x + i], `${s} ${p.kind}`).toBe('%');
            tiles.add(`${p.x + i},${p.y + j}`);
          }
        }
      }
      b.data.rows.forEach((r, y) => [...r].forEach((c, x) => c === '%' && expect(tiles.has(`${x},${y}`), `${s} ${x},${y}`).toBe(true)));
    }
  });

  it('roads run off the map at both ends', () => {
    const roads = sited.filter(({ b }) => b.site!.road);
    expect(roads.length).toBeGreaterThan(40);
    for (const { s, b } of roads) {
      const road = b.site!.road!;
      const room = parseRoom(b.data, TS);
      const vertical = road.side === 'left' || road.side === 'right';
      const lane = road.at + 2; // a middle lane, from the map edge
      const ends: [number, number][] = vertical
        ? [0, room.rows - 1].map((y) => [road.side === 'left' ? lane : room.cols - 1 - lane, y])
        : [0, room.cols - 1].map((x) => [x, road.side === 'top' ? lane : room.rows - 1 - lane]);
      for (const [x, y] of ends) expect(room.isWall(x, y) && b.data.rows[y][x] !== '%', `${s} ${x},${y}`).toBe(false);
    }
  });

  it('highway sites are an island: water all round, open only where the highway runs', () => {
    const islands = sited.filter(({ b }) => b.site!.setting === 'highway');
    expect(islands.length).toBeGreaterThan(3);
    for (const { s, b } of islands) {
      const room = parseRoom(b.data, TS);
      const road = b.site!.road!;
      expect(road.highway).toBe(true);
      expect(room.exits.length, s).toBeGreaterThan(0);
      for (const e of room.exits) {
        const [x, y] = tileOf(e);
        const along = road.side === 'left' || road.side === 'right' ? x : y;
        const fromEdge = road.side === 'left' || road.side === 'top' ? along : (road.side === 'right' ? room.cols : room.rows) - 1 - along;
        expect(fromEdge >= road.at && fromEdge < road.at + road.width, `${s} exit ${x},${y}`).toBe(true);
      }
    }
  });

  it('a gas station always has its fuel bay by the road, with the pump island as cover', () => {
    const stations = sited.filter(({ b }) => b.type === 'gas-station');
    expect(stations.length).toBeGreaterThan(3);
    for (const { s, b } of stations) {
      expect(b.site!.station, s).not.toBeNull();
      expect(b.site!.pieces.some((p) => p.kind === 'canopy'), s).toBe(true);
    }
  });
});
