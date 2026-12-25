// The action: a pistol's slide and frame, a receiver in two halves, or a revolver's frame and
// hammer, each in the eight kinds of action. Rendering only.
import type { GunFrame } from './frame';
import { BLACK, BRIGHT, DARK, GunPen, STEEL, WRAP, finish, furniture, grey, paint, strut } from './pen';
import type { Piece } from './piece';

const HI = finish(1.12, false, 0.7);
const UP = finish(1);
const LOW = finish(0.92, true);
const WHITE = grey(0.8, 0.2);
const RED = paint(0xc8322c, 0.3);

/** Trigger and guard, the guard's top at height y from x0 to x1. */
function trigger(p: GunPen, x0: number, x1: number, y: number, w = 0.4): void {
  const outer: [number, number][] = [[x0 - 0.1, y + 0.12], [x1 + 0.12, y + 0.12], [x1 + 0.08, y - 0.5], [x1 - 0.18, y - 0.92], [x0 + 0.42, y - 1.0], [x0 + 0.06, y - 0.72]];
  const inner: [number, number][] = [[x0 + 0.06, y - 0.02], [x1 - 0.04, y - 0.02], [x1 - 0.08, y - 0.46], [x1 - 0.28, y - 0.78], [x0 + 0.46, y - 0.86], [x0 + 0.18, y - 0.64]];
  p.part().side(outer, w, LOW, { holes: [inner], b: 0.04, round: true });
  const tx = x0 + (x1 - x0) * 0.42;
  p.part().side([[tx, y + 0.02], [tx + 0.26, y + 0.02], [tx + 0.2, y - 0.3], [tx + 0.3, y - 0.66], [tx + 0.2, y - 0.68], [tx + 0.03, y - 0.34]], 0.2, BRIGHT, { b: 0.03, round: true });
}

/** Marks that tell the actions apart on a flat side: selector, pips, vents. z is the side's distance out. */
function marks(p: GunPen, act: string, x: number, y: number, z: number): void {
  p.part();
  const lever = (lx: number, ly: number, a: number) => {
    p.pin(lx, ly, 0.13, z + 0.06, STEEL);
    const c = Math.cos(a);
    const s = Math.sin(a);
    p.side([[lx - s * 0.06, ly + c * 0.06], [lx + s * 0.06, ly - c * 0.06], [lx + c * 0.46 + s * 0.04, ly + s * 0.46 - c * 0.04], [lx + c * 0.46 - s * 0.04, ly + s * 0.46 + c * 0.04]], z * 2 + 0.18, STEEL, { b: 0.02 });
  };
  const pips = (n: number, surf = WHITE) => {
    for (let i = 0; i < n; i++) p.pin(x + 0.52 + i * 0.16, y + 0.16, 0.045, z + 0.015, i === n - 1 && n > 1 ? RED : surf, { n: 8 });
  };
  if (act === 'act_semi') {
    lever(x, y, 0.1);
    pips(1);
  } else if (act === 'act_burst') {
    lever(x, y, 0.75);
    pips(3, WHITE);
  } else if (act === 'act_auto') {
    lever(x, y, 1.3);
    pips(2);
  } else if (act === 'act_rapid') {
    lever(x, y, 1.57);
    pips(4);
  } else if (act === 'act_select') {
    p.pin(x, y, 0.24, z + 0.03, DARK, { n: 16 });
    lever(x, y, 0.75);
    lever(x, y, -2.39);
    pips(2);
  } else if (act === 'act_heavy') {
    lever(x, y, 0.1);
    p.pin(x + 0.75, y, 0.12, z + 0.05, BRIGHT, { n: 6 });
  } else p.pin(x, y, 0.09, z + 0.05, STEEL); // bolt and pump: a cross-bolt safety
}

/** A bolt handle out of the right side, bent down to a ball. */
function boltHandle(p: GunPen, x: number, y: number, z: number): void {
  if (GunPen.small) {
    // Stouter in the game: it is how you tell a bolt action from above.
    p.keep().rod([x, y, z - 0.2], [x - 0.35, y - 0.45, z + 1.05], strut(0.1), BRIGHT);
    p.keep().ball(x - 0.4, y - 0.55, z + 1.2, 0.3, DARK);
    return;
  }
  p.part().rod([x, y, z - 0.2], [x - 0.1, y - 0.1, z + 0.55], 0.1, BRIGHT);
  p.rod([x - 0.1, y - 0.1, z + 0.52], [x - 0.35, y - 0.5, z + 1.1], 0.085, BRIGHT);
  p.part().ball(x - 0.4, y - 0.58, z + 1.2, 0.22, DARK);
}

// ---------------------------------------------------------------- receiver

function upper(p: GunPen, f: GunFrame, act: string): void {
  const { top, half: h } = f.s;
  const len = f.r1 - f.r0;
  const end = len + 0.14;
  const heavy = act === 'act_heavy';
  if (act === 'act_bolt') {
    // A turned receiver: a plain tube with a flat for the rail.
    p.bar(ring(h * 1.02, 16, -0.05, top), 0, end, UP);
    p.part().rodX(-0.42, 0, h * 0.8, HI, { y: 0.1 }); // bolt shroud
    p.rodX(-0.56, -0.42, h * 0.32, BRIGHT, { y: 0.1 });
  } else {
    const shoulder = act === 'act_pump' ? 0.42 : heavy ? 0.8 : 0.6;
    p.bar([[-h, -0.05], [h, -0.05], [h, top * shoulder], [h * 0.6, top], [-h * 0.6, top], [-h, top * shoulder]], 0, end, UP, { b: heavy ? 0.09 : 0.05 });
  }
  if (heavy) {
    // Slab sides with machined pockets, held by hex bolts.
    p.part().side([[0.25, 0.02], [len - 0.1, 0.02], [len - 0.1, top * 0.62], [0.55, top * 0.62], [0.25, top * 0.4]], h * 2 + 0.16, HI, { b: 0.05 });
    for (const x of [0.5, len - 0.3]) p.pin(x, 0.16, 0.09, h + 0.13, BRIGHT, { n: 6 });
  }
  const z = heavy ? h + 0.08 : h;
  // Ejection port: the bolt shows in it, the dust cover hangs open under it.
  const big = act === 'act_auto' || act === 'act_rapid' ? 0.35 : 0;
  const e0 = Math.max(0.5, len - 2.45 - big);
  const e1 = len - 0.55;
  const ey = top * 0.52;
  p.part().box(e0, e1, 0.06, ey, 0.05, BLACK, { z, b: 0.01 });
  p.part().box(e0 + 0.14, e1 - 0.35, 0.12, ey - 0.06, 0.06, BRIGHT, { z: z + 0.005, b: 0.01 });
  if (act !== 'act_bolt' && act !== 'act_pump') {
    p.part().side([[e0, 0.03], [e1, 0.03], [e1 - 0.05, -0.2], [e0 + 0.05, -0.2]], 0.05, finish(0.8), { z: z + 0.07, b: 0.015 });
    p.part().side([[e0 - 0.36, 0.05], [e0 - 0.04, 0.05], [e0 - 0.04, ey], [e0 - 0.14, ey]], 0.22, UP, { z: z + 0.06, b: 0.04 }); // brass deflector
    p.part().rod([e0 - 0.42, top * 0.42, z - 0.12], [e0 - 0.62, top * 0.46, z + 0.24], 0.13, STEEL); // forward assist
  }
  // How it is cocked.
  p.part();
  if (act === 'act_bolt') boltHandle(p, 0.35, 0.2, h);
  else if (act === 'act_auto' || act === 'act_heavy') {
    p.box(e0 + 0.2, e1 - 0.1, ey + 0.05, ey + 0.13, 0.04, BLACK, { z: z + 0.01, b: 0 });
    p.part().rod([e1 - 0.3, ey + 0.09, z - 0.1], [e1 - 0.3, ey + 0.09, z + (heavy ? 0.8 : 0.55)], heavy ? 0.14 : 0.1, BRIGHT);
    if (heavy) p.ball(e1 - 0.3, ey + 0.09, z + 0.85, 0.19, DARK);
  } else if (act !== 'act_pump') {
    p.box(-0.3, 0.3, top - 0.25, top - 0.06, h * 2 + 0.34, DARK, { b: 0.04 }); // charging handle
    if (act === 'act_rapid') p.wire([[-0.3, top - 0.15, 0.3], [-0.75, top - 0.15, 0.28], [-0.75, top - 0.15, -0.28], [-0.3, top - 0.15, -0.3]], 0.055, STEEL);
  }
  // Cooling cuts.
  p.part();
  if (act === 'act_auto') p.cuts(0.35, 0.24, 3, top * 0.12, top * 0.5, z, 0.1, { lean: 0.08 });
  if (act === 'act_rapid') {
    p.cuts(0.2, 0.2, Math.max(2, Math.floor((e0 - 0.75) / 0.2)), 0.1, top * 0.52, z, 0.1);
    for (let i = 0; i < 6; i++) p.part().box(0.3 + (i * (len - 0.5)) / 6, 0.3 + (i * (len - 0.5)) / 6 + 0.1, top * 0.5, top * 0.92, h * 2 + 0.12, HI, { b: 0.02 });
  }
  if (act === 'act_select') p.side([[len - 0.42, 0.1], [len - 0.12, 0.1], [len - 0.02, ey], [len - 0.32, ey]], z * 2 + 0.03, HI, { b: 0.01 });
  if (act === 'act_burst') for (let i = 0; i < 3; i++) p.pin(0.35 + i * 0.22, top * 0.3, 0.07, z + 0.03, STEEL);
  if (f.layout !== 'top') p.part().teeth(0.08, end - 0.04, top - 0.01, 0.8, finish(0.82));
  p.part().rodX(end - 0.02, end + 0.16, h * 0.94, STEEL); // barrel collar
}

function lower(p: GunPen, f: GunFrame, act: string): void {
  const { bot, half: h, magDeep, barrel } = f.s;
  const len = f.r1 - f.r0;
  const w = h * 2 - 0.06;
  const g0 = f.grip.x - f.r0;
  const t0 = g0 + 1.32;
  const t1 = t0 + 1.62;
  p.part();
  if (f.layout === 'front') {
    const m1 = len - 0.12;
    const m0 = len - 0.48 - magDeep;
    p.side([[-0.04, -0.06], [len, -0.06], [len, bot * 0.7], [m1, bot - 0.5], [m0, bot - 0.42], [m0 - 0.12, bot], [0.1, bot], [-0.1, bot * 0.55]], w, LOW, { b: 0.07 });
    p.part().side([[m0 + 0.1, bot - 0.44], [m1 + 0.05, bot - 0.53], [m1 + 0.05, bot - 0.38], [m0 + 0.1, bot - 0.28]], w + 0.12, finish(1.05, true), { b: 0.03 }); // magazine well lip
    p.part().side([[m0 + 0.35, bot * 0.25], [m1 - 0.35, bot * 0.25], [m1 - 0.35, bot - 0.2], [m0 + 0.35, bot - 0.14]], w + 0.05, finish(0.82, true), { b: 0.02 });
    p.part().pin(m0 - 0.05, bot * 0.45, 0.11, h + 0.05, STEEL); // magazine catch
  } else if (f.layout === 'bullpup') {
    // The magazine well is behind the grip; the body runs forward under the barrel to carry it.
    const m0 = f.mag.x - f.r0 - magDeep / 2 - 0.15;
    const nose = g0 + 3.1;
    p.side([[0, -0.06], [len, -0.06], [len + 0.1, -barrel - 0.04], [nose, -barrel - 0.04], [nose + 0.15, bot * 0.75], [nose - 0.3, bot], [m0 + magDeep + 0.35, bot], [m0 + magDeep + 0.25, bot - 0.34], [m0, bot - 0.34], [m0 - 0.12, bot], [0, bot]], w, LOW, { b: 0.07 });
    p.part().side([[m0 - 0.02, bot - 0.36], [m0 + magDeep + 0.28, bot - 0.36], [m0 + magDeep + 0.28, bot - 0.2], [m0 - 0.02, bot - 0.2]], w + 0.12, finish(1.05, true), { b: 0.03 });
    p.part().rodX(m0 + magDeep + 0.5, nose - 0.4, 0.05, STEEL, { y: bot * 0.55, z: h }); // the long trigger bar
  } else {
    const nose = Math.max(len, t1 + 0.35);
    p.side([[-0.04, -0.06], [len, -0.06], [len + 0.05, -barrel - 0.04], [nose, -barrel - 0.04], [nose, bot * 0.8], [nose - 0.25, bot], [0.1, bot], [-0.1, bot * 0.55]], w, LOW, { b: 0.07 });
  }
  trigger(p, t0, t1, bot);
  marks(p, act, g0 + 0.62, bot * 0.42, h);
  p.part().pin(g0 + 1.7, bot * 0.42, 0.07, h + 0.01, BRIGHT);
  p.pin(len - 0.22, bot * 0.3, 0.09, h + 0.02, BRIGHT);
  if (act === 'act_heavy') p.part().box(-0.02, 0.32, bot * 0.85, -0.12, w + 0.16, HI, { b: 0.05 });
}

/** Hoops over a magazine lying on top, with the sight rail along them. */
function bridge(p: GunPen, f: GunFrame): void {
  const { top, half: h } = f.s;
  const y1 = f.railY - 0.17;
  const w = f.style === 'revolver' ? 0.26 : 0.34;
  for (const x of [0.2, 2.5]) p.bar([[-h - 0.14, top * 0.5], [h + 0.14, top * 0.5], [h + 0.14, y1 - 0.14], [h - 0.1, y1 + 0.02], [-h + 0.1, y1 + 0.02], [-h - 0.14, y1 - 0.14]], x, x + w, UP, { holes: [[[-h - 0.02, top * 0.5 + 0.02], [h + 0.02, top * 0.5 + 0.02], [h + 0.02, y1 - 0.12], [-h - 0.02, y1 - 0.12]]], b: 0.02 });
  p.part().teeth(-0.2, 3.3, y1, 0.8, finish(0.82));
}

// ---------------------------------------------------------------- pistol slide and frame

function slide(p: GunPen, f: GunFrame, act: string): void {
  const x1 = f.muzzleX + 0.04;
  const c1 = f.r1;
  const heavy = act === 'act_heavy';
  if (act === 'act_bolt') {
    // Locked shut and worked by hand: a round tube.
    p.bar(ring(0.52, 16, -0.36, 0.56), -0.1, x1, UP);
    p.part().rodX(-0.36, -0.1, 0.42, HI);
  } else if (heavy) p.bar([[-0.52, -0.34], [0.52, -0.34], [0.52, 0.1], [0.3, 0.56], [-0.3, 0.56], [-0.52, 0.1]], -0.14, x1, UP, { b: 0.07 });
  else p.bar([[-0.49, -0.34], [0.49, -0.34], [0.49, 0.34], [0.36, 0.56], [-0.36, 0.56], [-0.49, 0.34]], -0.14, x1, UP, { b: 0.05 });
  const z = heavy ? 0.52 : act === 'act_bolt' ? 0.46 : 0.49;
  // Serrations to pull it by, behind the port (and ahead of it on some).
  p.part();
  if (act === 'act_burst') p.cuts(0.05, 0.26, 4, -0.28, 0.32, z, 0.13, { lean: 0.1 });
  else if (act === 'act_heavy') p.cuts(0.05, 0.24, 5, -0.28, 0.08, z, 0.1);
  else if (act !== 'act_bolt') p.cuts(0.04, 0.15, 8, -0.28, 0.32, z, 0.07, { lean: 0.06 });
  if ((act === 'act_select' || act === 'act_auto') && f.L >= 3.5) p.cuts(x1 - 1.35, 0.15, 5, -0.28, 0.32, z, 0.07, { lean: 0.06 });
  // Windows cut to lighten it.
  if (act === 'act_rapid') for (let i = 0; i < Math.max(2, Math.floor((x1 - c1 - 0.5) / 0.75)); i++) {
    const x = c1 + 0.4 + i * 0.75;
    p.part().side([[x, -0.16], [x + 0.42, -0.16], [x + 0.54, 0.3], [x + 0.12, 0.3]], z * 2 + 0.03, BLACK, { b: 0 });
    p.part().side([[x + 0.06, -0.08], [x + 0.4, -0.08], [x + 0.46, 0.16], [x + 0.12, 0.16]], z * 2 + 0.05, STEEL, { b: 0 }); // the barrel behind
  }
  // Ports in the top, to push the muzzle down.
  if (act === 'act_auto') for (let i = 0; i < 3; i++) p.part().box(x1 - 0.95 + i * 0.24, x1 - 0.83 + i * 0.24, 0.4, 0.575, 0.5, BLACK, { b: 0 });
  // Ejection port, the chamber showing in it, and the extractor behind.
  p.part().box(c1 - 0.98, c1 + 0.12, 0.16, 0.572, 0.62, BLACK, { z: z - 0.3, b: 0.01 });
  p.part().box(c1 - 0.9, c1 + 0.04, 0.22, 0.585, 0.6, GunPen.small ? STEEL : BRIGHT, { z: z - 0.28, b: 0.02 });
  p.part().box(c1 - 1.6, c1 - 1.02, 0.2, 0.3, 0.05, STEEL, { z, b: 0.01 });
  if (act === 'act_bolt') boltHandle(p, 0.5, 0.16, 0.42);
  if (act === 'act_select' || act === 'act_auto' || act === 'act_burst') {
    // The switch on the back plate.
    p.part().box(-0.34, -0.12, -0.18, 0.34, 0.5, STEEL, { b: 0.03 });
    p.part().pin(-0.24, act === 'act_auto' ? 0.24 : 0.08, 0.1, 0.42, act === 'act_select' ? RED : DARK);
  }
  // The front: a dark face round the muzzle and the spring guide.
  p.part().tube([[x1 - 0.01, 0.31], [x1 + 0.012, 0.31], [x1 + 0.012, 0]], BLACK);
  if (heavy) p.part().box(c1 + 0.3, x1 - 0.25, 0.5, 0.62, 0.34, HI, { b: 0.03 }); // a rib along the top
}

function pistolFrame(p: GunPen, f: GunFrame, act: string): void {
  const g = f.grip.x;
  const nose = Math.max(f.r1 + 1.1, f.muzzleX - 0.32);
  p.side([[-0.42, -0.5], [-0.12, -0.35], [nose, -0.35], [nose, -0.8], [nose - 0.12, -0.92], [g + 1.62, -0.92], [g + 1.5, -1.3], [g - 0.02, -1.3], [g - 0.12, -0.86], [-0.46, -0.66]], 0.94, LOW, { b: 0.06 });
  if (nose - f.r1 > 1.9) p.part().teeth(f.r1 + 0.75, nose - 0.1, -0.9, 0.72, finish(0.85, true), { down: true, h: 0.12 });
  trigger(p, g + 1.5, g + 3.1, -0.9);
  marks(p, act, g + 0.35, -0.62, 0.47);
  p.part().box(g + 1.35, g + 2.2, -0.5, -0.4, 1.02, STEEL, { b: 0.03 }); // slide stop
  p.part().pin(f.r1 + 0.05, -0.62, 0.1, 0.5, STEEL); // takedown lever
  p.box(f.r1 + 0.05, f.r1 + 0.45, -0.67, -0.57, 1.02, STEEL, { b: 0.02 });
  p.part().pin(g + 1.05, -1.08, 0.12, 0.5, DARK); // magazine catch
}

// ---------------------------------------------------------------- revolver

function revolverFrame(p: GunPen, f: GunFrame, act: string): void {
  const { cylinder: c, cylinderLong, half: h } = f.s;
  const len = f.r1 - f.r0;
  const cy = f.cylinderY;
  const x0 = f.mag.x - f.r0 - cylinderLong / 2 - 0.08;
  const x1 = x0 + cylinderLong + 0.16;
  const yTop = Math.max(f.s.top * 0.86, cy + c + 0.24);
  const yBot = Math.min(f.s.bot, cy - c - 0.26);
  const w = h * 1.7;
  const g0 = f.grip.x - f.r0;
  const bull = f.layout === 'bullpup';
  const nose = bull ? g0 + 3.1 : len + 0.12;
  const t0 = g0 + 1.32;
  // Rising to the top strap over the cylinder, dropping under it.
  const pts: [number, number][] = [[-0.12, f.s.bot], [-0.18, 0.05], [0.25, f.s.top * 0.62], [Math.max(0.5, x0 - 0.75), yTop], [len + 0.12, yTop], [len + 0.12, bull ? -f.s.barrel - 0.05 : yBot + 0.4]];
  if (bull) pts.push([nose, -f.s.barrel - 0.05], [nose, f.s.bot * 0.8], [nose - 0.2, f.s.bot], [len + 0.3, f.s.bot], [len - 0.05, yBot], [x0 - 0.15, yBot], [x0 - 0.5, f.s.bot]);
  else pts.push([len - 0.1, yBot], [x0 - 0.1, yBot], [Math.max(g0 + 1.7, x0 - 0.9), f.s.bot]);
  p.side(pts, w, UP, { b: 0.07, holes: [[[x0, cy - c - 0.05], [x1, cy - c - 0.05], [x1, cy + c + 0.05], [x0, cy + c + 0.05]]] });
  p.part().side([[x0 - 0.14, cy + c * 0.75], [x0 + 0.02, cy + c * 0.75], [x0 + 0.02, cy - c * 0.75], [x0 - 0.14, cy - c * 0.75]], c * 1.9, finish(0.85), { b: 0.05, round: true }); // recoil shield
  trigger(p, bull ? t0 : Math.min(t0, x0 - 1.2), bull ? t0 + 1.62 : Math.min(t0, x0 - 1.2) + 1.62, f.s.bot);
  marks(p, act, g0 + 0.7, f.s.bot * 0.3, w / 2);
  for (const [x, y] of [[0.2, 0.05], [x0 - 0.45, yTop - 0.3], [len - 0.12, yBot + 0.2]] as const) p.part().pin(x, y, 0.075, w / 2 + 0.02, BRIGHT);
  p.part().box(x0 - 0.62, x0 - 0.2, cy + 0.25, cy + 0.55, w + 0.12, STEEL, { b: 0.04 }); // cylinder latch
  if (act === 'act_bolt') boltHandle(p, 0.5, 0.1, w / 2);
  if (act === 'act_heavy') p.part().box(x0 - 0.5, len + 0.1, yTop - 0.06, yTop + 0.05, w * 0.7, HI, { b: 0.03 });
  if (act === 'act_auto' || act === 'act_rapid' || act === 'act_select') p.part().cuts(x0 - 0.2, 0.3, Math.floor((len - x0) / 0.3), yTop - 0.18, yTop - 0.05, w / 2, act === 'act_rapid' ? 0.18 : 0.08);
  if (f.layout !== 'top') p.part().teeth(Math.max(0.55, x0 - 0.7), len + 0.08, yTop - 0.02, 0.66, finish(0.82), { h: f.railY - yTop + 0.02 });
}

function hammer(p: GunPen): void {
  p.side([[-0.22, -0.55], [0.2, -0.6], [0.26, -0.05], [0.1, 0.34], [-0.42, 0.52], [-0.46, 0.4], [-0.1, 0.16], [-0.16, -0.1]], 0.3, BRIGHT, { b: 0.05, round: true });
  p.part().cuts(-0.4, 0.08, 3, 0.42, 0.5, 0.15, 0.03);
  p.part().pin(0.02, -0.4, 0.1, 0.2, DARK);
}

/** A pump-action's forend on the tube under the barrel, with the bars that work the bolt. */
function pump(p: GunPen, f: GunFrame): void {
  const d = f.pump!;
  const L = d.x1 - d.x0;
  p.rodX(-(d.x0 - f.r1), Math.min(L + 0.6, f.muzzleX - d.x0 - 0.1), d.r * 0.58, STEEL);
  p.part().rodX(Math.min(L + 0.45, f.muzzleX - d.x0 - 0.25), Math.min(L + 0.7, f.muzzleX - d.x0), d.r * 0.7, finish(1.1));
  p.part().tube([[0, d.r * 0.6], [0, d.r * 0.88], [0.12, d.r], [L - 0.12, d.r], [L, d.r * 0.88], [L, d.r * 0.6]], furniture(1, 0.2, WRAP.handguard), { n: 10, flat: true, phase: Math.PI / 10 });
  p.part();
  for (let x = 0.3; x < L - 0.3; x += 0.32) p.tube([[x, d.r], [x, d.r + 0.05], [x + 0.14, d.r + 0.05], [x + 0.14, d.r]], furniture(0.8), { n: 10, flat: true, phase: Math.PI / 10 });
  for (const z of [-1, 1]) p.part().box(-(d.x0 - f.r1) - 0.3, 0.1, 0.05, 0.17, 0.06, BRIGHT, { z: z * d.r * 0.66, b: 0.01 });
}

/** A rough circle (z, y) cut off flat at y0 and y1. */
function ring(r: number, n: number, y0: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    pts.push([Math.sin(a) * r, Math.max(y0, Math.min(y1, Math.cos(a) * r + (y1 > r ? y1 - r : 0)))]);
  }
  return pts;
}

export function actionPieces(act: string, f: GunFrame): Piece[] {
  const base = { slot: 'action' as const, part: act };
  const at = [f.r0, 0, 0] as const;
  const key = `${act}/${f.size}/${f.layout}/${(f.r1 - f.r0).toFixed(1)}`;
  const out: Piece[] = [];
  if (f.style === 'slide') {
    out.push(
      { ...base, id: 'action.slide', key: `slide/${act}/${f.L}`, draw: (p) => slide(p, f, act), at, via: [-1.1, 0.12, 0], out: [-0.2, 1.45, 0], order: 0.55, main: true },
      { ...base, id: 'action.frame', key: `frame/${act}/${f.L}`, draw: (p) => pistolFrame(p, f, act), at, via: [0, -0.3, 0], out: [0, -0.95, 0], order: 0.75 },
    );
  } else if (f.style === 'revolver') {
    out.push(
      { ...base, id: 'action.frame', key: `revolver/${key}`, draw: (p) => revolverFrame(p, f, act), at, via: [0, 0, 0], out: [0, 0, 0], order: 0.9, main: true },
      { ...base, id: 'action.hammer', key: 'hammer', draw: hammer, at: [f.r0 - 0.02, 0.35, 0], via: [-0.4, 0.6, 0], out: [-2.2, 1.2, 0], rest: [0, 0, 0.35], order: 0.5 },
    );
  } else {
    out.push(
      { ...base, id: 'action.upper', key: `upper/${key}`, draw: (p) => upper(p, f, act), at, via: [0, 0.7, 0], out: [0, 1.95, 0], order: 0.6, main: true },
      { ...base, id: 'action.lower', key: `lower/${key}/${(f.grip.x - f.r0).toFixed(2)}`, draw: (p) => lower(p, f, act), at, via: [0, -0.4, 0], out: [0, -1.25, 0], order: 0.72 },
    );
  }
  if (f.layout === 'top') out.push({ ...base, id: 'action.bridge', key: `bridge/${f.size}/${f.style}/${f.railY.toFixed(2)}`, draw: (p) => bridge(p, f), at, via: [0, 0.8, 0], out: [-1.2, 4.4, 0], order: 0.25 });
  if (f.pump) {
    const d = f.pump;
    out.push({ ...base, id: 'action.pump', key: `pump/${f.size}/${f.style}/${(d.x1 - d.x0).toFixed(2)}/${(f.muzzleX - d.x1).toFixed(2)}`, draw: (p) => pump(p, f), at: [d.x0, d.y, 0], via: [1.4, 0, 0], out: f.style === 'slide' ? [5, -1.2, 0] : [7.2, -2, 0], order: 0.35 });
  }
  return out;
}
