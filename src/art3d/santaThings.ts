// Santa Vs the IDF: its machines, pickups and drones, modelled like the other mission objects
// (art3d/things.ts) and on the same sheet. Every one is TILE px square; the scene draws the big
// ones larger. Grey, with the lamp or panel you should be looking at kept in colour.
import type { Model, Tone } from './toon';
import { HUE, tint } from './tone';

const accent = (color: number): Tone => ({ color, accent: true });
const lit = (color: number): Tone => ({ color, glow: true });
const RED = lit(0xff3b30);
const AMBER = lit(0xffa630);
const CYAN = lit(0x7fe6e0);
const VIOLET = lit(0xb98cff);
const GREEN = lit(0x5dff7a);
const GIFT = accent(0xa3211e);
const RIBBON = accent(0xe0b84a);

/** A steel footing with bolts at its corners. */
const footing = (m: Model, w = 27, tone: Tone = 0.26): void => {
  m.box(0, 0, 0, w, w, 4, tone, { r: 2 });
  m.part();
  for (const x of [-1, 1]) for (const y of [-1, 1]) m.cyl((x * (w - 5)) / 2, (y * (w - 5)) / 2, 4, 1.1, 0.7, 0.5, { seg: 8 });
};

/** A dish on a mast, tipped up the screen; its feed horn is lit. */
const radar = (m: Model): void => {
  footing(m);
  m.part();
  m.cyl(0, 0, 4, 4.6, 8, 0.34, { seg: 16 });
  m.part();
  m.cyl(0, -1, 12, 7, 3, 0.62, { r2: 12.6, seg: 32, sy: 0.8 });
  m.part();
  m.cyl(0, -1, 14.2, 11.2, 0.5, 0.42, { seg: 32, sy: 0.8 });
  m.part();
  for (const a of [-7, 0, 7]) m.limb([a, a ? 5 : -8, 15], [0, -1, 21], 0.5, 0.2);
  m.part();
  m.ball(0, -1, 21.6, 2, 2, 2, AMBER);
};

/** A battery of launch tubes on a turntable. */
const launcher = (m: Model): void => {
  footing(m, 28, 0.22);
  m.part();
  m.cyl(0, 0, 4, 11.5, 3, 0.36, { seg: 28 });
  m.part();
  m.box(0, 0, 7, 21, 18, 9, tint(0.42, HUE.olive), { r: 1.2 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    m.part();
    m.cyl(-7.2 + i * 4.8, -5.4 + j * 5.4, 16, 2, 0.8, 0.12, { seg: 14 });
    m.disc(-7.2 + i * 4.8, -5.4 + j * 5.4, 16.9, 0.9, i === j ? RED : 0.3, 10);
  }
  m.part();
  m.box(0, 11, 7, 12, 2.4, 6, accent(0xc9762a), { r: 0.4 });
};

/** The dome's core: a lit sphere in a ring of field coils. */
const core = (m: Model): void => {
  m.cyl(0, 0, 0, 14.6, 5, 0.2, { seg: 32 });
  m.part();
  m.cyl(0, 0, 5, 11.6, 2, 0.4, { seg: 32 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.part();
    m.box(Math.cos(a) * 12, Math.sin(a) * 12, 5, 4.4, 3, 7, 0.52, { r: 0.6, rot: a });
  }
  m.part();
  m.ball(0, 0, 11, 6.6, 6.6, 6, CYAN);
  m.part();
  m.cyl(0, 0, 10, 7.4, 1.4, 0.24, { seg: 28 });
};

/** A loudspeaker tower turned inside out: horns on all four sides, a violet ring of quiet. */
const emitter = (m: Model): void => {
  footing(m, 24);
  m.part();
  m.cyl(0, 0, 4, 3.4, 18, 0.3, { seg: 14 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    m.part();
    m.limb([c * 3, s * 3, 18], [c * 11.6, s * 11.6, 18], 1.6, 0.56, 4.4);
  }
  m.part();
  m.cyl(0, 0, 22, 5, 1.4, VIOLET, { seg: 24 });
  m.part();
  m.cyl(0, 0, 23.2, 3.2, 1.2, 0.16, { seg: 20 });
};

/** A tripod with a designator: the ground end of the space laser. */
const spotter = (m: Model): void => {
  for (const a of [0.5, 2.6, 4.7]) {
    m.part();
    m.limb([0, 0, 13], [Math.cos(a) * 12.6, Math.sin(a) * 12.6, 0], 1.3, 0.3, 1.6);
  }
  m.part();
  m.box(0, 0, 12, 15, 9, 7, tint(0.44, HUE.khaki), { r: 1.4 });
  m.part();
  m.cyl(9, 0, 13, 3, 4, 0.18, { seg: 18 });
  m.part();
  m.ball(10.4, 0, 16.6, 2.3, 2.3, 1.6, RED);
  m.box(-3, 0, 19, 5, 4, 0.6, CYAN, { r: 0.4 });
};

/** The uplink: a hexagonal pit of mirrors looking straight up. */
const uplink = (m: Model): void => {
  m.cyl(0, 0, 0, 15.4, 6, 0.24, { seg: 6 });
  m.part();
  m.cyl(0, 0, 6, 12.4, 2, 0.5, { seg: 6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    m.part();
    m.box(Math.cos(a) * 7, Math.sin(a) * 7, 8, 6, 7, 1.2, 0.82, { rot: a, r: 0.4 });
  }
  m.part();
  m.cyl(0, 0, 8, 4, 6, 0.16, { seg: 20 });
  m.part();
  m.ball(0, 0, 14, 2.8, 2.8, 2, RED);
};

/** A paint rig: a drum of black, a boom of nozzles. */
const sprayer = (m: Model): void => {
  footing(m, 24);
  m.part();
  m.cyl(-4.6, 2, 4, 7.4, 12, 0.14, { seg: 24 });
  m.part();
  m.cyl(-4.6, 2, 16, 5.6, 0.8, 0.05, { seg: 24 });
  m.part();
  m.limb([-2, 0, 15], [10, -7, 17], 1.5, 0.5);
  m.box(10, -5.4, 14, 4, 15, 3.4, 0.6, { r: 0.8 });
  m.part();
  for (let i = 0; i < 4; i++) m.ball(11.6, -11 + i * 3.8, 16.6, 1.1, 1.1, 1.1, i ? 0.1 : AMBER);
};

/** A projector on a cart: the lens is the bright end. */
const projector = (m: Model): void => {
  m.box(0, 0, 0, 22, 16, 8, 0.28, { r: 1.4 });
  m.part();
  m.box(-1, 0, 8, 18, 13, 7, 0.62, { r: 1.6 });
  m.part();
  m.cyl(9.6, 0, 8.6, 3.6, 5, 0.16, { seg: 20 });
  m.part();
  m.ball(11.6, 0, 13.4, 2.6, 2.6, 1.8, lit(0xfff2c0));
  for (let i = 0; i < 4; i++) m.slab(-6 + i * 2.6, -3.6, 15.1, 1.2, 4, 0.2);
  m.disc(-5, 3.6, 15.2, 1.1, GREEN, 12);
};

/** A supply node: strapped crates round a lit beacon, somebody else's shipping label on them. */
const node = (m: Model): void => {
  for (const [x, y, w, d, h] of [[-7, -6, 13, 13, 11], [7, -7, 12, 12, 8], [-6, 8, 14, 11, 8], [8, 7, 11, 13, 12]]) {
    m.part();
    m.box(x, y, 0, w, d, h, tint(0.46, HUE.cardboard), { r: 0.6 });
    m.part();
    m.box(x, y, h, w * 0.94, 1.6, 0.5, 0.18);
    m.slab(x, y + d * 0.3, h + 0.1, w * 0.5, 2, 0.92);
  }
  m.part();
  m.cyl(0, 0, 0, 2, 19, 0.2, { seg: 12 });
  m.part();
  m.ball(0, 0, 20, 3, 3, 2.4, AMBER);
};

/** A vending machine the size of a van. The shelves are not snacks. */
const vending = (m: Model): void => {
  m.box(0, -1, 0, 28, 24, 24, tint(0.3, HUE.navy), { r: 1.6 });
  m.part();
  m.box(-4, -1, 24, 18, 19, 1.2, 0.12, { r: 0.6 });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    m.part();
    m.limb([-10 + i * 4, -8 + j * 6.4, 25.8], [-10 + i * 4, -4.4 + j * 6.4, 25.8], 1.1, tint(0.6, HUE.mustard), 0.7);
  }
  m.part();
  m.box(9.6, -4, 24, 6, 10, 1.6, 0.6, { r: 0.6 });
  for (let i = 0; i < 6; i++) m.disc(8.2 + (i % 2) * 2.8, -7 + Math.floor(i / 2) * 2.8, 25.8, 0.8, i === 2 ? RED : GREEN, 10);
  m.part();
  m.box(0, 12.6, 0, 20, 3, 8, 0.08, { r: 0.6 });
};

/** A length of conveyor feeding it, crates on the belt. */
const belt = (m: Model): void => {
  m.box(0, 0, 0, 31, 17, 6, 0.36, { r: 0.8 });
  m.part();
  m.box(0, 0, 6, 31, 12.6, 1, 0.12);
  for (let i = 0; i < 6; i++) m.slab(-13 + i * 5.2, 0, 7.1, 0.8, 12, 0.24);
  m.part();
  m.box(-6, 0, 7, 9, 8.6, 6, tint(0.5, HUE.cardboard), { r: 0.5 });
  m.part();
  m.box(8, 0, 7, 7, 7.6, 5, tint(0.4, HUE.olive), { r: 0.5 });
  m.part();
  m.ball(14, -7.4, 7, 1.3, 1.3, 1.3, AMBER);
};

/** An expo stand: a counter under a lit price board. */
const booth = (m: Model): void => {
  m.box(0, 7, 0, 29, 8, 11, 0.72, { r: 1.2 });
  m.part();
  m.box(0, -8.6, 0, 29, 5, 22, 0.24, { r: 0.8 });
  m.part();
  m.box(0, -8.2, 22, 26, 3.4, 0.8, AMBER, { r: 0.3 });
  m.part();
  for (const [x, t] of [[-9, 0.2], [-1, 0.34], [8, 0.18]] as const) m.limb([x - 3, 7, 12.2], [x + 3, 7, 12.2], 1.4, t, 0.8);
};

/** An X-ray arch that eats what goes in, with a stamp on an arm. */
const scanner = (m: Model): void => {
  m.box(0, 0, 0, 30, 14, 7, 0.32, { r: 1 });
  m.part();
  m.box(0, 0, 7, 30, 10, 0.8, 0.1);
  m.part();
  m.box(0, 0, 7, 14, 22, 15, 0.6, { r: 1.6 });
  m.part();
  m.box(0, 0, 22, 10, 16, 0.8, 0.18, { r: 0.6 });
  m.slab(0, -3.4, 22.9, 7, 5, CYAN);
  m.part();
  m.box(0, 5, 22.8, 6.6, 4.4, 2.4, RED, { r: 0.6 });
};

/** A lectern with a thicket of microphones and a teleprompter. */
const podium = (m: Model): void => {
  m.box(0, 2, 0, 20, 13, 17, tint(0.3, HUE.darkWood), { r: 1.2 });
  m.part();
  m.box(0, 1, 17, 18, 10, 1, tint(0.42, HUE.darkWood), { r: 0.6 });
  m.slab(0, 1.6, 18.1, 10, 6, 0.95);
  for (let i = 0; i < 5; i++) {
    m.part();
    m.limb([-6 + i * 3, -3, 17], [-4 + i * 2, -7.4, 21], 0.5, 0.14);
    m.ball(-4 + i * 2, -7.8, 21.4, 1.3, 1.3, 1.3, i === 2 ? RED : 0.2);
  }
  m.part();
  m.box(0, -13, 0, 16, 2, 14, CYAN, { r: 0.4 });
};

/** A survey post with a flag of tape: whoever knocks it in says the ground round it is theirs. */
const claim = (m: Model): void => {
  m.cyl(0, 0, 0, 5.4, 2, 0.3, { seg: 20 });
  m.part();
  m.cyl(0, 0, 2, 1.6, 18, 0.8, { seg: 12 });
  m.part();
  m.box(6, 0, 15, 11, 1, 5, accent(0xc9762a), { r: 0.2 });
  m.part();
  m.ball(0, 0, 20.4, 2, 2, 1.6, AMBER);
};

/** The machine at the end of it all: a walking podium in armour plate, drawn large. */
const mecha = (m: Model): void => {
  for (const s of [-1, 1]) {
    m.part();
    m.box(1, 11 * s, 0, 17, 6.4, 8, 0.18, { r: 1.6 });
    m.part();
    m.limb([3, 9.4 * s, 17], [13.6, 11 * s, 15], 2.4, 0.4, 1.7);
    m.part();
    m.cyl(12.6, 11 * s, 14, 2.2, 2.4, 0.1, { seg: 14 });
  }
  m.part();
  m.box(-1, 0, 8, 19, 19, 12, tint(0.44, HUE.navy), { r: 3 });
  for (const s of [-1, 1]) {
    m.part();
    m.ball(-1, 9 * s, 17, 5.4, 4, 5, 0.56);
  }
  m.part();
  m.ball(1.4, 0, 20, 5.8, 5.2, 4.6, 0.7);
  m.part();
  m.ball(4.2, 0, 22, 2.8, 3.4, 2.4, CYAN);
  m.part();
  m.box(-8.4, 0, 14, 5, 12, 8, 0.24, { r: 1 });
  for (const y of [-3.6, 0, 3.6]) m.ball(-8.4, y, 22.4, 1.2, 1.2, 0.9, RED);
};

/** What is left of any of them. */
const wreck = (m: Model): void => {
  m.box(0, 0, 0, 26, 25, 5, 0.12, { r: 3 });
  for (const [x, y, w, d, h, a, t] of [[-6, -5, 13, 9, 9, 0.4, 0.2], [7, 4, 11, 12, 7, -0.7, 0.16], [-4, 8, 12, 5, 5, 0.9, 0.28], [7, -8, 8, 6, 5, 0.2, 0.1]]) {
    m.part();
    m.box(x, y, 3, w, d, h, t, { rot: a, r: 0.8 });
  }
  m.part();
  m.prism([[-5, -3], [0, -6], [5, -2], [3, 3], [-2, 5], [-6, 2]], 12.2, 0.4, 0.03);
};

/** A bomb with four rotors. */
const drone = (m: Model): void => {
  for (const [x, y] of [[8, 8], [8, -8], [-8, 8], [-8, -8]]) {
    m.part();
    m.limb([0, 0, 8], [x, y, 8], 1.1, 0.2);
    m.part();
    m.cyl(x, y, 9, 5.4, 0.7, 0.66, { seg: 22 });
    m.part();
    m.cyl(x, y, 9.8, 1.3, 0.8, 0.12, { seg: 10 });
  }
  m.part();
  m.ball(0, 0, 9, 5.6, 4, 4, 0.14);
  m.part();
  m.ball(4, 0, 11.6, 1.7, 1.7, 1.3, RED);
};

/** A sack of presents, one poking out of the top. */
const sack = (m: Model): void => {
  m.ball(0, 1, 6, 11, 10, 8, accent(0x8a2a22));
  m.part();
  m.cyl(0, -1, 11, 5.4, 4, accent(0x8a2a22), { r2: 6.6, seg: 20 });
  m.part();
  m.cyl(0, -1, 11.4, 6, 1.4, RIBBON, { seg: 20 });
  m.part();
  m.box(1, -1.4, 14, 6.4, 6, 4, accent(0x3f7a52), { rot: 0.5 });
  m.part();
  m.box(1, -1.4, 18, 6.6, 1.4, 0.5, RIBBON, { rot: 0.5 });
};

/** One present: a red box with a gold ribbon. */
const present = (m: Model): void => {
  m.box(0, 0, 0, 15, 15, 11, GIFT, { r: 0.6 });
  m.part();
  m.box(0, 0, 11, 15.4, 3, 0.5, RIBBON);
  m.box(0, 0, 11, 3, 15.4, 0.5, RIBBON);
  m.part();
  for (const s of [-1, 1]) m.ball(2.6 * s, 0, 12.6, 2.6, 1.6, 1.4, RIBBON, 0.5 * s);
};

/** A plate of cookies and a glass of milk. */
const cookies = (m: Model): void => {
  m.cyl(-2, 1, 0, 10, 1.4, 0.86, { seg: 30 });
  for (const [x, y] of [[-6, -1], [-1, -3.4], [-4, 4.4], [1.6, 2.6]]) {
    m.part();
    m.cyl(x, y, 1.4, 3.5, 1.4, accent(0xb07a3c), { seg: 16 });
    for (const [a, b] of [[-1.2, -0.6], [1, 0.8], [0.4, -1.4]]) m.disc(x + a, y + b, 2.95, 0.6, 0.12, 8);
  }
  m.part();
  m.cyl(9.4, -7.4, 0, 3.8, 9, 0.7, { seg: 20 });
  m.part();
  m.disc(9.4, -7.4, 9.1, 3, 0.99, 20);
};

/** Something of Rudolph's: a harness bell, and a red light that has not gone out. */
const memory = (m: Model): void => {
  m.cyl(0, 0, 0, 9, 1, tint(0.3, HUE.darkWood), { seg: 26 });
  m.part();
  m.cyl(0, 0, 1, 6.6, 1, 0.14, { seg: 24 });
  m.part();
  m.ball(0, 0, 4.4, 4.2, 4.2, 4, lit(0xff2a20));
  for (const a of [0.4, 2.5, 4.6]) {
    m.part();
    m.ball(Math.cos(a) * 8, Math.sin(a) * 8, 2.4, 1.9, 1.9, 1.9, RIBBON);
  }
};

/** A flatbed with the presents under a tarpaulin, pointing right. */
const truck = (m: Model): void => {
  for (const x of [-9, 8]) for (const s of [-1, 1]) {
    m.part();
    m.box(x, 7.4 * s, 0, 5.4, 2.6, 5, 0.08, { r: 0.9 });
  }
  m.part();
  m.box(-3, 0, 3, 23, 14, 4, 0.3, { r: 0.6 });
  m.part();
  m.box(-4, 0, 7, 19, 13, 8, 0.82, { r: 1.8 });
  m.part();
  for (const x of [-10, -4, 2]) m.box(x, 0, 15, 1, 13.2, 0.4, RIBBON);
  m.part();
  m.box(11, 0, 3, 8, 13, 10, tint(0.6, HUE.sky), { r: 1.6 });
  m.part();
  m.box(12.6, 0, 12.4, 3, 10, 1, 0.12, { r: 0.3 });
};

/** The sleigh, on its side and broken in two, runners up. */
const sleigh = (m: Model): void => {
  m.box(-4, 0, 0, 17, 14, 7, accent(0x7c1a1a), { r: 2.4, rot: 0.16 });
  m.part();
  m.box(-4, 0, 7, 12, 9, 1, 0.1, { r: 1.2, rot: 0.16 });
  m.part();
  m.box(10, -4, 0, 9, 11, 5, accent(0x7c1a1a), { r: 1.8, rot: -0.5 });
  for (const s of [-1, 1]) {
    m.part();
    m.limb([-14, 9 * s, 3], [6, 10 * s, 4], 0.9, RIBBON);
    m.limb([6, 10 * s, 4], [12, 7.4 * s, 9], 0.9, RIBBON);
  }
};

export const SANTA_BUILDS = {
  radar,
  launcher,
  core,
  emitter,
  spotter,
  uplink,
  sprayer,
  projector,
  node,
  vending,
  belt,
  booth,
  scanner,
  podium,
  claim,
  mecha,
  wreck,
  drone,
  sack,
  present,
  cookies,
  memory,
  truck,
  sleigh,
} satisfies Record<string, (m: Model) => void>;
