// The ink pass of the cel-shaded art: turns a supersampled toon render into output pixels with
// black outlines. Pure (arrays in, arrays out), so it can be tested without WebGL. The live view
// does the same on the GPU (render3d/materials.ts).
//
// Two buffers come in at `ss` times the output size, RGBA, rows bottom-up as WebGL reads them:
//   color: the toon render (alpha 0 where nothing was drawn)
//   data:  R = surface height (0..255 over the render's height range), G + 256 * B = part id,
//          A = 255 where something was drawn
// Lines go where the art reads as separate pieces from straight above, `line` samples wide:
//   - round the silhouette (something within `line` of it is empty), inside the shape;
//   - where one thing stands above another (a head over the shoulders, a monitor on a desk), on the
//     lower surface, so the upper piece keeps its size;
//   - seams between parts at about the same height (planks, a vest over a shirt), half as wide, in a
//     darker shade of the surface rather than black.
// Each output pixel is the average of its samples, and as opaque as the share of them drawn, so
// edges and lines are smooth rather than stepped. Neighbours are only looked for inside the cell,
// so cells laid side by side do not ink each other.

export interface InkStyle {
  ink: number; // 0xRRGGBB of outlines
  step: number; // height difference (0..255 units of the data buffer) that counts as standing above
  seam: number; // a seam's colour is multiplied by this (1 = no seams)
  line: number; // outline width in samples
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

/** Eight ways round, for the outline (unit steps; diagonals shortened). */
const AROUND: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [Math.SQRT1_2, Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, -Math.SQRT1_2],
];

/** Output RGBA (w / ss by h / ss), rows top-down, alpha the share of each pixel drawn. */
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
  const r = Math.max(1, Math.round(style.line));
  const reach = [...new Set([Math.max(1, r / 2), r])];
  const seamAt = Math.max(1, Math.round(r / 2));
  const cw = input.cellW * ss;
  const ch = input.cellH * ss;
  const mark = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const cy0 = Math.floor(y / ch) * ch;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!opaque[i]) continue;
      const cx0 = Math.floor(x / cw) * cw;
      // Past the cell's edge is skipped, so a shape cut by its cell's edge (a floor) is not inked there.
      const inCell = (qx: number, qy: number) => qx >= cx0 && qy >= cy0 && qx < cx0 + cw && qy < cy0 + ch;
      let m = NONE;
      outline: for (const [dx, dy] of AROUND) {
        for (const d of reach) {
          const qx = x + Math.round(dx * d);
          const qy = y + Math.round(dy * d);
          if (!inCell(qx, qy)) continue;
          const q = qy * w + qx;
          if (!opaque[q] || height[q] - height[i] > style.step) {
            m = LINE;
            break outline;
          }
        }
      }
      if (m === NONE) {
        for (const [dx, dy] of AROUND.slice(0, 4)) {
          const qx = x + dx * seamAt;
          const qy = y + dy * seamAt;
          if (!inCell(qx, qy)) continue;
          const q = qy * w + qx;
          if (opaque[q] && id[q] > id[i] && Math.abs(height[q] - height[i]) <= style.step) {
            m = SEAM;
            break;
          }
        }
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
      let r0 = 0;
      let g0 = 0;
      let b0 = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = ox * ss + sx;
          const y = oy * ss + sy;
          const i = y * w + x;
          if (!opaque[i]) continue;
          drawn++;
          if (mark[i] === LINE) {
            r0 += inkR;
            g0 += inkG;
            b0 += inkB;
            continue;
          }
          const c = at(x, y);
          const k = mark[i] === SEAM ? style.seam : 1;
          r0 += color[c] * k;
          g0 += color[c + 1] * k;
          b0 += color[c + 2] * k;
        }
      }
      if (!drawn) continue;
      const o = (oy * ow + ox) * 4;
      out[o] = r0 / drawn;
      out[o + 1] = g0 / drawn;
      out[o + 2] = b0 / drawn;
      out[o + 3] = (255 * drawn) / total;
    }
  }
  return out;
}
