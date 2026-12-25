// What you hold the gun by, and what feeds it: stocks, grips and magazines. Rendering only.
import { GRIP_RAKE, type GunFrame } from './frame';
import { BLACK, BRASS, BRIGHT, COPPER, DARK, GunPen, RUBBER, STEEL, WRAP, finish, furniture, grey, plate, strut, type Surf } from './pen';
import type { Piece } from './piece';

type P2 = [number, number];

const FUR = furniture(1);
const FUR_HI = furniture(1.14);

// ---------------------------------------------------------------- stock

/** A stock, its butt at x 0 and its front at x1. */
function stock(p: GunPen, id: string, x1: number): void {
  const y = 0.12; // the tube it sits on
  const tube = (r = 0.42, from = 0.5) => p.part().rodX(from, x1 + 0.05, r, DARK, { y });
  const collar = () => p.part().tube([[x1 - 0.32, 0.43], [x1 - 0.32, 0.56], [x1, 0.56], [x1, 0.43]], STEEL, { y, n: 14, flat: true });
  switch (id) {
    case 'stk_brace': {
      // A cuff for the forearm: two fins with a strap round them.
      tube(0.4, 0.3);
      for (const z of [-1, 1]) p.part().side([[0, 0.42], [0.35, 0.62], [2.6, 0.62], [2.9, 0.3], [2.75, -0.5], [2.1, -1.55], [0.35, -1.75], [0, -1.4]], 0.24, FUR, { z: z * 0.46, b: 0.09, round: true });
      p.part().box(0.6, 2.4, 0.42, 0.7, 0.75, FUR_HI, { b: 0.06 });
      p.part().bar([[-0.64, -1.3], [0.64, -1.3], [0.64, -0.3], [-0.64, -0.3]], 0.85, 1.55, RUBBER, { holes: [[[-0.59, -1.24], [0.59, -1.24], [0.59, -0.36], [-0.59, -0.36]]], b: 0.02 });
      p.part().box(1.0, 1.4, -0.95, -0.65, 0.08, STEEL, { z: 0.66, b: 0.02 });
      collar();
      break;
    }
    case 'stk_skeleton': {
      // Bent rod and a thin plate: almost nothing.
      const s = strut(0.13);
      p.part().rod([x1, 0.42, 0], [0.3, 0.5, 0], s, STEEL);
      p.rod([x1, -0.35, 0], [2.6, -0.5, 0], s, STEEL);
      p.rod([2.6, -0.5, 0], [0.35, -1.7, 0], s, STEEL);
      p.rod([3.4, -0.45, 0], [2.6, 0.44, 0], s * 0.8, STEEL);
      p.ball(2.6, -0.5, 0, s, STEEL);
      p.part().side([[0, 0.72], [0.26, 0.72], [0.3, -0.4], [0.42, -1.95], [0.14, -1.98], [-0.02, -0.6]], 0.9, FUR, { b: 0.08, round: true });
      p.part();
      for (let i = 0; i < 6; i++) p.box(-0.05, 0.02, 0.42 - i * 0.4, 0.56 - i * 0.4, 0.8, RUBBER, { b: 0.02 });
      p.part().box(x1 - 0.4, x1, -0.55, 0.6, 0.75, DARK, { b: 0.05 });
      break;
    }
    case 'stk_folding': {
      // Two struts to a butt plate, on a hinge with a big pin.
      p.part().box(x1 - 0.75, x1, -0.7, 0.72, 0.9, STEEL, { b: 0.07 });
      p.part().rod([x1 - 0.72, -0.82, 0.32], [x1 - 0.72, 0.84, 0.32], 0.2, BRIGHT);
      p.part().pin(x1 - 0.35, -0.05, 0.16, 0.52, DARK);
      for (const yy of [0.46, -0.52]) p.part().side([[0.25, yy - 0.12 - (yy < 0 ? 0.3 : 0)], [x1 - 0.72, yy - 0.12], [x1 - 0.72, yy + 0.14], [0.25, yy + 0.14 - (yy < 0 ? 0.3 : 0)]], 2 * strut(0.17), finish(0.95), { b: 0.05 });
      p.part().side([[2.1, 0.5], [3.2, 0.5], [3.1, 0.75], [1.2, 0.75], [1.1, 0.5]], 0.62, FUR, { b: 0.08, round: true }); // cheek pad
      p.part().side([[0, 0.85], [0.32, 0.85], [0.36, -0.3], [0.5, -1.5], [0.18, -1.62], [0, -0.5]], 1.05, FUR, { b: 0.1, round: true });
      p.part().side([[-0.16, 0.8], [0, 0.82], [0, -0.5], [0.18, -1.58], [0.02, -1.56], [-0.16, -0.45]], 0.92, RUBBER, { b: 0.06 });
      break;
    }
    case 'stk_padded': {
      // Rides on its tube against a spring you can see, with a deep rubber pad.
      tube(0.38, 1.4);
      p.part().spring(3.9, x1 - 0.35, 0.5, 0.055, 6, grey(0.62, 1), { y });
      p.part().side([[0.55, 0.78], [3.7, 0.72], [3.9, 0.5], [3.9, -0.28], [3.4, -0.45], [1.9, -0.7], [1.2, -1.95], [0.55, -2.0]], 1.15, FUR, { b: 0.13, round: true, holes: [[[1.0, -0.55], [1.55, -0.6], [1.15, -1.5], [0.95, -1.5]]] });
      p.part().side([[0.9, 0.7], [3.2, 0.66], [3.0, 1.0], [1.2, 1.04]], 0.95, FUR_HI, { b: 0.12, round: true });
      p.part().side([[-0.1, 0.8], [0.56, 0.84], [0.56, -2.02], [0.0, -1.96], [-0.18, -1.2]], 1.3, RUBBER, { b: 0.16, round: true });
      p.part();
      for (let i = 0; i < 6; i++) p.pin(0.26, 0.4 - i * 0.4, 0.11, 0.66, BLACK, { n: 10 });
      collar();
      break;
    }
    case 'stk_precision': {
      // A chassis: cheek piece and butt pad on posts with thumb wheels, a hook to pull it in by.
      p.part().side([[1.3, 0.3], [x1, 0.62], [x1, -0.62], [6.2, -0.7], [4.6, -0.62], [3.6, -1.0], [2.9, -1.9], [1.3, -1.9]], 0.8, FUR, { b: 0.1, holes: [[[2.0, -0.3], [4.3, -0.18], [3.2, -0.72], [2.6, -1.5], [2.0, -1.5]]] });
      p.part().side([[2.2, 0.85], [6.6, 0.85], [6.4, 1.2], [2.5, 1.2]], 0.86, FUR_HI, { b: 0.13, round: true });
      for (const x of [3.1, 5.6]) p.part().rod([x, 0.3, 0], [x, 0.95, 0], 0.12, BRIGHT);
      p.part().pin(4.35, 0.42, 0.24, 0.52, STEEL, { n: 14 });
      for (const yy of [0, -1.4]) p.part().rodX(0.4, 1.5, strut(0.13), BRIGHT, { y: yy });
      p.part().pin(1.75, -0.95, 0.24, 0.52, STEEL, { n: 14 });
      p.part().side([[0.15, 0.75], [0.6, 0.75], [0.6, -2.2], [0.25, -2.3], [0.0, -1.0]], 1.05, FUR, { b: 0.08, round: true });
      p.part().side([[-0.22, 0.7], [0.16, 0.74], [0.02, -1.0], [0.26, -2.26], [-0.02, -2.2], [-0.26, -1.0]], 1.0, RUBBER, { b: 0.1, round: true });
      p.part().teeth(2.6, 4.3, -1.86, 0.6, DARK, { down: true });
      break;
    }
    default:
      // The plain one: solid, with a sling slot and a steel toe.
      tube(0.4, 4);
      p.part().side([[0.2, 0.74], [3.8, 0.66], [x1 - 0.35, 0.56], [x1 - 0.35, -0.5], [4.4, -0.62], [0.2, -2.05]], 1.12, FUR, { b: 0.15, round: true });
      p.part().side([[-0.02, 0.76], [0.22, 0.78], [0.22, -2.08], [-0.02, -2.04]], 1.06, DARK, { b: 0.05 });
      p.part();
      for (let i = 0; i < 7; i++) p.box(-0.05, 0, 0.55 - i * 0.38, 0.66 - i * 0.38, 0.9, BLACK, { b: 0.01 });
      p.part().side([[1.0, -0.95], [1.9, -0.7], [1.9, -0.52], [1.0, -0.76]], 1.16, BLACK, { b: 0.03 }); // sling slot
      p.part().pin(3.0, 0.1, 0.1, 0.57, STEEL);
      collar();
  }
}

/** Bullpup: the receiver sits in the stock, so all there is of it is the butt and a rest for the cheek. */
function bullpupStock(p: GunPen, id: string, f: GunFrame): void {
  const { top, bot, half: h } = f.s;
  const x1 = f.r0 + 0.05;
  const back = Math.min(0, x1 - 0.7);
  const wide = h * 2 + 0.24;
  const pad = id === 'stk_padded' ? 0.5 : id === 'stk_precision' ? 0.36 : 0.2;
  const low = bot - (id === 'stk_brace' ? 0.35 : id === 'stk_precision' ? 1.0 : 0.62);
  const open = id === 'stk_skeleton' || id === 'stk_folding';
  p.side([[back + pad, top + 0.02], [x1, top - 0.02], [x1 + 0.5, top * 0.4], [x1 + 0.5, bot * 0.7], [x1, bot - 0.1], [back + pad, low]], open ? 0.5 : wide, FUR, { b: 0.1, round: true });
  p.part().side([[back, top], [back + pad, top + 0.04], [back + pad, low - 0.02], [back, low + 0.05]], open ? wide * 0.8 : wide * 0.95, id === 'stk_fixed' || open ? DARK : RUBBER, { b: 0.07 });
  p.part();
  if (id === 'stk_padded') for (let i = 0; i < 4; i++) p.pin(back + 0.24, top - 0.4 - i * 0.42, 0.1, wide / 2, BLACK, { n: 10 });
  else for (let i = 0; i < 4; i++) p.box(back - 0.03, back + 0.01, top - 0.35 - i * 0.4, top - 0.23 - i * 0.4, wide * 0.7, BLACK, { b: 0 });
  if (id === 'stk_folding') p.part().rod([x1 + 0.1, bot - 0.15, h + 0.1], [x1 + 0.1, top, h + 0.1], 0.13, BRIGHT);
  if (id === 'stk_brace') p.part().bar([[-h - 0.2, bot - 0.1], [h + 0.2, bot - 0.1], [h + 0.2, top - 0.4], [-h - 0.2, top - 0.4]], x1 + 0.05, x1 + 0.5, RUBBER, { holes: [[[-h - 0.13, bot - 0.03], [h + 0.13, bot - 0.03], [h + 0.13, top - 0.47], [-h - 0.13, top - 0.47]]], b: 0.02 });
  // Cheek rest along the top, ahead of the ejection port's reach.
  const c1 = f.r1 - 2.6;
  if (c1 > x1 + 0.6) {
    const lift = id === 'stk_precision' ? 0.34 : id === 'stk_skeleton' ? 0.1 : 0.2;
    p.part().bar([[-h * 0.75, top - 0.05], [h * 0.75, top - 0.05], [h * 0.75, top + lift * 0.6], [h * 0.4, top + lift + 0.17], [-h * 0.4, top + lift + 0.17], [-h * 0.75, top + lift * 0.6]], x1 - 0.2, c1, FUR_HI, { b: 0.08 });
    if (id === 'stk_precision') p.part().pin((x1 + c1) / 2, top - 0.3, 0.22, h + 0.14, STEEL, { n: 14 });
  }
}

/** No stock: the plate that closes the back of the gun, with a ring for a sling. */
function endPlate(p: GunPen, f: GunFrame): void {
  if (f.style === 'slide') {
    p.side([[-0.06, -0.3], [0.04, -0.3], [0.04, 0.36], [-0.06, 0.3]], 0.72, STEEL, { b: 0.03 });
    p.part().pin(-0.02, 0.02, 0.07, 0.3, BLACK);
    return;
  }
  const { top, bot, half: h } = f.s;
  p.bar([[-h * 0.9, bot * 0.8], [h * 0.9, bot * 0.8], [h * 0.9, top * 0.5], [h * 0.5, top * 0.8], [-h * 0.5, top * 0.8], [-h * 0.9, top * 0.5]], -0.14, 0.02, STEEL, { b: 0.04 });
  p.part().rodX(-0.24, -0.1, 0.24, DARK);
  p.part().wire([[-0.2, bot * 0.4, 0.16], [-0.42, bot * 0.55, 0.16], [-0.42, bot * 0.55, -0.16], [-0.2, bot * 0.4, -0.16]], 0.05, BRIGHT, { closed: true, seg: 14 });
}

export function stockPieces(id: string, f: GunFrame): Piece[] {
  const base = { slot: 'stock' as const, part: id, id: 'stock.body', main: true };
  const slide = f.style === 'slide';
  if (!f.stockIn) {
    return [{ ...base, key: `${id}/${f.size}/${f.style}`, draw: (p) => endPlate(p, f), at: [f.r0 + (f.style === 'revolver' ? -0.02 : 0), 0, 0], via: [-0.6, 0, 0], out: slide ? [-2.6, 1.4, 0] : [-3.6, 0.5, 0], order: 0.3 }];
  }
  if (f.layout === 'bullpup') return [{ ...base, key: `bull/${id}/${f.size}/${f.r0}`, draw: (p) => bullpupStock(p, id, f), at: [0, 0, 0], via: [-1, 0.2, 0], out: [-5, 0.4, 0], order: 0.3 }];
  return [{ ...base, key: `${id}/${f.stockIn}`, draw: (p) => stock(p, id, f.stockIn), at: [0, 0, 0], via: [-1.6, 0, 0], out: [-6.6, 0, 0], order: 0.3 }];
}

// ---------------------------------------------------------------- grip

/** A grip, the middle of its top front to back at x 0.75, leaning back as it goes down. */
function grip(p: GunPen, id: string, f: GunFrame): void {
  const FUR = furniture(1, 0.2, WRAP.grip);
  const FUR_HI = furniture(1.14, 0.2, WRAP.grip);
  const FUR_LO = furniture(0.8, 0.2, WRAP.grip);
  const inGrip = f.layout === 'grip';
  const D = inGrip ? 1.75 : 1.5; // deeper with a magazine inside
  const w = inGrip ? 1.06 : 0.98;
  const long = id === 'grip_compact' ? 2.55 : id === 'grip_comp' ? 3.75 : 3.45;
  const k = GRIP_RAKE;
  const at = (t: number, dx: number): P2 => [dx - k * long * t, -long * t];
  const x0 = inGrip ? -0.1 : 0;
  // Back edge down, front edge up, each shaped by the kind of grip (t down the grip, how far out).
  const shape = (backs: readonly P2[], fronts: readonly P2[], width: number, surf: Surf, b = 0.2) => {
    const pts: P2[] = [...backs.map(([t, d]) => at(t, x0 - d)), ...[...fronts].reverse().map(([t, d]) => at(t, x0 + D + d))];
    p.part().side(pts, width, surf, { b, round: true });
  };
  const pad = (t0: number, t1: number, a: number, b: number, surf: Surf, out = 0.035) => p.part().side([at(t0, x0 + a), at(t1, x0 + a), at(t1, x0 + b), at(t0, x0 + b)], w + out * 2, surf, { b: 0.03 });
  switch (id) {
    case 'grip_compact':
      shape([[0, 0.05], [0.25, -0.05], [0.7, 0.06], [1, 0.02]], [[0, 0], [0.5, 0.02], [0.9, 0], [1, 0.12]], w, FUR);
      pad(0.16, 0.84, 0.3, D - 0.3, FUR_LO);
      p.part();
      for (let i = 0; i < 4; i++) p.side([at(0.24 + i * 0.15, x0 + 0.4), at(0.3 + i * 0.15, x0 + 0.4), at(0.3 + i * 0.15, x0 + D - 0.4), at(0.24 + i * 0.15, x0 + D - 0.4)], w + 0.12, FUR_HI, { b: 0.02 });
      break;
    case 'grip_comp':
      // A palm swell, a shelf for the thumb and a weight in the heel.
      shape([[0, 0.12], [0.16, 0.02], [0.45, 0.2], [0.8, 0.1], [1, 0.16]], [[0, 0], [0.18, -0.06], [0.4, 0.1], [0.8, 0.02], [1, 0.3]], w + 0.12, FUR, 0.24);
      p.part().side([at(0.02, x0 + 0.1), at(0.17, x0 + 0.05), at(0.14, x0 + D + 0.1), at(0.02, x0 + D)], w + 0.5, FUR_HI, { b: 0.1, round: true });
      p.part().side([at(0.9, x0 - 0.2), at(1.06, x0 - 0.2), at(1.06, x0 + D + 0.36), at(0.92, x0 + D + 0.3)], w + 0.3, BRIGHT, { b: 0.07 });
      p.part().pin(at(0.5, x0 + 0.85)[0], at(0.5, 0)[1], 0.13, w / 2 + 0.1, STEEL, { n: 6 });
      break;
    case 'grip_ergo': {
      // Finger grooves, a rubber back.
      shape([[0, 0.04], [0.2, 0], [0.5, 0.12], [0.85, 0.05], [1, 0.12]], [[0, 0], [0.1, 0.12], [0.22, -0.02], [0.34, 0.13], [0.48, -0.02], [0.6, 0.13], [0.74, -0.02], [0.88, 0.12], [1, 0.1]], w, FUR);
      p.part().side([at(0.08, x0 - 0.1), at(0.5, x0 - 0.2), at(0.92, x0 - 0.13), at(0.92, x0 + 0.42), at(0.5, x0 + 0.36), at(0.08, x0 + 0.42)], w + 0.06, RUBBER, { b: 0.16, round: true });
      p.part();
      for (let i = 0; i < 9; i++) p.pin(at(0.24 + (i % 3) * 0.2, 0)[0] + x0 + 0.68 + Math.floor(i / 3) * 0.24, at(0.24 + (i % 3) * 0.2, 0)[1], 0.06, w / 2 + 0.02, FUR_LO, { n: 8 });
      break;
    }
    case 'grip_twohand':
      // The other hand's own hold, bridged across the front of the trigger guard.
      shape([[0, 0.04], [0.3, 0], [0.7, 0.1], [1, 0.06]], [[0, 0], [0.5, 0.03], [1, 0.12]], w, FUR);
      pad(0.18, 0.86, 0.28, D - 0.28, FUR_LO);
      p.part().side([[x0 + D + 1.5, -0.62], [x0 + D + 2.35, -0.72], [x0 + D + 2.15, -2.7], [x0 + D + 1.35, -2.75]], 0.86, FUR, { b: 0.2, round: true });
      p.part().side([at(0.8, x0 + D - 0.2), at(1, x0 + D - 0.2), [x0 + D + 1.5, -2.72], [x0 + D + 1.5, -2.3]], 0.5, FUR_HI, { b: 0.1, round: true });
      p.part();
      for (let i = 0; i < 5; i++) p.box(x0 + D + 1.44, x0 + D + 2.2, -1.0 - i * 0.34, -0.88 - i * 0.34, 0.9, FUR_LO, { b: 0.03 });
      break;
    case 'grip_magwell':
      shape([[0, 0.04], [0.3, 0], [0.7, 0.08], [0.95, 0.06]], [[0, 0], [0.5, 0.02], [0.95, 0.04]], w, FUR);
      pad(0.18, 0.78, 0.28, D - 0.28, FUR_LO);
      // The funnel.
      p.part().side([at(0.84, x0 - 0.1), at(1.08, x0 - 0.42), at(1.08, x0 + D + 0.4), at(0.84, x0 + D + 0.06)], w + 0.42, BRIGHT, { b: 0.12, round: true });
      p.part().side([at(1.0, x0 - 0.2), at(1.085, x0 - 0.26), at(1.085, x0 + D + 0.24), at(1.0, x0 + D + 0.2)], w + 0.44, DARK, { b: 0.02 });
      break;
    default:
      shape([[0, 0.04], [0.3, 0], [0.7, 0.1], [1, 0.05]], [[0, 0], [0.32, 0], [0.4, 0.1], [0.5, 0], [1, 0.08]], w, FUR);
      pad(0.16, 0.88, 0.26, D - 0.26, FUR_LO);
      p.part();
      for (let i = 0; i < 6; i++) p.side([at(0.21 + i * 0.105, x0 + 0.34), at(0.255 + i * 0.105, x0 + 0.34), at(0.255 + i * 0.105, x0 + D - 0.34), at(0.21 + i * 0.105, x0 + D - 0.34)], w + 0.1, FUR, { b: 0.015 });
  }
  p.part().pin(at(0.1, x0 + D * 0.5)[0], at(0.1, 0)[1], 0.09, w / 2 + 0.03, STEEL);
}

export function gripPieces(id: string, f: GunFrame): Piece[] {
  const slide = f.style === 'slide';
  return [
    {
      id: 'grip.body',
      slot: 'grip',
      part: id,
      key: `${id}/${f.layout === 'grip' ? 'mag' : ''}`,
      draw: (p) => grip(p, id, f),
      at: [f.grip.x, f.grip.y, 0],
      via: [-0.25, -0.9, 0],
      out: slide ? [-2.2, -1.5, 0] : f.layout === 'bullpup' ? [1.6, -2, 0] : f.style === 'revolver' ? [-2.4, -1, 0] : [-3.2, -1.9, 0],
      order: 0.45,
      main: true,
    },
  ];
}

// ---------------------------------------------------------------- magazine

/** How far a box magazine hangs down, by how many rounds it holds. */
const magLong = (cap: number, inGrip: boolean, pistol: boolean) => (inGrip ? 1.55 + cap * 0.158 : (pistol ? 1.3 : 1.25) + cap * (pistol ? 0.15 : 0.165));

/** The outline of a box magazine `L` long and `D` deep, curving forward by `c` at the bottom, between shares t0 and t1 of its length. */
function curved(L: number, D: number, c: number, t0: number, t1: number, inset = 0): P2[] {
  const n = c ? (GunPen.small ? 3 : 8) : 1;
  const back: P2[] = [];
  const front: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const slope = (2 * c * t) / L;
    const m = Math.hypot(1, slope);
    const x = c * t * t;
    const y = -L * t;
    const h = D / 2 - inset;
    back.push([x - h / m, y - (h * slope) / m]);
    front.push([x + h / m, y + (h * slope) / m]);
  }
  return [...back, ...front.reverse()];
}

/** Rounds showing at a magazine's lips: lying front to back, the top one ready to feed. */
function lipRounds(p: GunPen, f: GunFrame, D: number, y: number): void {
  if (GunPen.small) return;
  const r = f.size === 'shell' ? 0.38 : f.size === 'present' ? 0.62 : f.size === 'pistol' ? 0.19 : 0.2;
  const case1 = D * (f.size === 'pistol' ? 0.62 : 0.68);
  for (const [dy, z] of [[0, r * 0.35], [-r * 1.5, -r * 0.45]] as const) {
    p.part().tube([[-D * 0.44, 0], [-D * 0.44, r], [-D * 0.44 + case1, r], [-D * 0.44 + case1 + 0.1, r * 0.8]], f.size === 'shell' || f.size === 'present' ? grey(0.49, 0.4) : BRASS, { y: y + dy, z, n: 14 });
    p.part().tube([[-D * 0.44 + case1 + 0.1, r * 0.78], [D * 0.36, r * 0.55], [D * 0.44, 0]], COPPER, { y: y + dy, z, n: 14 });
  }
}

function boxMag(p: GunPen, id: string, f: GunFrame, cap: number, D: number, W: number, loop: boolean): void {
  const pistol = f.size === 'pistol';
  const inGrip = f.layout === 'grip';
  const L = magLong(cap, inGrip, pistol);
  const c = inGrip || pistol || cap <= 15 ? 0 : (f.size === 'full' ? 0.35 : f.size === 'shell' ? 0.7 : 1) * (cap / 30) ** 1.6 * 0.95;
  const quick = id === 'mag_15q' || id === 'mag_30q';
  const body = id === 'mag_10' ? grey(0.49, 0.8) : id === 'mag_40' ? grey(0.26, 0.4) : quick ? grey(0.36, 0.3) : grey(0.31, 0.5);
  p.part().side(curved(L, D, c, 0, 1), W, body, { b: 0.08 });
  // Ribs down its length and across.
  p.part();
  if (!inGrip) {
    const from = Math.min(0.5, 1.15 / L);
    p.side(curved(L, D * 0.24, c, from, 0.94), W + 0.06, grey(0.36, 0.5), { b: 0.02 });
    if (cap >= 20) for (let t = from + 0.06; t < 0.92; t += id === 'mag_40' ? 0.09 : 0.14) p.side(curved(L, D, c, t, t + 0.028, 0.08), W + 0.07, grey(0.25, 0.4), { b: 0.01 });
  } else {
    // Witness holes: how many are left.
    for (let i = 0; i < Math.min(8, Math.floor(cap / 5) + 1); i++) p.pin(-D * 0.12, -0.7 - (i * (L - 1.1)) / Math.max(1, Math.floor(cap / 5)), 0.06, W / 2 + 0.008, BLACK, { n: 8 });
  }
  lipRounds(p, f, D, 0.1);
  for (const z of [-1, 1]) p.part().box(-D * 0.46, D * 0.2, -0.12, 0.16, 0.05, BRIGHT, { z: z * (W / 2 - 0.02), b: 0.015 }); // feed lips
  // The base plate.
  const slope = (2 * c) / L;
  const base = curved(L, D, c, 1, 1 + (cap >= 40 ? 0.42 : 0.24) / L, -0.07);
  p.part().side(base, W + 0.16, id === 'mag_40' ? grey(0.41, 0.6) : plate(), { b: 0.06 });
  if (quick || loop) {
    // A loop to pull it out by.
    const x = c;
    const y = -L - 0.2;
    p.part().wire([[x - 0.35, y, 0], [x - 0.42, y - 0.5, 0], [x + slope * 0.4, y - 0.78, 0], [x + 0.48, y - 0.5, 0], [x + 0.35, y, 0]], 0.085, plate(1.25), { seg: 20 });
    p.part().box(x - 0.45, x + 0.45, y - 0.06, y + 0.12, W + 0.22, grey(0.39, 0.3), { b: 0.03 });
  }
}

/** A drum on its neck, the rounds lying round its axis along the gun. */
function drum(p: GunPen, id: string, f: GunFrame, D: number, W: number): void {
  const big = id === 'mag_75';
  const R = (f.size === 'pistol' ? 1.35 : f.size === 'present' ? 2.1 : 1.75) * (big ? 1.24 : 1);
  const neck = f.layout === 'grip' ? 4.15 : 1.15;
  p.part().side(curved(neck + 0.3, D, 0, 0, 1), W, grey(0.31, 0.5), { b: 0.06 });
  lipRounds(p, f, D, 0.1);
  const y = -neck - R * 0.9;
  const h = D / 2 + 0.1;
  p.part().tube([[-h, 0], [-h, R * 0.94], [-h + 0.12, R], [h - 0.12, R], [h, R * 0.94], [h, 0]], big ? grey(0.28, 0.5) : grey(0.33, 0.6), { y, n: 34 });
  p.part();
  if (big) {
    // Stamped ribs out from the hub, and the key that winds it.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      for (const s of [-1, 1]) p.rod([s * (h + 0.01), y + Math.cos(a) * R * 0.36, Math.sin(a) * R * 0.36], [s * (h + 0.01), y + Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86], 0.06, grey(0.39, 0.6), { n: 6 });
    }
    p.part().rodX(h, h + 0.22, R * 0.2, BRIGHT, { y });
    p.part().box(h + 0.18, h + 0.3, y - 0.12, y + 0.12, R * 0.8, STEEL, { b: 0.03 });
    for (const x of [-h * 0.4, h * 0.4]) p.part().tube([[x - 0.07, R], [x - 0.07, R + 0.05], [x + 0.07, R + 0.05], [x + 0.07, R]], grey(0.39, 0.6), { y, n: 34 });
  } else {
    for (const s of [-1, 1]) p.part().tube([[s * h, R * 0.62], [s * (h + 0.05), R * 0.6], [s * (h + 0.05), R * 0.34], [s * h, R * 0.32]], grey(0.41, 0.7), { y, n: 30 });
    p.part().rodX(-h - 0.08, h + 0.08, R * 0.14, BRIGHT, { y });
    // A window to count by.
    p.part().slot(-h * 0.6, h * 0.6, 0.3, R + 0.006, Math.PI / 2, BLACK, y);
  }
}

function belt(p: GunPen, f: GunFrame, D: number): void {
  const w = f.size === 'present' ? 3 : 2.3;
  const y0 = -0.75;
  const y1 = f.layout === 'grip' ? -6.6 : -4.6;
  const top = f.layout === 'grip' ? -4.0 : y0;
  p.part().box(-D * 0.62, D * 0.62, y1, top, w, paintCan(), { b: 0.12, z: 0.25 });
  p.part().box(-D * 0.66, D * 0.66, top - 0.12, top + 0.12, w + 0.1, grey(0.35, 0.4), { b: 0.05, z: 0.25 });
  p.part().side([[-D * 0.45, y1 + 0.5], [D * 0.45, y1 + 0.5], [D * 0.45, top - 0.5], [-D * 0.45, top - 0.5]], w + 0.06, grey(0.38, 0.3), { b: 0.05, z: 0.25 });
  p.part().box(-0.2, 0.2, top - 0.5, top + 0.02, 0.12, BRIGHT, { z: 0.25 + w / 2 + 0.05, b: 0.03 });
  // The belt, up out of the lid and over into the action.
  const r = f.size === 'pistol' ? 0.17 : f.size === 'rifle' ? 0.17 : f.size === 'full' ? 0.2 : f.size === 'shell' ? 0.34 : 0.5;
  const zs = 0.25 + w / 2 - 0.35;
  const steps = Math.max(3, Math.round((Math.abs(top) + 1.1) / (r * 2.3)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = zs + Math.sin(t * Math.PI) * 0.28 - t * t * 0.62;
    const y = top + (0.28 - top) * t;
    p.part().tube([[-D * 0.42, 0], [-D * 0.42, r], [D * 0.18, r], [D * 0.24, r * 0.7]], f.size === 'shell' ? grey(0.49, 0.4) : BRASS, { y, z, n: 12 });
    p.part().tube([[D * 0.24, r * 0.66], [D * 0.44, 0]], COPPER, { y, z, n: 12 });
    p.part().tube([[-D * 0.2, r + 0.03], [D * 0.02, r + 0.03]], STEEL, { y, z, n: 12 });
  }
}
const paintCan = (): Surf => ({ kind: 0, tone: [0.27, 0.29, 0.23], gloss: 0.2 });

/** Lying flat along the top of the gun, the rounds crosswise in it. */
function topMag(p: GunPen, id: string, f: GunFrame, cap: number, sides: number, loop: boolean): void {
  const H = f.s.magWide;
  const w = f.s.half * 1.7;
  if (id === 'mag_50' || id === 'mag_75') {
    // A pan: flat, round, turning over the receiver.
    const R = (id === 'mag_75' ? 2.55 : 2.05) * (f.size === 'pistol' ? 0.85 : 1);
    const cx = R - 0.35;
    p.part().rod([cx, 0, 0], [cx, H * 0.86, 0], R, grey(0.31, 0.5), { n: 36 });
    p.part().rod([cx, H * 0.84, 0], [cx, H, 0], R * 0.86, grey(0.37, 0.6), { n: 32 });
    for (let i = 0; i < (id === 'mag_75' ? 16 : 11); i++) {
      const a = (i / (id === 'mag_75' ? 16 : 11)) * Math.PI * 2;
      p.part().rod([cx + Math.cos(a) * R * 0.32, H + 0.01, Math.sin(a) * R * 0.32], [cx + Math.cos(a) * R * 0.78, H + 0.01, Math.sin(a) * R * 0.78], 0.05, DARK, { n: 5 });
    }
    p.part().rod([cx, H, 0], [cx, H + 0.1, 0], R * 0.2, BRIGHT, { n: 16 });
    return;
  }
  const L = id === 'mag_belt' ? 6.2 : Math.min(9.5, 2.4 + cap * 0.17) * (f.size === 'shell' || f.size === 'present' ? 1.12 : 1);
  const body = id === 'mag_belt' ? paintCan() : id === 'mag_10' ? grey(0.49, 0.8) : id === 'mag_40' ? grey(0.26, 0.4) : grey(0.31, 0.5);
  const n = sides;
  for (let k = 0; k < n; k++) {
    const h0 = (k * H) / n;
    const h1 = ((k + 1) * H) / n - (n > 1 ? 0.05 : 0);
    p.part().side([[0, h0], [L - 0.25, h0], [L, h0 + (h1 - h0) * 0.35], [L, h1 - 0.05], [L - 0.1, h1], [0, h1]], w, body, { b: 0.06 });
    // Windows along the side: the rounds in it.
    p.part();
    const r = Math.min((h1 - h0) * 0.3, 0.2);
    for (let x = 0.75; x < L - 0.6; x += r * 2.5) p.pin(x, (h0 + h1) / 2, r, w / 2 + 0.012, k % 2 ? COPPER : BRASS, { n: 12 });
  }
  p.part().rod([0.5, -0.12, 0], [0.5, 0.05, 0], w * 0.44, STEEL, { n: 18 }); // where they turn down into the action
  if (id === 'mag_belt') p.part().box(L * 0.4, L * 0.6, H - 0.02, H + 0.12, w * 0.4, BRIGHT, { b: 0.03 });
  if (id === 'mag_15q' || id === 'mag_30q' || loop) p.part().wire([[L, H * 0.7, 0.2], [L + 0.5, H * 0.6, 0.22], [L + 0.5, H * 0.6, -0.22], [L, H * 0.7, -0.2]], 0.07, plate(1.25), { seg: 16 });
  else p.part().box(L - 0.06, L + 0.08, 0.06, H - 0.1, w + 0.06, plate(), { b: 0.03 });
}

/** A revolver's cylinder: fluted, a round in every chamber. */
function cylinder(p: GunPen, f: GunFrame, n: number): void {
  const { cylinder: R, cylinderLong: L } = f.s;
  const pts: P2[] = [];
  const m = n * (GunPen.small ? 2 : 10); // small: a corner at each chamber and one in each flute
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2;
    // Flutes between the chambers.
    const flute = Math.max(0, Math.cos(n * a + Math.PI) - 0.35) / 0.65;
    const r = R - flute * R * 0.16;
    pts.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  p.bar(pts, -L / 2 + L * 0.24, L / 2, finish(1.05, false, 0.8), { b: 0.05 });
  p.part().rodX(-L / 2, -L / 2 + L * 0.26, R, finish(1.05, false, 0.8), { n: 32 });
  const rr = f.size === 'shell' ? 0.4 : f.size === 'present' ? 0.72 : 0.225;
  const c = R * 0.56 + (f.size === 'pistol' ? 0.02 : 0);
  p.part();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const y = Math.cos(a) * c;
    const z = Math.sin(a) * c;
    const k = Math.min(rr, c * Math.sin(Math.PI / n) * 0.94);
    p.part().tube([[-L / 2 - 0.05, 0], [-L / 2 - 0.05, k], [-L / 2, k]], BRASS, { y, z, n: 16 });
    p.part().tube([[-L / 2 - 0.055, k * 0.4], [-L / 2 - 0.055, 0]], COPPER, { y, z, n: 10 });
    p.part().tube([[L / 2 + 0.004, k * 0.88], [L / 2 + 0.004, 0]], BLACK, { y, z, n: 16 });
  }
  p.part().rodX(-L / 2 - 0.16, L / 2 + 0.14, 0.13, BRIGHT);
}

/** `loop`: pull-tabs on every magazine (a cosmetic). */
export function magazinePieces(id: string, cap: number, sides: number, f: GunFrame, loop = false): Piece[] {
  const tab = loop ? '/loop' : '';
  const base = { slot: 'magazine' as const, part: id, id: 'magazine.body', main: true };
  const D = f.layout === 'grip' ? 1.32 : f.s.magDeep;
  const W = f.s.magWide;
  const slide = f.style === 'slide';
  if (f.style === 'revolver') {
    const n = f.size === 'pistol' ? 6 : f.size === 'present' ? 4 : 5;
    const top = f.layout === 'top';
    return [{ ...base, key: `${id}/${f.size}/${n}`, draw: (p) => cylinder(p, f, n), at: [f.mag.x, f.mag.y, 0], via: [0, 0.1, f.s.cylinder * 2.1], out: top ? [0.2, 2.4, 1] : [f.layout === 'bullpup' ? -0.8 : 0.8, -2.8, 1], spin: [Math.PI * 2, 0, 0], rest: [0, 0.35, 0], order: 0.1 }];
  }
  if (f.layout === 'top') return [{ ...base, key: `top/${id}/${f.size}${tab}`, draw: (p) => topMag(p, id, f, cap, sides, loop), at: [f.mag.x, f.mag.y, 0], via: [0, 0.35, 0], out: [4.6, 2.7, 0], order: 0.3 }];
  const draw = (p: GunPen) => {
    if (id === 'mag_50' || id === 'mag_75') drum(p, id, f, D, W);
    else if (id === 'mag_belt') belt(p, f, D);
    else boxMag(p, id, f, cap, D, W, loop);
  };
  const lean = f.layout === 'grip' ? -Math.atan(GRIP_RAKE) : 0;
  const drop = f.layout === 'grip' ? 3.6 : 2;
  const out: Piece[] = [
    {
      ...base,
      key: `${id}/${f.size}/${f.layout === 'grip' ? 'grip' : ''}${tab}`,
      draw,
      at: [f.mag.x, f.mag.y, 0],
      rot: [0, 0, lean],
      via: [Math.sin(lean) * drop, -Math.cos(lean) * drop, 0],
      out: slide ? [2.2, -2, 0] : f.layout === 'bullpup' ? [-2, -2.2, 0] : f.layout === 'grip' ? [2.4, -2.7, 0] : [2.2, -2.2, 0],
      rest: [0, 0, 0.12],
      order: 0,
    },
  ];
  // The second of a clamped pair, and the clamp that holds them.
  if (sides > 1) {
    const L = magLong(cap, f.layout === 'grip', f.size === 'pistol');
    const z = W + 0.14;
    const low = f.layout === 'grip' ? -4.1 : -0.9;
    out.push({
      ...base,
      id: 'magazine.second',
      main: false,
      key: `${id}/${f.size}/second/${f.layout}${tab}`,
      draw: (p) => {
        boxMag(p, id, f, cap, D, W, loop);
        for (const t of [0.34, 0.62]) p.part().side([[-D * 0.56 + t * 0.4, -L * t - 0.17], [D * 0.62 + t * 0.4, -L * t - 0.17], [D * 0.62 + t * 0.4, -L * t + 0.17], [-D * 0.56 + t * 0.4, -L * t + 0.17]], W + 0.16, STEEL, { b: 0.04 });
      },
      at: [f.mag.x, f.mag.y + low, z],
      rot: [0, 0, lean],
      via: [Math.sin(lean) * drop, -Math.cos(lean) * drop, 0.2],
      out: slide ? [5.4, 0.6, 0] : [6, -1.6, 0.2],
      rest: [0, 0, 0.12],
      order: 0,
    });
  }
  return out;
}
