// The world as cel-shaded models (toon.ts), seen from straight above: floors and ground, walls, the
// furniture and cover the buildings are dressed with, roads, the fuel bay, cars, doors and dropped
// guns. Each tile is a 32 x 32 game px picture; pieces two tiles long (a desk, a parked car) are
// built once across both and cut in half, so the halves meet without a line. Floors, ground and
// furniture in muted colours (tone.ts: each grey tinted); walls, cars and guns grey; the accents
// bright: screens glow, police lights and tail lights. Rendering only.
import * as THREE from 'three';
import { Rng } from '../logic/rng';
import type { Cell, Model, Tone } from './toon';
import { HUE, tint } from './tone';

export const TILE = 32;
const H = TILE / 2;

const SCREEN: Tone = { color: 0x5fe6ff, glow: true }; // monitors
const TERMINAL: Tone = { color: 0x72ff9c, glow: true }; // consoles and pumps
const TAIL: Tone = { color: 0xff3b30, glow: true };
const SIREN_RED: Tone = { color: 0xff2d2d, glow: true };
const SIREN_BLUE: Tone = { color: 0x3d7bff, glow: true };

type Build = (m: Model, rng: Rng) => void;

// ---------------------------------------------------------------- floors and ground
//
// Each kind of floor comes in several tiles, laid at random (data/art.ts), so nothing you notice on
// one (a crack, a pebble) is stamped across the whole room. What runs over a tile's edge has to be
// the same on all of them: marks stay inside the tile, and a board keeps its tone at both edges.
// Small things lie lower than an ink step (config look.toon.step), so they get a thin seam round
// them and not a black outline: the ground stays quiet under the people on it.

/** A point far enough inside the tile that a mark `r` across is not cut by its edge. */
const inside = (rng: Rng, r: number): [number, number] => [rng.range(-H + r, H - r), rng.range(-H + r, H - r)];

/** A slab past the tile's edges (no outline where tiles meet), with flecks scattered over it; greys in `hue`. */
function ground(base: number, flecks: { tones: number[]; n: number; r: [number, number] }, hue: number, patches = 0): Build {
  return (m, rng) => {
    m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(base, hue));
    // Broad, faint patches: wear and damp.
    for (let i = 0; i < patches; i++) {
      const r = rng.range(3.5, 7);
      const [x, y] = inside(rng, r);
      m.disc(x, y, 0.02 + i * 0.001, r, tint(base + (rng.next() < 0.5 ? -0.008 : 0.008), hue), 20);
    }
    for (let i = 0; i < flecks.n; i++) {
      const r = rng.range(flecks.r[0], flecks.r[1]);
      const [x, y] = inside(rng, r);
      m.disc(x, y, 0.05 + i * 0.001, r, tint(rng.pick(flecks.tones), hue), 6);
    }
  };
}

const concrete = (crack: boolean): Build => (m, rng) => {
  ground(0.6, { tones: [0.55, 0.65, 0.57], n: 14, r: [0.3, 0.8] }, HUE.concrete)(m, rng);
  if (!crack) return;
  // A crack wandering off in any direction, thinning out, with a short branch; all within the tile.
  const dir = rng.range(0, Math.PI * 2);
  const tone = tint(0.44, HUE.concrete);
  let x = -Math.cos(dir) * 11;
  let y = -Math.sin(dir) * 11;
  const run = (steps: number, a0: number, w: number) => {
    let a = a0;
    for (let i = 0; i < steps; i++) {
      a = a0 + rng.range(-0.7, 0.7);
      const l = rng.range(3, 5);
      const nx = Math.max(-15, Math.min(15, x + Math.cos(a) * l));
      const ny = Math.max(-15, Math.min(15, y + Math.sin(a) * l));
      m.slab((x + nx) / 2, (y + ny) / 2, 0.1, Math.hypot(nx - x, ny - y) + 0.3, w * (1 - (0.6 * i) / steps), tone, Math.atan2(ny - y, nx - x));
      x = nx;
      y = ny;
    }
  };
  run(3, dir, 0.7);
  const [bx, by] = [x, y];
  run(2, dir + rng.pick([-1, 1]) * 0.9, 0.45);
  [x, y] = [bx, by];
  run(3, dir, 0.55);
};

/** Square tiles with grout between: `size` px each, alternate tones in a checker. */
const tiles = (size: number, tones: [number, number], grout: number, hue: number = HUE.tile): Build => (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(grout, HUE.concrete));
  const n = TILE / size;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      m.part();
      const t = tones[(i + j) % 2] + rng.range(-0.015, 0.015);
      const x = -H + size * (i + 0.5);
      const y = -H + size * (j + 0.5);
      m.box(x, y, 0, size - 1.1, size - 1.1, 1.2, tint(t, hue), { r: 0.3 });
      // Now and then a tile with a chipped corner.
      if (rng.next() < 0.06) m.slab(x + size * 0.3, y - size * 0.3, 1.25, size * 0.34, 0.5, tint(t - 0.14, hue), 0.8);
    }
  }
};

/** Sheet vinyl (a hospital): pale and nearly plain, a welded joint along two edges. */
const vinyl: Build = (m, rng) => {
  ground(0.74, { tones: [0.7, 0.78], n: 16, r: [0.25, 0.5] }, HUE.tile)(m, rng);
  m.slab(-H + 0.4, 0, 0.1, 0.5, TILE + 2, tint(0.67, HUE.tile));
  m.slab(0, -H + 0.4, 0.1, TILE + 2, 0.5, tint(0.67, HUE.tile));
};

/** Carpet squares, laid in quarters whose pile runs alternate ways. */
const carpet: Build = (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.5, HUE.carpet));
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const x = -H / 2 + i * H;
      const y = -H / 2 + j * H;
      const t = ((i + j) % 2 ? 0.512 : 0.488) + rng.range(-0.008, 0.008);
      m.slab(x, y, 0.01, H, H, tint(t, HUE.carpet));
      // The pile: short strokes along it.
      for (let k = 0; k < 12; k++) m.slab(x + rng.range(-6, 6), y + rng.range(-6, 6), 0.05, rng.range(1.4, 2.6), 0.4, tint(t + rng.pick([-0.035, 0.035]), HUE.carpet), (i + j) % 2 ? Math.PI / 2 : 0);
    }
  }
  m.slab(-H + 0.3, 0, 0.1, 0.5, TILE + 2, tint(0.43, HUE.carpet));
  m.slab(0, -H + 0.3, 0.1, TILE + 2, 0.5, tint(0.43, HUE.carpet));
};

/** A casino's patterned carpet: lozenges in a trellis, joining from tile to tile. */
const lozenge: Build = (m) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.4, HUE.crimson));
  const diamond = (x: number, y: number, r: number, z: number, t: number) => m.slab(x, y, z, r * Math.SQRT2, r * Math.SQRT2, tint(t, HUE.crimson), Math.PI / 4);
  for (const [x, y] of [[0, 0], [-H, -H], [H, -H], [-H, H], [H, H]]) {
    diamond(x, y, 13, 0.02, 0.48);
    diamond(x, y, 11.6, 0.04, 0.37);
    diamond(x, y, 5, 0.06, 0.52);
    diamond(x, y, 3, 0.08, 0.4);
  }
  for (const [x, y] of [[-H, 0], [H, 0], [0, -H], [0, H]]) diamond(x, y, 2, 0.1, 0.56);
};

/** How light each row of boards is: the same on every tile, so a board runs on over the join. */
const BOARDS = [0.615, 0.645, 0.6, 0.63];

/**
 * Floorboards running across. `joints` lists the ends that show on this tile: [row, x]. Past a joint
 * the board is the next one of the same row, so the tone still matches the tile beside it.
 */
const wood = (joints: [number, number][]): Build => (m, rng) => {
  const w = TILE / BOARDS.length;
  BOARDS.forEach((t, r) => {
    const y = -H + w * (r + 0.5);
    m.part();
    m.box(0, y, -1.5, TILE + 8, w, 1.5, tint(t, HUE.wood));
    // Grain, inside the board and the tile.
    for (let g = 0; g < 3; g++) {
      const len = rng.range(7, 18);
      m.slab(rng.range(-H + len / 2, H - len / 2), y + (g - 1) * 2.1 + rng.range(-0.5, 0.5), 0.05, len, 0.35, tint(t - 0.045, HUE.wood));
    }
    if (rng.next() < 0.18) m.disc(rng.range(-12, 12), y + rng.range(-1, 1), 0.07, 0.9, tint(t - 0.12, HUE.wood), 10); // a knot
    // The joint is the board's own part: another board's would put a seam round every nail.
    for (const [row, x] of joints) {
      if (row !== r) continue;
      m.slab(x, y, 0.1, 0.55, w, tint(t * 0.64, HUE.wood));
      for (const s of [-1, 1]) for (const e of [-1, 1]) m.disc(x + 1.4 * e, y + 2.2 * s, 0.1, 0.3, tint(t * 0.6, HUE.wood), 6); // nails
    }
  });
};

/** Heavy dock planks with gaps between, nailed and weathered. */
const deck: Build = (m, rng) => {
  m.box(0, 0, -4, TILE + 8, TILE + 8, 1, tint(0.16, HUE.darkWood));
  const w = TILE / 3;
  [0.5, 0.54, 0.47].forEach((t, r) => {
    const y = -H + w * (r + 0.5);
    m.part();
    m.box(0, y, -2, TILE + 8, w - 1, 2, tint(t, HUE.timber));
    for (let g = 0; g < 3; g++) {
      const len = rng.range(8, 20);
      m.slab(rng.range(-H + len / 2, H - len / 2), y + (g - 1) * 2.8, 0.05, len, 0.45, tint(t - 0.06, HUE.timber));
    }
    for (const s of [-1, 1]) m.disc(-12, y + 3 * s, 0.08, 0.45, tint(0.24, HUE.timber), 6);
  });
};

const plate: Build = (m) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.6, HUE.plate));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) m.box(-H + 8 * (i + 0.5), -H + 8 * (j + 0.5), 0, 3.6, 1, 0.5, tint(0.67, HUE.plate), { rot: (i + j) % 2 ? Math.PI / 4 : -Math.PI / 4 });
};

const asphalt = (base: number, mark?: 'crack' | 'patch'): Build => (m, rng) => {
  ground(base, { tones: [base - 0.04, base + 0.05], n: 26, r: [0.25, 0.6] }, HUE.asphalt)(m, rng);
  if (mark === 'patch') {
    // A hole filled in with newer, darker tar.
    m.box(rng.range(-3, 3), rng.range(-3, 3), 0, rng.range(13, 18), rng.range(9, 14), 0.3, tint(base - 0.03, HUE.asphalt), { rot: rng.range(-0.1, 0.1) });
  }
  if (mark === 'crack') {
    let x = -13;
    let y = rng.range(-8, 8);
    for (let i = 0; i < 5; i++) {
      const nx = x + rng.range(3.5, 5.5);
      const ny = Math.max(-14, Math.min(14, y + rng.range(-4, 4)));
      m.slab((x + nx) / 2, (y + ny) / 2, 0.1, Math.hypot(nx - x, ny - y) + 0.4, 0.8 - i * 0.1, tint(base - 0.12, HUE.asphalt), Math.atan2(ny - y, nx - x));
      x = nx;
      y = ny;
    }
  }
};

/** Packed dirt: scuffs, and a few pebbles half sunk in it. */
const dirt = (pebbles: number): Build => (m, rng) => {
  ground(0.52, { tones: [0.47, 0.56], n: 14, r: [0.4, 1.1] }, HUE.dirt, 2)(m, rng);
  for (let i = 0; i < pebbles; i++) {
    m.part();
    const r = rng.range(0.7, 1.7);
    const [x, y] = inside(rng, r + 0.5);
    m.slab(x + 0.5, y + 0.6, 0.12, r * 1.9, r * 1.5, tint(0.4, HUE.dirt)); // its shadow
    m.ball(x, y, 0.1, r, r * rng.range(0.65, 0.95), 1.3, tint(rng.pick([0.6, 0.66, 0.48]), HUE.stone), rng.range(0, 3));
  }
};

/** Blades of grass in tufts, greys in `hue`: flat to the ground, so they get no outline. */
const tufts = (base: number, blade: number, n: number, rng: Rng, m: Model, hue: number) => {
  for (let t = 0; t < n; t++) {
    const [cx, cy] = inside(rng, 5);
    for (let b = 0; b < 7; b++) {
      const a = rng.range(0, Math.PI * 2);
      const l = rng.range(2, 4.4);
      const tone = tint(b % 2 ? blade : base, hue);
      const px = Math.cos(a + Math.PI / 2) * 0.55;
      const py = Math.sin(a + Math.PI / 2) * 0.55;
      m.prism([[cx + px, cy + py], [cx + Math.cos(a) * l, cy + Math.sin(a) * l], [cx - px, cy - py]], 0.1 + b * 0.03, 0.05, tone);
    }
  }
};

const grass = (kind: 'plain' | 'tuft' | 'flower'): Build => (m, rng) => {
  ground(0.5, { tones: [0.46, 0.54, 0.48], n: 18, r: [0.4, 1] }, HUE.grass, 3)(m, rng);
  tufts(0.44, 0.57, kind === 'tuft' ? 4 : 1, rng, m, HUE.leaf);
  if (kind === 'flower') {
    for (let i = 0; i < 3; i++) {
      const [x, y] = inside(rng, 3);
      for (let p = 0; p < 5; p++) m.disc(x + Math.cos((p * Math.PI * 2) / 5) * 0.95, y + Math.sin((p * Math.PI * 2) / 5) * 0.95, 0.5, 0.75, tint(0.8, HUE.mustard), 10);
      m.disc(x, y, 0.6, 0.5, tint(0.36, HUE.darkWood), 8);
    }
  }
};

const sand = (kind: 'plain' | 'tuft' | 'cactus'): Build => (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.8, HUE.sand));
  // Ripples, each a few short lengths bending with the wind.
  for (let i = 0; i < 3; i++) {
    let x = rng.range(-14, -6);
    let y = -10 + i * 9 + rng.range(-2, 2);
    for (let k = 0; k < 4 && x < 9; k++) {
      const a = rng.range(-0.3, 0.3);
      const l = Math.min(rng.range(4, 6), 14 - x);
      m.slab(x + (Math.cos(a) * l) / 2, y + (Math.sin(a) * l) / 2, 0.05, l + 0.3, 0.7, tint(0.745, HUE.sand), a);
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
    }
  }
  for (let i = 0; i < 8; i++) m.disc(...inside(rng, 1), 0.06, rng.range(0.25, 0.55), tint(0.7, HUE.sand), 5);
  if (kind === 'tuft') tufts(0.56, 0.66, 2, rng, m, HUE.khaki);
  if (kind === 'cactus') {
    // Low prickly pads.
    for (const [dx, dy, r] of [[0, 0, 3.4], [-4, -2, 2.3], [4, 2.6, 2.4], [0.6, 4.6, 2]]) {
      m.part();
      m.ball(1 + dx, dy, 0, r, r * 0.86, 2.2, tint(0.5, HUE.leaf), dx);
      for (let k = 0; k < 3; k++) m.disc(1 + dx + rng.range(-r, r) * 0.5, dy + rng.range(-r, r) * 0.5, 2.3, 0.28, tint(0.82, HUE.sand), 5);
    }
  }
};

const snow = (bumps: boolean): Build => (m, rng) => {
  ground(0.88, { tones: [0.84, 0.92], n: 7, r: [0.4, 1.1] }, HUE.snow, 3)(m, rng);
  if (bumps) for (let i = 0; i < 2; i++) m.ball(...inside(rng, 5), -1.2, rng.range(3, 5), rng.range(2.5, 4), 2.2, tint(0.91, HUE.snow));
};

const water: Build = (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.24, HUE.water));
  // Ripples: a bright crest with a dimmer one under it.
  for (let i = 0; i < 4; i++) {
    const w = rng.range(4, 9);
    const [x, y] = [rng.range(-H + w / 2 + 1, H - w / 2 - 1), rng.range(-13, 12)];
    m.slab(x, y, 0.05, w, 0.6, tint(0.36, HUE.water));
    m.slab(x + 1, y + 1.5, 0.05, w * 0.5, 0.5, tint(0.3, HUE.water));
  }
};

// ---------------------------------------------------------------- walls

/**
 * A building wall, joined on the sides in `mask` (1 north, 2 east, 4 south, 8 west): those sides run
 * on past the tile, the others get an edge (a light cap over the ink line), so walls read as one
 * dark mass with clean edges. `corners` are the diagonals left open between two joined sides (1 north
 * east, 2 south east, 4 south west, 8 north west): the caps of the walls either side meet there.
 */
function wall(mask: number, hatch = true, corners = 0): Build {
  return (m, rng) => {
    const n = mask & 1, e = mask & 2, s = mask & 4, w = mask & 8;
    // On the sheet a joined side runs past the tile's edge, so the cut is not inked. Standing in the
    // 3D view the next tile is there, and running on would poke a corner out into the room.
    const on = hatch ? 4 : 0;
    const x0 = w ? -H - on : -H;
    const x1 = e ? H + on : H;
    const y0 = n ? -H - on : -H;
    const y1 = s ? H + on : H;
    const top = 60;
    m.box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, top, 0.17);
    // Hatching across the top, like a wall cut through on a plan: lines x - y = 8k, so they run on
    // unbroken from tile to tile.
    void rng;
    if (hatch) for (let k = -8; k <= 8; k++) m.slab(4 * k, -4 * k, top + 0.05, 64, 0.9, 0.24, Math.PI / 4);
    // A pale cap along each open side.
    const cap = 0.5;
    const t = 2.2;
    if (!n) m.slab(0, -H + t / 2 + 0.6, top + 0.1, TILE, t, cap);
    if (!s) m.slab(0, H - t / 2 - 0.6, top + 0.1, TILE, t, cap);
    if (!w) m.slab(-H + t / 2 + 0.6, 0, top + 0.1, t, TILE, cap);
    if (!e) m.slab(H - t / 2 - 0.6, 0, top + 0.1, t, TILE, cap);
    // The inside of a corner: a small square of cap in this tile, where the two runs turn. It reaches
    // the tile's edges, over the bevel the runs stop short of.
    const c = t + 0.6;
    for (const [bit, sx, sy] of [[1, 1, -1], [2, 1, 1], [4, -1, 1], [8, -1, -1]]) {
      if (corners & bit) m.slab(sx * (H - c / 2), sy * (H - c / 2), top + 0.1, c, c, cap);
    }
  };
}

// ---------------------------------------------------------------- furniture and cover
//
// What blocks the way fills most of its tile, so it looks as solid as it is. Bold steps (over
// look.toon.step px) get an ink outline, so they are kept for the big shapes; detail sits lower and
// takes a thin seam. Pieces with a front (a chair, a slot machine) are built facing down the screen
// (+y); data/art.ts TURNS says which may be turned.

/**
 * A screen tilted back towards the top of the tile, so from above you see its face: a dark frame
 * w x d, the glowing face inside it, with a few darker lines of whatever is on it.
 */
function screen(m: Model, x: number, y: number, z: number, w: number, d: number, glow: Tone, lines = 2): void {
  m.part();
  m.box(x, y, z, w, d, 3, 0.16, { r: 0.6 });
  m.part();
  m.box(x, y + 0.3, z + 3, w - 2, d - 2.2, 0.4, glow);
  if (typeof glow === 'number') return;
  const dim: Tone = { color: dimmed(glow.color, 0.55), glow: true };
  const fw = w - 4;
  for (let i = 0; i < lines; i++) {
    const len = fw * [0.9, 0.55, 0.75][i % 3];
    m.slab(x - fw / 2 + len / 2, y + 0.3 - (d - 4.4) / 2 + ((i + 0.5) * (d - 4.4)) / lines, z + 3.45, len, 0.7, dim);
  }
}

/** A colour darkened to `k` of itself. */
const dimmed = (c: number, k: number): number => (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

/** A sheet of paper, with a few lines of writing. */
function sheetOfPaper(m: Model, x: number, y: number, z: number, w: number, d: number, rot: number): void {
  m.part();
  m.box(x, y, z, w, d, 0.3, 0.93, { rot });
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * d * 0.24;
    m.slab(x - Math.sin(rot) * off, y + Math.cos(rot) * off, z + 0.35, w * 0.62, 0.45, 0.68, rot);
  }
}

/** A mug, dark coffee in it. */
function mug(m: Model, x: number, y: number, z: number, tone: Tone = tint(0.7, HUE.crimson)): void {
  m.part();
  m.cyl(x, y, z, 1.7, 2.2, tone, { seg: 14 });
  m.disc(x, y, z + 2.25, 1.1, 0.16, 14);
}

function keyboard(m: Model, x: number, y: number, z: number): void {
  m.part();
  m.box(x, y, z, 11, 3.8, 0.8, 0.26, { r: 0.3 });
  for (let i = 0; i < 3; i++) m.slab(x, y - 1.1 + i * 1.1, z + 0.85, 9.6, 0.5, 0.42);
}

const desks = (kind: 'a' | 'b'): Build => (m, rng) => {
  const top = tint(0.68, HUE.laminate);
  m.box(0, 0, 0, 60, 24, 28, top, { r: 0.8 });
  // Two places: a monitor, keyboard and mouse each; what is lying about differs from desk to desk.
  m.slab(0, 0, 28.05, 0.5, 22.4, tint(0.5, HUE.laminate));
  for (const x of [-15, 15]) {
    const sx = x + (kind === 'b' ? 3 : 0) * Math.sign(-x);
    screen(m, sx, -6, 28, 14, 8, SCREEN, 3);
    keyboard(m, sx + rng.range(-1, 1), 4, 28);
    m.part();
    m.ball(sx + 8, 4.4, 28.2, 0.9, 1.3, 0.9, 0.3);
  }
  if (kind === 'a') {
    sheetOfPaper(m, -1 + rng.range(-1, 1), 4, 28, 6, 8, rng.range(-0.25, 0.25));
    mug(m, 26, 7, 28);
  } else {
    // A stack of files and a phone.
    for (let i = 0; i < 3; i++) {
      m.part();
      m.box(-25.5 + rng.range(-0.4, 0.4), -3, 28 + i * 0.9, 6.4, 8.6, 0.9, tint([0.6, 0.76, 0.52][i], HUE.cardboard), { rot: rng.range(-0.12, 0.12) });
    }
    m.part();
    m.box(25.6, -5, 28, 5.6, 6.6, 1.6, 0.24, { r: 0.5 });
    m.part();
    m.limb([23.8, -7.2, 30], [23.8, -2.8, 30], 0.7, 0.36);
    sheetOfPaper(m, 25, 5.5, 28, 6, 7, 0.2);
  }
};

const deskSingle: Build = (m, rng) => {
  m.box(0, 0, 0, 28, 22, 28, tint(0.68, HUE.laminate), { r: 0.8 });
  screen(m, -3, -5, 28, 13, 8, SCREEN, 3);
  keyboard(m, -3, 4.5, 28);
  sheetOfPaper(m, 8.6, 3, 28, 6, 8, rng.range(-0.3, 0.3));
};

const terminal: Build = (m) => {
  m.box(0, 1, 0, 30, 25, 30, tint(0.32, HUE.navy), { r: 1 });
  for (const x of [-7.4, 7.4]) screen(m, x, -5, 30, 13, 10, TERMINAL, 3);
  m.part();
  m.box(0, 7, 30, 26, 8, 0.8, tint(0.24, HUE.navy), { r: 0.4 });
  m.part();
  for (let i = 0; i < 6; i++) m.box(-10.5 + i * 4.2, 5.4, 30.8, 2, 1.8, 0.7, i === 1 || i === 4 ? { color: 0xff5040, glow: true } : 0.72, { r: 0.3 });
  for (let i = 0; i < 3; i++) m.slab(-7 + i * 7, 8.8, 30.9, 5, 0.6, 0.5);
};

/** The camera room: a long desk under a bank of monitors. */
const monitors: Build = (m) => {
  m.box(0, 0, 0, 62, 26, 28, tint(0.34, HUE.navy), { r: 0.8 });
  for (let i = 0; i < 4; i++) screen(m, -22.5 + i * 15, -6, 28, 13.5, 9, SCREEN, 2);
  for (const x of [-15, 15]) keyboard(m, x, 5, 28);
  mug(m, 0, 6, 28);
};

const crate = (t: number, kind: 'brace' | 'plain' = 'brace'): Build => (m, rng) => {
  const T0 = (d: number) => tint(t + d, HUE.timber);
  m.box(0, 0, 0, 28, 28, 22, T0(-0.05), { r: 0.6 });
  // Boards across the lid, inside a frame.
  for (let i = 0; i < 4; i++) {
    m.part();
    m.box(-8.7 + i * 5.8, 0, 22, 5.5, 22, 0.5, T0(rng.range(-0.035, 0.035)));
  }
  m.part();
  for (const y of [-12.2, 12.2]) m.box(0, y, 22, 28, 3.6, 1.3, T0(0.06));
  m.part();
  for (const x of [-12.2, 12.2]) m.box(x, 0, 22, 3.6, 20.8, 1.3, T0(0.03));
  if (kind === 'brace') {
    m.part();
    m.box(0, 0, 22.4, 28.6, 3, 0.8, T0(0.05), { rot: Math.PI / 4 });
  } else {
    m.part();
    m.slab(0, 0, 22.7, 9, 6, 0.86, 0.08); // a shipping label
    for (let i = 0; i < 3; i++) m.slab(-0.6, -1.7 + i * 1.6, 22.8, 5.4, 0.5, 0.42, 0.08);
  }
  for (const x of [-12.2, 12.2]) for (const y of [-12.2, 12.2]) m.disc(x, y, 23.4, 0.6, 0.22, 8);
};

/** A 2 x 2 stack of crates, built whole (each quarter is a crate); one is strapped, one tarped. */
const crateBlock: Build = (m, rng) => {
  for (const [i, [x, y, h]] of [[-16, -16, 26], [16, -16, 22], [-16, 16, 22], [16, 16, 30]].entries()) {
    const t = 0.58 + rng.range(-0.05, 0.05);
    const T0 = (d: number) => tint(t + d, HUE.timber);
    m.part();
    m.box(x, y, 0, 30, 30, h, T0(-0.05), { r: 0.6 });
    for (let k = 0; k < 4; k++) {
      m.part();
      const d = rng.range(-0.035, 0.035);
      if (i % 3) m.box(x - 9.3 + k * 6.2, y, h, 5.9, 24, 0.5, T0(d));
      else m.box(x, y - 9.3 + k * 6.2, h, 24, 5.9, 0.5, T0(d));
    }
    m.part();
    for (const s of [-1, 1]) m.box(x, y + 13 * s, h, 30, 3.6, 1.3, T0(0.06));
    m.part();
    for (const s of [-1, 1]) m.box(x + 13 * s, y, h, 3.6, 22.4, 1.3, T0(0.03));
    if (i === 0) {
      m.part();
      m.box(x, y, h + 0.4, 30, 3, 0.8, T0(0.05), { rot: Math.PI / 4 });
    }
    if (i === 3) {
      m.part();
      for (const s of [-1, 1]) m.box(x + 5 * s, y, h + 0.8, 1.6, 30.4, 1, 0.26);
    }
  }
};

const barrel: Build = (m, rng) => {
  const t = rng.range(0.4, 0.46);
  m.cyl(0, 0, 0, 12.5, 28, tint(t, HUE.drum), { seg: 28 });
  // The lid sits in a raised rim, with two bungs and a crease pressed across it.
  m.part();
  m.cyl(0, 0, 28, 12.5, 1.4, tint(t + 0.1, HUE.drum), { seg: 28 });
  m.part();
  m.disc(0, 0, 29.5, 10.8, tint(t - 0.06, HUE.drum), 28);
  m.disc(0, 0, 29.55, 9.8, tint(t, HUE.drum), 28);
  m.slab(0, 0, 29.6, 15, 0.7, tint(t - 0.07, HUE.drum));
  m.part();
  m.cyl(5.4, -4.6, 29.5, 1.7, 0.9, 0.22, { seg: 12 });
  m.cyl(-6, 4, 29.5, 1.1, 0.7, 0.26, { seg: 12 });
};

/** What stands on shelves: paper files, cardboard boxes, blue and red binders. */
const BOXES: Tone[] = [tint(0.82, HUE.linen), tint(0.62, HUE.cardboard), tint(0.46, HUE.denim), tint(0.56, HUE.crimson), tint(0.7, HUE.cardboard)];

/** A row of things standing on a shelf top from x0 to x1: boxes taped shut, and files on edge. */
function stock(m: Model, rng: Rng, x0: number, x1: number, z: number, d: number): void {
  let x = x0;
  while (x < x1 - 4) {
    const files = rng.next() < 0.35;
    const w = Math.min(x1 - x, files ? rng.range(7, 10) : rng.range(7, 12));
    const h = rng.range(3.2, 7);
    const tone = rng.pick(BOXES);
    if (files) {
      // Binders side by side, spines up.
      const n = Math.max(2, Math.round(w / 2.4));
      for (let i = 0; i < n; i++) {
        m.part();
        m.box(x + (w * (i + 0.5)) / n, rng.range(-0.5, 0.5), z, w / n - 0.2, d - 3, h - rng.range(0, 0.6), rng.pick(BOXES), { r: 0.2 });
      }
    } else {
      const bd = rng.range(d - 4, d - 1);
      const by = rng.range(-0.8, 0.8);
      m.part();
      m.box(x + w / 2, by, z, w - 0.8, bd, h, tone, { r: 0.4 });
      m.slab(x + w / 2, by, z + h + 0.05, 1.3, bd - 0.6, 0.5); // tape
    }
    x += w;
  }
}

const shelfPair: Build = (m, rng) => {
  m.box(0, 0, 0, 62, 17, 52, tint(0.3, HUE.steel), { r: 0.6 });
  m.part();
  for (const x of [-30, 30]) m.box(x, 0, 52, 1.6, 17, 1.6, tint(0.46, HUE.steel));
  stock(m, rng, -28.6, 28.6, 52, 15);
};

const shelfSingle: Build = (m, rng) => {
  m.box(0, 0, 0, 30, 17, 52, tint(0.3, HUE.steel), { r: 0.6 });
  m.part();
  for (const x of [-14, 14]) m.box(x, 0, 52, 1.6, 17, 1.6, tint(0.46, HUE.steel));
  stock(m, rng, -12.6, 12.6, 52, 15);
};

/** Medicine shelves: small boxes and rows of bottles. */
const medShelf: Build = (m, rng) => {
  m.box(0, 0, 0, 62, 17, 52, tint(0.7, HUE.steel), { r: 0.6 });
  for (let x = -27; x <= 27; x += 6) {
    if (rng.next() < 0.45) {
      for (const y of [-4.4, 0, 4.4]) {
        m.part();
        m.cyl(x, y, 52, 1.8, 2.2, tint(rng.pick([0.5, 0.62, 0.86]), HUE.terracotta), { seg: 12 });
        m.disc(x, y, 54.25, 1.1, 0.95, 10);
      }
    } else {
      for (const y of [-3.6, 3.6]) {
        m.part();
        m.box(x, y, 52, 5, 6.2, rng.range(1.6, 2.3), rng.pick([0.92, 0.84, 0.74]), { r: 0.2 });
        m.slab(x, y, 54.4, 3.2, 0.9, 0.5);
      }
    }
  }
};

const cabinet: Build = (m, rng) => {
  // A filing cabinet: four drawers wide enough to see the pulls of the top one, things left on it.
  m.box(0, 0, 0, 27, 24, 40, tint(0.52, HUE.olive), { r: 0.8 });
  m.part();
  m.box(0, 11.6, 34, 25, 1.6, 5, tint(0.6, HUE.olive), { r: 0.3 });
  for (const x of [-6.4, 6.4]) m.slab(x, 12.2, 39.2, 4.6, 0.9, 0.24);
  m.slab(0, 0, 40.05, 0.5, 21, tint(0.4, HUE.olive));
  for (let i = 0; i < 3; i++) {
    m.part();
    m.box(-6 + rng.range(-0.8, 0.8), -1 + rng.range(-0.6, 0.6), 40 + i * 0.8, 8, 10.5, 0.8, tint([0.7, 0.82, 0.62][i], HUE.cardboard), { rot: rng.range(-0.18, 0.18) });
  }
  mug(m, 7, -4, 40);
};

const chair: Build = (m) => {
  // An armchair, facing down the screen.
  m.box(0, 0, 0, 25, 24, 12, tint(0.38, HUE.navy), { r: 2.4 });
  m.part();
  m.box(0, 2.4, 12, 15, 17, 2.2, tint(0.5, HUE.navy), { r: 2 }); // the cushion
  m.slab(0, 2.4, 14.25, 10, 0.45, tint(0.42, HUE.navy));
  m.part();
  for (const x of [-10, 10]) m.box(x, 1.4, 12, 5, 20, 5, tint(0.42, HUE.navy), { r: 2 });
  m.part();
  m.box(0, -9, 12, 25, 6, 11, tint(0.44, HUE.navy), { r: 2.4 });
};

/** A plain office or hall chair, facing down the screen. */
const hallChair: Build = (m) => {
  for (const x of [-9, 9]) for (const y of [-8, 9]) m.limb([x, y, 0], [x, y, 14], 1, 0.24);
  m.part();
  m.box(0, 1, 13, 21, 20, 2.4, tint(0.5, HUE.navy), { r: 2 });
  m.slab(0, 2, 15.45, 13, 0.5, tint(0.42, HUE.navy));
  m.part();
  m.box(0, -9.6, 14, 21, 3.4, 13, tint(0.4, HUE.navy), { r: 1.4 });
};

/** Waiting chairs joined in a row of two, facing down the screen. */
const waitingChairs: Build = (m) => {
  m.box(0, -1, 6, 31, 3, 3, 0.26);
  for (const x of [-7.8, 7.8]) {
    m.part();
    m.box(x, 1.6, 12, 13.6, 17, 2.4, tint(0.58, HUE.sky), { r: 3 });
    m.ball(x, 2.6, 14, 4.4, 5.4, 0.6, tint(0.52, HUE.sky));
    m.part();
    m.box(x, -9, 13, 13.6, 4, 12, tint(0.48, HUE.sky), { r: 1.8 });
  }
};

const table: Build = (m, rng) => {
  // A round table with two stools pushed in under it.
  for (const s of [-1, 1]) {
    m.part();
    m.cyl(s * 11.6, s * 3, 0, 4.4, 13, tint(0.32, HUE.darkWood), { seg: 18 });
  }
  m.part();
  m.cyl(0, 0, 0, 12, 24, tint(0.64, HUE.timber), { seg: 32 });
  m.disc(0, 0, 24.05, 10.8, tint(0.58, HUE.timber), 32);
  m.disc(0, 0, 24.1, 10.2, tint(0.65, HUE.timber), 32);
  mug(m, -4, 3.4, 24, 0.9);
  sheetOfPaper(m, 3.4, -2, 24.1, 5.4, 7, rng.range(-0.6, 0.6));
};

const plant = (kind: 'a' | 'b'): Build => (m, rng) => {
  m.cyl(0, 0, 0, 8.6, 13, tint(0.56, HUE.terracotta), { r2: 9.6, seg: 24 });
  m.part();
  m.disc(0, 0, 13.05, 8.2, tint(0.2, HUE.dirt), 24);
  // Leaves in two rings, each a pointed blade with a pale rib; the upper ring lighter.
  const n = kind === 'a' ? 7 : 9;
  for (const [ring, z, len, t] of [[0, 15, kind === 'a' ? 14 : 12.4, 0.36], [1, 18.2, kind === 'a' ? 9.6 : 8.4, 0.48]] as const) {
    for (let i = 0; i < n - ring * 2; i++) {
      const a = ((i + ring * 0.5) / (n - ring * 2)) * Math.PI * 2 + rng.range(-0.16, 0.16);
      const l = len * rng.range(0.88, 1.06);
      const w = kind === 'a' ? 3 : 1.9;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const at = (d: number, side: number): [number, number] => [c * d - s * side, s * d + c * side];
      m.part();
      m.prism([at(1, 0.7), at(l * 0.45, w), at(l * 0.78, w * 0.7), at(l, 0), at(l * 0.78, -w * 0.7), at(l * 0.45, -w), at(1, -0.7)], z + i * 0.12, 0.8, tint(t + (i % 2) * 0.05, HUE.leaf));
      const mid = at(l * 0.5, 0);
      m.slab(mid[0], mid[1], z + i * 0.12 + 0.85, l * 0.72, 0.45, tint(t + 0.13, HUE.leaf), a);
    }
  }
};

const bin: Build = (m, rng) => {
  // A dented steel dustbin with its lid on: ribs round it, a handle across.
  m.cyl(0, 0, 0, 11, 22, tint(0.42, HUE.olive), { seg: 28 });
  m.part();
  m.cyl(0, 0, 22, 11.8, 1.6, tint(0.54, HUE.olive), { seg: 28 });
  for (const [r, t] of [[9.8, 0.44], [9, 0.54], [5.6, 0.46], [5, 0.56]] as const) m.disc(0, 0, 23.62 + (10 - r) * 0.02, r, tint(t, HUE.olive), 28);
  const a = rng.range(0, 3);
  m.part();
  m.limb([Math.cos(a) * -3.4, Math.sin(a) * -3.4, 24.6], [Math.cos(a) * 3.4, Math.sin(a) * 3.4, 24.6], 0.9, 0.24);
};

const WORKTOP = 0.7;
/** A kitchen worktop, its front edge down the screen. */
function worktop(m: Model, tone: Tone = tint(WORKTOP, HUE.laminate)): void {
  m.box(0, 0, 0, 31.6, 27, 26, tone, { r: 0.6 });
  m.slab(0, 11.6, 26.05, 30, 0.5, tint(0.54, HUE.laminate));
  m.part();
  m.box(0, -12.4, 26, 31.6, 2.2, 1.8, tint(0.6, HUE.laminate)); // the upstand at the back
}

/** Worktop with something being made on it: a chopping board and knife, or a kettle and jars. */
const counter = (kind: 'board' | 'jars'): Build => (m, rng) => {
  worktop(m);
  if (kind === 'board') {
    m.part();
    m.box(-3, 1, 26, 15, 10, 1, tint(0.56, HUE.timber), { r: 0.4, rot: 0.06 });
    m.part();
    m.prism([[-7, 0.2], [1.4, -0.4], [1.4, 1.2], [-5.6, 1.4]], 27.1, 0.4, 0.88);
    m.box(4, 0.4, 27.1, 5, 1.3, 0.8, 0.18);
    m.part();
    m.cyl(10.6, -5, 26, 3.4, 1.4, 0.86, { seg: 20 });
    m.disc(10.6, -5, 27.45, 2.4, 0.76, 20);
  } else {
    m.part();
    m.cyl(-8, -2, 26, 4.4, 2.2, tint(0.62, HUE.steel), { seg: 22 });
    m.disc(-8, -2, 28.25, 2.6, tint(0.46, HUE.steel), 18);
    m.box(-4.4, 1.8, 26.6, 4, 1.6, 1.2, tint(0.62, HUE.steel), { rot: 0.8 });
    for (const [i, x] of [1, 6, 11].entries()) {
      m.part();
      m.cyl(x, -5.4, 26, 2.1, 2, tint([0.8, 0.5, 0.62][i], HUE.cardboard), { seg: 16 });
      m.disc(x, -5.4, 28.05, 1.3, 0.3, 14);
    }
    sheetOfPaper(m, 5, 4.4, 26, 7, 5.4, rng.range(-0.2, 0.2));
  }
};

const stove: Build = (m) => {
  worktop(m, tint(0.62, HUE.steel));
  m.part();
  m.box(0, -1, 26, 28, 20, 0.6, 0.2, { r: 0.3 });
  for (const [x, y, r] of [[-7, -5.6, 4], [7, -5.6, 3.2], [-7, 3.8, 3.2], [7, 3.8, 4]]) {
    m.disc(x, y, 26.65, r, 0.44, 22);
    m.disc(x, y, 26.7, r - 0.8, 0.14, 22);
    for (const a of [0, Math.PI / 2]) m.slab(x, y, 26.75, r * 2.2, 0.7, 0.36, a);
  }
  m.part();
  for (let i = 0; i < 4; i++) m.cyl(-9 + i * 6, 11, 26, 1.1, 0.9, 0.2, { seg: 12 });
};

/** A washing machine: a white top, the controls along its front edge. */
const washer: Build = (m) => {
  m.box(0, -0.6, 0, 27, 26, 27, tint(0.78, HUE.steel), { r: 1.2 });
  m.part();
  m.box(0, 10.6, 27, 25, 3.4, 0.8, tint(0.4, HUE.steel), { r: 0.4 });
  m.cyl(-8, 10.6, 27.8, 1.3, 0.7, 0.86, { seg: 14 });
  m.slab(4, 10.6, 27.85, 9, 1.2, 0.62);
  m.part();
  m.slab(0, -3, 27.05, 21, 17, tint(0.72, HUE.steel));
};

/** A dining table two tiles long, laid for four. */
const dining: Build = (m) => {
  m.box(0, 0, 0, 62, 24, 24, tint(0.44, HUE.darkWood), { r: 1.2 });
  m.part();
  m.slab(0, 0, 24.05, 56, 6, tint(0.72, HUE.linen));
  for (const x of [-16, 16]) for (const y of [-7.4, 7.4]) {
    m.part();
    m.disc(x, y, 24.15, 3.7, 0.86, 26);
    m.disc(x, y, 24.2, 2.5, 0.76, 26);
    for (const s of [-1, 1]) m.slab(x + s * 5.2, y, 24.2, 0.7, 5, tint(0.74, HUE.steel));
  }
  m.part();
  m.cyl(0, 0, 24, 1.9, 5, tint(0.6, HUE.steel), { seg: 16 });
};

/** A basin let into a worktop, with a tap. */
const sink: Build = (m) => {
  worktop(m, tint(0.72, HUE.laminate));
  m.part();
  m.box(0, 0, 26, 21, 17, 0.9, tint(0.74, HUE.steel), { r: 0.4 });
  m.part();
  m.box(0, 0.6, 26.2, 18, 13.6, 0.8, tint(0.4, HUE.steel), { r: 0.35 });
  m.slab(0, 0.9, 27.05, 14, 10, tint(0.46, HUE.steel));
  m.disc(0, 1.4, 27.1, 1.3, 0.16, 14);
  m.part();
  m.limb([0, -8, 28], [0, -2.4, 28.6], 0.9, 0.86);
  for (const x of [-3.6, 3.6]) m.ball(x, -8.4, 27.6, 1.1, 1.1, 0.9, 0.8);
};

/** A toilet in its stall, facing down the screen: the cistern behind, the seat up. */
const toilet: Build = (m) => {
  for (const x of [-14.4, 14.4]) m.box(x, 0, 0, 2.2, 30, 40, tint(0.5, HUE.steel)); // the stall
  m.part();
  m.box(0, -9.4, 0, 18, 8, 22, 0.9, { r: 1.6 });
  m.part();
  m.cyl(0, -9.4, 22, 1.5, 0.8, tint(0.6, HUE.steel), { seg: 12 });
  m.part();
  m.cyl(0, 3.4, 0, 8, 15, 0.92, { sy: 1.22, seg: 28 });
  m.part();
  m.cyl(0, 3.8, 14.4, 5.4, 0.9, 0.7, { sy: 1.3, seg: 26 });
  m.disc(0, 4.2, 15.4, 3.4, tint(0.34, HUE.water), 22);
};

/** A fridge or cold cabinet from above: the lid, the door's edge and handle down the screen. */
const fridge: Build = (m) => {
  m.box(0, -1.4, 0, 28, 24, 56, tint(0.8, HUE.steel), { r: 1.4 });
  m.part();
  m.box(0, 12.4, 0, 28, 3.4, 55, tint(0.7, HUE.steel), { r: 0.8 });
  m.part();
  m.box(9.6, 14.6, 24, 1.8, 1.6, 26, 0.3);
  for (let i = 0; i < 5; i++) m.slab(0, -10.6 + i * 1.7, 56.05, 20, 0.6, tint(0.62, HUE.steel));
};

const bedPair: Build = (m, rng) => {
  m.box(0, 0, 0, 62, 29, 15, tint(0.3, HUE.darkWood), { r: 1 });
  m.part();
  m.box(-30, 0, 0, 3, 30, 25, tint(0.38, HUE.darkWood), { r: 1 }); // the headboard
  m.part();
  m.box(1.4, 0, 15, 57, 26, 6, tint(0.84, HUE.linen), { r: 2.4 });
  pillow(m, -20.5, 0, 21, 11, 19);
  // The blanket, turned down at the top, with the folds of somebody having got out of it.
  m.part();
  m.box(9.4, 0, 20.4, 41, 27.4, 2.3, tint(0.48, HUE.blanket), { r: 1.1 });
  folds(m, rng, -5, 28, 22.7, tint(0.42, HUE.blanket));
  m.part();
  m.box(-9, 0, 22.4, 6, 27.4, 0.7, tint(0.68, HUE.blanket), { r: 0.3 });
};

/** A plump pillow with a dent in it. */
function pillow(m: Model, x: number, y: number, z: number, w: number, d: number): void {
  m.part();
  m.box(x, y, z, w, d, 2.3, tint(0.93, HUE.linen), { r: 1.1 });
  m.ball(x, y, z + 1.9, w * 0.28, d * 0.3, 0.6, tint(0.86, HUE.linen));
}

/**
 * Creases in the cloth just drawn (same part, so they get no seam), between x0 and x1 on its top at z:
 * long soft folds running out from where it was thrown back.
 */
function folds(m: Model, rng: Rng, x0: number, x1: number, z: number, tone: Tone): void {
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.2 + rng.range(-0.06, 0.06);
    const l = (x1 - x0) * rng.range(0.45, 0.8);
    const x = x0 + 1.5 + rng.range(0, 3);
    const y = (i - 1.5) * 4 + rng.range(-0.8, 0.8);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // Wide in the middle, running out to a point at both ends.
    m.prism([[x, y], [x + c * l * 0.4 - s * 0.7, y + s * l * 0.4 + c * 0.7], [x + c * l, y + s * l], [x + c * l * 0.4 + s * 0.3, y + s * l * 0.4 - c * 0.3]], z - 0.05, 0.1 + i * 0.01, tone);
  }
}

/** A hospital bed on wheels: side rails, white sheets, the chart at its foot. */
const wardBed: Build = (m, rng) => {
  for (const x of [-26, 26]) for (const y of [-12, 12]) m.cyl(x, y, 0, 2, 5, 0.2, { seg: 12 });
  m.part();
  m.box(0, 0, 6, 62, 26, 10, tint(0.56, HUE.steel), { r: 1 });
  m.part();
  m.box(0, 0, 16, 57, 23, 5, 0.9, { r: 2 });
  pillow(m, -20, 0, 21, 11, 17);
  m.part();
  m.box(9, 0, 20.4, 38, 24, 2.2, tint(0.74, HUE.sky), { r: 1 });
  folds(m, rng, -5, 27, 22.6, tint(0.66, HUE.sky));
  m.part();
  m.box(-8, 0, 22.2, 5, 24, 0.6, 0.94, { r: 0.25 });
  m.part();
  for (const y of [-13.4, 13.4]) m.box(-2, y, 8, 25, 1.6, 19, tint(0.8, HUE.steel), { r: 0.6 });
  for (const x of [-30.4, 30.4]) m.box(x, 0, 6, 1.8, 25, 20, tint(0.72, HUE.steel), { r: 0.7 });
};

/** A gurney parked by the wall, a sheet over it. */
const gurney: Build = (m, rng) => {
  m.box(0, 0, 10, 60, 20, 8, tint(0.6, HUE.steel), { r: 1 });
  m.part();
  m.box(1, 0, 18, 55, 18, 3.4, 0.88, { r: 1.5 });
  folds(m, rng, -10, 27, 21.4, 0.8);
  pillow(m, -20, 0, 21.4, 9, 14);
  m.part();
  for (const x of [-12, 14]) m.box(x, 0, 21.4, 2, 18.6, 0.6, 0.34); // straps
  m.part();
  for (const y of [-10.6, 10.6]) m.box(0, y, 8, 50, 1.6, 15, tint(0.78, HUE.steel), { r: 0.6 });
};

/** An operating table under its lamp, the lamp's dish hanging over the middle. */
const opTable: Build = (m) => {
  m.box(0, 0, 0, 16, 10, 24, tint(0.4, HUE.steel), { r: 1 });
  m.part();
  m.box(0, 0, 24, 60, 19, 3.4, tint(0.42, HUE.forest), { r: 1.6 });
  m.part();
  m.box(-23, 0, 27.4, 12, 13, 1.6, tint(0.52, HUE.forest), { r: 0.7 });
  for (const x of [-12, 8, 20]) m.slab(x, 0, 27.5, 0.6, 17, tint(0.34, HUE.forest));
  m.part();
  for (const s of [-1, 1]) m.box(-10, s * 11.6, 24, 17, 5, 2.4, tint(0.46, HUE.forest), { r: 0.9 }); // arm boards
  m.part();
  m.limb([2, -15, 60], [2, 0, 60], 1.3, tint(0.7, HUE.steel));
  m.part();
  m.cyl(2, 1, 52, 9.4, 6, tint(0.82, HUE.steel), { seg: 30 });
  for (let i = 0; i < 6; i++) m.disc(2 + Math.cos((i * Math.PI) / 3) * 5.6, 1 + Math.sin((i * Math.PI) / 3) * 5.6, 58.1, 1.7, 0.96, 14);
  m.disc(2, 1, 58.1, 1.7, 0.96, 14);
};

/** A trolley of instruments laid out on a cloth. */
const trolley: Build = (m, rng) => {
  for (const x of [-10, 10]) for (const y of [-8, 8]) m.cyl(x, y, 0, 1.6, 4, 0.18, { seg: 10 });
  m.part();
  m.box(0, 0, 4, 27, 22, 24, tint(0.68, HUE.steel), { r: 1 });
  m.part();
  m.box(0, 0, 28, 23, 18, 0.5, tint(0.5, HUE.forest));
  for (let i = 0; i < 6; i++) {
    const x = -8.4 + i * 2.7;
    m.slab(x, rng.range(-1, 0), 28.6, 0.6, rng.range(8, 11), 0.94, rng.range(-0.04, 0.04));
    m.disc(x, 5, 28.65, 0.8, 0.94, 10);
  }
  m.part();
  m.cyl(9, 0, 28.4, 2.6, 1.4, 0.86, { seg: 18 });
  m.disc(9, 0, 29.85, 1.8, 0.5, 16);
};

/** A patient monitor on a stand, its trace lit. */
const vitals: Build = (m) => {
  m.box(0, 2, 0, 24, 24, 12, tint(0.6, HUE.steel), { r: 2 });
  m.part();
  m.box(0, 4, 12, 20, 16, 14, tint(0.72, HUE.steel), { r: 1.2 });
  screen(m, 0, -2, 26, 21, 12, TERMINAL, 0);
  // The heartbeat across it.
  const dark: Tone = { color: 0x1c5c38, glow: true };
  const pts: [number, number][] = [[-8, 0], [-3, 0], [-1.4, -3], [0.6, 2.8], [2, 0], [8, 0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    m.slab((ax + bx) / 2, -1.7 + (ay + by) / 2, 29.5, Math.hypot(bx - ax, by - ay) + 0.3, 0.8, dark, Math.atan2(by - ay, bx - ax));
  }
  m.part();
  for (let i = 0; i < 4; i++) m.cyl(-6 + i * 4, 9, 26, 1.1, 0.8, i ? 0.3 : { color: 0xff5040, glow: true }, { seg: 10 });
};

/** A steel slab for the dead, a drain down the middle; `body` under a sheet on it. */
const slab = (body: boolean): Build => (m, rng) => {
  m.box(0, 0, 0, 60, 25, 24, tint(0.56, HUE.steel), { r: 1 });
  m.part();
  m.box(0, 0, 24, 62, 27, 1.8, tint(0.76, HUE.steel), { r: 0.8 });
  m.part();
  m.slab(0, 0, 25.9, 57, 22, tint(0.66, HUE.steel));
  for (const y of [-7, 0, 7]) m.slab(0, y, 25.95, 54, 0.5, tint(0.54, HUE.steel));
  m.disc(26, 0, 26, 1.6, 0.2, 14);
  if (!body) return;
  // A sheet over a still shape: the head, the shoulders and the feet lift it.
  m.part();
  m.box(0, 0, 26, 53, 18, 2, 0.86, { r: 1 });
  m.ball(-20, 0, 27.4, 5, 4.6, 2.6, 0.9);
  m.ball(-8, 0, 27, 10, 8, 2.4, 0.88);
  m.ball(9, 0, 27, 15, 6, 1.8, 0.86);
  m.ball(23, 0, 27.4, 2.6, 5, 2.4, 0.9);
  void rng;
};

/** Cold-storage drawers from above: a steel block, the drawer faces and pulls down the screen. */
const drawers: Build = (m) => {
  m.box(0, -1.4, 0, 31, 27, 54, tint(0.66, HUE.steel), { r: 0.6 });
  m.slab(0, -1.4, 54.05, 0.6, 26, tint(0.5, HUE.steel));
  for (const x of [-7.8, 7.8]) {
    m.part();
    m.box(x, 12.8, 4, 13.6, 2.4, 47, tint(0.78, HUE.steel), { r: 0.4 });
    m.part();
    m.box(x, 14.4, 40, 6, 1.4, 2, 0.24);
  }
};

/** A stained mattress on the floor, a thin blanket kicked to one end. */
const mattress: Build = (m, rng) => {
  m.box(0, 0, 0, 30, 26, 6, tint(0.7, HUE.stripe), { r: 2.2 });
  for (let i = 0; i < 6; i++) m.slab(0, -9.6 + i * 3.8, 6.05, 26, 0.5, tint(0.6, HUE.stripe));
  m.disc(rng.range(-6, 2), rng.range(-4, 4), 6.1, 3.6, tint(0.6, HUE.stripe), 14);
  m.part();
  m.box(9, rng.range(-1, 1), 5.6, 11, 24, 2.2, tint(0.42, HUE.blanket), { r: 1, rot: 0.08 });
  for (let i = 0; i < 3; i++) m.slab(9 + rng.range(-2, 2), -6 + i * 6, 7.9, 8, 0.5, tint(0.34, HUE.blanket), rng.range(-0.4, 0.4));
};

/** A cell's steel bunk: a frame bolted to the wall, a thin mattress, a folded blanket. */
const bunk: Build = (m) => {
  m.box(0, 0, 0, 62, 28, 18, tint(0.36, HUE.steel), { r: 0.8 });
  m.part();
  m.box(2, 0, 18, 54, 23, 2.2, tint(0.68, HUE.stripe), { r: 1 });
  for (let i = 0; i < 5; i++) m.slab(3, -8 + i * 4, 20.25, 50, 0.45, tint(0.6, HUE.stripe));
  pillow(m, -20, 0, 20, 8, 15);
  m.part();
  m.box(22, 0, 20.2, 11, 18, 2, tint(0.42, HUE.blanket), { r: 0.8 });
  m.slab(22, 0, 22.25, 10, 0.5, tint(0.34, HUE.blanket));
  m.part();
  for (const x of [-30, 30]) for (const y of [-12.6, 12.6]) m.cyl(x, y, 0, 1.5, 22, tint(0.52, HUE.steel), { seg: 12 });
};

/** A dog crate: bars over a dark box, a water bowl showing through. */
const kennel: Build = (m) => {
  m.box(0, 0, 0, 30, 29, 18, 0.14, { r: 0.6 });
  m.part();
  m.box(-5, 3, 18, 13, 16, 0.6, tint(0.42, HUE.blanket), { r: 0.2 });
  m.cyl(8.6, -7.6, 18, 3.4, 0.8, tint(0.72, HUE.steel), { seg: 20 });
  m.disc(8.6, -7.6, 18.85, 2.4, tint(0.36, HUE.water), 18);
  m.part();
  for (let i = 0; i < 7; i++) m.box(-13.2 + i * 4.4, 0, 19.4, 0.9, 28, 0.9, tint(0.62, HUE.steel));
  m.part();
  for (const y of [-14, 0, 14]) m.box(0, y, 19.8, 30, 1.2, 1, tint(0.7, HUE.steel));
};

const pillar: Build = (m) => {
  m.box(0, 0, 0, 27, 27, 66, tint(0.6, HUE.stone), { r: 1 });
  m.part();
  m.box(0, 0, 66, 22, 22, 2, tint(0.7, HUE.stone), { r: 0.8 });
  m.slab(0, 0, 68.05, 15, 15, tint(0.62, HUE.stone));
  m.slab(0, 0, 68.1, 13.8, 13.8, tint(0.7, HUE.stone));
};

/** A glass case on a plinth, something small and old lit up inside it. */
const exhibit: Build = (m) => {
  m.box(0, 0, 0, 26, 26, 26, tint(0.66, HUE.stone), { r: 0.8 });
  m.part();
  m.box(0, 0, 26, 22, 22, 1, tint(0.3, HUE.navy));
  m.part();
  m.cyl(0, 0, 27, 4.6, 1.4, tint(0.66, HUE.terracotta), { seg: 22 });
  m.disc(0, 0, 28.45, 3, tint(0.24, HUE.dirt), 20);
  for (const s of [-1, 1]) m.ball(s * 5.2, 0, 27.6, 1.3, 1, 0.7, tint(0.6, HUE.terracotta));
  m.part();
  for (const s of [-1, 1]) {
    m.box(s * 11.4, 0, 26, 0.9, 23.6, 2.2, 0.86);
    m.box(0, s * 11.4, 26, 23.6, 0.9, 2.2, 0.86);
  }
  m.slab(-6, -6, 28.6, 9, 0.7, 0.9, -Math.PI / 4); // light on the glass
};

const speaker: Build = (m) => {
  m.box(0, 0, 0, 28, 25, 44, 0.16, { r: 1 });
  m.part();
  m.box(0, -1, 44, 22, 17, 0.7, 0.22, { r: 0.3 });
  // The front, down the screen: the cones' edges, and a power light.
  m.part();
  m.box(0, 12.2, 2, 26, 2.4, 41, 0.3, { r: 0.6 });
  for (const x of [-9.4, 9.4]) for (const y of [-7.6, 5.4]) m.disc(x, y, 44.75, 0.8, 0.5, 8);
  m.part();
  m.limb([-4, -1, 45.2], [4, -1, 45.2], 1, 0.42); // the carrying handle
  m.box(9, 12.4, 43, 1.4, 1.4, 1, { color: 0xff5040, glow: true });
};

/** A DJ's decks: two turntables and a mixer between them. */
const decks: Build = (m) => {
  m.box(0, 0, 0, 31, 24, 30, 0.2, { r: 1 });
  for (const x of [-9, 9]) {
    m.part();
    m.cyl(x, 0, 30, 5.7, 1, 0.1, { seg: 30 });
    m.disc(x, 0, 31.05, 4.3, 0.2, 26);
    m.disc(x, 0, 31.1, 3.9, 0.1, 26);
    m.disc(x, 0, 31.15, 1.7, 0.78, 18);
    m.slab(x + 4, -5, 31.4, 0.6, 7, 0.82, 0.5);
  }
  m.part();
  m.box(0, 0, 30, 4.4, 19, 0.9, 0.34, { r: 0.3 });
  for (let i = 0; i < 5; i++) m.disc(0, -7 + i * 3, 31, 0.8, i % 2 ? { color: 0x72ff9c, glow: true } : { color: 0xffc23d, glow: true }, 10);
};

/** A slot machine, facing down the screen: the reels lit, a tray of coins, the lever. */
const slotMachine = (glow: number): Build => (m) => {
  const lit: Tone = { color: glow, glow: true };
  m.box(0, -1.4, 0, 26, 26, 42, tint(0.28, HUE.rust), { r: 2 });
  m.part();
  m.box(0, -4, 42, 21, 13, 2.2, 0.14, { r: 0.8 });
  for (const x of [-6, 0, 6]) {
    m.part();
    m.box(x, -4, 44.2, 5, 9.6, 0.4, lit);
    m.disc(x, -4, 44.7, 1.5, { color: dimmed(glow, 0.45), glow: true }, x ? 6 : 16);
  }
  m.part();
  m.box(0, 7.4, 42, 18, 4, 1.2, 0.46, { r: 0.4 });
  for (let i = 0; i < 3; i++) m.disc(-5 + i * 5, 7.4, 43.3, 1.2, 0.8, 12);
  m.part();
  m.limb([14, -2, 38], [14, 5, 44], 0.9, 0.7);
  m.ball(14, 5.4, 45, 1.7, 1.7, 1.7, 0.86);
};

/** A card table seen from the dealer's side up: felt, a rail, cards and chips. */
const cardTable: Build = (m, rng) => {
  const arc = (r: number, k: number): [number, number][] => {
    const pts: [number, number][] = [[-r, -12 * k], [r, -12 * k]];
    for (let i = 0; i <= 18; i++) {
      const a = (Math.PI * i) / 18;
      pts.push([r * Math.cos(a), -5 * k + 18.6 * k * Math.sin(a)]);
    }
    return pts;
  };
  m.prism(arc(30.5, 1), 0, 27, tint(0.28, HUE.darkWood));
  m.part();
  m.prism(arc(27, 0.86), 27, 0.6, tint(0.46, HUE.forest));
  // Betting circles round the curve, a hand of cards at some.
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.14 + 0.18 * i);
    const x = Math.cos(a) * 20;
    const y = -3 + Math.sin(a) * 10;
    m.disc(x, y, 27.65, 2.5, tint(0.66, HUE.forest), 20);
    m.disc(x, y, 27.7, 2, tint(0.46, HUE.forest), 20);
    if (i % 2) continue;
    for (const o of [-0.9, 1.1]) {
      m.part();
      m.box(x + o, y - 5 + o * 0.3, 27.7 + (o > 0 ? 0.2 : 0), 2.6, 3.8, 0.2, 0.95, { rot: rng.range(-0.3, 0.3) });
    }
    m.part();
    m.cyl(x + 3.6, y, 27.6, 1.3, 1.4, 0.8, { seg: 14 });
    m.disc(x + 3.6, y, 29.05, 0.8, 0.4, 12);
  }
  // The dealer's tray of chips.
  m.part();
  m.box(0, -8.2, 27.5, 18, 3.8, 0.8, 0.18);
  for (let i = 0; i < 6; i++) m.slab(-7 + i * 2.8, -8.2, 28.35, 2, 2.8, [0.84, 0.5, 0.66][i % 3]);
};

/** A roulette table: the wheel at one end, the numbered cloth along the rest. */
const roulette: Build = (m) => {
  m.box(0, 0, 0, 62, 28, 27, tint(0.28, HUE.darkWood), { r: 5 });
  m.part();
  m.box(0, 0, 27, 57, 23, 0.6, tint(0.46, HUE.forest), { r: 0.25 });
  m.part();
  m.cyl(-17, 0, 27, 10.4, 2, tint(0.4, HUE.timber), { seg: 34 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    m.slab(-17 + Math.cos(a) * 7.4, Math.sin(a) * 7.4, 29.1, 3, 1.5, i % 2 ? 0.12 : 0.6, a);
  }
  m.disc(-17, 0, 29.15, 5.4, tint(0.52, HUE.timber), 26);
  m.disc(-17, 0, 29.2, 1.6, 0.84, 16);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) m.slab(-0.6 + i * 3.4, -5 + j * 5, 27.7, 3, 4.5, (i + j) % 2 ? 0.2 : 0.62);
  m.part();
  m.cyl(9.6, 0, 27.7, 1.4, 1.6, 0.92, { seg: 14 });
  m.cyl(16.4, 5, 27.7, 1.4, 1.2, 0.4, { seg: 14 });
};

/** Deposit boxes: a steel bank with rows of small doors down the screen, bundles left on top. */
const vaultBoxes: Build = (m, rng) => {
  m.box(0, 0, 0, 62, 20, 52, tint(0.46, HUE.steel), { r: 0.6 });
  for (let i = 0; i < 7; i++) m.slab(-26.6 + i * 8.86 + 4.4, 0, 52.05, 0.5, 19, tint(0.34, HUE.steel));
  m.part();
  for (let i = 0; i < 7; i++) {
    m.box(-26.6 + i * 8.86, 10.6, 6, 7.6, 1.8, 44, tint(0.6, HUE.steel));
    m.disc(-26.6 + i * 8.86, 6.6, 52.1, 1, 0.22, 10);
  }
  for (const x of [-18, 9]) cash(m, rng, x, -2, 52, 3);
};

/** A floor safe from above, its door and wheel down the screen, notes left on it. */
const safe: Build = (m, rng) => {
  m.box(0, -1.4, 0, 30, 25, 40, tint(0.36, HUE.steel), { r: 1.2 });
  m.part();
  m.box(0, -1.4, 40, 24, 19, 0.8, tint(0.44, HUE.steel), { r: 0.3 });
  m.part();
  m.box(0, 12, 3, 27, 3, 35, tint(0.56, HUE.steel), { r: 0.8 });
  m.part();
  m.box(0, 14.4, 20, 9, 1.6, 9, 0.8, { r: 0.6 });
  cash(m, rng, -5.4, -1.4, 40.8, 2 + rng.int(0, 1));
};

/** A few bundles of notes, banded. */
function cash(m: Model, rng: Rng, x: number, y: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const px = x + (i % 3) * 4.6;
    const py = y + rng.range(-0.8, 0.8);
    const rot = rng.range(-0.12, 0.12);
    m.part();
    m.box(px, py, z, 4, 8, 1.8, tint(0.7, HUE.forest), { r: 0.2, rot });
    m.slab(px, py, z + 1.85, 4, 1.6, 0.94, rot);
  }
}

/** A shrink-wrapped pallet of cash. */
const pallet: Build = (m, rng) => {
  m.box(0, 0, 0, 30, 30, 4, tint(0.44, HUE.timber));
  m.part();
  m.box(0, 0, 4, 27, 27, 18, tint(0.6, HUE.forest), { r: 0.6 });
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 5; i++) {
      m.part();
      m.box(-10.4 + i * 5.2, -8.6 + j * 8.6, 22, 4.8, 8.1, 0.7, tint(0.68 + rng.range(-0.04, 0.04), HUE.forest));
      m.slab(-10.4 + i * 5.2, -8.6 + j * 8.6, 22.75, 4.8, 1.5, 0.92);
    }
  }
};

/** A counting table: stacks of notes, a counting machine, a ledger. */
const counting: Build = (m, rng) => {
  m.box(0, 0, 0, 60, 25, 27, tint(0.56, HUE.timber), { r: 0.8 });
  cash(m, rng, -26, -5, 27, 3);
  cash(m, rng, -26, 5, 27, 3);
  cash(m, rng, 14, 5, 27, 3);
  m.part();
  m.box(-4, -2, 27, 11, 10, 2.2, 0.22, { r: 0.6 });
  m.part();
  m.slab(-4, -4, 29.3, 6, 2.6, { color: 0x72ff9c, glow: true });
  m.slab(-4, 1, 29.3, 8, 3.4, 0.4);
  m.part();
  m.box(17, -5.4, 27, 15, 9.6, 1, 0.92, { r: 0.2, rot: -0.05 });
  m.slab(17, -5.4, 28.1, 0.6, 9.6, 0.5, -0.05);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) m.slab(17 + s * 3.8, -8.4 + i * 1.9, 28.1, 5, 0.45, 0.62, -0.05);
};

/** A teller's or a shop's counter: a till and a bell, glass along the front. */
const till: Build = (m) => {
  m.box(0, 0, 0, 62, 24, 30, tint(0.5, HUE.timber), { r: 0.8 });
  m.part();
  m.box(0, 9.6, 30, 60, 2, 1.8, tint(0.7, HUE.steel)); // the glass, from above
  m.part();
  m.box(-15, -2, 30, 15, 13, 2.3, 0.26, { r: 0.6 });
  m.slab(-15, -5.4, 32.35, 9, 3, { color: 0x72ff9c, glow: true });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) m.slab(-19.5 + i * 3, -1.4 + j * 2.1, 32.35, 2.1, 1.3, 0.66);
  sheetOfPaper(m, 3, -1, 30, 7, 9, 0.1);
  m.part();
  m.cyl(14, 0, 30, 2.6, 1.8, tint(0.76, HUE.mustard), { seg: 18 });
  m.disc(14, 0, 31.85, 0.8, 0.3, 10);
  m.part();
  m.box(24, -3, 30, 7, 10, 2, tint(0.66, HUE.cardboard), { r: 0.3 });
  m.slab(24, -3, 32.05, 1.2, 10, 0.5);
};

/** A bar: bottles along the back edge, glasses waiting on the front. */
const bar: Build = (m, rng) => {
  m.box(0, 0, 0, 31.8, 26, 32, tint(0.36, HUE.darkWood), { r: 0.8 });
  m.part();
  m.box(0, 10.6, 32, 31.8, 5, 1.2, tint(0.52, HUE.timber), { r: 0.5 });
  for (let i = 0; i < 6; i++) {
    const x = -12.8 + i * 5.1;
    m.part();
    m.cyl(x, -8.4, 32, 1.9, 2.2, tint(rng.pick([0.3, 0.5, 0.66]), HUE.forest), { seg: 14 });
    m.disc(x, -8.4, 34.25, 0.85, 0.86, 10);
  }
  for (const x of [-8, 2.4, 9]) {
    m.part();
    m.cyl(x, 1.4, 32, 2, 1.4, 0.82, { seg: 16 });
    m.disc(x, 1.4, 33.45, 1.4, x > 5 ? tint(0.48, HUE.mustard) : 0.62, 14);
  }
};

/** A sofa for two, facing down the screen. */
const sofa = (hue: number, t: number): Build => (m) => {
  m.box(0, 0, 0, 62, 26, 12, tint(t - 0.06, hue), { r: 2.4 });
  for (const x of [-12.6, 12.6]) {
    m.part();
    m.box(x, 3.4, 12, 24.6, 18, 2.3, tint(t + 0.08, hue), { r: 1.1 });
    m.slab(x, 3.4, 14.35, 17, 0.5, tint(t, hue));
  }
  m.part();
  for (const x of [-28, 28]) m.box(x, 1.4, 12, 6, 22, 5.6, tint(t, hue), { r: 2.2 });
  m.part();
  m.box(0, -9.8, 12, 62, 6.4, 11, tint(t + 0.03, hue), { r: 2.4 });
  m.slab(0, -9.8, 23.05, 0.5, 5, tint(t - 0.1, hue));
};

/** A diner booth: a table with a bench down either long side. */
const booth: Build = (m) => {
  for (const s of [-1, 1]) {
    m.part();
    m.box(0, s * 11.4, 0, 60, 7.4, 14, tint(0.46, HUE.crimson), { r: 2 });
    m.part();
    m.box(0, s * 14, 14, 60, 2.8, 8, tint(0.36, HUE.crimson), { r: 1.2 });
    for (const x of [-15, 0, 15]) m.slab(x, s * 10.6, 14.05, 0.5, 5, tint(0.38, HUE.crimson));
  }
  m.part();
  m.box(0, 0, 0, 52, 14.6, 25, tint(0.78, HUE.laminate), { r: 1.4 });
  for (const x of [-15, 15]) {
    m.part();
    m.cyl(x, 0, 25, 4, 0.7, 0.93, { seg: 24 });
    m.disc(x, 0, 25.75, 2.8, 0.82, 22);
    m.slab(x + 6, 0, 25.1, 0.7, 6.4, 0.4);
  }
  mug(m, -5, 1.6, 25, 0.9);
  for (const [i, x] of [1, 4].entries()) {
    m.part();
    m.cyl(x, -2.6, 25, 1.1, 2, i ? 0.9 : tint(0.44, HUE.crimson), { seg: 12 });
  }
};

/** Steel lockers from above, the doors and vents down the screen; a bag left on them. */
const locker: Build = (m, rng) => {
  m.box(0, -1.4, 0, 30, 22, 58, tint(0.46, HUE.steel), { r: 0.5 });
  for (const x of [-5, 5]) m.slab(x, -1.4, 58.05, 0.6, 21, tint(0.34, HUE.steel));
  for (const x of [-10, 0, 10]) {
    m.part();
    m.box(x, 10.2, 2, 9.2, 1.8, 54, tint(0.58, HUE.steel));
    for (let i = 0; i < 3; i++) m.slab(x, -8.6 + i * 1.6, 58.1, 5, 0.6, tint(0.3, HUE.steel));
  }
  if (rng.next() < 0.7) {
    m.part();
    m.box(3, 2, 58, 17, 9, 2.3, tint(0.3, HUE.olive), { r: 1.1 });
    m.slab(3, 2, 60.4, 14, 0.6, 0.6);
    for (const x of [-1.4, 7.4]) m.slab(x, 2, 60.35, 1.2, 8.6, tint(0.42, HUE.olive));
  }
};

const planter: Build = (m, rng) => {
  m.box(0, 0, 0, 29, 29, 14, tint(0.62, HUE.stone), { r: 1 });
  m.part();
  m.box(0, 0, 13, 24, 24, 1.1, tint(0.26, HUE.dirt));
  shrub(m, rng, 0, 0, 13, 11);
};

/** A clipped shrub `r` across: clumps of leaves, darker below, each with a light side. */
function shrub(m: Model, rng: Rng, x: number, y: number, z: number, r: number): void {
  const clumps: [number, number, number][] = [[0, 0, 0]];
  for (let i = 0; i < 6; i++) clumps.push([Math.cos((i * Math.PI) / 3 + rng.range(-0.3, 0.3)) * r * 0.58, Math.sin((i * Math.PI) / 3 + rng.range(-0.3, 0.3)) * r * 0.58, 1]);
  clumps.reverse().forEach(([dx, dy, low], i) => {
    m.part();
    const k = r * rng.range(0.42, 0.52);
    m.ball(x + dx, y + dy, z + (low ? 2 : 5), k, k, k * 0.8, tint(low ? 0.36 + (i % 2) * 0.05 : 0.48, HUE.leaf));
    // Leaves catching the light.
    for (let j = 0; j < 4; j++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, k * 0.55);
      m.ball(x + dx + Math.cos(a) * d, y + dy + Math.sin(a) * d, z + (low ? 2 : 5) + k * 0.7, 1.3, 0.8, 0.5, tint(low ? 0.46 : 0.6, HUE.leaf), a);
    }
  });
}

const bush: Build = (m, rng) => shrub(m, rng, rng.range(-1, 1), rng.range(-1, 1), 1, 14);

const rock: Build = (m, rng) => {
  m.gem(-1.5, -1, 2, rng.range(12, 13.4), rng.range(10, 11.6), 9, tint(0.56, HUE.stone), rng.range(0, 3));
  m.part();
  m.gem(8, 7.4, 1, 5.6, 5, 4.6, tint(0.5, HUE.stone), rng.range(0, 3));
  m.part();
  m.gem(-9, 9.4, 0.6, 3.2, 2.8, 2.6, tint(0.6, HUE.stone), rng.range(0, 3));
};

/** A shipping container from above, two tiles long: a ribbed roof, corner castings, door bars. */
const container = (t: number): Build => (m) => {
  m.box(0, 0, 0, 63, 30, 48, tint(t, HUE.drum), { r: 0.6 });
  for (let i = 0; i < 14; i++) {
    m.part();
    m.box(-27.3 + i * 4.2, 0, 48, 2.1, 25, 0.8, tint(t + 0.07, HUE.drum));
  }
  m.part();
  for (const y of [-14, 14]) m.box(0, y, 48, 63, 2, 1.4, tint(t - 0.06, HUE.drum));
  m.part();
  for (const x of [-30, 30]) for (const y of [-13.4, 13.4]) m.box(x, y, 48, 3.4, 3.2, 1.9, tint(0.3, HUE.steel));
};

/** A steel dumpster, two tiles long, its front down the screen: two plastic lids, one not quite shut. */
const dumpster: Build = (m) => {
  const steel = tint(0.34, HUE.steel);
  m.box(0, 0, 3, 58, 25, 29, steel, { r: 1 });
  m.part();
  for (const x of [-25.5, 25.5]) m.box(x, 0, 24, 6, 9, 4, tint(0.24, HUE.steel), { r: 0.6 }); // the lifting pockets
  m.part();
  m.box(0, 1, 32, 54, 22, 0.6, 0.07); // the dark inside, along the gap under the open lid
  m.part();
  m.box(-13.6, -0.6, 32.4, 26, 23, 2, tint(0.5, HUE.steel), { r: 0.8 });
  m.part();
  m.box(13.6, -2.6, 32.6, 26, 19, 2, tint(0.46, HUE.steel), { r: 0.8 });
  for (const [x, y, d] of [[-13.6, -0.6, 19], [13.6, -2.6, 15]]) for (const i of [-1, 0, 1]) (m.part(), m.box(x + i * 7.6, y, 34.4, 1.8, d, 0.7, tint(0.4, HUE.steel)));
  m.part();
  m.limb([-28, -11.6, 34], [28, -11.6, 34], 0.9, 0.22); // the hinge along the back
  m.part();
  for (const x of [-13.6, 13.6]) m.box(x, 11.6, 33.4, 8, 1.4, 1.4, 0.2, { r: 0.4 }); // handles
};

/** A small boat upside up on blocks: planked, two thwarts, the oars shipped. */
const boat: Build = (m) => {
  const hull = (k: number, l: number): [number, number][] => {
    const pts: [number, number][] = [[-27 * l, -9 * k], [-27 * l, 9 * k]];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      pts.push([(-20 + 50 * u) * l, 13 * k * Math.sqrt(Math.max(0, 1 - u ** 2.6))]);
    }
    for (let i = 12; i >= 0; i--) {
      const u = i / 12;
      pts.push([(-20 + 50 * u) * l, -13 * k * Math.sqrt(Math.max(0, 1 - u ** 2.6))]);
    }
    return pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01);
  };
  for (const x of [-16, 12]) m.box(x, 0, 0, 5, 27, 6, tint(0.36, HUE.timber));
  m.part();
  m.prism(hull(1, 1), 6, 14, tint(0.72, HUE.linen));
  m.part();
  m.prism(hull(0.82, 0.93), 20, 0.4, tint(0.4, HUE.timber));
  for (const y of [-6.4, -2.2, 2.2, 6.4]) m.slab(-4, y, 20.5, 38, 0.5, tint(0.32, HUE.timber));
  for (const x of [-14, 3]) {
    m.part();
    m.box(x, 0, 20.4, 5, 21.6, 1.2, tint(0.58, HUE.timber));
  }
  m.part();
  for (const s of [-1, 1]) {
    m.limb([-20, s * 4, 22.4], [15, s * 5.4, 22.4], 0.6, tint(0.66, HUE.timber));
    m.box(18, s * 5.5, 21.8, 7, 2.4, 0.8, tint(0.7, HUE.timber), { r: 0.3 });
  }
};

/** A heap of fishing net with floats in it. */
const nets: Build = (m, rng) => {
  m.ball(0, 0, 0, 15, 13.6, 10, tint(0.34, HUE.forest));
  m.ball(-4, 4, 2, 9.4, 8.6, 9, tint(0.34, HUE.forest));
  // The mesh, over the heap.
  for (let i = -3; i <= 3; i++) {
    for (const a of [0.6, -0.8]) {
      const l = 24 * Math.sqrt(1 - (i / 4.4) ** 2);
      m.slab(-Math.sin(a) * i * 3.6, Math.cos(a) * i * 3.6, 11.4, l, 0.5, tint(0.5, HUE.forest), a);
    }
  }
  for (let i = 0; i < 6; i++) {
    m.part();
    const a = i * 1.05 + rng.range(-0.2, 0.2);
    const d = rng.range(6, 11);
    m.ball(Math.cos(a) * d, Math.sin(a) * d, 11, 2, 2, 2, tint(i % 2 ? 0.84 : 0.6, HUE.terracotta));
  }
};

/** A coil of heavy rope with a buoy sat in it. */
const buoy: Build = (m) => {
  for (const [i, r] of [14, 11.6, 9.2].entries()) {
    m.part();
    m.add(new THREE.TorusGeometry(r - 1.4, 1.5, 8, 30), tint(0.62 - i * 0.03, HUE.cardboard), [0, 0, 2.2 + i * 2.1]);
  }
  m.part();
  m.ball(0, 0, 10, 7.4, 7.4, 8, tint(0.76, HUE.terracotta));
  m.part();
  m.cyl(0, 0, 17, 2.2, 2.2, tint(0.3, HUE.steel), { seg: 14 });
  m.disc(0, 0, 19.25, 1, 0.7, 12);
};

/** An inspection table with a case open on it. */
const inspection: Build = (m) => {
  m.box(0, 0, 0, 30, 26, 27, tint(0.6, HUE.steel), { r: 0.8 });
  m.part();
  m.box(0, -6.4, 27, 22, 9.6, 1.6, tint(0.34, HUE.coat), { r: 0.6 }); // the lid, laid back
  m.part();
  m.box(0, 4.4, 27, 22, 11.4, 2.3, tint(0.3, HUE.coat), { r: 0.6 });
  m.part();
  m.slab(0, 4.4, 29.4, 19.6, 9, 0.16);
  m.box(-5, 3.6, 29.4, 7, 6, 0.8, tint(0.72, HUE.sky), { r: 0.2, rot: 0.1 });
  m.box(4.6, 4.8, 29.4, 6, 7, 0.8, tint(0.5, HUE.crimson), { r: 0.2, rot: -0.12 });
};

/** A lectern, facing down the screen, notes and a microphone on it. */
const lectern: Build = (m) => {
  m.box(0, 0, 0, 24, 19, 30, tint(0.42, HUE.darkWood), { r: 1 });
  m.part();
  m.box(0, -2, 30, 27, 18, 2.2, tint(0.56, HUE.timber), { r: 0.8 });
  sheetOfPaper(m, -4, -2.4, 32.2, 7, 9, 0);
  sheetOfPaper(m, 4, -2.4, 32.2, 7, 9, 0.05);
  m.part();
  m.limb([0, 2, 33], [0, 5.5, 35], 0.5, 0.2);
  m.ball(0, 6, 35.4, 1.6, 1.8, 1.5, 0.28);
};

/**
 * A car, nose along +x, centred: body, glass, roof, lights. `police` paints the doors black and
 * puts a light bar on the roof.
 */
function car(m: Model, body: number, police = false): void {
  const L = 58;
  const W = 26;
  for (const x of [-18, 18]) for (const y of [-12.4, 12.4]) m.box(x, y, 0, 10, 3, 8, 0.1, { r: 0.8 }); // tyres
  m.part();
  m.box(0, 0, 3, L, W, 14, body, { r: 5 });
  if (police) {
    m.part();
    m.box(-2, 0, 3, 25, W + 0.4, 13.7, 0.14, { r: 3 });
  }
  // The bonnet and boot: shut lines and two creases down the bonnet.
  const line = police ? 0.6 : Math.max(0.1, body * 0.7);
  for (const y of [-5.6, 5.6]) m.slab(20.6, y, 17.05, 12, 0.6, line, y > 0 ? -0.05 : 0.05);
  m.slab(-22.6, 0, 17.05, 0.6, 19, line);
  m.part();
  for (const y of [-14, 14]) m.box(10.5, y, 12, 2.6, 2.4, 3, body * 0.8, { r: 0.6 }); // mirrors
  // The glass, all round, with the roof standing on it.
  const glass = 0.15;
  m.part();
  m.prism([[9, -9.4], [16.6, -10.6], [17.6, 0], [16.6, 10.6], [9, 9.4]], 16.5, 3.4, glass);
  m.part();
  m.prism([[-14, -9.4], [-20.4, -10.2], [-21, 0], [-20.4, 10.2], [-14, 9.4]], 16.5, 3.4, glass);
  m.part();
  for (const s of [-1, 1]) m.box(-2.4, s * 10.2, 16.5, 25, 2.4, 3.2, glass);
  m.part();
  m.box(-2.6, 0, 17, 25, 18.6, 9, police ? 0.92 : body * 0.94, { r: 3, top: [0.92, 0.92] });
  // Light along the windscreen.
  m.slab(13.2, -4, 19.95, 1, 8, 0.4, 0.5);
  m.part();
  for (const y of [-9, 9]) m.box(27.4, y, 9, 3, 5.4, 6, 0.95, { r: 1 });
  m.part();
  for (const y of [-9.4, 9.4]) m.box(-28, y, 9, 2.2, 5.4, 5.4, TAIL, { r: 0.8 });
  if (police) {
    m.part();
    m.box(-2.6, 0, 26, 5, 17.6, 1.2, 0.2, { r: 0.4 });
    m.part();
    m.box(-2.6, -4.6, 27, 4, 7.6, 2.2, SIREN_RED, { r: 0.8 });
    m.part();
    m.box(-2.6, 4.6, 27, 4, 7.6, 2.2, SIREN_BLUE, { r: 0.8 });
  }
}

/** A car up on a lift in a workshop: the lift's arms and posts showing round it. */
function liftCar(m: Model): void {
  for (const x of [-15, 13]) m.box(x, 0, 0, 8, 30, 2.4, tint(0.6, HUE.mustard)); // the arms under it
  m.part();
  for (const y of [-14, 14]) m.box(-1, y, 0, 9, 3.4, 34, tint(0.5, HUE.steel), { r: 0.5 }); // the posts
  m.part();
  car(m, 0.56);
}

// ---------------------------------------------------------------- roads and the fuel bay

const ROAD = 0.3;
const LINE = 0.9;

/** Asphalt; `curb` on the left side (towards the map edge), a solid line, dashes at the right edge. */
function road(o: { curb?: boolean; solid?: number; dashL?: boolean; dashR?: boolean; rail?: boolean }): Build {
  return (m, rng) => {
    asphalt(ROAD)(m, rng);
    if (o.rail) {
      // A bridge's edge: water, then a concrete barrier.
      m.part();
      m.box(-H + 6, 0, -1.5, 13, TILE + 8, 1.6, tint(0.24, HUE.water));
      m.part();
      m.box(-1, 0, 0, 7, TILE + 8, 20, tint(0.7, HUE.concrete), { r: 1 });
    }
    if (o.curb) {
      m.part();
      m.box(-H + 3, 0, 0, 8, TILE + 8, 3.5, tint(0.66, HUE.concrete));
    }
    if (o.solid !== undefined) {
      m.part();
      m.slab(o.solid, 0, 0.1, 1.8, TILE + 8, LINE);
    }
    for (const [on, x] of [[o.dashL, -H + 0.9], [o.dashR, H - 0.9]] as const) {
      if (!on) continue;
      m.part();
      m.slab(x, -H / 2, 0.1, 1.8, H, LINE);
    }
  };
}

const bay: Build = (m, rng) => {
  asphalt(0.36)(m, rng);
  if (rng.next() < 0.3) oil(m, rng, 0.2);
};

function oil(m: Model, rng: Rng, z: number): void {
  m.part();
  for (let i = 0; i < 4; i++) m.ball(rng.range(-5, 5), rng.range(-5, 5), z, rng.range(3, 7), rng.range(2, 5), 0.2, 0.14, rng.range(0, 3));
}

/** The pump island, three tiles across: a kerb, two pumps with lit screens, bollards at the ends. */
const pumpIsland: Build = (m) => {
  m.box(0, 0, 0, 92, 20, 6, tint(0.7, HUE.concrete), { r: 2 });
  for (const x of [-22, 22]) {
    m.part();
    m.box(x, 0, 6, 16, 13, 26, tint(0.34, HUE.rust), { r: 1.5 });
    m.part();
    m.box(x, 0, 32, 13, 9.4, 1.4, tint(0.46, HUE.rust), { r: 0.6 });
    m.part();
    m.box(x, -1.4, 33.4, 9, 4, 0.5, TERMINAL);
    // The hose, looped to its nozzle on the side.
    m.part();
    m.limb([x + 9.4, -3, 24], [x + 9.4, 4, 18], 1, 0.12);
    m.box(x + 9.6, -4, 22, 2.4, 3.6, 6, 0.24, { r: 0.5 });
  }
  for (const x of [-42, 42]) {
    m.part();
    m.cyl(x, 0, 6, 3, 18, tint(0.78, HUE.mustard));
  }
};

// ---------------------------------------------------------------- the sheet

type Spec = Build | { pair: Build; half: number; of: number; light?: 'top' | 'tilt' };

/** Two tiles cut from one build `of` tiles long across x (half 0 is the left one). */
const half = (b: Build, i: number, of = 2): Spec => ({ pair: b, half: i, of });

/** Both halves of a two-tile piece: name-l and name-r. */
const pair = (name: string, b: Build): Record<string, Spec> => ({ [`${name}-l`]: half(b, 0), [`${name}-r`]: half(b, 1) });

/** The name of the i-th variant of a tile: name, name-b, name-c... */
const variantName = (name: string, i: number): string => (i ? `${name}-${String.fromCharCode(97 + i)}` : name);

/** The same tile built `n` times over, each with its own random numbers. */
const variants = (name: string, n: number, b: Build): Record<string, Spec> => Object.fromEntries(Array.from({ length: n }, (_, i) => [variantName(name, i), b]));

const T: Record<string, Spec> = {
  ...variants('concrete', 4, concrete(false)),
  ...variants('crack', 3, concrete(true)),
  ...variants('carpet', 3, carpet),
  lozenge,
  ...Object.fromEntries(([[], [[1, -5]], [[3, 9]], [[0, 4]], [[2, -10]]] as [number, number][][]).map((j, i) => [variantName('wood', i), wood(j)])),
  ...variants('deck', 2, deck),
  ...variants('tile', 3, tiles(16, [0.78, 0.72], 0.55)),
  ...variants('vinyl', 2, vinyl),
  plate,
  ...variants('asphalt', 3, asphalt(0.34)),
  'asphalt-crack': asphalt(0.34, 'crack'),
  'asphalt-patch': asphalt(0.34, 'patch'),
  ...variants('dirt', 2, dirt(0)),
  ...variants('dirt-stone', 4, (m, rng) => dirt(rng.int(1, 4))(m, rng)),
  ...variants('grass', 3, grass('plain')),
  ...variants('grass-tuft', 3, grass('tuft')),
  ...variants('grass-flower', 2, grass('flower')),
  ...variants('sand', 3, sand('plain')),
  ...variants('sand-tuft', 2, sand('tuft')),
  'sand-cactus': sand('cactus'),
  ...variants('snow', 3, snow(false)),
  ...variants('snow-bump', 2, snow(true)),
  ...variants('water', 3, water),
  bay,
  'road-edge': road({ curb: true, solid: -H + 11 }),
  'road-lane-l': road({ dashR: true }),
  'road-lane-r': road({}),
  'road-edge-r': road({ curb: false, solid: H - 11 }),
  'bridge-rail': road({ rail: true }),
  'hw-edge': road({ solid: -H + 6 }),
  'hw-lane-l': road({ dashR: true }),
  'hw-lane-r': road({ dashR: true }),
  'hw-edge-r': road({ solid: H - 6 }),
  oil: (m, rng) => oil(m, rng, 0.1),
};
/** How many tiles lie flat (the first ones): floors, ground, roads. All the 3D view needs of the sheet. */
export const FLAT_TILES = Object.keys(T).length;
Object.assign(T, {
  ...pair('desk', desks('a')),
  ...pair('desk2', desks('b')),
  desk: deskSingle,
  terminal,
  ...pair('monitors', monitors),
  ...pair('till', till),
  ...pair('counting', counting),
  crate: crate(0.6),
  'crate-b': crate(0.54, 'plain'),
  'crate-tl': { pair: crateBlockTile(0), half: 0, of: 1 },
  'crate-tr': { pair: crateBlockTile(1), half: 0, of: 1 },
  'crate-bl': { pair: crateBlockTile(2), half: 0, of: 1 },
  'crate-br': { pair: crateBlockTile(3), half: 0, of: 1 },
  barrel,
  ...pair('shelf', shelfPair),
  ...pair('shelf2', shelfPair),
  shelf: shelfSingle,
  ...pair('medshelf', medShelf),
  cabinet,
  chair,
  hallchair: hallChair,
  waiting: waitingChairs,
  table,
  plant: plant('a'),
  'plant-b': plant('b'),
  bin,
  counter: counter('board'),
  'counter-b': counter('jars'),
  stove,
  washer,
  ...pair('dining', dining),
  sink,
  toilet,
  fridge,
  ...pair('bed', bedPair),
  ...pair('wardbed', wardBed),
  ...pair('gurney', gurney),
  ...pair('optable', opTable),
  trolley,
  vitals,
  ...pair('slab', slab(false)),
  ...pair('slab2', slab(true)),
  drawers,
  mattress,
  ...pair('bunk', bunk),
  kennel,
  ...pair('sofa', sofa(HUE.navy, 0.42)),
  ...pair('booth', booth),
  bar,
  ...pair('cards', cardTable),
  ...pair('roulette', roulette),
  ...pair('vaultbox', vaultBoxes),
  pallet,
  safe,
  ...pair('dumpster', dumpster),
  ...pair('container', container(0.42)),
  ...pair('container2', container(0.58)),
  ...pair('boat', boat),
  nets,
  buoy,
  inspection,
  lectern,
  ...pair('liftcar', liftCar),
  ...pair('car', (m) => car(m, 0.6)),
  ...pair('car2', (m) => car(m, 0.84)),
  pillar,
  exhibit,
  speaker,
  decks,
  slot: slotMachine(0xffc23d),
  'slot-b': slotMachine(0x5fe6ff),
  'slot-c': slotMachine(0xff5fae),
  locker,
  planter,
  bush,
  rock,
  snowmound: (m, rng) => {
    m.ball(0, 0, -2, 14.4, 12.6, 10, tint(0.9, HUE.snow));
    m.ball(rng.range(-6, -3), 4, -1, 8, 7, 7, tint(0.9, HUE.snow));
    m.ball(6, rng.range(-5, -2), -1, 7, 6.4, 6, tint(0.9, HUE.snow));
  },
  'pump-l': half(pumpIsland, 0, 3),
  'pump-m': half(pumpIsland, 1, 3),
  'pump-r': half(pumpIsland, 2, 3),
} satisfies Record<string, Spec>);
for (let mask = 0; mask < 16; mask++) T[`wall-${mask}`] = wall(mask);

/** A quarter of the crate stack, the stack centred on the 2 x 2 block's middle. */
function crateBlockTile(q: number): Build {
  const dx = q % 2 ? -H : H;
  const dy = q >> 1 ? -H : H;
  return (m, rng) => {
    m.group.position.set(dx, -dy, 0);
    crateBlock(m, rng);
  };
}

/** Every world tile, in sheet order. */
export const WORLD_TILES = Object.keys(T);

/** Lit from the top left (they never turn), except the flat ground, which takes no light anyway. */
export function worldCells(): Cell[] {
  return WORLD_TILES.map((name, i) => {
    const spec = T[name];
    if (typeof spec === 'function') return { build: (m) => spec(m, new Rng(1000 + i)), light: 'tilt' };
    return {
      build: (m) => {
        // The whole piece, shifted so this tile's part is in the middle.
        m.group.position.set(((spec.of - 1) / 2 - spec.half) * TILE, 0, 0);
        spec.pair(m, new Rng(2000 + WORLD_TILES.indexOf(name) - spec.half));
      },
      light: spec.light ?? 'tilt',
    };
  });
}

// ---------------------------------------------------------------- whole pieces, for the live 3D view

/**
 * A world tile as the whole piece it belongs to, to stand in the live 3D view (render3d/world.ts):
 * its build, and where the piece's middle is from the middle of the tile it is laid from (game px,
 * before the tile is turned). Null for the second half of a two-tile piece and the other quarters
 * of a crate stack (the first tile stands the whole thing). Variants match the sheet's.
 */
export function worldPiece(name: string): { build: (m: Model) => void; dx: number; dy: number } | null {
  const spec = T[name];
  if (!spec) return null;
  const i = WORLD_TILES.indexOf(name);
  if (typeof spec === 'function') return { build: (m) => spec(m, new Rng(1000 + i)), dx: 0, dy: 0 };
  if (/^crate-[tb][lr]$/.test(name)) return name === 'crate-tl' ? { build: (m) => crateBlock(m, new Rng(2000 + i)), dx: H, dy: H } : null;
  if (spec.half !== 0) return null;
  return { build: (m) => spec.pair(m, new Rng(2000 + i)), dx: ((spec.of - 1) / 2) * TILE, dy: 0 };
}

/**
 * A wall tile for the 3D view: as on the sheet, without the hatching (the material draws it), with
 * its inside corners capped (`corners`, see wall()).
 */
export function wallPiece(mask: number, corners = 0): (m: Model) => void {
  return (m) => wall(mask, false, corners)(m, new Rng(1));
}

/** One of the parked cars (CAR_SPRITES order), nose along +x. */
export function carPiece(index: number): (m: Model) => void {
  const greys = [0.86, 0.6, 0.38, 0.72];
  return (m) => car(m, greys[index] ?? 0.9, CAR_SPRITES[index] === 'police');
}

// ---------------------------------------------------------------- sprites that are not tiles

/** Cars parked or abandoned (one frame each, 32 x 64, nose up): four greys and a police car. */
export const CAR_SPRITES = ['car-0', 'car-1', 'car-2', 'car-3', 'police'] as const;
export function carCells(): Cell[] {
  const greys = [0.86, 0.6, 0.38, 0.72];
  return CAR_SPRITES.map((name, i) => ({
    build: (m) => {
      m.group.rotation.z = Math.PI / 2; // nose along +x turned to point up the screen
      car(m, greys[i] ?? 0.9, name === 'police');
    },
    light: 'tilt',
  }));
}

/** A door's wood (the live 3D door, render3d/things.ts, uses it too). */
export const DOOR: Tone = tint(0.5, HUE.timber);

/** A door seen from above: a plank, 8 x 32, standing upright in the frame. */
export function doorCell(): Cell {
  return {
    build: (m) => {
      m.box(0, 0, 0, 8, 32, 56, DOOR);
      m.part();
      m.slab(0, 0, 56.05, 2, 28, tint(0.5, HUE.timber));
    },
    light: 'tilt',
  };
}

/** Guns lying on the floor on their side (so their outline shows): pistol, rifle; 32 x 32. */
export const GUN_SPRITES = ['pistol', 'rifle'] as const;
export function gunCells(): Cell[] {
  const g = 0.2;
  return [
    {
      build: (m) => {
        m.prism([[-7, -3], [7, -3], [7, 0], [-1, 0], [-2, 6], [-6, 6], [-5, 0], [-7, 0]], 0, 2.5, g);
        m.part();
        m.prism([[-6.5, -2.6], [6.5, -2.6], [6.5, -1.6], [-6.5, -1.6]], 2.5, 0.5, 0.36);
      },
      light: 'tilt',
    },
    {
      build: (m) => {
        m.prism([[-15, -2], [-6, -3], [4, -3], [4, -2], [14, -2], [14, -0.6], [4, -0.6], [4, 1], [0, 1], [-1, 6], [-4, 6], [-4, 1], [-7, 1], [-15, 3]], 0, 2.5, g);
        m.part();
        m.prism([[-3, 1], [1, 1], [2.5, 7], [-0.5, 7]], 0, 2.6, 0.28); // magazine
      },
      light: 'tilt',
    },
  ];
}
