// How a gun is held, worked out from its build: how big it is drawn in the game, where each hand goes on
// it, and how far it leans. Plain numbers (no three.js), so it can be tested. Rendering only: bullets
// leave from the shooter's middle whatever the gun looks like (logic/combat.ts).
import type { GunFrame } from '../art3d/gun/frame';
import { CONFIG } from '../config';
import type { Build } from '../logic/weapons';

export type V3 = readonly [number, number, number];

const T = CONFIG.look.held;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Game px per inch along a gun `oal` inches long. */
export function gunScale(oal: number): number {
  return T.pxPerIn + (T.shortPxPerIn - T.pxPerIn) * clamp((18 - oal) / 10, 0, 1);
}

/** Up to here from the bore (inches, up and across) a gun is made stouter; what is further out only moves out. */
const TALL = 0.95;
const WIDE = 0.6;
/** ... but a barrel, this far out, less than what it comes out of: from above, that step is what makes it a gun. */
const SLIM = 0.36;
const REST = (WIDE * T.wide - SLIM * T.slim) / (WIDE - SLIM);
const taller = (y: number) => Math.sign(y) * (Math.abs(y) <= TALL ? Math.abs(y) * T.tall : Math.abs(y) + TALL * (T.tall - 1));
const wider = (z: number) => {
  const a = Math.abs(z);
  return Math.sign(z) * (a <= SLIM ? a * T.slim : a <= WIDE ? SLIM * T.slim + (a - SLIM) * REST : a + WIDE * (T.wide - 1));
};

/** The middle of the right hand on the grip, gun axes (art3d/gun/frame.ts), inches. */
const handOn = (f: GunFrame): V3 => [f.grip.x + 0.42, f.grip.y - 1.25, 0];

/**
 * A point on the gun (gun axes, inches) as it is drawn in the hand: game px from the hand, three's axes
 * with the gun level and pointing along x (x to the muzzle, y to the gun's left, z up).
 */
export function inHand(f: GunFrame, [x, y, z]: V3): [number, number, number] {
  const k = gunScale(f.oal);
  const h = handOn(f);
  return [(x - h[0]) * k, -wider(z) * k, (taller(y) - taller(h[1])) * k];
}

/** How a surface turns when the gun is made stouter there: its normal is multiplied by this, then made 1 long. */
export const stoutness = (y: number, z: number): readonly [number, number] => [Math.abs(y) <= TALL ? 1 / T.tall : 1, Math.abs(z) <= SLIM ? 1 / T.slim : Math.abs(z) <= WIDE ? 1 / REST : 1];

/** Where things are on a held gun: px from the right hand, three's axes (as inHand gives). */
export interface HoldPoints {
  /** The other hand, holding it. */
  support: V3;
  /** What is pulled to chamber a round (the slide, a bolt or charging handle, the pump), and where to. */
  rack: V3;
  rackBack: V3;
  /** An open cylinder, to load it. */
  cylinder: V3;
  muzzle: V3;
  /** What a laser comes out of (null: it has none). */
  laser: V3 | null;
  /** From the hand back to the butt, px. */
  behind: number;
}

/** Where the other hand holds it: on a foregrip, the pump or the handguard, or round the grip hand. */
function supportAt(f: GunFrame, b: Build): V3 {
  const { s } = f;
  const { x, y } = f.under;
  switch (b.parts.underbarrel) {
    case 'ub_vert':
      return [x, y - 1.5, 0];
    case 'ub_angled':
      return [x - 0.4, y - 0.7, 0];
  }
  if (b.parts.grip === 'grip_twohand') return [f.grip.x + 3.4, f.grip.y - 1.6, 0];
  if (f.pump) return [(f.pump.x0 + f.pump.x1) / 2, f.pump.y - f.pump.r * 0.7, 0];
  if (f.guard) return [f.r1 + Math.min(f.guard * 0.6, 6.5), -f.guardR, 0];
  if (f.stockIn) return f.layout === 'bullpup' ? [f.grip.x + 3, s.bot * 0.8, 0] : [f.r1 + Math.min(1, f.L * 0.3), -s.barrel, 0];
  return [f.grip.x + 0.9, f.grip.y - 1.55, -0.95]; // a handgun: wrapped round the other hand
}

/** What chambers a round: where the free hand takes hold of it, and how far back it comes (inches). */
function rackAt(f: GunFrame, act: string): [V3, number] {
  const { top, half } = f.s;
  if (f.pump) return [[(f.pump.x0 + f.pump.x1) / 2, f.pump.y - f.pump.r * 0.5, 0], 2.6];
  if (f.style === 'slide') return [[f.r0 + 0.5, 0.4, -0.3], 1.6];
  if (act === 'act_bolt') return [[f.r0 - 0.05, -0.2, half + 1.1], 2.8];
  if (act === 'act_auto' || act === 'act_heavy') return [[f.r1 - 0.85, top * 0.6, half + 0.5], 2.4];
  return [[f.r0, top - 0.1, 0], 2.4]; // a charging handle at the back
}

/** `laser`: where a laser module gives off its light (gun axes), if the gun has one; `muzzleIn`: how long its muzzle device is. */
export function holdPoints(f: GunFrame, b: Build, muzzleIn: number, laser: V3 | null): HoldPoints {
  const at = (p: V3) => inHand(f, p);
  const [rack, back] = rackAt(f, b.parts.action);
  const [sx, sy, sz] = supportAt(f, b);
  return {
    support: at([Math.min(sx, f.muzzleX - 1.8), sy, sz]), // well clear of the muzzle of a stub of a gun
    rack: at(rack),
    rackBack: at([rack[0] - back, rack[1], rack[2]]),
    cylinder: at([f.mag.x, f.mag.y, -(f.s.cylinder + 0.25)]),
    muzzle: at([f.muzzleX + muzzleIn, 0, 0]),
    laser: laser && at(laser),
    behind: -at([0, 0, 0])[0],
  };
}

/**
 * How much bigger a gun is drawn, game px all round, where there are `perPx` samples to a game px: just
 * enough for its barrel to hold together (CONFIG.look.held.thinnest), so nothing where there are plenty.
 */
export const gunGrowth = (perPx: number): number => Math.max(0, (T.samples / perPx - T.thinnest) / 2);

/** How the gun is turned in the hands: `lean` its top toward their left, `dip` its muzzle down. */
export interface Lean {
  lean: number;
  dip: number;
}

/**
 * The angle they hold a gun at: upright, so from above you see the top of it, but never quite level.
 * `aim` is 0 (ready) to 1 (at the eye); `habit` -1 to 1 is the person's own way of it; `time` (s) makes
 * it breathe.
 */
export function gunLean(aim: number, sprint: boolean, habit: number, time: number): Lean {
  const mix = (o: { ready: number; aim: number; sprint: number }) => (sprint ? o.sprint : o.ready + (o.aim - o.ready) * clamp(aim, 0, 1));
  const breath = time * 1.3 + habit * 9;
  return {
    lean: mix(T.lean) + T.habit * habit + T.sway * Math.sin(breath),
    dip: mix(T.dip) + T.sway * 0.7 * Math.sin(breath * 0.61 + 1),
  };
}
