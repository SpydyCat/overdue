// Lays the art tiles over a building: floors by room, brick walls, furniture, outdoor cover, and the
// fixed lights (one per room cell, some switched off, street lamps outside). Rendering only: the
// walls you collide with and see past are still the rectangles from logic/room.ts.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import {
  COVER,
  FLOOR,
  FLOOR_DEFAULT,
  FURNITURE,
  FURNITURE_DEFAULT,
  GROUND,
  SHEETS,
  WALL,
  WALL_DEFAULT,
  type TileRef,
} from '../data/art';
import type { Building } from '../logic/building';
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

/** Which room (by index) each interior tile belongs to; -1 for walls between rooms and outside. */
function roomTiles(b: Building): Int16Array {
  const { cellW, cellH, outdoorMargin: m } = CONFIG.building;
  const cols = b.data.rows[0].length;
  const out = new Int16Array(cols * b.data.rows.length).fill(-1);
  b.rooms.forEach((r, i) => {
    const x0 = m + r.cx * cellW + 1;
    const y0 = m + r.cy * cellH + 1;
    for (let y = y0; y < m + (r.cy + r.h) * cellH; y++) for (let x = x0; x < m + (r.cx + r.w) * cellW; x++) out[y * cols + x] = i;
  });
  return out;
}

export interface WorldArt {
  floor: Phaser.Tilemaps.TilemapLayer;
  walls: Phaser.Tilemaps.TilemapLayer; // building walls: drawn over fog and light so rooms always read
  props: Phaser.Tilemaps.TilemapLayer; // furniture and cover: lit like the floor
  shadows: Phaser.GameObjects.Graphics;
}

/**
 * Build the floor, wall and prop tile layers. Walls, props and their drop shadows take the given
 * mask (only what you can see is drawn). `wallDepth` puts the building walls above fog and light.
 */
/** Raids swap in their own desert sheet and sand tiles. */
export interface ArtOptions {
  desertKey?: string;
  ground?: TileRef[];
}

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
  const dCount = SHEETS.d.cols * SHEETS.d.rows;
  const tsD = map.addTilesetImage('d', opts.desertKey && scene.textures.exists(opts.desertKey) ? opts.desertKey : SHEETS.d.key, SRC, SRC, 0, 0, 1)!;
  const tsC = map.addTilesetImage('c', SHEETS.c.key, SRC, SRC, 0, 0, 1 + dCount)!;
  const gid = (ref: TileRef) => (ref[0] === 'd' ? 1 : 1 + dCount) + Number(ref.slice(2));
  const floor = map.createBlankLayer('floor', [tsD, tsC])!.setScale(ts / SRC).setDepth(0);
  const wl = map.createBlankLayer('walls', [tsD, tsC])!.setScale(ts / SRC).setDepth(wallDepth).setMask(mask);
  const pl = map.createBlankLayer('props', [tsD, tsC])!.setScale(ts / SRC).setDepth(4).setMask(mask);

  const owner = roomTiles(b);
  const prefabAt = (x: number, y: number) => {
    const i = owner[y * W + x];
    return i >= 0 ? b.rooms[i].prefab : null;
  };
  const ch = (x: number, y: number) => (x >= 0 && y >= 0 && x < W && y < H ? rows[y][x] : ',');
  const outdoor = (c: string) => c === ',' || c === '%' || c === 'P' || c === 'X';
  const wallRefs = WALL[b.type] ?? WALL_DEFAULT;
  const doneCover = new Set<number>();
  const pairedLeft = new Set<number>();

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = ch(x, y);
      const r = hash(code, x, y);
      const prefab = prefabAt(x, y);
      // Floor under everything (furniture and cover are drawn over it with transparency).
      const floorRefs = outdoor(c) ? (opts.ground ?? GROUND) : prefab ? (FLOOR[prefab] ?? FLOOR_DEFAULT) : FLOOR_DEFAULT;
      floor.putTileAt(gid(pick(floorRefs, r)), x, y);

      if (c === '#') {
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

  // Drop shadows: walls and furniture cast a short dark band down and to the right.
  const shadows = scene.add.graphics().setDepth(0.5).setMask(mask);
  shadows.fillStyle(0x000000, 0.4);
  for (const w of walls) shadows.fillRect(w.x + 5, w.y + 7, w.w, w.h);
  wl.setTint(0xb4aeaa); // walls a shade darker than the sheet
  return { floor, walls: wl, props: pl, shadows };
}

/**
 * The fixed lights: a ceiling light in the middle of each room cell (switched off in some rooms,
 * chosen by the building code), and street lamps at the corners of the yard. Each is cut off by walls.
 */
export function staticLights(b: Building, code: string, walls: Rect[], isFloor: (x: number, y: number) => boolean): StaticLight[] {
  const L = CONFIG.look.lighting;
  const { cellW, cellH, outdoorMargin: m } = CONFIG.building;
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
  for (const r of b.rooms) {
    if (hash(code, 7919, r.id) < L.darkRoomChance) continue; // lights out in this room
    for (let cy = 0; cy < r.h; cy++) {
      for (let cx = 0; cx < r.w; cx++) {
        const x = (m + (r.cx + cx) * cellW + cellW / 2 + 0.5) * ts;
        const y = (m + (r.cy + cy) * cellH + cellH / 2 + 0.5) * ts;
        add(x, y, Math.hypot(cellW, cellH) * 0.5 * ts * L.lampRadius, L.lamp);
      }
    }
  }
  // Street lamps just outside the building's corners.
  const x0 = (m - 2.5) * ts;
  const y0 = (m - 2.5) * ts;
  const x1 = (m + b.cols * cellW + 3.5) * ts;
  const y1 = (m + b.rows * cellH + 3.5) * ts;
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    if (hash(code, 104729, x, y) < 0.25) continue; // a broken one
    add(x, y, L.streetLampRadius * ts, L.streetLamp);
  }
  return lights;
}
