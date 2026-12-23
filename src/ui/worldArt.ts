// Lays the cel-shaded tiles (src/art3d) over a building: floors by room, walls, furniture, outdoor
// cover, roads and the fuel bay, and the fixed lights (one per room cell, some switched off, street
// lamps outside). Rendering only: the walls you collide with and see past are still the rectangles
// from logic/room.ts.
import Phaser from 'phaser';
import { ART_KEYS, ART_RES, EXTRUDE } from '../art3d';
import { CAR_SPRITES, WORLD_TILES } from '../art3d/world';
import { CONFIG } from '../config';
import { BAY, COVER, FLOOR, FLOOR_DEFAULT, FURNITURE, FURNITURE_DEFAULT, GROUND, OIL, PUMP_TILES, SITE_ART, WATER, wallTile, type TileRef } from '../data/art';
import { roadIndex, type Building } from '../logic/building';
import type { Rect } from '../logic/room';
import { visionPolygon } from '../logic/vision';
import type { World3D } from '../render3d/world';
import { levelColor, type StaticLight } from './look';

const TILE_GID = new Map(WORLD_TILES.map((name, i) => [name, i + 1]));
/** A world tile's index in a tilemap made with worldTileset (1-based; 0 is no tile). */
export function tileGid(ref: TileRef): number {
  const g = TILE_GID.get(ref);
  if (g === undefined) throw new Error(`no world tile called ${ref}`);
  return g;
}

/**
 * Sheet px each tile reaches over the next. Tiles that only meet edge to edge can leave a crack a
 * pixel wide where a shared edge falls just so between pixels (the GPU rounds the two sides apart).
 * The camera's grade draws the world without anti-aliasing, so the dark background showed through
 * as a line across the whole screen. Overlapping by a sliver (hundredths of a screen pixel) closes it.
 */
const TILE_OVERLAP = 1 / 16;

/** A tilemap over the world sheet, one tile per game tile (make its layers with worldLayer). */
export function worldTilemap(scene: Phaser.Scene, cols: number, rows: number): { map: Phaser.Tilemaps.Tilemap; tileset: Phaser.Tilemaps.Tileset } {
  const ts = Math.round(CONFIG.tileSize * ART_RES); // the sheet's tiles are finer than game tiles
  // Phaser steps a tile along the map's grid but draws it at the tileset's size: a grid a sliver
  // finer than the tiles lets each overlap the next (TILE_OVERLAP); worldLayer scales the grid back.
  const step = ts - TILE_OVERLAP;
  const map = scene.make.tilemap({ tileWidth: step, tileHeight: step, width: cols, height: rows });
  const tileset = map.addTilesetImage('world', ART_KEYS.world, ts, ts, EXTRUDE, EXTRUDE * 2, 1)!;
  return { map, tileset };
}

/** A blank layer of a worldTilemap, scaled so its grid steps are game tiles. */
export function worldLayer(map: Phaser.Tilemaps.Tilemap, name: string, tileset: Phaser.Tilemaps.Tileset): Phaser.Tilemaps.TilemapLayer {
  return map.createBlankLayer(name, tileset)!.setScale(CONFIG.tileSize / map.tileWidth);
}

/** A fixed hash of a few integers and a string: picks tile variants and dark rooms the same way every time. */
export function hash(s: string, ...n: number[]): number {
  let h = 2166136261;
  const mix = (c: number) => {
    h ^= c;
    h = Math.imul(h, 16777619);
  };
  for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i));
  for (const v of n) mix(v & 0xffff), mix(v >>> 16);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const pick = <T>(list: readonly T[], r: number) => list[Math.floor(r * list.length) % list.length];

/** The building's top-left wall tile. */
export const originOf = (b: Building): [number, number] => b.origin ?? [CONFIG.building.outdoorMargin, CONFIG.building.outdoorMargin];

/** Which room (by index) each interior tile belongs to; -1 for walls between rooms and outside. */
function roomTiles(b: Building): Int16Array {
  const { cellW, cellH } = CONFIG.building;
  const [mx, my] = originOf(b);
  const cols = b.data.rows[0].length;
  const out = new Int16Array(cols * b.data.rows.length).fill(-1);
  b.rooms.forEach((r, i) => {
    const x0 = mx + r.cx * cellW + 1;
    const y0 = my + r.cy * cellH + 1;
    for (let y = y0; y < my + (r.cy + r.h) * cellH; y++) for (let x = x0; x < mx + (r.cx + r.w) * cellW; x++) out[y * cols + x] = i;
  });
  return out;
}

export interface WorldArt {
  floor: Phaser.Tilemaps.TilemapLayer;
  decals: Phaser.Tilemaps.TilemapLayer; // roads and the fuel bay, over the ground
  walls: Phaser.Tilemaps.TilemapLayer; // building walls: drawn over fog and light so rooms always read
  props: Phaser.Tilemaps.TilemapLayer; // furniture and cover: lit like the floor
  sprites: Phaser.GameObjects.Image[]; // cars, which do not fit the tile grid
  shadows: Phaser.GameObjects.Graphics;
  /** Glass, fences and bars on hand-built maps (see-through, so not wall tiles). */
  glass: Phaser.GameObjects.Graphics;
}

/** Optional swaps: other ground tiles; the live 3D view to stand walls, furniture and cover in. */
export interface ArtOptions {
  ground?: TileRef[];
  /** Walls, furniture, cover and cars go here instead of the tile layers (floors, roads, water stay tiles). */
  world?: World3D;
}

/**
 * Build the floor, wall and prop tile layers. Walls, props and their drop shadows take the given
 * mask (only what you can see is drawn). `wallDepth` puts the building walls above fog and light.
 */
export function buildWorldArt(
  scene: Phaser.Scene,
  b: Building,
  code: string,
  mask: Phaser.Display.Masks.GeometryMask,
  walls: Rect[],
  wallDepth: number,
  opts: ArtOptions = {},
): WorldArt {
  const rows = b.data.rows;
  const H = rows.length;
  const W = rows[0].length;
  const ts = CONFIG.tileSize;
  const { map, tileset } = worldTilemap(scene, W, H);
  const gid = tileGid;
  const floor = worldLayer(map, 'floor', tileset).setDepth(0);
  const decals = worldLayer(map, 'decals', tileset).setDepth(0.1);
  const wl = worldLayer(map, 'walls', tileset).setDepth(wallDepth).setMask(mask);
  const pl = worldLayer(map, 'props', tileset).setDepth(4).setMask(mask);
  const sprites: Phaser.GameObjects.Image[] = [];
  const w3 = opts.world;
  /** A furniture or cover tile, turned `rot`: a tile, or its piece in the 3D view. */
  const putProp = (ref: TileRef, x: number, y: number, rot = 0) => {
    if (w3) return w3.tile(ref, x, y, rot);
    const t = pl.putTileAt(gid(ref), x, y);
    if (rot) t.rotation = rot;
  };

  const owner = roomTiles(b);
  const prefabAt = (x: number, y: number) => {
    const i = owner[y * W + x];
    return i >= 0 ? b.rooms[i].prefab : null;
  };
  const ch = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? rows[y][x] : ',');
  const outdoor = (c: string) => c === ',' || c === '%' || c === 'P' || c === 'X' || c === '_' || c === '~' || c === ':';
  // Hand-built maps: paving, water, glass and fences, and furniture marked apart from walls.
  const glass = scene.add.graphics().setDepth(4).setMask(mask);
  const doneCover = new Set<number>();
  const pairedLeft = new Set<number>();

  // ---- the site: setting, road, paved ground, water
  const site = b.site;
  const siteArt = site ? SITE_ART[site.setting] : null;
  const [mx, my] = originOf(b);
  const BW = b.cols * CONFIG.building.cellW + 1;
  const BH = b.rows * CONFIG.building.cellH + 1;
  const inBuilding = (x: number, y: number) => x >= mx && x < mx + BW && y >= my && y < my + BH;
  const paved = (x: number, y: number) => !!site?.paved.some(([px, py, pw, ph]) => x >= px && x < px + pw && y >= py && y < py + ph);
  const road = site?.road ?? null;
  /** Lay a road tile: `i` across the road from the map edge, turned to run the road's way. */
  const putRoad = (layer: Phaser.Tilemaps.TilemapLayer, i: number, x: number, y: number) => {
    const t = layer.putTileAt(gid(siteArt!.road[i]), x, y);
    if (road!.side === 'right') t.flipX = true;
    if (road!.side === 'top') t.rotation = Math.PI / 2;
    if (road!.side === 'bottom') t.rotation = -Math.PI / 2;
  };
  const pieceAt = new Map<number, NonNullable<typeof site>['pieces'][number]>();
  for (const pc of site?.pieces ?? []) for (let j = 0; j < pc.h; j++) for (let i = 0; i < pc.w; i++) pieceAt.set((pc.y + j) * W + pc.x + i, pc);
  /** A building wall (not furniture, not the water round a highway). */
  const isWall = (x: number, y: number) => ch(x, y) === '#' && !prefabAt(x, y) && !(site?.water && !inBuilding(x, y));

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = ch(x, y);
      const r = hash(code, x, y);
      const prefab = prefabAt(x, y);
      // Floor under everything (furniture and cover are drawn over it with transparency).
      const ground = siteArt ? (paved(x, y) ? siteArt.asphalt : siteArt.ground) : (opts.ground ?? GROUND);
      const floorRefs = c === '_' ? SITE_ART.lot.asphalt : outdoor(c) ? ground : prefab ? (FLOOR[prefab] ?? FLOOR_DEFAULT) : FLOOR_DEFAULT;
      floor.putTileAt(gid(pick(floorRefs, r)), x, y);
      const ri = road ? roadIndex(road, W, H, x, y) : -1;
      if (ri >= 0 && c !== '#') putRoad(decals, ri, x, y);
      if (siteArt && outdoor(c) && c !== '%' && (ri >= 0 || paved(x, y)) && hash(code, 31337, x, y) < 0.012) pl.putTileAt(gid(OIL), x, y);

      if (c === '~') {
        wl.putTileAt(gid(WATER), x, y);
        continue;
      }
      if (c === ':' || c === ';') {
        // A fence outdoors, glass or bars indoors: a thin see-through line along the run.
        const across = ch(x - 1, y) === c || ch(x + 1, y) === c || !(ch(x, y - 1) === c || ch(x, y + 1) === c);
        glass.fillStyle(c === ':' ? 0x9a9a9a : levelColor(0xd8dcdc), c === ':' ? 0.6 : 0.45);
        if (across) glass.fillRect(x * ts, y * ts + ts * 0.4, ts, ts * 0.2);
        else glass.fillRect(x * ts + ts * 0.4, y * ts, ts * 0.2, ts);
        continue;
      }
      if (c === '=') {
        const k = y * W + x;
        if (pairedLeft.has(k - 1)) putProp(FURNITURE_DEFAULT.pair![1], x, y);
        else if (FURNITURE_DEFAULT.pair && ch(x + 1, y) === '=') {
          putProp(FURNITURE_DEFAULT.pair[0], x, y);
          pairedLeft.add(k);
        } else putProp(pick(FURNITURE_DEFAULT.single, r), x, y);
        continue;
      }
      if (c === '#') {
        if (site?.water && !inBuilding(x, y)) {
          // Water round a highway site; the bridge's edge where the highway is.
          if (ri >= 0) putRoad(wl, ri, x, y);
          else wl.putTileAt(gid(WATER), x, y);
          continue;
        }
        if (!prefab) {
          // A building wall, drawn to join the walls beside it.
          const n = isWall(x, y - 1);
          const e = isWall(x + 1, y);
          const s = isWall(x, y + 1);
          const w = isWall(x - 1, y);
          if (w3) w3.wall(x, y, (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0));
          else wl.putTileAt(gid(wallTile(n, e, s, w)), x, y);
          continue;
        }
        // Furniture: two-wide pieces where a run allows, singles elsewhere.
        const art = FURNITURE[prefab] ?? FURNITURE_DEFAULT;
        const k = y * W + x;
        if (pairedLeft.has(k - 1)) {
          putProp(art.pair![1], x, y);
        } else if (art.pair && ch(x + 1, y) === '#' && prefabAt(x + 1, y) === prefab) {
          putProp(art.pair[0], x, y);
          pairedLeft.add(k);
        } else {
          putProp(pick(art.single, r), x, y);
        }
      } else if (c === '%' && siteArt && pieceAt.has(y * W + x)) {
        const pc = pieceAt.get(y * W + x)!;
        if (pc.x !== x || pc.y !== y) continue; // drawn from its top-left tile
        drawPiece(pc, r);
      } else if (c === '%' && !doneCover.has(y * W + x)) {
        // Outdoor cover: find its footprint (1 or 2 tiles each way) and dress it.
        const w2 = ch(x + 1, y) === '%' && !doneCover.has(y * W + x + 1);
        const h2 = ch(x, y + 1) === '%';
        const mark = (dx: number, dy: number) => doneCover.add((y + dy) * W + x + dx);
        if (w2 && h2 && ch(x + 1, y + 1) === '%') {
          COVER.block.forEach((ref, i) => {
            putProp(ref, x + (i % 2), y + (i >> 1));
            mark(i % 2, i >> 1);
          });
        } else if (w2) {
          const car = pick(COVER.car, r);
          putProp(car[0], x, y);
          putProp(car[1], x + 1, y);
          mark(0, 0);
          mark(1, 0);
        } else if (h2) {
          // A car parked the other way: both halves turned a quarter.
          const car = pick(COVER.car, r);
          putProp(car[0], x, y, Math.PI / 2);
          putProp(car[1], x, y + 1, Math.PI / 2);
          mark(0, 0);
          mark(0, 1);
        } else {
          putProp(pick(COVER.single, r), x, y);
          mark(0, 0);
        }
      }
    }
  }

  // The fuel bay: asphalt beside the road (the road itself is already down), mirrored when the road
  // is on the right. Its pump island is the 'canopy' piece.
  if (site?.station && siteArt) {
    const { x: sx, y: sy, flip } = site.station;
    const { stationWidth: sw, stationHeight: sh, roadWidth } = CONFIG.building.site;
    for (let j = 0; j < sh; j++) {
      for (let i = roadWidth; i < sw; i++) decals.putTileAt(gid(BAY), sx + (flip ? sw - 1 - i : i), sy + j);
    }
  }

  /** A piece of site cover: a car sprite, a pump island, or scenery tiles. */
  function drawPiece(pc: NonNullable<typeof site>['pieces'][number], r: number): void {
    const across = pc.w >= pc.h;
    if (pc.kind === 'car' || pc.kind === 'police') {
      // The sprite's nose points up; turned to lie along the piece, either way round.
      const frame = pc.kind === 'police' ? CAR_SPRITES.indexOf('police') : Math.floor(hash(code, 4241, pc.x, pc.y) * (CAR_SPRITES.length - 1));
      const turn = (across ? Math.PI / 2 : 0) + (r < 0.5 ? Math.PI : 0);
      if (w3) return w3.car(frame, (pc.x + pc.w / 2) * ts, (pc.y + pc.h / 2) * ts, turn - Math.PI / 2);
      sprites.push(
        scene.add
          .image((pc.x + pc.w / 2) * ts, (pc.y + pc.h / 2) * ts, ART_KEYS.cars, frame)
          .setScale(1 / ART_RES)
          .setRotation(turn)
          .setDepth(4)
          .setMask(mask),
      );
      return;
    }
    if (pc.kind === 'pump' || pc.kind === 'canopy') {
      PUMP_TILES.forEach((ref, i) => putProp(ref, pc.x + (across ? i : 0), pc.y + (across ? 0 : i), across ? 0 : Math.PI / 2));
      return;
    }
    if (pc.kind === 'block') {
      COVER.block.forEach((ref, i) => putProp(ref, pc.x + (i % 2), pc.y + (i >> 1)));
      return;
    }
    for (let j = 0; j < pc.h; j++) for (let i = 0; i < pc.w; i++) putProp(pick(siteArt!.scenery, hash(code, pc.x + i, pc.y + j)), pc.x + i, pc.y + j);
  }

  // Drop shadows: walls and furniture cast a short dark band down and to the right (water does not).
  const shadows = scene.add.graphics().setDepth(0.5).setMask(mask);
  shadows.fillStyle(0x000000, 0.4);
  const isWater = (w: Rect) => {
    const tx = Math.floor(w.x / ts);
    const ty = Math.floor(w.y / ts);
    return !!site?.water && ch(tx, ty) === '#' && !inBuilding(tx, ty);
  };
  for (const w of walls) if (!isWater(w)) shadows.fillRect(w.x + 5, w.y + 7, w.w, w.h);
  w3?.finish();
  return { floor, decals, walls: wl, props: pl, sprites, shadows, glass };
}

/**
 * The fixed lights: a ceiling light in the middle of each room cell (switched off in some rooms,
 * chosen by the building code), and street lamps at the corners of the yard. Each is cut off by walls.
 */
export function staticLights(b: Building, code: string, walls: Rect[], isFloor: (x: number, y: number) => boolean): StaticLight[] {
  const L = CONFIG.look.lighting;
  const { cellW, cellH } = CONFIG.building;
  const [mx, my] = originOf(b);
  const ts = CONFIG.tileSize;
  const lights: StaticLight[] = [];
  const add = (x: number, y: number, radius: number, color: number) => {
    // Nudge the light onto open floor if the middle of the cell is furniture.
    let best = { x, y };
    if (!isFloor(x, y)) {
      let bd = Infinity;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const px = x + dx * ts;
          const py = y + dy * ts;
          const d = dx * dx + dy * dy;
          if (d < bd && isFloor(px, py)) {
            bd = d;
            best = { x: px, y: py };
          }
        }
      }
    }
    const poly = visionPolygon(best, 0, { fov: Math.PI * 2, range: radius, nearRadius: radius, rayStep: (2 * Math.PI) / 180 }, walls);
    lights.push({ pos: best, radius, color, poly });
  };
  // A hand-built map says where its lights are.
  if (b.lamps) {
    for (const l of b.lamps) {
      const at = [(l.x + 0.5) * ts, (l.y + 0.5) * ts] as const;
      if (l.street) add(at[0], at[1], L.streetLampRadius * ts, L.streetLamp);
      else add(at[0], at[1], Math.hypot(cellW, cellH) * 0.5 * ts * L.lampRadius, L.lamp);
    }
    return lights;
  }
  for (const r of b.rooms) {
    if (hash(code, 7919, r.id) < L.darkRoomChance) continue; // lights out in this room
    for (let cy = 0; cy < r.h; cy++) {
      for (let cx = 0; cx < r.w; cx++) {
        const x = (mx + (r.cx + cx) * cellW + cellW / 2 + 0.5) * ts;
        const y = (my + (r.cy + cy) * cellH + cellH / 2 + 0.5) * ts;
        add(x, y, Math.hypot(cellW, cellH) * 0.5 * ts * L.lampRadius, L.lamp);
      }
    }
  }
  // Street lamps just outside the building's corners.
  const x0 = (mx - 2.5) * ts;
  const y0 = (my - 2.5) * ts;
  const x1 = (mx + b.cols * cellW + 3.5) * ts;
  const y1 = (my + b.rows * cellH + 3.5) * ts;
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    if (hash(code, 104729, x, y) < 0.25) continue; // a broken one
    add(x, y, L.streetLampRadius * ts, L.streetLamp);
  }
  return lights;
}
