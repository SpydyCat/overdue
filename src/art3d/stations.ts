// The flat's stations (data/places.ts) as cel-shaded props, each built to its footprint on the
// layout (w x h game px, the middle at (0, 0), the back wall towards -y). Furniture in muted colours
// (tone.ts) like the rest of the world, walls grey, and the same accents: screens glow, the medicine
// cross and the contract pins are red. Rendering only.
import { Rng } from '../logic/rng';
import type { Cell, Model, Tone } from './toon';
import { HUE, tint } from './tone';

const SCREEN: Tone = { color: 0x5fe6ff, glow: true };
const RED: Tone = { color: 0xd8262c, accent: true };
const PIN: Tone = { color: 0xff3b30, glow: true };
const LED: Tone = { color: 0xff3b30, glow: true };

type Build = (m: Model, w: number, h: number, rng: Rng) => void;

/** A sheet of paper lying flat (slightly lifted so overlapping sheets each get a line). */
function paper(m: Model, x: number, y: number, z: number, w: number, d: number, rot: number, tone = 0.95): void {
  m.part();
  m.box(x, y, z, w, d, 0.4, tone, { rot });
}

/** The contract board: a table spread with files and photos, pinned and joined with red string. */
const board: Build = (m, w, h, rng) => {
  const tw = w - 6;
  const td = h - 8;
  const top = 26;
  m.box(0, 0, 0, tw, td, top, tint(0.58, HUE.timber), { r: 0.8 });
  const pins: [number, number][] = [];
  const n = Math.max(3, Math.round(tw / 16));
  for (let i = 0; i < n; i++) {
    const x = -tw / 2 + (tw / n) * (i + 0.5) + rng.range(-3, 3);
    const y = rng.range(-3, 3);
    const z = top + 0.4 + i * 0.45;
    const photo = i % 3 === 1;
    paper(m, x, y, z, photo ? 9 : 10, photo ? 8 : 13, rng.range(-0.35, 0.35), photo ? 0.9 : 0.96);
    if (photo) {
      m.part();
      m.box(x, y, z + 0.4, 7, 6, 0.3, 0.22, { rot: 0 });
    } else {
      for (let l = 0; l < 3; l++) m.slab(x + rng.range(-1, 1), y - 3 + l * 2.6, z + 0.45, rng.range(4, 7), 0.6, 0.55);
    }
    pins.push([x + rng.range(-1.5, 1.5), y - 3.5]);
  }
  // Pins, and string from each to the next.
  const pz = top + n * 0.45 + 1.2;
  for (const [x, y] of pins) {
    m.part();
    m.ball(x, y, pz, 1.2, 1.2, 1, PIN);
  }
  for (let i = 0; i + 1 < pins.length; i++) {
    const [ax, ay] = pins[i];
    const [bx, by] = pins[i + 1];
    m.slab((ax + bx) / 2, (ay + by) / 2, pz + 0.2, Math.hypot(bx - ax, by - ay), 0.6, PIN, Math.atan2(by - ay, bx - ax));
  }
  // A mug at one end.
  m.part();
  m.cyl(tw / 2 - 5, td / 2 - 5, top, 2.2, 4, tint(0.62, HUE.crimson));
  m.cyl(tw / 2 - 5, td / 2 - 5, top + 3.4, 1.6, 0.8, tint(0.2, HUE.darkWood));
};

/** The gun locker: a tall steel cabinet with a rifle case lying on top. */
const locker: Build = (m, w, h) => {
  const lw = w - 6;
  const ld = h - 10;
  const top = 58;
  m.box(0, -2, 0, lw, ld, top, tint(0.34, HUE.olive), { r: 0.6 });
  m.part();
  m.slab(0, -2, top + 0.05, 0.9, ld - 2, 0.2); // the doors meet
  for (let i = 0; i < 4; i++) m.slab(-lw / 2 + 5, -2 - ld / 2 + 4 + i * 2.5, top + 0.05, 5, 0.7, 0.24);
  // The case: long, ridged, latched.
  m.part();
  const cw = lw * 0.72;
  m.box(2, -2, top, cw, 9, 4, 0.2, { r: 1.5 });
  m.part();
  for (const x of [-cw / 2 + 6, cw / 2 - 4]) m.box(2 + x, 2.6, top + 2, 3, 1.4, 1.6, 0.75);
  m.part();
  m.box(2, -2, top + 4, 8, 2, 1.2, 0.45, { r: 0.5 }); // the handle
};

/** The workbench: a vice, a rifle in pieces, tools, a tray of parts and a tablet with the diagram. */
const workbench: Build = (m, w, h, rng) => {
  const bw = w - 4;
  const bd = h - 7;
  const top = 26;
  const L = -bw / 2;
  m.box(0, -1, 0, bw, bd, top, tint(0.56, HUE.timber), { r: 0.6 });
  // Vice at the left end.
  m.part();
  m.box(L + 9, -3, top, 9, 8, 6, tint(0.28, HUE.drum), { r: 0.6 });
  m.part();
  m.box(L + 9, 2.5, top, 9, 3, 7, tint(0.36, HUE.drum));
  m.limb([L + 3, 5, top + 4], [L + 15, 5, top + 4], 0.7, 0.7);
  // The rifle, stripped: receiver, barrel, stock, magazine, bolt.
  const rx = L + 34;
  m.part();
  m.box(rx, -2, top, 16, 4, 3, 0.18, { r: 0.5 });
  m.part();
  m.limb([rx + 10, -2, top + 1.5], [rx + 28, -2, top + 1.5], 0.9, 0.22);
  m.part();
  m.box(rx - 13, -2, top, 9, 4.5, 3, 0.26, { r: 1.2 });
  m.part();
  m.box(rx + 2, 5, top, 4, 7, 2.5, 0.2, { r: 0.4, rot: 0.3 });
  m.part();
  m.limb([rx - 6, 5, top + 0.8], [rx - 1, 6, top + 0.8], 0.8, 0.6);
  // Tools: a wrench and a screwdriver.
  const tx = rx + 36;
  m.part();
  m.limb([tx, 4, top + 0.6], [tx + 9, -1, top + 0.6], 0.8, 0.62);
  m.disc(tx + 10, -1.6, top + 0.65, 1.8, 0.62, 10);
  m.part();
  m.limb([tx + 3, -6, top + 0.6], [tx + 9, -7, top + 0.6], 0.5, 0.72);
  m.part();
  m.limb([tx - 2, -5.5, top + 0.8], [tx + 3, -6, top + 0.8], 1.1, tint(0.34, HUE.crimson));
  // A tray of small parts.
  if (bw > 100) {
    const px = bw / 2 - 26;
    m.part();
    m.box(px, 2, top, 10, 8, 2, tint(0.4, HUE.steel), { r: 0.6 });
    m.part();
    m.box(px, 2, top + 1.2, 8.6, 6.6, 1, 0.24);
    for (let i = 0; i < 6; i++) m.ball(px + rng.range(-3, 3), 2 + rng.range(-2, 2), top + 2.1, 0.8, 0.8, 0.5, 0.7);
  }
  // The tablet with a diagram on it.
  m.part();
  m.box(bw / 2 - 10, -1, top, 12, 9, 1, 0.14, { r: 0.8 });
  m.part();
  m.box(bw / 2 - 10, -1, top + 1, 10, 7, 0.3, SCREEN);
};

/** The medicine cabinet: a white cabinet with a red cross, a first-aid kit and pill bottles. */
const clinic: Build = (m, w, h, rng) => {
  const cw = Math.min(30, w * 0.5);
  const cd = h - 12;
  const top = 44;
  const cx = -w / 2 + cw / 2 + 4;
  m.box(cx, -3, 0, cw, cd, top, 0.88, { r: 0.8 });
  m.part();
  m.box(cx, -3, top, 12, 3.6, 0.5, RED);
  m.box(cx, -3, top, 3.6, 12, 0.5, RED);
  // The kit, on a low shelf beside it.
  const kx = w / 2 - 15;
  m.part();
  m.box(kx, -2, 0, 22, h - 12, 18, tint(0.5, HUE.timber), { r: 0.6 });
  m.part();
  m.box(kx - 2, -2, 18, 14, 10, 5, 0.86, { r: 1.2 });
  m.part();
  m.box(kx - 2, -2, 23, 7, 2.2, 0.4, RED);
  m.box(kx - 2, -2, 23, 2.2, 7, 0.4, RED);
  for (let i = 0; i < 3; i++) {
    m.part();
    const bx = kx + 7;
    const by = -6 + i * 4 + rng.range(-0.4, 0.4);
    m.cyl(bx, by, 18, 1.5, 4, tint(0.56, HUE.terracotta));
    m.cyl(bx, by, 22, 1.5, 0.8, 0.95);
  }
};

/** The desk: a laptop, papers, a lamp and a chair, against the right-hand wall. */
const notes: Build = (m, w, h, rng) => {
  const dw = Math.min(30, w * 0.55);
  const dd = h - 6;
  const top = 28;
  const dx = w / 2 - dw / 2 - 2;
  m.box(dx, 0, 0, dw, dd, top, tint(0.6, HUE.timber), { r: 0.8 });
  // The laptop, open towards you.
  m.part();
  m.box(dx - 2, -4, top, 10, 13, 1.2, 0.2, { r: 0.6 });
  m.part();
  m.box(dx - 3.5, -4, top + 1.2, 5, 10, 0.3, 0.32);
  m.part();
  m.box(dx + 6, -4, top + 1.2, 7, 13, 1.4, 0.14, { r: 0.4 }); // the lid, laid well back
  m.part();
  m.box(dx + 6, -4, top + 2.6, 5, 11, 0.3, SCREEN);
  // Papers and a lamp.
  for (let i = 0; i < 3; i++) paper(m, dx - 2 + rng.range(-2, 2), 12 + rng.range(-2, 2), top + 0.4 + i * 0.45, 9, 11, rng.range(-0.4, 0.4));
  m.part();
  m.cyl(dx + 5, dd / 2 - 7, top, 3, 1, 0.3);
  m.part();
  m.cyl(dx + 5, dd / 2 - 7, top + 6, 4.5, 3, tint(0.45, HUE.forest), { r2: 2.5 });
  // The chair, pulled out.
  const cx = dx - dw / 2 - 9;
  m.part();
  m.box(cx, 0, 0, 16, 16, 12, tint(0.42, HUE.navy), { r: 2 });
  m.part();
  m.box(cx - 6, 0, 12, 4, 16, 12, tint(0.36, HUE.navy), { r: 1.6 });
};

/**
 * A wall top's hatching over the rectangle x0..x1, y0..y1: lines along x - y = 8k, each cut to the
 * rectangle (in the live 3D view nothing else trims them).
 */
function hatch(m: Model, x0: number, y0: number, x1: number, y1: number, z: number): void {
  for (let c = Math.ceil((x0 - y1) / 8) * 8; c <= x1 - y0; c += 8) {
    const lo = Math.max(x0, y0 + c);
    const hi = Math.min(x1, y1 + c);
    if (hi - lo < 0.5) continue;
    m.slab((lo + hi) / 2, (lo + hi) / 2 - c, z, (hi - lo) * Math.SQRT2, 0.9, 0.24, Math.PI / 4);
  }
}

/** The phone: an alcove in the wall with a phone on it, the message light on. */
const pawn: Build = (m, w, h) => {
  const top = 60;
  const back = 13; // how far the wall comes in
  m.box(-w / 2 + back / 2, 0, 0, back, h, top, 0.17);
  hatch(m, -w / 2, -h / 2, -w / 2 + back, h / 2, top + 0.05);
  m.part();
  m.slab(-w / 2 + back - 1.7, 0, top + 0.1, 2.2, h, 0.5); // the cap along its face
  m.slab(-w / 2 + 1.7, 0, top + 0.1, 2.2, h, 0.5); // and along the outside, like the wall it is in
  // The phone, on the wall at hand height.
  const px = -w / 2 + back + 3;
  m.part();
  m.box(px, 0, 30, 7, 12, 10, 0.3, { r: 1 });
  m.part();
  m.limb([px + 1, -4.5, 41], [px + 1, 4.5, 41], 1.6, 0.16); // the handset
  m.part();
  m.ball(px - 1.5, -5, 40, 0.9, 0.9, 0.6, LED);
  // The cord hanging below.
  m.part();
  for (let i = 0; i < 4; i++) m.limb([px + 2, 4 + i * 1.6, 36 - i * 4], [px + 3.2, 5 + i * 1.6, 33 - i * 4], 0.5, 0.25);
};

/** The front door: shut in its frame, the jambs part of the wall, a mat inside it. */
const door: Build = (m, w, h) => {
  const top = 60;
  const jamb = 5;
  for (const s of [-1, 1]) {
    m.part();
    m.box(s * (w / 2 - jamb / 2), 0, 0, jamb, h, top, 0.17);
  }
  m.part();
  m.box(0, 4, 0, w - jamb * 2, 5, 56, tint(0.5, HUE.timber));
  m.part();
  m.slab(0, 4, 56.05, w - jamb * 2 - 4, 1.4, tint(0.42, HUE.timber));
  m.part();
  m.ball(w / 2 - jamb - 6, 0.6, 34, 1.4, 1.4, 1.4, tint(0.78, HUE.mustard)); // the knob
  m.part();
  m.box(0, -h / 2 + 7, 0, Math.min(36, w - 20), 11, 1, tint(0.34, HUE.coat), { r: 0.6 });
  for (let i = 0; i < 5; i++) m.slab(-14 + i * 7, -h / 2 + 7, 1.05, 0.8, 9, tint(0.26, HUE.coat));
};

/** The Army envelope on the kitchen table, opened, the letter half out. */
const envelope: Build = (m, w, h, rng) => {
  m.cyl(0, 0, 0, Math.min(w, h) / 2 - 3, 24, tint(0.62, HUE.timber), { seg: 28 });
  const rot = rng.range(-0.4, 0.2);
  m.part();
  m.box(0, 1, 24, 15, 9.5, 0.6, tint(0.76, HUE.cardboard), { rot });
  m.part();
  m.box(-1.5, -2.5, 24.6, 12, 9, 0.4, 0.97, { rot: rot - 0.25 });
  for (let l = 0; l < 3; l++) m.slab(-1.5 + Math.sin(rot - 0.25) * (l - 1) * 2.4, -2.5 - Math.cos(rot - 0.25) * (l - 1) * 2.4, 25.05, 8, 0.6, 0.55, rot - 0.25);
  m.part();
  m.disc(4, 3.5, 24.65, 1.6, tint(0.4, HUE.crimson), 12); // the stamp
};

/** Somebody stands here: only the worn mat under their feet (WalkScene draws the person). */
const mat: Build = (m, w, h) => {
  m.slab(0, 0, 0.3, w - 6, h - 8, 0.24);
  m.slab(0, 0, 0.4, w - 11, h - 13, 0.3);
};

/** Yusuf's radio on a crate table: the next job comes in on it. */
const radio: Build = (m, w, h, rng) => {
  const top = 24;
  m.box(0, 0, 0, w - 8, h - 8, top, tint(0.5, HUE.timber), { r: 0.8 });
  m.part();
  m.box(-w / 4, -1, top, 18, 12, 8, 0.22, { r: 1 });
  m.part();
  m.box(-w / 4, 4.6, top + 8, 12, 1.6, 0.4, SCREEN);
  m.part();
  m.cyl(-w / 4 + 5, -1, top + 8, 2, 1.2, 0.5);
  m.part();
  m.limb([-w / 4 - 7, -5, top + 8], [-w / 4 + 8, -9, top + 20], 0.6, 0.6);
  paper(m, w / 4 - 2, 1, top + 0.4, 12, 14, rng.range(-0.3, 0.3));
  m.part();
  m.cyl(w / 4 + 6, -5, top, 2.2, 4, 0.62);
};

/** A heap of stones with a harness on it, a carrot or two, and a small red light somebody keeps on. */
const grave: Build = (m, w, h, rng) => {
  m.slab(0, 0, 0.3, w - 10, h - 6, 0.2);
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next());
    m.part();
    m.ball(Math.cos(a) * r * (w / 2 - 12), Math.sin(a) * r * (h / 2 - 9), 2 + (1 - r) * 6, rng.range(3, 5), rng.range(3, 5), 3, rng.range(0.4, 0.62));
  }
  m.part();
  m.box(0, -h / 2 + 6, 0, 22, 4, 26, 0.55, { r: 1 });
  for (const s of [-1, 1]) {
    // His antlers, on the stone.
    m.part();
    m.limb([3 * s, -h / 2 + 6, 26], [12 * s, -h / 2 + 3, 30], 1.1, tint(0.5, HUE.timber));
    m.limb([8 * s, -h / 2 + 5, 28], [9 * s, -h / 2 - 2, 31], 0.8, tint(0.5, HUE.timber));
  }
  m.part();
  m.ball(0, h / 2 - 12, 9, 2.6, 2.6, 2.2, LED);
};

/** The sleigh in Yusuf's care: upright again on blocks, a runner off, tools all round it. */
const sleighStation: Build = (m, w, h, rng) => {
  const RED_PAINT: Tone = { color: 0x7c1a1a, accent: true };
  for (const [x, y] of [[-0.3, -0.24], [0.3, -0.24], [-0.3, 0.24], [0.3, 0.24]]) {
    m.part();
    m.box(x * w, y * h, 0, 14, 10, 8, 0.45, { r: 0.6 });
  }
  m.part();
  m.box(-w * 0.08, 0, 8, w * 0.62, h * 0.5, 16, RED_PAINT, { r: 5 });
  m.part();
  m.box(-w * 0.16, 0, 24, w * 0.34, h * 0.36, 1.5, 0.12, { r: 3 });
  m.part();
  m.box(w * 0.06, 0, 24, 8, h * 0.4, 5, tint(0.4, HUE.timber), { r: 1.5 }); // the bench
  m.part();
  m.box(w * 0.3, 0, 8, w * 0.16, h * 0.36, 10, RED_PAINT, { r: 4 });
  const run = (y: number, whole: boolean) => {
    const c = 0.7;
    m.part();
    m.limb([-w * 0.42, y, 6], [w * (whole ? 0.32 : 0.05), y, 6], 1.5, c);
    if (whole) m.limb([w * 0.32, y, 6], [w * 0.45, y * 0.8, 16], 1.5, c);
  };
  run(-h * 0.33, true);
  run(h * 0.33, false);
  for (let i = 0; i < 7; i++) {
    m.part();
    m.box(rng.range(-0.44, 0.44) * w, (rng.next() < 0.5 ? -1 : 1) * h * rng.range(0.4, 0.46), 0, rng.range(4, 9), 2, 1, rng.range(0.3, 0.7), { rot: rng.range(0, 3) });
  }
};

const STATIONS: Record<string, Build> = {
  board, presets: locker, workbench, clinic, notes, pawn, door, envelope,
  radio, grave, sleigh: sleighStation, yusuf: mat, salma: mat, hana: mat, lina: mat,
};

/** The picture for a station, or null for one with no model (it keeps its placeholder block). */
export function stationCell(id: string, w: number, h: number): Cell | null {
  const build = STATIONS[id];
  if (!build) return null;
  return { build: (m) => build(m, w, h, new Rng(3000 + id.length * 31 + w + h * 7)), light: 'tilt' };
}
