// What goes on the outside: sights and scopes, foregrips and bipods, lasers and lights.
// Rendering only.
import type { GunFrame } from './frame';
import { BLACK, BRIGHT, DARK, GLASS, GREEN_GLOW, GunPen, RED_GLOW, RUBBER, STEEL, WARM_GLOW, furniture, grey, type Surf } from './pen';
import type { Piece } from './piece';

const FUR = furniture(1);
const BODY = grey(0.29, 0.5);
const BODY_HI = grey(0.38, 0.6);

// ---------------------------------------------------------------- optic

function rearSight(p: GunPen, night: boolean, slide: boolean): void {
  if (slide) {
    p.bar([[-0.36, -0.04], [0.36, -0.04], [0.36, 0.2], [0.09, 0.2], [0.09, 0.08], [-0.09, 0.08], [-0.09, 0.2], [-0.36, 0.2]], -0.16, 0.16, DARK, { b: 0.025 });
    if (night) for (const z of [-0.22, 0.22]) p.part().rodX(-0.18, 0.05, 0.05, GREEN_GLOW, { y: 0.11, z });
    return;
  }
  // A flip-up leaf with a peep hole, on its base.
  p.box(-0.42, 0.42, -0.06, 0.16, 0.82, DARK, { b: 0.04 });
  p.part().bar([[-0.3, 0.12], [0.3, 0.12], [0.3, 0.5], [0.16, 0.74], [-0.16, 0.74], [-0.3, 0.5]], -0.07, 0.07, BODY_HI, { b: 0.02, holes: [circle(0.48, 0.12)] });
  p.part().pin(0, 0.12, 0.08, 0.46, STEEL);
  for (const z of [-0.36, 0.36]) p.part().side([[-0.16, 0.1], [0.16, 0.1], [0.06, 0.86], [-0.06, 0.86]], 0.07, DARK, { z, b: 0.02 });
  if (night) for (const z of [-0.23, 0.23]) p.part().rodX(-0.1, -0.05, 0.05, GREEN_GLOW, { y: 0.32, z });
}

const circle = (cy: number, r: number, n = 14): [number, number][] => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * Math.PI * 2) * r, cy + Math.cos((i / n) * Math.PI * 2) * r]);

/** The front post; `drop` is how far below the sight line its foot stands. */
function frontSight(p: GunPen, night: boolean, slide: boolean, drop: number): void {
  if (slide) {
    p.side([[-0.2, -0.04], [0.2, -0.04], [0.14, 0.2], [-0.08, 0.2]], 0.16, DARK, { b: 0.02 });
    if (night) p.part().rodX(-0.17, 0.02, 0.05, GREEN_GLOW, { y: 0.13 });
    return;
  }
  if (drop > 0.35) {
    // Standing on the barrel: a tower on a clamp.
    p.side([[-0.42, -drop - 0.12], [0.42, -drop - 0.12], [0.2, 0.12], [-0.12, 0.12]], 0.34, DARK, { b: 0.05, holes: [[[-0.16, -drop + 0.16], [0.16, -drop + 0.16], [0.06, -0.12], [-0.06, -0.12]]] });
    p.part().rodX(-0.45, 0.45, 0.2, DARK, { y: -drop - 0.02 });
  } else p.box(-0.34, 0.34, -drop - 0.02, 0.14, 0.6, DARK, { b: 0.04 });
  p.part().rod([0, 0.1, 0], [0, 0.62, 0], 0.045, BRIGHT, { n: 8 });
  for (const z of [-0.22, 0.22]) p.part().side([[-0.2, 0.08], [0.2, 0.08], [0.1, 0.7], [-0.1, 0.7]], 0.08, BODY_HI, { z, b: 0.02 });
  if (night) p.part().rodX(-0.09, -0.02, 0.055, GREEN_GLOW, { y: 0.56 });
}

/** A mount clamped to the rail: from x0 to x1, holding something at height y. */
function clamp(p: GunPen, x0: number, x1: number, y: number, slide: boolean): void {
  p.part().box(x0, x1, -0.1, 0.12, 0.98, DARK, { b: 0.04 });
  p.part().bar([[-0.3, 0.08], [0.3, 0.08], [0.22, y], [-0.22, y]], x0 + 0.06, x1 - 0.06, BODY_HI, { b: 0.03 });
  p.part().rod([(x0 + x1) / 2, 0.0, 0.4], [(x0 + x1) / 2, 0.0, 0.66], 0.12, BRIGHT, { n: 6 });
  if (slide) for (const z of [-1, 1]) p.part().side([[x0 - 0.1, 0.1], [x1 + 0.1, 0.1], [x1, -0.7], [x0, -0.7]], 0.08, DARK, { z: z * 0.56, b: 0.02 });
}

/** A tube scope from the eyepiece (behind) to the objective, `L` long. */
function scope(p: GunPen, L: number, eye: number, tube: number, bell: number, slide: boolean, o: { turrets?: boolean; sunshade?: boolean; ring?: Surf } = {}): void {
  const y = bell + 0.3;
  const a = -L * 0.5;
  const b = L * 0.5;
  clamp(p, a + L * 0.3, a + L * 0.3 + 0.55, y, slide);
  if (L > 4.5) clamp(p, a + L * 0.62, a + L * 0.62 + 0.55, y, false);
  p.part().tube([[a, eye * 0.8], [a, eye], [a + L * 0.16, eye], [a + L * 0.22, tube], [b - L * 0.3, tube], [b - L * 0.2, bell], [b, bell], [b, bell * 0.86], [b - 0.12, bell * 0.84]], BODY, { y, n: 30 });
  p.part().tube([[b - 0.12, bell * 0.84], [b - 0.1, bell * 0.5], [b - 0.08, 0]], GLASS, { y, n: 26 });
  p.part().tube([[a + 0.1, eye * 0.78], [a + 0.08, 0]], GLASS, { y, n: 20 });
  // A glint across the glass.
  for (const [dy, w] of [[bell * 0.36, 0.05], [bell * 0.18, 0.03]] as const) p.part().rod([b - 0.06, y + dy - bell * 0.3, bell * 0.42], [b - 0.06, y + dy + bell * 0.3, -bell * 0.42], w, grey(0.75, 1), { n: 5 });
  // Rubber round the eyepiece, a ring to focus it.
  p.part().tube([[a - 0.05, eye + 0.05], [a + 0.24, eye + 0.05], [a + 0.24, eye]], RUBBER, { y, n: 26 });
  p.part().tube([[a + L * 0.24, tube], [a + L * 0.24, tube + 0.08], [a + L * 0.24 + 0.35, tube + 0.08], [a + L * 0.24 + 0.35, tube]], o.ring ?? DARK, { y, n: 14, flat: true });
  if (o.turrets) {
    const m = a + L * 0.5;
    p.part().rod([m, y + tube * 0.6, 0], [m, y + tube + 0.42, 0], 0.27, BODY_HI, { n: 14 });
    p.part().rod([m, y + tube + 0.42, 0], [m, y + tube + 0.5, 0], 0.2, BRIGHT, { n: 14 });
    p.part().rod([m, y, tube * 0.6], [m, y, tube + 0.4], 0.25, BODY_HI, { n: 14 });
  }
  if (o.sunshade) {
    p.part().tube([[b, bell + 0.05], [b + 0.9, bell + 0.05], [b + 0.9, bell - 0.05], [b, bell - 0.05]], BODY, { y, n: 30 });
    p.part().tube([[b - 0.1, bell + 0.09], [b + 0.1, bell + 0.09]], STEEL, { y, n: 30 });
  }
}

function optic(p: GunPen, id: string, slide: boolean): void {
  switch (id) {
    case 'op_dot': {
      // A small closed tube.
      const y = 0.72;
      clamp(p, -0.42, 0.42, 0.34, false);
      p.part().tube([[-0.72, 0.36], [-0.72, 0.46], [0.72, 0.46], [0.72, 0.36]], BODY, { y, n: 26 });
      p.part().tube([[0.66, 0.37], [0.64, 0]], GLASS, { y });
      p.part().tube([[-0.62, 0.37], [-0.6, 0]], GLASS, { y });
      p.part().tube([[-0.64, 0.075], [-0.64, 0]], RED_GLOW, { y, n: 10 });
      p.part().rod([0, y + 0.4, 0], [0, y + 0.62, 0], 0.19, DARK, { n: 12 });
      p.part().rod([0.05, y, 0.4], [0.05, y, 0.64], 0.21, BODY_HI, { n: 16 }); // the battery and brightness knob
      break;
    }
    case 'op_reflex':
      // One lens standing in an open hoop.
      p.box(-0.85, 0.85, -0.06, 0.24, 0.86, BODY, { b: 0.05 });
      p.part().bar([[-0.5, 0.2], [0.5, 0.2], [0.5, 0.86], [0.32, 1.1], [-0.32, 1.1], [-0.5, 0.86]], 0.42, 0.62, BODY, { b: 0.03, holes: [[[-0.4, 0.28], [0.4, 0.28], [0.4, 0.82], [0.27, 1.0], [-0.27, 1.0], [-0.4, 0.82]]] });
      p.part().side([[-0.6, 0.2], [0.5, 0.2], [0.5, 0.5], [0.1, 0.34], [-0.6, 0.32]], 0.98, BODY_HI, { b: 0.05 });
      p.part().tube([[0.5, 0.07], [0.5, 0]], RED_GLOW, { y: 0.66, n: 10 });
      p.part().rod([0.51, 0.42, 0.3], [0.51, 0.92, -0.1], 0.025, grey(0.7, 1), { n: 5 });
      p.part().pin(-0.35, 0.12, 0.09, 0.46, BRIGHT, { n: 6 });
      break;
    case 'op_holo':
      // A big square window in a hood, its works underneath.
      p.box(-1.25, 1.2, -0.06, 0.42, 0.94, BODY, { b: 0.06 });
      p.part().bar([[-0.64, 0.36], [0.64, 0.36], [0.64, 1.3], [0.5, 1.44], [-0.5, 1.44], [-0.64, 1.3]], -0.3, 1.05, BODY, { b: 0.05, holes: [[[-0.5, 0.46], [0.5, 0.46], [0.5, 1.24], [0.42, 1.32], [-0.42, 1.32], [-0.5, 1.24]]] });
      p.part().tube([[0.4, 0.27], [0.4, 0.23]], RED_GLOW, { y: 0.88, n: 22 });
      p.part().tube([[0.4, 0.045], [0.4, 0]], RED_GLOW, { y: 0.88, n: 8 });
      p.part().rod([0.42, 0.6, 0.4], [0.42, 1.2, -0.05], 0.028, grey(0.7, 1), { n: 5 });
      p.part().box(-1.3, -1.05, 0.06, 0.32, 0.6, DARK, { b: 0.03 });
      for (const z of [-0.16, 0.16]) p.part().rodX(-1.36, -1.28, 0.08, BRIGHT, { y: 0.2, z });
      p.part().rodX(-0.95, 0.9, 0.17, BODY_HI, { y: 0.2, z: 0.46 }); // battery tube
      break;
    case 'op_2x':
      scope(p, 4, 0.52, 0.42, 0.56, slide, { ring: BODY_HI });
      break;
    case 'op_4x':
      scope(p, 7, 0.56, 0.4, 0.68, slide, { turrets: true });
      break;
    case 'op_8x':
      scope(p, 9.6, 0.62, 0.45, 0.92, slide, { turrets: true, sunshade: true, ring: STEEL });
      break;
    case 'op_thermal':
      // A finned box with one dark eye, a screen lit at the back.
      clamp(p, -0.7, 0.3, 0.3, slide);
      p.part().side([[-2.1, 0.32], [1.7, 0.26], [2.0, 0.5], [2.0, 1.5], [1.6, 1.78], [-1.5, 1.78], [-2.1, 1.4]], 1.36, grey(0.34, 0.4), { b: 0.12 });
      for (let i = 0; i < 6; i++) p.part().box(-1.2 + i * 0.36, -1.04 + i * 0.36, 1.7, 1.94, 1.1, BODY_HI, { b: 0.03 });
      p.part().tube([[1.95, 0.62], [2.5, 0.62], [2.5, 0.48], [2.3, 0.46]], BODY, { y: 1.02, n: 28 });
      p.part().tube([[2.3, 0.46], [2.36, 0.26], [2.4, 0]], { kind: 0, tone: [0.36, 0.13, 0.12], gloss: 1 }, { y: 1.02, n: 26 });
      p.part().tube([[-2.08, 0.42], [-2.62, 0.5], [-2.62, 0.38], [-2.4, 0.34]], RUBBER, { y: 0.9, n: 24 });
      p.part().tube([[-2.4, 0.34], [-2.4, 0]], { kind: 0, tone: [1, 0.55, 0.2], gloss: 0, glow: true }, { y: 0.9, n: 20 });
      p.part().side([[-1.3, 0.7], [0.9, 0.7], [0.9, 1.32], [-1.3, 1.32]], 1.4, BODY, { b: 0.03 });
      for (let i = 0; i < 3; i++) p.part().pin(-0.95 + i * 0.5, 1.02, 0.13, 0.74, i ? DARK : BRIGHT, { n: 12 });
      break;
  }
}

export function opticPieces(id: string, f: GunFrame): Piece[] {
  const slide = f.style === 'slide';
  const base = { slot: 'optic' as const, part: id };
  const up = slide ? 2.7 : f.layout === 'top' ? 5.6 : f.style === 'revolver' ? 3.2 : 3.5;
  if (id === 'op_iron' || id === 'op_night') {
    const night = id === 'op_night';
    const drop = f.frontSight.y - f.frontSight.foot;
    return [
      { ...base, id: 'optic.rear', key: `${id}/rear/${slide}`, draw: (p) => rearSight(p, night, slide), at: [slide ? f.r0 + 0.32 : f.optic.x - 0.9, f.optic.y, 0], via: [0, 0.7, 0], out: [0, up, 0], order: 0.18, main: true },
      { ...base, id: 'optic.front', key: `${id}/front/${slide}/${drop.toFixed(2)}`, draw: (p) => frontSight(p, night, slide, drop), at: [f.frontSight.x, f.frontSight.y, 0], via: [0, 0.7, 0], out: slide ? [0.4, up, 0] : f.style === 'revolver' ? [2.4, up, 0] : [6, up - 0.6, 0], order: 0.2 },
    ];
  }
  return [{ ...base, id: 'optic.body', key: `${id}/${slide}`, draw: (p) => optic(p, id, slide), at: [f.optic.x, f.optic.y, 0], via: [0, 0.8, 0], out: [0, up, 0], order: 0.18, main: true }];
}

// ---------------------------------------------------------------- underbarrel

function under(p: GunPen, id: string): void {
  switch (id) {
    case 'ub_vert':
      p.box(-0.55, 0.55, -0.2, 0.08, 0.92, DARK, { b: 0.05 });
      p.part().side([[-0.46, -0.16], [0.46, -0.16], [0.5, -1.4], [0.42, -2.9], [-0.42, -2.9], [-0.5, -1.4]], 0.92, FUR, { b: 0.22, round: true });
      p.part();
      for (let i = 0; i < 6; i++) p.box(-0.5, 0.5, -0.72 - i * 0.32, -0.6 - i * 0.32, 0.96, furniture(0.78), { b: 0.05 });
      p.part().rod([0, -2.88, 0], [0, -3.04, 0], 0.4, DARK, { n: 18 });
      break;
    case 'ub_angled':
      p.box(-1.5, 1.2, -0.16, 0.08, 0.9, DARK, { b: 0.04 });
      p.part().side([[-1.5, -0.14], [1.15, -0.14], [1.2, -0.5], [0.9, -1.32], [0.35, -1.38], [-0.5, -0.78], [-1.5, -0.44]], 0.86, FUR, { b: 0.17, round: true, holes: [[[0.0, -0.42], [0.62, -0.42], [0.5, -0.92], [0.25, -0.86]]] });
      p.part();
      for (let i = 0; i < 4; i++) p.side([[-1.1 + i * 0.36, -0.52 - i * 0.12], [-1.0 + i * 0.36, -0.55 - i * 0.12], [-0.9 + i * 0.36, -0.36 - i * 0.1], [-1.0 + i * 0.36, -0.33 - i * 0.1]], 0.9, furniture(0.78), { b: 0.02 });
      break;
    case 'ub_bipod':
      // At game size its legs are stouter, or its feet float.
      p.box(-0.62, 0.62, -0.34, 0.06, 1.0, DARK, { b: 0.06 });
      p.part().rodX(-0.5, 0.5, 0.2, STEEL, { y: -0.44 });
      for (const s of [-1, 1]) {
        p.part().rod([0.1, -0.5, s * 0.3], [0.45, -2.5, s * 1.15], GunPen.small ? 0.27 : 0.17, STEEL);
        p.part().rod([0.42, -2.35, s * 1.09], [0.72, -4.0, s * 1.82], GunPen.small ? 0.27 : 0.1, BRIGHT);
        p.part().rod([0.4, -2.2, s * 1.02], [0.47, -2.62, s * 1.2], 0.22, DARK);
        p.part().ball(0.74, -4.08, s * 1.85, 0.21, RUBBER);
      }
      p.part().spring(-0.35, 0.35, 0.12, 0.03, 6, BRIGHT, { y: -0.72, z: 0 });
      break;
    default:
      // Nothing fitted: a ribbed cover over the slots.
      p.box(-0.8, 0.8, -0.13, 0.03, 0.62, RUBBER, { b: 0.04 });
      p.part();
      for (let i = 0; i < 6; i++) p.box(-0.68 + i * 0.24, -0.58 + i * 0.24, -0.18, -0.1, 0.56, grey(0.29, 0.1), { b: 0.02 });
  }
}

export function underPieces(id: string, f: GunFrame): Piece[] {
  const slide = f.style === 'slide';
  const none = id === 'ub_none';
  return [
    {
      id: 'underbarrel.body',
      slot: 'underbarrel',
      part: id,
      key: id,
      draw: (p) => under(p, id),
      at: [f.under.x, f.under.y, 0],
      via: [0, -0.7, 0],
      out: slide ? (f.pump ? [4.4, -2.2, 0] : [3.9, none ? -1.7 : -1.4, 0]) : f.style === 'revolver' ? [4.2, -2, 0] : [7.2, -2.9, 0],
      order: 0.12,
      main: true,
    },
  ];
}

// ---------------------------------------------------------------- rail

/** A rail accessory. `low`: hung under a pistol's nose; otherwise it stands off the gun's right side, its foot at z 0. */
function accessory(p: GunPen, id: string, low: boolean): void {
  const y = low ? -0.42 : 0;
  const z = low ? 0 : 0.42;
  const foot = () => {
    if (low) p.part().box(-0.7, 0.55, -0.16, 0.04, 0.84, DARK, { b: 0.04 });
    else p.part().box(-0.6, 0.6, -0.3, 0.3, 0.2, DARK, { z: 0.06, b: 0.04 });
  };
  const laser = (ly: number, lz: number, s = 1) => {
    p.part().box(-0.75 * s, 0.7 * s, ly - 0.24 * s, ly + 0.24 * s, 0.5 * s, BODY, { z: lz, b: 0.06 });
    p.part().rodX(0.66 * s, 0.84 * s, 0.15 * s, STEEL, { y: ly, z: lz });
    p.part().tube([[0.85 * s, 0.085 * s], [0.85 * s, 0]], RED_GLOW, { y: ly, z: lz, n: 12 });
    p.part().pin(-0.35 * s, ly, 0.09 * s, lz + 0.27 * s, BRIGHT, { one: true });
  };
  const lamp = (ly: number, lz: number, s = 1) => {
    p.part().tube([[-0.95 * s, 0], [-0.95 * s, 0.24 * s], [-0.8 * s, 0.29 * s], [0.4 * s, 0.29 * s], [0.7 * s, 0.43 * s], [1.05 * s, 0.43 * s], [1.05 * s, 0.35 * s], [0.98 * s, 0.34 * s]], BODY, { y: ly, z: lz, n: 24 });
    p.part().tube([[0.98 * s, 0.34 * s], [0.98 * s, 0]], WARM_GLOW, { y: ly, z: lz, n: 20 });
    p.part();
    for (const x of [-0.45, -0.2, 0.05]) p.tube([[x * s, 0.29 * s], [x * s, 0.33 * s], [(x + 0.1) * s, 0.33 * s], [(x + 0.1) * s, 0.29 * s]], DARK, { y: ly, z: lz, n: 20 });
    p.part().rodX(-1.08 * s, -0.93 * s, 0.17 * s, RUBBER, { y: ly, z: lz });
  };
  if (id === 'rail_laser') {
    foot();
    laser(y, z);
  } else if (id === 'rail_light') {
    foot();
    lamp(low ? y - 0.06 : 0, low ? 0 : 0.5);
  } else if (id === 'rail_combo') {
    foot();
    if (low) {
      p.part().box(-0.8, 0.5, -0.72, -0.12, 0.96, BODY_HI, { b: 0.07 });
      laser(-0.36, 0.28, 0.72);
      lamp(-0.5, -0.2, 0.9);
    } else {
      p.part().box(-0.7, 0.5, -0.5, 0.46, 0.5, BODY_HI, { z: 0.36, b: 0.07 });
      laser(0.3, 0.42, 0.72);
      lamp(-0.24, 0.5, 0.8);
    }
  } else if (low) {
    // Nothing fitted: a slim cover on the rail.
    p.box(-0.5, 0.5, -0.1, 0.02, 0.5, STEEL, { b: 0.03 });
    p.part().pin(0, -0.05, 0.05, 0.27, BLACK);
  } else {
    p.box(-0.55, 0.55, -0.16, 0.16, 0.08, STEEL, { z: 0.05, b: 0.02 });
    for (const x of [-0.36, 0.36]) p.part().rod([x, 0, 0.05], [x, 0, 0.13], 0.08, BLACK, { n: 6 });
  }
}

export function railPieces(id: string, f: GunFrame): Piece[] {
  const slide = f.style === 'slide';
  const low = f.rail.z === 0;
  const laser = id === 'rail_laser' || id === 'rail_combo';
  const lamp = id === 'rail_light' || id === 'rail_combo';
  const beam: NonNullable<Piece['beam']> = [];
  const combo = id === 'rail_combo';
  if (laser) beam.push({ kind: 'laser', from: combo ? (low ? [0.62, -0.36, 0.28] : [0.62, 0.3, 0.42]) : [0.86, low ? -0.42 : 0, low ? 0 : 0.42] });
  if (lamp) beam.push({ kind: 'lamp', from: combo ? (low ? [0.9, -0.5, -0.2] : [0.8, -0.24, 0.5]) : [1.0, low ? -0.48 : 0, low ? 0 : 0.5] });
  return [
    {
      id: 'rail.body',
      slot: 'rail',
      part: id,
      key: `${id}/${low ? 'low' : 'side'}`,
      draw: (p) => accessory(p, id, low),
      at: [f.rail.x, f.rail.y, f.rail.z],
      via: low ? [0.9, 0, 0] : [0, 0, 1.1],
      out: slide ? (low ? [4.2, -2.2, 0] : [5.8, -1.1, 0.8]) : f.style === 'revolver' ? [7, -1.5, 1] : [11.4, -1.8, 1],
      order: 0.15,
      main: true,
      beam,
    },
  ];
}

