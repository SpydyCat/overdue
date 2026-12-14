// Lays the art tiles over a building: floors by room, brick walls, furniture, outdoor cover, and the
// fixed lights (one per room cell, some switched off, street lamps outside). Rendering only: the
// walls you collide with and see past are still the rectangles from logic/room.ts.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import {
  CAR_FRAMES,
  CAR_SCALE,
  COVER,
  FLOOR,
  FLOOR_DEFAULT,
  FURNITURE,
  FURNITURE_DEFAULT,
  GROUND,
  OIL,
  PUMP_TILES,
  SHEETS,
  SITE_ART,
  WALL,
  WALL_DEFAULT,
  WATER,
  type SheetId,
  type TileRef,
} from '../data/art';
import { roadIndex, type Building } from '../logic/building';
import type { Rect } from '../logic/room';
import { visionPolygon } from '../logic/vision';
import type { StaticLight } from './look';

const SRC = 16; // px per tile on the sheets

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

/** Optional swaps: another texture for the desert sheet, other ground tiles. */
export interface ArtOptions {
  desertKey?: string;
  ground?: TileRef[];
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
  const map = scene.make.tilemap({ tileWidth: SRC, tileHeight: SRC, width: W, height: H });
  // One tileset per sheet, numbered one after another.
  const first = {} as Record<SheetId, number>;
  const tilesets: Phaser.Tilemaps.Tileset[] = [];
  let next = 1;
  for (const [id, sh] of Object.entries(SHEETS) as [SheetId, (typeof SHEETS)[SheetId]][]) {
    const key = id === 'd' && opts.desertKey && scene.textures.exists(opts.desertKey) ? opts.desertKey : sh.key;
    if (!scene.textures.exists(key)) continue;
    first[id] = next;
    tilesets.push(map.addTilesetImage(id, key, SRC, SRC, 0, 0, next)!);
    next += sh.cols * sh.rows;
  }
  const gid = (ref: TileRef) => {
    const i = ref.indexOf(':');
    return first[ref.slice(0, i) as SheetId] + Number(ref.slice(i + 1));
  };
  const floor = map.createBlankLayer('floor', tilesets)!.setScale(ts / SRC).setDepth(0);
  const decals = map.createBlankLayer('decals', tilesets)!.setScale(ts / SRC).setDepth(0.1);
  const wl = map.createBlankLayer('walls', tilesets)!.setScale(ts / SRC).setDepth(wallDepth).setMask(mask);
  const pl = map.createBlankLayer('props', tilesets)!.setScale(ts / SRC).setDepth(4).setMask(mask);
  const sprites: Phaser.GameObjects.Image[] = [];

  const owner = roomTiles(b);
  const prefabAt = (x: number, y: number) => {
    const i = owner[y * W + x];
    return i >= 0 ? b.rooms[i].prefab : null;
  };
  const ch = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? rows[y][x] : ',');
  const outdoor = (c: string) => c === ',' || c === '%' || c === 'P' || c === 'X' || c === '_' || c === '~' || c === ':';
  // Hand-built maps: paving, water, glass and fences, and furniture marked apart from walls.
  const glass = scene.add.graphics().setDepth(4).setMask(mask);
  const wallRefs = WALL[b.type] ?? WALL_DEFAULT;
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
    const r = siteArt!.road;
    const sh = SHEETS[r.sheet];
    const along = road!.side === 'left' || road!.side === 'right' ? y : x;
    const t = layer.putTileAt(gid(`${r.sheet}:${(along % sh.rows) * sh.cols + r.cols[i]}`), x, y);
    if (road!.side === 'right') t.flipX = true;
    if (road!.side === 'top') t.rotation = Math.PI / 2;
    if (road!.side === 'bottom') t.rotation = -Math.PI / 2;
  };
  const pieceAt = new Map<number, NonNullable<typeof site>['pieces'][number]>();
  for (const pc of site?.pieces ?? []) for (let j = 0; j < pc.h; j++) for (let i = 0; i < pc.w; i++) pieceAt.set((pc.y + j) * W + pc.x + i, pc);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = ch(x, y);
      const r = hash(code, x, y);
      const prefab = prefabAt(x, y);
      // Floor under everything (furniture and cover are drawn over it with transparency).
      const ground = siteArt ? (paved(x, y) ? [siteArt.asphalt] : siteArt.ground) : (opts.ground ?? GROUND);
      const floorRefs = c === '_' ? [SITE_ART.lot.asphalt] : outdoor(c) ? ground : prefab ? (FLOOR[prefab] ?? FLOOR_DEFAULT) : FLOOR_DEFAULT;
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
        glass.fillStyle(c === ':' ? 0x9aa5b1 : 0x9fd8ff, c === ':' ? 0.55 : 0.4);
        if (across) glass.fillRect(x * ts, y * ts + ts * 0.4, ts, ts * 0.2);
        else glass.fillRect(x * ts + ts * 0.4, y * ts, ts * 0.2, ts);
        continue;
      }
      if (c === '=') {
        const k = y * W + x;
        if (pairedLeft.has(k - 1)) pl.putTileAt(gid(FURNITURE_DEFAULT.pair![1]), x, y);
        else if (FURNITURE_DEFAULT.pair && ch(x + 1, y) === '=') {
          pl.putTileAt(gid(FURNITURE_DEFAULT.pair[0]), x, y);
          pairedLeft.add(k);
        } else pl.putTileAt(gid(pick(FURNITURE_DEFAULT.single, r)), x, y);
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
          wl.putTileAt(gid(pick(wallRefs, r)), x, y); // building wall
          continue;
        }
        // Furniture: two-wide pieces where a run allows, singles elsewhere.
        const art = FURNITURE[prefab] ?? FURNITURE_DEFAULT;
        const k = y * W + x;
        if (pairedLeft.has(k - 1)) {
          pl.putTileAt(gid(art.pair![1]), x, y);
        } else if (art.pair && ch(x + 1, y) === '#' && prefabAt(x + 1, y) === prefab) {
          pl.putTileAt(gid(art.pair[0]), x, y);
          pairedLeft.add(k);
        } else {
          pl.putTileAt(gid(pick(art.single, r)), x, y);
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
            pl.putTileAt(gid(ref), x + (i % 2), y + (i >> 1));
            mark(i % 2, i >> 1);
          });
        } else if (w2) {
          const car = pick(COVER.car, r);
          pl.putTileAt(gid(car[0]), x, y);
          pl.putTileAt(gid(car[1]), x + 1, y);
          mark(0, 0);
          mark(1, 0);
        } else if (h2) {
          // A car parked the other way: both halves turned a quarter, front at the top.
          const car = pick(COVER.car, r);
          const a = pl.putTileAt(gid(car[0]), x, y);
          const bt = pl.putTileAt(gid(car[1]), x, y + 1);
          a.rotation = bt.rotation = Math.PI / 2;
          mark(0, 0);
          mark(0, 1);
        } else {
          pl.putTileAt(gid(pick(COVER.single, r)), x, y);
          mark(0, 0);
        }
      }
    }
  }

  // The fuel bay: the whole stamp over the road, mirrored when the road is on the right.
  if (site?.station && siteArt) {
    const { x: sx, y: sy, flip } = site.station;
    const sh = SHEETS[siteArt.station];
    for (let j = 0; j < sh.rows; j++) {
      for (let i = 0; i < sh.cols; i++) {
        const t = decals.putTileAt(gid(`${siteArt.station}:${j * sh.cols + i}`), sx + (flip ? sh.cols - 1 - i : i), sy + j);
        t.flipX = flip;
      }
    }
  }

  /** A piece of site cover: a car sprite, a pump island, or scenery tiles. */
  function drawPiece(pc: NonNullable<typeof site>['pieces'][number], r: number): void {
    const across = pc.w >= pc.h;
    if (pc.kind === 'car' || pc.kind === 'police') {
      const f = pc.kind === 'police' ? CAR_FRAMES.police : CAR_FRAMES.car;
      const sheet = pc.kind === 'police' ? SHEETS.pol : SHEETS.cars;
      if (!scene.textures.exists(sheet.key)) return;
      const row = Math.floor(hash(code, 4241, pc.x, pc.y) * f.rows);
      const frame = row * f.cols + pick(across ? f.horizontal : f.vertical, r);
      sprites.push(
        scene.add
          .image((pc.x + pc.w / 2) * ts, (pc.y + pc.h / 2) * ts, sheet.key, String(frame))
          .setScale(CAR_SCALE)
          .setDepth(4)
          .setMask(mask),
      );
      return;
    }
    if (pc.kind === 'pump') {
      PUMP_TILES.forEach((n, i) => {
        const t = pl.putTileAt(gid(`${siteArt!.station}:${n}`), pc.x + (across ? i : 0), pc.y + (across ? 0 : i));
        if (!across) t.rotation = Math.PI / 2;
      });
      return;
    }
    if (pc.kind === 'canopy') return; // part of the fuel bay stamp
    if (pc.kind === 'block') {
      COVER.block.forEach((ref, i) => pl.putTileAt(gid(ref), pc.x + (i % 2), pc.y + (i >> 1)));
      return;
    }
    for (let j = 0; j < pc.h; j++) for (let i = 0; i < pc.w; i++) pl.putTileAt(gid(pick(siteArt!.scenery, hash(code, pc.x + i, pc.y + j))), pc.x + i, pc.y + j);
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
  wl.setTint(0xb4aeaa); // walls a shade darker than the sheet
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
