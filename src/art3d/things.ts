// The small things a mission is about, as cel-shaded models seen from straight above: what you came
// for, what you blow up, the camera desk, closets, keycards, locks, grenades and charges. Each is one
// frame of the things sheet (index.ts), TILE px square, its middle at (0, 0). Grey like the level,
// with the colour each one is known by kept as an accent. Rendering only.
import { CONFIG } from '../config';
import { SANTA_BUILDS } from './santaThings';
import type { Cell, Model, Tone } from './toon';
import { HUE, tint } from './tone';

const LED_RED: Tone = { color: 0xff3b30, glow: true };
const LED_GREEN: Tone = { color: 0x5dff7a, glow: true };
const accent = (color: number): Tone => ({ color, accent: true });
const lit = (color: number): Tone => ({ color, glow: true });

/** The machine to destroy: a relay rack with a lit panel. `state` is how it is doing. */
const machine = (state: 'on' | 'armed' | 'burnt') => (m: Model): void => {
  const burnt = state === 'burnt';
  const body = burnt ? 0.13 : 0.34;
  m.box(0, 0, 0, 25, 25, 26, body, { r: 1.6 });
  m.part();
  m.box(0, -3.4, 26, 20, 13, 1.6, burnt ? 0.09 : accent(CONFIG.colors.equipment), { r: 0.6 });
  if (burnt) {
    // Split open: a black hole with torn edges.
    m.part();
    m.prism([[-7, -6], [-2, -8], [1, -5], [7, -7], [5, -1], [8, 4], [2, 3], [-2, 7], [-4, 2], [-9, 1]], 27.6, 0.4, 0.03);
    for (const [x, y, a] of [[-6, -7, 0.5], [6, 4, 0.9], [-5, 5, -0.6]]) m.box(x, y, 27.8, 5, 1.4, 0.8, 0.3, { rot: a });
    return;
  }
  for (let i = 0; i < 4; i++) m.slab(0, -7.8 + i * 2.9, 27.7, 16, 1, lit(0x7fe6e0));
  m.part();
  for (let i = 0; i < 4; i++) m.cyl(-7.5 + i * 5, 7.6, 26, 1.4, 0.9, i === 0 ? LED_GREEN : 0.62, { seg: 14 });
  if (state === 'armed') {
    // The charge, strapped across it.
    m.part();
    for (const y of [-2, 3.4]) m.box(0, y, 27.6, 26, 1.2, 1, 0.16);
    m.part();
    m.box(0, 0.6, 28, 11, 8.6, 2.2, 0.72, { r: 0.6 });
    m.part();
    m.box(1.6, 0.6, 30.2, 5, 4, 0.8, 0.14, { r: 0.3 });
    m.slab(1.6, 0.6, 31.1, 3.4, 1.8, LED_RED);
    m.disc(-3.4, 0.6, 30.3, 1.1, LED_RED, 14);
  }
};

/** What you were sent to fetch: a stack of papers in a folder... */
const documents = (m: Model): void => {
  m.box(0, 0.4, 0, 16, 12, 1, tint(0.46, HUE.cardboard), { r: 0.4 });
  m.part();
  m.box(0.8, -0.2, 1, 13.4, 10.4, 0.5, 0.84, { rot: -0.07 });
  m.part();
  m.box(-0.3, 0.4, 1.5, 13.4, 10.4, 0.5, 0.97, { rot: 0.04 });
  for (let i = 0; i < 4; i++) m.slab(-0.6 - (i % 2) * 1.2, -2.8 + i * 1.9, 2.05, 9.6 - (i % 2) * 2.4, 0.6, 0.4, 0.04);
  m.part();
  m.box(4.6, -4.4, 2, 1.6, 3.4, 0.7, 0.3, { rot: 0.04 }); // a paper clip
};
/** ...a hard drive: a steel case, its label, the plugs at one end... */
const hardDrive = (m: Model): void => {
  m.box(0, 0, 0, 15, 11, 3, 0.62, { r: 0.8 });
  m.part();
  m.box(-1.4, 0, 3, 8.6, 7.4, 0.4, 0.95);
  for (let i = 0; i < 3; i++) m.slab(-1.8, -1.9 + i * 1.8, 3.45, 6, 0.6, 0.3);
  m.part();
  m.box(8, 0, 0.6, 2, 7.6, 1.6, 0.16);
  for (const [x, y] of [[-6.4, -4.4], [-6.4, 4.4], [5.8, -4.4], [5.8, 4.4]]) m.disc(x, y, 3.05, 0.7, 0.24, 10);
};
/** ...or a laptop, left open. */
const laptop = (m: Model): void => {
  m.box(0, 3.4, 0, 17, 9.6, 1.4, 0.34, { r: 0.5 });
  m.part();
  for (let i = 0; i < 3; i++) m.slab(0, 0.8 + i * 1.7, 1.45, 14, 1.1, 0.66);
  m.slab(0, 6.4, 1.45, 5, 1.8, 0.22);
  m.part();
  m.box(0, -4.6, 0, 17, 7.6, 2.3, 0.16, { r: 0.6 });
  m.part();
  m.slab(0, -4.6, 2.4, 14.6, 5.6, lit(0x5fe6ff));
  m.slab(-2, -5.6, 2.45, 8, 0.7, lit(0x2c7f92));
  m.slab(-1, -3.9, 2.45, 10, 0.7, lit(0x2c7f92));
};

const keycard = (m: Model): void => {
  m.box(0, 0, 0, 11, 7.4, 0.9, accent(CONFIG.colors.keycard), { r: 0.4 });
  m.part();
  m.slab(0, -2, 1, 11, 1.5, 0.12);
  m.slab(-3, 1.2, 1, 2.8, 2.6, 0.94);
  for (const y of [0.6, 2]) m.slab(1.8, y, 1, 4.4, 0.6, 0.2);
};

const frag = (m: Model): void => {
  m.ball(0, 0.6, 4, 3.9, 4.4, 4, 0.36);
  for (const y of [-1.4, 0.8, 3]) m.slab(0, y, 8.05, 5.4 - Math.abs(y - 0.8), 0.4, 0.2);
  m.part();
  m.cyl(0, -3.8, 4, 1.7, 4, 0.56, { seg: 14 });
  m.part();
  m.box(1.7, -1.6, 7.6, 1.4, 6, 0.9, 0.7, { rot: -0.25 }); // the lever
};

const flash = (m: Model): void => {
  m.limb([0, -2.6, 4], [0, 3, 4], 2.9, 0.84);
  m.part();
  for (const y of [-1.4, 1.8]) m.box(0, y, 6.6, 5.6, 1, 0.5, 0.36);
  m.part();
  m.box(0, -5.4, 2, 2.8, 2, 4, 0.4, { r: 0.4 });
};

/** A door charge: a taped slab with a detonator on it, its light on. */
const charge = (m: Model): void => {
  m.box(0, 0, 0, 14, 9.4, 2.4, 0.74, { r: 0.8 });
  m.part();
  for (const x of [-4.8, 4.8]) m.box(x, 0, 2.2, 1.8, 9.6, 0.5, 0.3);
  m.part();
  m.box(0, 0, 2.4, 6, 6, 1.6, 0.2, { r: 0.4 });
  m.disc(0, 0, 4.05, 1.7, LED_RED, 14);
};

/** The desk the cameras are watched from (and looped at): two screens, a keyboard. */
const cameraDesk = (m: Model): void => {
  m.box(0, 0, 0, 27, 18, 22, 0.3, { r: 1 });
  for (const x of [-6.4, 6.4]) {
    m.part();
    m.box(x, -3.6, 22, 11.6, 8, 2.6, 0.12, { r: 0.6 });
    m.part();
    m.slab(x, -3.4, 24.7, 9.6, 6, lit(0x5fe6ff));
    m.slab(x - 1, -4.4, 24.75, 5.6, 0.7, lit(0x2c7f92));
    m.slab(x + 0.6, -2.6, 24.75, 6.6, 0.7, lit(0x2c7f92));
  }
  m.part();
  m.box(-1.6, 4.8, 22, 12, 4.4, 0.9, 0.5, { r: 0.3 });
  for (const y of [3.8, 5, 6.2]) m.slab(-1.6, y, 23, 10.4, 0.5, 0.26);
  m.part();
  m.cyl(9, 5, 22, 1.7, 1.4, LED_GREEN, { seg: 14 });
};

/**
 * A closet to hide a body in: a double cupboard let into the wall, its doors standing proud of the
 * wall's face (at y = 6) by a hand's breadth, a handle on each.
 */
const closet = (m: Model): void => {
  m.box(0, -1.6, 0, 29, 15, 40, tint(0.24, HUE.darkWood), { r: 0.5 });
  m.part();
  for (const x of [-6.8, 6.8]) m.box(x, -2, 40, 11.4, 10.4, 0.6, tint(0.36, HUE.darkWood), { r: 0.3 });
  m.part();
  for (const x of [-7, 7]) m.box(x, 7.4, 2, 13.4, 3, 38.6, tint(0.5, HUE.darkWood), { r: 0.4 });
  m.part();
  for (const x of [-2.2, 2.2]) m.box(x, 9.6, 18, 1.2, 1.8, 6, 0.8);
};

const padlock = (m: Model): void => {
  const brass = accent(CONFIG.colors.padlock);
  for (const x of [-2.2, 2.2]) m.limb([x, 0, 2], [x, -2.6, 2], 0.8, 0.8);
  m.limb([-2.2, -3, 2], [2.2, -3, 2], 0.8, 0.8);
  m.part();
  m.box(0, 2.2, 0, 8, 6.4, 4.4, brass, { r: 0.8 });
  m.part();
  m.disc(0, 1.8, 4.5, 0.95, 0.08, 12);
  m.slab(0, 3, 4.5, 0.8, 2, 0.08);
};

/** The keypad of a security door: a red plate, a card slot, keys. */
const keypad = (m: Model): void => {
  m.box(0, 0, 0, 11, 11, 3, accent(CONFIG.colors.securityDoor), { r: 0.8 });
  m.part();
  m.box(0, -2.8, 3, 7.6, 2.2, 0.6, lit(CONFIG.colors.keycard), { r: 0.2 });
  m.part();
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) m.box(-2.5 + i * 2.5, 0.8 + j * 2.4, 3, 1.7, 1.6, 0.5, 0.95, { r: 0.2 });
};

/** A listening device stuck under something: a disc, a wire, its light. */
const bug = (m: Model): void => {
  m.cyl(0, 0, 0, 3.6, 1.6, 0.18, { seg: 20 });
  m.part();
  m.cyl(0, 0, 1.6, 2, 0.6, lit(0x7fd3ff), { seg: 16 });
  m.part();
  m.limb([3, 1.6, 0.8], [7, 3.4, 0.8], 0.4, 0.2);
};

/** A noise maker thrown to draw guards. */
const decoy = (m: Model): void => {
  m.cyl(0, 0, 0, 4.4, 3, 0.3, { seg: 22 });
  m.part();
  m.cyl(0, 0, 3, 3, 0.8, accent(0xffd34d), { seg: 20 });
  for (const r of [2.2, 1.2]) m.disc(0, 0, 3.85 + (3 - r) * 0.02, r, r > 2 ? 0.14 : accent(0xffd34d), 18);
};

const BUILDS = {
  machine: machine('on'),
  'machine-armed': machine('armed'),
  'machine-burnt': machine('burnt'),
  documents,
  'hard-drive': hardDrive,
  laptop,
  keycard,
  frag,
  flash,
  charge,
  'camera-desk': cameraDesk,
  closet,
  padlock,
  keypad,
  bug,
  decoy,
  ...SANTA_BUILDS,
} satisfies Record<string, (m: Model) => void>;

export type ThingName = keyof typeof BUILDS;

/** The frames of the things sheet, in order. */
export const THINGS = Object.keys(BUILDS) as ThingName[];

export const thingCells = (): Cell[] => THINGS.map((name) => ({ build: BUILDS[name], light: 'tilt' }));
