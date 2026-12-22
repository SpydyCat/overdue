// The world as cel-shaded models (toon.ts), seen from straight above: floors and ground, walls, the
// furniture and cover the buildings are dressed with, roads, the fuel bay, cars, doors and dropped
// guns. Each tile is a 32 x 32 game px picture; pieces two tiles long (a desk, a parked car) are
// built once across both and cut in half, so the halves meet without a line. Floors, ground and
// furniture in muted colours (tone.ts: each grey tinted); walls, cars and guns grey; the accents
// bright: screens glow, police lights and tail lights. Rendering only.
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

/** A slab past the tile's edges (no outline where tiles meet), with flecks scattered over it; greys in `hue`. */
function ground(base: number, flecks: { tones: number[]; n: number; r: [number, number] }, hue: number): Build {
  return (m, rng) => {
    m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(base, hue));
    for (let i = 0; i < flecks.n; i++) m.disc(rng.range(-H, H), rng.range(-H, H), 0.05 + i * 0.001, rng.range(flecks.r[0], flecks.r[1]), tint(rng.pick(flecks.tones), hue), 6);
  };
}

const concrete = (crack: boolean): Build => (m, rng) => {
  ground(0.6, { tones: [0.54, 0.66, 0.57], n: 22, r: [0.4, 1.1] }, HUE.concrete)(m, rng);
  if (!crack) return;
  let x = rng.range(-12, -4);
  let y = rng.range(-14, -6);
  for (let i = 0; i < 5; i++) {
    const nx = x + rng.range(2, 6);
    const ny = y + rng.range(3, 7);
    m.slab((x + nx) / 2, (y + ny) / 2, 0.1, Math.hypot(nx - x, ny - y), 0.7, tint(0.4, HUE.concrete), Math.atan2(ny - y, nx - x));
    x = nx;
    y = ny;
  }
};

/** Square tiles with grout between: `size` px each, alternate tones in a checker. */
const tiles = (size: number, tones: [number, number], grout: number): Build => (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(grout, HUE.concrete));
  const n = TILE / size;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      m.part();
      const t = tones[(i + j) % 2] + rng.range(-0.015, 0.015);
      m.box(-H + size * (i + 0.5), -H + size * (j + 0.5), 0, size - 1.1, size - 1.1, 1.2, tint(t, HUE.tile), { r: 0.3 });
    }
  }
};

const carpet: Build = (m, rng) => {
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      m.part();
      const x = -H / 2 + i * H;
      const y = -H / 2 + j * H;
      const t = 0.5 + rng.range(-0.025, 0.025);
      m.box(x, y, -2, H, H, 2, tint(t, HUE.carpet));
      for (let k = 0; k < 9; k++) m.disc(x + rng.range(-7, 7), y + rng.range(-7, 7), 0.05, rng.range(0.4, 0.8), tint(t + rng.pick([-0.06, 0.06]), HUE.carpet), 5);
    }
  }
};

/** Planks running across, ends staggered. */
const wood: Build = (m, rng) => {
  // Long boards: one joint in every other row, grain running along them.
  const rows = 4;
  const w = TILE / rows;
  for (let r = 0; r < rows; r++) {
    const y = -H + w * (r + 0.5);
    const cuts: number[][] = r % 2 ? [[-H - 4, H + 4]] : [[-H - 4, rng.range(-8, 8)], [0, H + 4]];
    if (cuts.length === 2) cuts[1][0] = cuts[0][1];
    for (const [x0, x1] of cuts) {
      m.part();
      const t = 0.62 + rng.range(-0.03, 0.03);
      m.box((x0 + x1) / 2, y, -1.5, x1 - x0, w, 1.5, tint(t, HUE.wood));
      // Grain, kept inside the board (a line running over the joint would be inked on the next one).
      for (let g = 0; g < 3; g++) {
        const len = (x1 - x0) * rng.range(0.3, 0.7);
        const room = Math.max(0, (x1 - x0) / 2 - 1.5 - len / 2);
        m.slab((x0 + x1) / 2 + rng.range(-room, room), y + rng.range(-2.5, 2.5), 0.05, len, 0.4, tint(t - 0.05, HUE.wood));
      }
    }
  }
};

const plate: Build = (m) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.6, HUE.plate));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) m.box(-H + 8 * (i + 0.5) + (j % 2) * 2, -H + 8 * (j + 0.5), 0, 4, 1.1, 0.5, tint(0.72, HUE.plate), { rot: (i + j) % 2 ? Math.PI / 4 : -Math.PI / 4 });
};

const asphalt = (base: number): Build => ground(base, { tones: [base - 0.05, base + 0.07], n: 30, r: [0.3, 0.8] }, HUE.asphalt);

/** Pebbles with an outline each (a few stand proud of the dirt). */
const dirt = (pebbles: number): Build => (m, rng) => {
  ground(0.52, { tones: [0.46, 0.58], n: 16, r: [0.5, 1.4] }, HUE.dirt)(m, rng);
  for (let i = 0; i < pebbles; i++) {
    m.part();
    const r = rng.range(1.2, 2.2);
    m.ball(rng.range(-13, 13), rng.range(-13, 13), 0, r, r * rng.range(0.7, 1), 3, tint(rng.pick([0.62, 0.7, 0.44]), HUE.stone));
  }
};

/** Blades of grass in tufts, greys in `hue`. */
const tufts = (base: number, blade: number, n: number, rng: Rng, m: Model, hue: number) => {
  for (let t = 0; t < n; t++) {
    const cx = rng.range(-11, 11);
    const cy = rng.range(-11, 11);
    for (let b = 0; b < 6; b++) {
      const a = rng.range(0, Math.PI * 2);
      const l = rng.range(2.5, 4.5);
      m.limb([cx, cy, -0.4], [cx + Math.cos(a) * l, cy + Math.sin(a) * l, 0.9], 0.5, tint(b % 2 ? blade : base, hue));
    }
  }
};

const grass = (kind: 'plain' | 'tuft' | 'flower'): Build => (m, rng) => {
  ground(0.5, { tones: [0.44, 0.56, 0.47], n: 30, r: [0.5, 1.2] }, HUE.grass)(m, rng);
  if (kind === 'plain') return;
  tufts(0.42, 0.62, kind === 'tuft' ? 3 : 1, rng, m, HUE.leaf);
  if (kind === 'flower') {
    for (let i = 0; i < 4; i++) {
      m.part();
      const x = rng.range(-12, 12);
      const y = rng.range(-12, 12);
      for (let p = 0; p < 5; p++) m.ball(x + Math.cos((p * Math.PI * 2) / 5) * 1.3, y + Math.sin((p * Math.PI * 2) / 5) * 1.3, 2, 1.1, 1.1, 0.6, tint(0.86, HUE.mustard));
      m.ball(x, y, 2.4, 0.7, 0.7, 0.5, tint(0.3, HUE.darkWood));
    }
  }
};

const sand = (kind: 'plain' | 'tuft' | 'cactus'): Build => (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.8, HUE.sand));
  for (let i = 0; i < 3; i++) {
    const y = -12 + i * 10 + rng.range(-2, 2);
    m.slab(rng.range(-4, 4), y, 0.05, rng.range(14, 24), 0.8, tint(0.72, HUE.sand), rng.range(-0.15, 0.15));
  }
  for (let i = 0; i < 10; i++) m.disc(rng.range(-H, H), rng.range(-H, H), 0.06, rng.range(0.3, 0.7), tint(0.68, HUE.sand), 5);
  if (kind === 'tuft') tufts(0.5, 0.66, 2, rng, m, HUE.khaki);
  if (kind === 'cactus') {
    m.part();
    m.ball(2, 1, 0, 4, 4, 5, tint(0.44, HUE.leaf));
    for (const [dx, dy] of [[-4, -2], [5, 3], [1, 5]]) {
      m.part();
      m.ball(2 + dx, 1 + dy, 0, 2.2, 2.2, 3.5, tint(0.5, HUE.leaf));
    }
  }
};

const snow = (bumps: boolean): Build => (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.9, HUE.snow));
  for (let i = 0; i < 8; i++) m.disc(rng.range(-H, H), rng.range(-H, H), 0.05, rng.range(0.6, 1.6), tint(0.84, HUE.snow), 8);
  if (!bumps) return;
  for (let i = 0; i < 3; i++) m.ball(rng.range(-10, 10), rng.range(-10, 10), -1, rng.range(3, 5), rng.range(2.5, 4), 2.5, tint(0.92, HUE.snow));
};

const water: Build = (m, rng) => {
  m.box(0, 0, -2, TILE + 8, TILE + 8, 2, tint(0.24, HUE.water));
  for (let i = 0; i < 5; i++) {
    const x = rng.range(-12, 12);
    const y = rng.range(-13, 13);
    m.slab(x, y, 0.05, rng.range(4, 8), 0.7, tint(0.42, HUE.water));
    m.slab(x + rng.range(-3, 3), y + 1.5, 0.05, rng.range(2, 4), 0.6, tint(0.34, HUE.water));
  }
};

// ---------------------------------------------------------------- walls

/**
 * A building wall, joined on the sides in `mask` (1 north, 2 east, 4 south, 8 west): those sides run
 * on past the tile, the others get an edge (a light cap over the ink line), so walls read as one
 * dark mass with clean edges.
 */
function wall(mask: number, hatch = true): Build {
  return (m, rng) => {
    const n = mask & 1, e = mask & 2, s = mask & 4, w = mask & 8;
    const x0 = w ? -H - 4 : -H;
    const x1 = e ? H + 4 : H;
    const y0 = n ? -H - 4 : -H;
    const y1 = s ? H + 4 : H;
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
  };
}

// ---------------------------------------------------------------- furniture and cover

/**
 * A screen tilted back towards the top of the tile, so from above you see its face: a dark frame
 * w x d, the glowing face inside it.
 */
function screen(m: Model, x: number, y: number, z: number, w: number, d: number, glow: Tone): void {
  m.part();
  m.box(x, y, z, w, d, 3, 0.16, { r: 0.6 });
  m.part();
  m.box(x, y + 0.3, z + 3, w - 2, d - 2.2, 0.4, glow);
}

const deskPair: Build = (m, rng) => {
  m.box(0, 0, 0, 60, 24, 28, tint(0.7, HUE.laminate), { r: 0.8 });
  // Two places: a monitor and keyboard each, papers, a mug.
  for (const x of [-15, 15]) {
    screen(m, x, -6, 28, 13, 8, SCREEN);
    m.part();
    m.box(x + rng.range(-1, 1), 3.5, 28, 11, 3.5, 1, 0.3, { r: 0.4 });
  }
  m.part();
  m.slab(rng.range(-4, 4), 5, 28.05, 7, 9, 0.95, rng.range(-0.3, 0.3));
  m.part();
  m.cyl(25, 6, 28, 1.6, 3, tint(0.62, HUE.crimson));
};

const deskSingle: Build = (m, rng) => {
  m.box(0, 0, 0, 28, 20, 28, tint(0.7, HUE.laminate), { r: 0.8 });
  screen(m, -2, -4, 28, 12, 7, SCREEN);
  m.part();
  m.slab(6 + rng.range(-1, 1), 5, 28.05, 6, 8, 0.95, rng.range(-0.4, 0.4));
};

const terminal: Build = (m) => {
  m.box(0, 2, 0, 30, 22, 30, tint(0.34, HUE.navy), { r: 1 });
  for (const x of [-8, 8]) screen(m, x, -3, 30, 11, 9, TERMINAL);
  m.part();
  for (let i = 0; i < 5; i++) m.box(-10 + i * 5, 8, 30, 2.5, 2.5, 1, i % 2 ? { color: 0xff5040, glow: true } : 0.8, { r: 0.4 });
};

const crate = (t: number): Build => (m, rng) => {
  m.box(0, 0, 0, 27, 27, 22, tint(t, HUE.timber), { r: 0.6 });
  for (let i = 0; i < 4; i++) {
    m.part();
    m.box(-10 + i * 6.7, 0, 22, 6, 25, 0.6, tint(t + rng.range(-0.04, 0.04), HUE.timber));
  }
  m.part();
  m.box(0, 0, 22.4, 34, 3, 1.6, tint(t - 0.12, HUE.timber), { rot: Math.PI / 4 });
};

/** A 2 x 2 stack of crates, built whole (each quarter is a crate). */
const crateBlock: Build = (m, rng) => {
  for (const [x, y, h] of [[-16, -16, 26], [16, -16, 22], [-16, 16, 22], [16, 16, 30]]) {
    m.part();
    const t = 0.6 + rng.range(-0.06, 0.06);
    m.box(x, y, 0, 29, 29, h, tint(t, HUE.timber), { r: 0.6 });
    m.part();
    m.box(x, y, h, 40, 3, 1.4, tint(t - 0.12, HUE.timber), { rot: Math.PI / 4 });
  }
};

const barrel: Build = (m, rng) => {
  m.cyl(0, 0, 0, 11.5, 28, tint(0.38, HUE.drum));
  m.part();
  m.cyl(0, 0, 28, 11.5, 1.2, tint(0.3, HUE.drum));
  m.part();
  m.cyl(0, 0, 27.6, 9.6, 1, tint(0.44, HUE.drum));
  m.part();
  m.cyl(4 + rng.range(-1, 1), -3, 28.6, 1.8, 1, 0.2);
};

/** What stands on shelves: paper files, cardboard boxes, blue and red binders. */
const BOXES: Tone[] = [tint(0.85, HUE.linen), tint(0.64, HUE.cardboard), tint(0.5, HUE.denim), tint(0.6, HUE.crimson)];

const shelfPair: Build = (m, rng) => {
  m.box(0, 0, 0, 62, 15, 56, tint(0.32, HUE.steel), { r: 0.6 });
  // Boxes and binders on the top shelf.
  let x = -28;
  while (x < 26) {
    const w = rng.range(5, 11);
    m.part();
    m.box(x + w / 2, rng.range(-1, 1), 56, w - 1, rng.range(8, 12), rng.range(4, 9), rng.pick(BOXES), { r: 0.4 });
    x += w;
  }
};

const shelfSingle: Build = (m, rng) => {
  m.box(0, 0, 0, 28, 15, 56, tint(0.32, HUE.steel), { r: 0.6 });
  for (const x of [-7, 5]) {
    m.part();
    m.box(x, 0, 56, rng.range(8, 11), 11, rng.range(5, 9), rng.pick(BOXES.slice(0, 3)), { r: 0.4 });
  }
};

const cabinet: Build = (m) => {
  m.box(0, 0, 0, 22, 22, 40, tint(0.56, HUE.olive), { r: 0.8 });
  m.part();
  m.slab(0, 0, 40.05, 16, 16, tint(0.5, HUE.olive));
  m.part();
  m.box(5, 5, 40, 6, 5, 1, 0.9);
};

const chair: Build = (m) => {
  m.box(0, 0, 0, 22, 22, 14, tint(0.42, HUE.navy), { r: 2 });
  m.part();
  m.box(-8.5, 0, 14, 5, 22, 12, tint(0.36, HUE.navy), { r: 2 }); // back
  m.part();
  for (const y of [-9, 9]) m.box(1, y, 14, 18, 4, 6, tint(0.38, HUE.navy), { r: 1.5 });
  m.part();
  m.box(2.5, 0, 14, 13, 13, 2, tint(0.48, HUE.navy), { r: 2 });
};

const table: Build = (m) => {
  for (const a of [0, Math.PI]) {
    m.part();
    m.box(Math.cos(a) * 11, 0, 0, 7, 9, 12, tint(0.3, HUE.darkWood), { r: 1.5 });
  }
  m.part();
  m.cyl(0, 0, 0, 10.5, 24, tint(0.66, HUE.timber), { seg: 28 });
  m.part();
  m.cyl(-2, 3, 24, 2, 3, 0.9);
  m.slab(4, -2, 24.05, 5, 6, 0.95, 0.3);
};

const plant: Build = (m, rng) => {
  m.cyl(0, 0, 0, 7.5, 12, tint(0.55, HUE.terracotta), { r2: 8.5 });
  m.part();
  m.cyl(0, 0, 11, 7, 0.5, tint(0.2, HUE.dirt));
  for (let i = 0; i < 7; i++) {
    m.part();
    const a = (i / 7) * Math.PI * 2 + rng.range(-0.2, 0.2);
    m.ball(Math.cos(a) * 6, Math.sin(a) * 6, 20, 6.5, 2.4, 1.2, tint(i % 2 ? 0.36 : 0.46, HUE.leaf), a);
  }
  m.part();
  m.ball(0, 0, 22, 3, 3, 2, tint(0.4, HUE.leaf));
};

const bin: Build = (m) => {
  m.cyl(0, 0, 0, 8.5, 18, tint(0.48, HUE.olive));
  m.part();
  m.cyl(0, 0, 18, 8.5, 1, tint(0.36, HUE.olive));
  m.part();
  m.cyl(0, 0, 14, 7, 4.5, 0.12);
};

const counter: Build = (m, rng) => {
  m.box(0, 2, 0, 31, 24, 26, tint(0.7, HUE.laminate), { r: 0.6 });
  m.part();
  if (rng.next() < 0.5) {
    m.box(0, 2, 24, 16, 14, 3, tint(0.5, HUE.steel), { r: 2 }); // a sink
    m.part();
    m.box(0, 2, 23, 13, 11, 3.6, tint(0.28, HUE.steel), { r: 1.5 });
  } else {
    for (const [x, y] of [[-6, -3], [6, -3], [-6, 7], [6, 7]]) {
      m.part();
      m.cyl(x, y, 26, 4, 0.8, 0.2);
      m.cyl(x, y, 26.6, 2.2, 0.5, 0.45);
    }
  }
};

const bedPair: Build = (m, rng) => {
  m.box(0, 0, 0, 60, 28, 16, tint(0.32, HUE.darkWood), { r: 1 });
  m.part();
  m.box(1, 0, 16, 56, 25, 6, tint(0.88, HUE.linen), { r: 2 });
  m.part();
  m.box(-21, 0, 22, 10, 18, 4, tint(0.95, HUE.linen), { r: 2.5 });
  m.part();
  m.box(9 + rng.range(-2, 2), 0, 22, 36, 26, 3, tint(0.5, HUE.blanket), { r: 2 });
  m.slab(-4, 0, 25.1, 1.4, 24, tint(0.64, HUE.blanket));
};

const mattress: Build = (m, rng) => {
  m.box(0, 0, 0, 28, 24, 6, tint(0.74, HUE.stripe), { r: 2 });
  m.part();
  m.ball(rng.range(-5, 5), rng.range(-4, 4), 5.6, 6, 4, 0.5, tint(0.6, HUE.stripe));
};

const pillar: Build = (m) => {
  m.box(0, 0, 0, 24, 24, 70, tint(0.62, HUE.stone), { r: 1 });
  m.part();
  m.box(0, 0, 70, 18, 18, 1, tint(0.7, HUE.stone));
};

const speaker: Build = (m) => {
  m.box(0, 0, 0, 22, 20, 40, 0.15, { r: 1 });
  m.part();
  m.cyl(0, 0, 40, 7, 1, 0.3);
  m.cyl(0, 0, 40.6, 2.5, 1, 0.5);
};

const slot: Build = (m) => {
  m.box(0, 0, 0, 22, 22, 42, tint(0.3, HUE.rust), { r: 1.5 });
  screen(m, 0, -2, 42, 16, 10, { color: 0xffc23d, glow: true });
};

const locker: Build = (m) => {
  m.box(0, 0, 0, 28, 14, 60, tint(0.5, HUE.steel), { r: 0.5 });
  m.part();
  m.slab(0, 0, 60.05, 0.8, 14, tint(0.36, HUE.steel));
};

const planter: Build = (m) => {
  m.box(0, 0, 0, 28, 28, 14, tint(0.62, HUE.stone), { r: 1 });
  m.part();
  m.box(0, 0, 13, 24, 24, 1, tint(0.32, HUE.dirt));
  for (const [x, y, r] of [[-4, -3, 7], [5, 3, 6.5], [-2, 6, 5]] as const) {
    m.part();
    m.ball(x, y, 16, r, r, 5, tint(0.44, HUE.leaf));
  }
};

const bush: Build = (m, rng) => {
  for (let i = 0; i < 5; i++) {
    m.part();
    m.ball(rng.range(-6, 6), rng.range(-6, 6), 6, rng.range(5, 8), rng.range(5, 8), 6, tint(i % 2 ? 0.38 : 0.46, HUE.leaf));
  }
};

const rock: Build = (m, rng) => {
  m.gem(0, 0, 2, rng.range(9, 11), rng.range(7, 9), 7, tint(0.56, HUE.stone), rng.range(0, 3));
  m.part();
  m.gem(rng.range(5, 8), rng.range(4, 7), 1, 4, 3.5, 3.5, tint(0.5, HUE.stone), rng.range(0, 3));
};

/**
 * A car, nose along +x, centred: body, glass, roof, lights. `police` paints the doors black and
 * puts a light bar on the roof.
 */
function car(m: Model, body: number, police = false): void {
  const L = 56;
  const W = 26;
  m.box(0, 0, 3, L, W, 14, body, { r: 4 });
  if (police) {
    m.part();
    m.box(0, 0, 3, 24, W + 0.4, 13.6, 0.12, { r: 3 });
  }
  m.part();
  m.box(-3, 0, 17, 26, W - 4, 9, police ? 0.95 : body * 0.92, { r: 3 }); // the cabin
  m.part();
  m.prism([[10, -10], [17, -9], [17, 9], [10, 10]], 16.5, 8.5, 0.18); // windscreen
  m.part();
  m.prism([[-16, -10], [-20, -9], [-20, 9], [-16, 10]], 16.5, 8, 0.18); // rear window
  m.part();
  for (const y of [-8.5, 8.5]) m.box(27, y, 9, 2, 5, 4, 0.95, { r: 0.8 });
  m.part();
  for (const y of [-9, 9]) m.box(-27.6, y, 9, 1.6, 5, 4, TAIL, { r: 0.6 });
  if (police) {
    m.part();
    m.box(-3, -4, 26, 4, 8, 2.6, SIREN_RED, { r: 0.8 });
    m.part();
    m.box(-3, 4, 26, 4, 8, 2.6, SIREN_BLUE, { r: 0.8 });
  }
}

/** A car up on a lift in a workshop: the lift's arms showing under it. */
function liftCar(m: Model): void {
  for (const y of [-14, 14]) m.box(0, y, 0, 50, 3, 8, 0.66);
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
    m.box(x, 0, 6, 12, 12, 24, tint(0.3, HUE.rust), { r: 1.5 });
    m.part();
    m.box(x, -3, 30, 6, 4, 0.6, TERMINAL);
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

const T: Record<string, Spec> = {
  concrete: concrete(false),
  'concrete-b': concrete(true),
  carpet,
  'carpet-b': carpet,
  wood,
  'wood-b': wood,
  tile: tiles(16, [0.78, 0.72], 0.55),
  'tile-b': tiles(16, [0.78, 0.72], 0.55),
  plate,
  asphalt: asphalt(0.34),
  'asphalt-b': asphalt(0.34),
  dirt: dirt(2),
  'dirt-b': dirt(4),
  'dirt-c': dirt(0),
  grass: grass('plain'),
  'grass-tuft': grass('tuft'),
  'grass-flower': grass('flower'),
  sand: sand('plain'),
  'sand-tuft': sand('tuft'),
  'sand-cactus': sand('cactus'),
  snow: snow(false),
  'snow-bump': snow(true),
  water,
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
  'desk-l': half(deskPair, 0),
  'desk-r': half(deskPair, 1),
  desk: deskSingle,
  terminal,
  crate: crate(0.62),
  'crate-b': crate(0.54),
  'crate-tl': { pair: crateBlockTile(0), half: 0, of: 1 },
  'crate-tr': { pair: crateBlockTile(1), half: 0, of: 1 },
  'crate-bl': { pair: crateBlockTile(2), half: 0, of: 1 },
  'crate-br': { pair: crateBlockTile(3), half: 0, of: 1 },
  barrel,
  'shelf-l': half(shelfPair, 0),
  'shelf-r': half(shelfPair, 1),
  shelf: shelfSingle,
  cabinet,
  chair,
  table,
  plant,
  bin,
  counter,
  'bed-l': half(bedPair, 0),
  'bed-r': half(bedPair, 1),
  mattress,
  'liftcar-l': half(liftCar, 0),
  'liftcar-r': half(liftCar, 1),
  'car-l': half((m) => car(m, 0.6), 0),
  'car-r': half((m) => car(m, 0.6), 1),
  'car2-l': half((m) => car(m, 0.86), 0),
  'car2-r': half((m) => car(m, 0.86), 1),
  pillar,
  speaker,
  slot,
  locker,
  planter,
  bush,
  rock,
  snowmound: (m) => m.ball(0, 0, -2, 12, 10, 9, tint(0.93, HUE.snow)),
  'pump-l': half(pumpIsland, 0, 3),
  'pump-m': half(pumpIsland, 1, 3),
  'pump-r': half(pumpIsland, 2, 3),
  oil: (m, rng) => oil(m, rng, 0.1),
};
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
  if (name.startsWith('crate-')) return name === 'crate-tl' ? { build: (m) => crateBlock(m, new Rng(2000 + i)), dx: H, dy: H } : null;
  if (spec.half !== 0) return null;
  return { build: (m) => spec.pair(m, new Rng(2000 + i)), dx: ((spec.of - 1) / 2) * TILE, dy: 0 };
}

/** A wall tile for the 3D view: as on the sheet, without the hatching (the material draws it). */
export function wallPiece(mask: number): (m: Model) => void {
  return (m) => wall(mask, false)(m, new Rng(1));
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
export const DOOR: Tone = tint(0.58, HUE.timber);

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
