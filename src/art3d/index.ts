// Makes the cel-shaded sheets once (three.js, see toon.ts) and hands them to Phaser as textures.
// Rendering only.
import Phaser from 'phaser';
import { LOOKS } from '../data/looks';
import { ROLES } from '../data/specialists';
import { BODY_FRAME, DOG_FRAMES, GEAR_FRAME, GEAR_FRAMES, HUMAN_FRAMES, dogCells, gearCells, humanCells } from './people';
import { stationCell } from './stations';
import { ToonRenderer } from './toon';
import { CAR_SPRITES, GUN_SPRITES, TILE, WORLD_TILES, carCells, doorCell, gunCells, worldCells } from './world';

export const ART_KEYS = {
  people: 'toon-people',
  dog: 'toon-dog',
  gear: 'toon-gear',
  world: 'toon-world',
  cars: 'toon-cars',
  door: 'toon-door',
  guns: 'toon-guns',
} as const;
/** Tiles across the world sheet. */
export const WORLD_COLS = 16;

interface Sheet {
  canvas: HTMLCanvasElement;
  frameW: number;
  frameH: number;
}

let sheets: Record<keyof typeof ART_KEYS, Sheet> | null = null;

/** Render every sheet (once per page). */
export function makeArt(): Record<keyof typeof ART_KEYS, Sheet> {
  if (sheets) return sheets;
  const t0 = performance.now();
  const r = new ToonRenderer();
  try {
    const shieldArc = ROLES.shield.shield?.arc ?? Math.PI * 0.7;
    sheets = {
      people: { canvas: r.sheet(LOOKS.flatMap(humanCells), BODY_FRAME, BODY_FRAME, HUMAN_FRAMES.length), frameW: BODY_FRAME, frameH: BODY_FRAME },
      dog: { canvas: r.sheet(dogCells(), BODY_FRAME, BODY_FRAME, DOG_FRAMES.length), frameW: BODY_FRAME, frameH: BODY_FRAME },
      gear: { canvas: r.sheet(gearCells(shieldArc), GEAR_FRAME, GEAR_FRAME, GEAR_FRAMES.length), frameW: GEAR_FRAME, frameH: GEAR_FRAME },
      world: { canvas: r.sheet(worldCells(), TILE, TILE, WORLD_COLS), frameW: TILE, frameH: TILE },
      cars: { canvas: r.sheet(carCells(), TILE, TILE * 2, CAR_SPRITES.length), frameW: TILE, frameH: TILE * 2 },
      door: { canvas: r.sheet([doorCell()], 8, TILE, 1), frameW: 8, frameH: TILE },
      guns: { canvas: r.sheet(gunCells(), TILE, TILE, GUN_SPRITES.length), frameW: TILE, frameH: TILE },
    };
  } finally {
    r.dispose();
  }
  console.info(`art: ${Math.round(performance.now() - t0)} ms, ${WORLD_TILES.length} world tiles`);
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
      for (const s of missing) if (!textures.exists(keyOf(s))) textures.addCanvas(keyOf(s), r.sheet([stationCell(s.id, s.w, s.h)!], s.w, s.h, 1));
    } finally {
      r.dispose();
    }
  }
  return list.map((s) => (stationCell(s.id, s.w, s.h) ? keyOf(s) : null));
}
