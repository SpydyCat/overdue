// Cut the players' generated sprite sheet (Assets/generated-art/players-sheet.png: one block per
// player colourway, rows of legs / torso / arms / head / 4 walk frames, then dead / down / tied /
// surrender) into the atlas the game loads, public/art/people.png.
//   node scripts/import-people.mjs [sheet]
// The sheet is a large painted image, not on a pixel grid, so every piece is resampled. The four body
// layers are fitted to their hit zones (config.ts body.zones) so the art never strays outside the
// hitboxes; walk frames use the legs layer's scale; poses keep the sheet's own proportions.
// Also makes a red copy of each zone (legL, legR, stomach, chest, armL, armR, head) for wounds.
// Atlas: one row per player (48 px), one 48 x 48 cell per frame, the body's centre at (24, 24).
// The frame order is PEOPLE_FRAMES in src/data/art.ts: keep the two lists in step.
import fs from 'node:fs';
import path from 'node:path';
import { decodePng, encodePng } from './lib/png.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const sheetFile = path.resolve(process.argv[2] ?? path.join(root, 'Assets/generated-art/players-sheet.png'));
const out = path.join(root, 'public/art/people.png');

const CELL = 48;
const C = CELL / 2;
const POSE_SCALE = 6.5; // sheet px per game px for the poses (about what the layers come out at)
const WOUNDED = [0xff, 0x2a, 0x2a]; // config colors.wounded
const BLOCKS = [0, 318, 634, 948]; // top of each player's block on the sheet
const ROW_A = [0, 128]; // layers and walk frames, relative to the block top
const ROW_B = [128, 300]; // poses
const A_CELLS = { legs: [40, 190], torso: [190, 320], arms: [320, 450], head: [450, 580], w0: [600, 760], w1: [760, 900], w2: [900, 1050], w3: [1050, 1254] };
const B_CELLS = { dead: [100, 360], down: [360, 650], tied: [650, 880], surrender: [880, 1150] };
// Zone boxes in game px around the centre (config body.zones): [x0, y0, w, h].
const BOX = { legs: [-10.5, -7, 21, 14], torso: [-7, -11, 14, 22], arms: [0, -10.5, 12, 21], head: [-4, -4.5, 9, 9] };

export const FRAMES = [
  'legs', 'torso', 'arms', 'head', 'walk0', 'walk1', 'walk2', 'walk3',
  'hurt-legL', 'hurt-legR', 'hurt-stomach', 'hurt-chest', 'hurt-armL', 'hurt-armR', 'hurt-head',
  'hurt-legL-0', 'hurt-legL-1', 'hurt-legL-2', 'hurt-legL-3', 'hurt-legR-0', 'hurt-legR-1', 'hurt-legR-2', 'hurt-legR-3',
  'dead', 'down', 'tied', 'surrender',
];

const sheet = decodePng(fs.readFileSync(sheetFile));
const SW = sheet.width;
const solid = (x, y) => sheet.data[(y * SW + x) * 4 + 3] > 128;

/** The piece in a sheet rectangle: a mask of its big blobs (specks dropped) and their bounds. */
function piece(x0, x1, y0, y1) {
  const w = x1 - x0, h = y1 - y0;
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
    if (blob.length < 150) continue;
    for (const p of blob) {
      keep[p] = 1;
      const x = p % w, y = (p / w) | 0;
      bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y);
    }
  }
  return { x0, y0, w, keep, bx: x0 + bx0, by: y0 + by0, bw: bx1 - bx0 + 1, bh: by1 - by0 + 1 };
}

/** Resample a piece to tw x th game px: opaque where most of the source is, the commonest colour of its middle. */
function resample(pc, tw, th) {
  const px = new Uint8Array(tw * th * 4);
  const inPiece = (x, y) => x >= pc.x0 && y >= pc.y0 && x < pc.x0 + pc.w && pc.keep[(y - pc.y0) * pc.w + (x - pc.x0)];
  for (let oy = 0; oy < th; oy++)
    for (let ox = 0; ox < tw; ox++) {
      const sx0 = pc.bx + (ox / tw) * pc.bw, sx1 = pc.bx + ((ox + 1) / tw) * pc.bw;
      const sy0 = pc.by + (oy / th) * pc.bh, sy1 = pc.by + ((oy + 1) / th) * pc.bh;
      let total = 0, on = 0;
      for (let y = Math.floor(sy0); y < Math.ceil(sy1); y++) for (let x = Math.floor(sx0); x < Math.ceil(sx1); x++) total++, (on += inPiece(x, y) ? 1 : 0);
      if (on * 2 < total) continue;
      // The commonest (quantised) colour in the middle half of the box.
      const mx = (sx1 - sx0) / 4, my = (sy1 - sy0) / 4;
      const votes = new Map();
      for (let y = Math.floor(sy0 + my); y < Math.ceil(sy1 - my); y++)
        for (let x = Math.floor(sx0 + mx); x < Math.ceil(sx1 - mx); x++) {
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
      const o = (oy * tw + ox) * 4;
      px[o] = best.r / best.n; px[o + 1] = best.g / best.n; px[o + 2] = best.b / best.n; px[o + 3] = 255;
    }
  return { w: tw, h: th, px };
}

function rotateCW(img) {
  const px = new Uint8Array(img.px.length);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) px.set(img.px.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 4), (x * img.h + (img.h - 1 - y)) * 4);
  return { w: img.h, h: img.w, px };
}

const atlas = new Uint8Array(FRAMES.length * CELL * BLOCKS.length * CELL * 4);
const AW = FRAMES.length * CELL;

/** Put an image into a cell, its top-left `dx, dy` from the cell's centre; `keep(x, y, rgba)` picks pixels (x, y from the centre). */
function place(row, frame, img, dx, dy, keep = () => true, tint = false) {
  const col = FRAMES.indexOf(frame);
  if (col < 0) throw new Error(frame);
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const i = (y * img.w + x) * 4;
      if (!img.px[i + 3]) continue;
      const cx = dx + x, cy = dy + y; // from the centre
      const ax = col * CELL + C + cx, ay = row * CELL + C + cy;
      if (ax < col * CELL || ax >= (col + 1) * CELL || ay < row * CELL || ay >= (row + 1) * CELL) continue;
      if (!keep(cx + 0.5, cy + 0.5)) continue;
      let [r, g, b] = img.px.subarray(i, i + 3);
      if (tint) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        if (l >= 45) [r, g, b] = WOUNDED.map((c) => Math.min(255, c * (0.45 + (l / 255) * 0.9)));
      }
      atlas.set([r, g, b, 255], (ay * AW + ax) * 4);
    }
}

const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const isChest = (x, y) => inEllipse(x, y, -1.5, 0, 5, 8);

BLOCKS.forEach((top, row) => {
  const a = (name) => piece(A_CELLS[name][0], A_CELLS[name][1], top + ROW_A[0], top + ROW_A[1]);
  const b = (name) => piece(B_CELLS[name][0], B_CELLS[name][1], top + ROW_B[0], top + ROW_B[1]);
  const layers = {};
  for (const name of ['legs', 'torso', 'arms', 'head']) {
    const [x0, y0, w, h] = BOX[name];
    const pc = a(name);
    layers[name] = { pc, img: resample(pc, w, h), dx: Math.round(x0), dy: Math.round(y0) };
    place(row, name, layers[name].img, layers[name].dx, layers[name].dy);
  }
  const { legs, torso, arms, head } = layers;
  place(row, 'hurt-legL', legs.img, legs.dx, legs.dy, (x, y) => y < 0, true);
  place(row, 'hurt-legR', legs.img, legs.dx, legs.dy, (x, y) => y >= 0, true);
  place(row, 'hurt-stomach', torso.img, torso.dx, torso.dy, (x, y) => !isChest(x, y), true);
  place(row, 'hurt-chest', torso.img, torso.dx, torso.dy, isChest, true);
  place(row, 'hurt-armL', arms.img, arms.dx, arms.dy, (x, y) => y < 0, true);
  place(row, 'hurt-armR', arms.img, arms.dx, arms.dy, (x, y) => y >= 0, true);
  place(row, 'hurt-head', head.img, head.dx, head.dy, () => true, true);
  // Walk frames: the legs layer's scale, centred where the legs are.
  const sx = legs.pc.bw / BOX.legs[2], sy = legs.pc.bh / BOX.legs[3];
  for (let f = 0; f < 4; f++) {
    const pc = a(`w${f}`);
    const img = resample(pc, Math.round(pc.bw / sx), Math.round(pc.bh / sy));
    const dx = -Math.round(img.w / 2), dy = -Math.round(img.h / 2);
    place(row, `walk${f}`, img, dx, dy);
    place(row, `hurt-legL-${f}`, img, dx, dy, (x, y) => y < 0, true);
    place(row, `hurt-legR-${f}`, img, dx, dy, (x, y) => y >= 0, true);
  }
  // Poses at the sheet's own proportions. The sheet draws "surrender" facing up: turn it to face east.
  for (const name of Object.keys(B_CELLS)) {
    const pc = b(name);
    let img = resample(pc, Math.round(pc.bw / POSE_SCALE), Math.round(pc.bh / POSE_SCALE));
    if (name === 'surrender') img = rotateCW(img);
    place(row, name, img, -Math.round(img.w / 2), -Math.round(img.h / 2));
  }
});

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, encodePng(AW, BLOCKS.length * CELL, atlas));
console.log(`${path.relative(root, out)}: ${FRAMES.length} frames x ${BLOCKS.length} players`);
