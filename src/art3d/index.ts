// Makes the cel-shaded sheets once (three.js, see toon.ts) and hands them to Phaser as textures.
// Rendering only.
import Phaser from 'phaser';
import { stationCell } from './stations';
import { ToonRenderer } from './toon';
import { THINGS, thingCells, type ThingName } from './things';
import { stageAvailable } from '../render3d/stage';
import { RES } from '../ui/resolution';
import { CAR_SPRITES, FLAT_TILES, GUN_SPRITES, TILE, WORLD_TILES, carCells, doorCell, gunCells, worldCells } from './world';

export const ART_KEYS = {
  world: 'toon-world',
  cars: 'toon-cars',
  door: 'toon-door',
  guns: 'toon-guns',
  things: 'toon-things',
} as const;
/** Tiles across the world sheet. */
export const WORLD_COLS = 16;
/** Sheet pixels per game px: images and tile layers made from the sheets are scaled by 1 / ART_RES. */
export const ART_RES = RES;

interface Sheet {
  canvas: HTMLCanvasElement;
  frameW: number;
  frameH: number;
}

type Sheets = Partial<Record<keyof typeof ART_KEYS, Sheet>>;
let sheets: Sheets | null = null;

/** Things to a row of their sheet: one long row would be wider than a graphics card allows. */
const THING_COLS = 8;
/** A thing's frame on the things sheet. */
export const thingFrame = (name: ThingName): number => THINGS.indexOf(name);

/** Render every sheet (once per page). */
export function makeArt(): Sheets {
  if (sheets) return sheets;
  const t0 = performance.now();
  const r = new ToonRenderer();
  try {
    // People are only ever live 3D models (render3d), and so are the walls, furniture, cars, doors and
    // dropped guns, so all that is needed of those sheets is the flat tiles. Where the live view cannot
    // run (no WebGL2) the rest is made too.
    // At the screen's resolution: ART_RES pixels per game px (images from them are scaled down by it).
    const res = ART_RES;
    const px = (n: number) => Math.round(n * res);
    const all = !stageAvailable();
    const cells = worldCells();
    sheets = {
      world: { canvas: r.sheet(all ? cells : cells.slice(0, FLAT_TILES), TILE, TILE, WORLD_COLS, res), frameW: px(TILE), frameH: px(TILE) },
      things: { canvas: r.sheet(thingCells(), TILE, TILE, THING_COLS, res), frameW: px(TILE), frameH: px(TILE) },
    };
    if (all) {
      sheets.cars = { canvas: r.sheet(carCells(), TILE, TILE * 2, CAR_SPRITES.length, res), frameW: px(TILE), frameH: px(TILE * 2) };
      sheets.door = { canvas: r.sheet([doorCell()], 8, TILE, 1, res), frameW: px(8), frameH: px(TILE) };
      sheets.guns = { canvas: r.sheet(gunCells(), TILE, TILE, GUN_SPRITES.length, res), frameW: px(TILE), frameH: px(TILE) };
    }
  } finally {
    r.dispose();
  }
  console.info(`art: ${Math.round(performance.now() - t0)} ms, ${stageAvailable() ? FLAT_TILES : WORLD_TILES.length} world tiles`);
  return sheets;
}

/**
 * Each tile with a 1 px border copied from its own edge (`pad` px between tiles), so a tilemap never
 * samples the tile next to it on the sheet (thin seams between tiles when the camera is between pixels).
 */
function extrude(src: HTMLCanvasElement, size: number): HTMLCanvasElement {
  const cols = src.width / size;
  const rows = src.height / size;
  const step = size + EXTRUDE * 2;
  const out = document.createElement('canvas');
  out.width = cols * step;
  out.height = rows * step;
  const ctx = out.getContext('2d')!;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const sx = i * size;
      const sy = j * size;
      const dx = i * step + EXTRUDE;
      const dy = j * step + EXTRUDE;
      ctx.drawImage(src, sx, sy, size, 1, dx, dy - 1, size, 1); // top edge
      ctx.drawImage(src, sx, sy + size - 1, size, 1, dx, dy + size, size, 1); // bottom
      ctx.drawImage(src, sx, sy, 1, size, dx - 1, dy, 1, size); // left
      ctx.drawImage(src, sx + size - 1, sy, 1, size, dx + size, dy, 1, size); // right
      for (const [cx, cy, ox, oy] of [[0, 0, -1, -1], [size - 1, 0, size, -1], [0, size - 1, -1, size], [size - 1, size - 1, size, size]]) {
        ctx.drawImage(src, sx + cx, sy + cy, 1, 1, dx + ox, dy + oy, 1, 1);
      }
      ctx.drawImage(src, sx, sy, size, size, dx, dy, size, size);
    }
  }
  return out;
}
/** The world sheet's tiles each have this border (tileset margin; the spacing is twice it). */
export const EXTRUDE = 1;

/** Make the sheets if needed and add them to the game's textures, frames numbered row by row. */
export function installArt(textures: Phaser.Textures.TextureManager): void {
  const made = makeArt();
  for (const [id, sheet] of Object.entries(made) as [keyof typeof ART_KEYS, Sheet][]) {
    const key = ART_KEYS[id];
    if (textures.exists(key)) continue;
    if (id === 'world') {
      textures.addCanvas(key, extrude(sheet.canvas, sheet.frameW));
      continue;
    }
    const tex = textures.addCanvas(key, sheet.canvas)!;
    const cols = sheet.canvas.width / sheet.frameW;
    const rows = sheet.canvas.height / sheet.frameH;
    for (let i = 0; i < cols * rows; i++) tex.add(i, 0, (i % cols) * sheet.frameW, Math.floor(i / cols) * sheet.frameH, sheet.frameW, sheet.frameH);
  }
}

/** A station's footprint, to draw its prop to. */
export interface StationArt {
  id: string;
  w: number;
  h: number;
}

/**
 * The texture key for each station's prop (made the first time that station is seen at that size),
 * or null for a station with no model.
 */
export function installStations(textures: Phaser.Textures.TextureManager, list: readonly StationArt[]): (string | null)[] {
  const keyOf = (s: StationArt) => `toon-station-${s.id}-${s.w}x${s.h}`;
  const missing = list.filter((s) => stationCell(s.id, s.w, s.h) && !textures.exists(keyOf(s)));
  if (missing.length) {
    const r = new ToonRenderer();
    try {
      for (const s of missing) if (!textures.exists(keyOf(s))) textures.addCanvas(keyOf(s), r.sheet([stationCell(s.id, s.w, s.h)!], s.w, s.h, 1, ART_RES));
    } finally {
      r.dispose();
    }
  }
  return list.map((s) => (stationCell(s.id, s.w, s.h) ? keyOf(s) : null));
}
