// The ink pass of the cel-shaded art: turns a supersampled toon render into game-size pixels with
// black outlines. Pure (arrays in, arrays out), so it can be tested without WebGL.
//
// Two buffers come in at `ss` times the output size, RGBA, rows bottom-up as WebGL reads them:
//   color: the toon render (alpha 0 where nothing was drawn)
//   data:  R = surface height (0..255 over the render's height range), G + 256 * B = part id,
//          A = 255 where something was drawn
// Lines go where the art reads as separate pieces from straight above:
//   - round the silhouette (an opaque pixel beside an empty one), inside the shape;
//   - where one thing stands above another (a head over the shoulders, a monitor on a desk), on the
//     lower surface, so the upper piece keeps its size;
//   - seams between parts at about the same height (planks, a vest over a shirt), in a darker shade
//     of the surface rather than black.
// Neighbours are only looked for inside the cell, so cells laid side by side do not ink each other.

export interface InkStyle {
  ink: number; // 0xRRGGBB of outlines
  step: number; // height difference (0..255 units of the data buffer) that counts as standing above
  seam: number; // a seam pixel's colour is multiplied by this (1 = no seams)
  cut: number; // share of a pixel's samples that must be drawn for it to be opaque
  lineCut: number; // ...or this share, if some of them are outline
}

export interface InkInput {
  w: number; // buffer size in samples
  h: number;
  ss: number; // samples per output pixel, each way
  cellW: number; // cell size in output pixels (neighbours are not looked for across cells)
  cellH: number;
  color: ArrayLike<number>;
  data: ArrayLike<number>;
}

const NONE = 0;
const SEAM = 1;
const LINE = 2;

/** Output RGBA (w / ss by h / ss), rows top-down, alpha 0 or 255. */
export function ink(input: InkInput, style: InkStyle): Uint8ClampedArray<ArrayBuffer> {
  const { w, h, ss, color, data } = input;
  const n = w * h;
  // Rows top-down from here on: sample (x, y) lives at row h - 1 - y of the buffers.
  const at = (x: number, y: number) => ((h - 1 - y) * w + x) * 4;
  const opaque = new Uint8Array(n);
  const height = new Uint8Array(n);
  const id = new Uint16Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const b = at(x, y);
      opaque[i] = data[b + 3] > 127 ? 1 : 0;
      height[i] = data[b];
      id[i] = data[b + 1] + 256 * data[b + 2];
    }
  }
  const cw = input.cellW * ss;
  const ch = input.cellH * ss;
  const mark = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const cy0 = Math.floor(y / ch) * ch;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!opaque[i]) continue;
      const cx0 = Math.floor(x / cw) * cw;
      let m = NONE;
      for (const [dx, dy] of DIRS) {
        const qx = x + dx;
        const qy = y + dy;
        if (qx < cx0 || qy < cy0 || qx >= cx0 + cw || qy >= cy0 + ch) continue;
        const q = qy * w + qx;
        if (!opaque[q] || height[q] - height[i] > style.step) {
          m = LINE;
          break;
        }
        if (id[q] !== id[i] && id[q] > id[i] && Math.abs(height[q] - height[i]) <= style.step) m = SEAM;
      }
      mark[i] = m;
    }
  }

  const ow = w / ss;
  const oh = h / ss;
  const out = new Uint8ClampedArray(ow * oh * 4);
  const inkR = (style.ink >> 16) & 255;
  const inkG = (style.ink >> 8) & 255;
  const inkB = style.ink & 255;
  const total = ss * ss;
  for (let oy = 0; oy < oh; oy++) {
    for (let ox = 0; ox < ow; ox++) {
      let drawn = 0;
      let lines = 0;
      let seams = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = ox * ss + sx;
          const y = oy * ss + sy;
          const i = y * w + x;
          if (!opaque[i]) continue;
          drawn++;
          if (mark[i] === LINE) lines++;
          else if (mark[i] === SEAM) seams++;
          const c = at(x, y);
          r += color[c];
          g += color[c + 1];
          b += color[c + 2];
        }
      }
      const o = (oy * ow + ox) * 4;
      const share = drawn / total;
      if (lines > 0 && share >= style.lineCut) {
        out[o] = inkR;
        out[o + 1] = inkG;
        out[o + 2] = inkB;
        out[o + 3] = 255;
      } else if (share >= style.cut) {
        const k = seams > 0 ? style.seam : 1;
        out[o] = (r / drawn) * k;
        out[o + 1] = (g / drawn) * k;
        out[o + 2] = (b / drawn) * k;
        out[o + 3] = 255;
      }
    }
  }
  return out;
}

const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
