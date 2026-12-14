// Cut the riot officer sheet (public/art/Top-Down Riot Officer Sprite Sheet.png: a painted image on
// a near-black background, no alpha, the officer facing south: shield and boots at the bottom) into the atlas the game loads,
// public/art/riot.png.
//   node scripts/import-riot.mjs [sheet]
// Every piece is resampled to game size at one scale (SCALE sheet px per game px) so they match,
// turned to face east like every other body, and centred on the head (the body's centre).
// Atlas: one row of 48 x 48 cells, the body's centre at (24, 24). Frame order is RIOT_FRAMES in
// src/data/art.ts: keep the two lists in step.
import fs from 'node:fs';
import path from 'node:path';
import { decodePng, encodePng } from './lib/png.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const sheetFile = path.resolve(process.argv[2] ?? path.join(root, 'public/art/Top-Down Riot Officer Sprite Sheet.png'));
const out = path.join(root, 'public/art/riot.png');

const CELL = 48;
const SCALE = 14; // sheet px per game px: puts the shoulders about 24 px apart, as wide as the hit zones
const BG = [6, 10]; // a sheet pixel can be background when every channel is in this range (outlines are darker)

// Each piece: the sheet rectangle [x0, y0, x1, y1] to search, and where the body's centre (the
// middle of the helmet) is on the sheet; null centres the piece in its cell. `turn` faces it east.
export const FRAMES = [
  { name: 'shield', rect: [180, 100, 600, 510], centre: [398, 218], turn: true }, // shield up, pistol beside it
  { name: 'officer', rect: [890, 100, 1290, 420], centre: [1083, 212], turn: true }, // empty-handed
  { name: 'shield-flat', rect: [890, 740, 1300, 890], centre: null, turn: false }, // dropped on the floor
];

const sheet = decodePng(fs.readFileSync(sheetFile));
const SW = sheet.width;
const dark = (x, y) => {
  const i = (y * SW + x) * 4;
  for (let k = 0; k < 3; k++) if (sheet.data[i + k] < BG[0] || sheet.data[i + k] > BG[1]) return false;
  return true;
};

/**
 * The piece in a sheet rectangle: a mask of its big blobs (specks and labels dropped) and their
 * bounds. Background is the background colour that reaches the rectangle's edge, so black outlines
 * and shading inside the figure stay part of it.
 */
function piece([x0, y0, x1, y1]) {
  const w = x1 - x0, h = y1 - y0;
  const outside = new Uint8Array(w * h);
  const queue = [];
  for (let x = 0; x < w; x++) queue.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) queue.push(y * w, y * w + w - 1);
  for (let k = 0; k < queue.length; k++) {
    const p = queue[k], x = p % w, y = (p / w) | 0;
    if (outside[p] || !dark(x0 + x, y0 + y)) continue;
    outside[p] = 1;
    if (x > 0) queue.push(p - 1);
    if (x < w - 1) queue.push(p + 1);
    if (y > 0) queue.push(p - w);
    if (y < h - 1) queue.push(p + w);
  }
  const solid = (x, y) => !outside[(y - y0) * w + (x - x0)];
  const lab = new Int32Array(w * h);
  const keep = new Uint8Array(w * h);
  let n = 0;
  let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;
  for (let s = 0; s < w * h; s++) {
    if (lab[s] || !solid(x0 + (s % w), y0 + ((s / w) | 0))) continue;
    const blob = [s];
    lab[s] = ++n;
    for (let k = 0; k < blob.length; k++) {
      const p = blob[k], x = p % w, y = (p / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!lab[q] && solid(x0 + nx, y0 + ny)) (lab[q] = n), blob.push(q);
      }
    }
    if (blob.length < 400) continue;
    for (const p of blob) {
      keep[p] = 1;
      const x = p % w, y = (p / w) | 0;
      bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y);
    }
  }
  return { x0, y0, w, keep, bx: x0 + bx0, by: y0 + by0, bw: bx1 - bx0 + 1, bh: by1 - by0 + 1 };
}

/**
 * Resample a piece at SCALE onto a grid whose cell (0, 0) starts at sheet point (ox, oy): opaque
 * where most of the source is, the commonest colour of each cell's middle.
 */
function resample(pc, ox, oy, tw, th) {
  const px = new Uint8Array(tw * th * 4);
  const inPiece = (x, y) => x >= pc.x0 && y >= pc.y0 && x < pc.x0 + pc.w && y < pc.y0 + pc.keep.length / pc.w && pc.keep[(y - pc.y0) * pc.w + (x - pc.x0)];
  for (let gy = 0; gy < th; gy++)
    for (let gx = 0; gx < tw; gx++) {
      const sx0 = ox + gx * SCALE, sy0 = oy + gy * SCALE;
      let total = 0, on = 0;
      for (let y = sy0; y < sy0 + SCALE; y++) for (let x = sx0; x < sx0 + SCALE; x++) total++, (on += inPiece(x, y) ? 1 : 0);
      if (on * 2 < total) continue;
      const m = SCALE / 4;
      const votes = new Map();
      for (let y = Math.floor(sy0 + m); y < Math.ceil(sy0 + SCALE - m); y++)
        for (let x = Math.floor(sx0 + m); x < Math.ceil(sx0 + SCALE - m); x++) {
          if (!inPiece(x, y)) continue;
          const i = (y * SW + x) * 4;
          const key = ((sheet.data[i] >> 3) << 10) | ((sheet.data[i + 1] >> 3) << 5) | (sheet.data[i + 2] >> 3);
          const v = votes.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
          v.n++; v.r += sheet.data[i]; v.g += sheet.data[i + 1]; v.b += sheet.data[i + 2];
          votes.set(key, v);
        }
      let best = null;
      for (const v of votes.values()) if (!best || v.n > best.n) best = v;
      if (!best) continue;
      const o = (gy * tw + gx) * 4;
      px[o] = best.r / best.n; px[o + 1] = best.g / best.n; px[o + 2] = best.b / best.n; px[o + 3] = 255;
    }
  return { w: tw, h: th, px };
}

/** Turn an image a quarter anticlockwise (south-facing becomes east-facing). */
function rotateCCW(img) {
  const px = new Uint8Array(img.px.length);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) px.set(img.px.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 4), ((img.w - 1 - x) * img.h + y) * 4);
  return { w: img.h, h: img.w, px };
}

const AW = FRAMES.length * CELL;
const atlas = new Uint8Array(AW * CELL * 4);

FRAMES.forEach((f, col) => {
  const pc = piece(f.rect);
  // The sheet point that lands on the cell's centre: the helmet, or the middle of the piece.
  const [cx, cy] = f.centre ?? [pc.bx + pc.bw / 2, pc.by + pc.bh / 2];
  const half = CELL / 2;
  let img = resample(pc, Math.round(cx - half * SCALE), Math.round(cy - half * SCALE), CELL, CELL);
  if (f.turn) img = rotateCCW(img);
  let used = 0;
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const i = (y * CELL + x) * 4;
      if (!img.px[i + 3]) continue;
      used++;
      atlas.set(img.px.subarray(i, i + 4), (y * AW + col * CELL + x) * 4);
    }
  console.log(`${f.name}: sheet ${pc.bw} x ${pc.bh} px -> about ${Math.round(pc.bw / SCALE)} x ${Math.round(pc.bh / SCALE)} game px, ${used} px`);
});

fs.writeFileSync(out, encodePng(AW, CELL, atlas));
console.log(`wrote ${path.relative(root, out)} (${AW} x ${CELL})`);
