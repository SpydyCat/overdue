// Where everything on a gun sits, from its build: the measurements the 3D parts (this folder) are
// modelled to and placed by. Inches. x runs from the back of the stock to the muzzle, y is up from
// the middle of the bore, z is out of the gun's right side (toward you on the workbench). No
// three.js here, so it can be tested. Rendering only: no rule reads it.
import { PART, RIFLE_LAYOUTS, type RifleLayout, type Slot } from '../../data/weaponParts';
import { buildCaliber, overallLength, type Build } from '../../logic/weapons';

/** How the action is housed: a pistol's slide on a frame, a receiver in two halves, or a frame round a cylinder. */
export type GunStyle = 'slide' | 'receiver' | 'revolver';
/** How big the round makes everything. */
export type GunSize = 'pistol' | 'rifle' | 'full' | 'shell' | 'present';

export interface SizeData {
  top: number; // top of the receiver
  bot: number; // bottom of the receiver
  half: number; // half its width
  barrel: number; // barrel radius
  bore: number;
  bolt: number; // bolt radius
  magDeep: number; // magazine front to back
  magWide: number;
  cylinder: number; // a revolver cylinder's radius
  cylinderLong: number;
}

export const SIZES: Record<GunSize, SizeData> = {
  pistol: { top: 0.72, bot: -0.74, half: 0.48, barrel: 0.3, bore: 0.18, bolt: 0.34, magDeep: 1.3, magWide: 0.62, cylinder: 0.84, cylinderLong: 1.75 },
  rifle: { top: 0.84, bot: -0.84, half: 0.54, barrel: 0.35, bore: 0.12, bolt: 0.4, magDeep: 2.3, magWide: 0.78, cylinder: 0.95, cylinderLong: 2.4 },
  full: { top: 0.9, bot: -0.9, half: 0.58, barrel: 0.39, bore: 0.15, bolt: 0.43, magDeep: 2.65, magWide: 0.86, cylinder: 1, cylinderLong: 2.5 },
  shell: { top: 0.94, bot: -0.98, half: 0.68, barrel: 0.48, bore: 0.36, bolt: 0.48, magDeep: 2.7, magWide: 1.02, cylinder: 1.2, cylinderLong: 2.6 },
  present: { top: 1.22, bot: -1.18, half: 1, barrel: 0.92, bore: 0.76, bolt: 0.82, magDeep: 2.8, magWide: 1.75, cylinder: 1.7, cylinderLong: 2.6 },
};

export interface GunFrame {
  style: GunStyle;
  size: GunSize;
  s: SizeData;
  layout: RifleLayout;
  oal: number;
  stockIn: number;
  /** The receiver's back and front. */
  r0: number;
  r1: number;
  /** Barrel length, and where it ends (the muzzle device goes on there). */
  L: number;
  muzzleX: number;
  /** The handguard along the barrel, if there is one: how long, and its radius. */
  guard: number;
  guardR: number;
  /** A pump-action's forend instead: it slides on a tube under the barrel. */
  pump: { x0: number; x1: number; y: number; r: number } | null;
  /** Height of the top rail, where sights sit (over a magazine lying on top). */
  railY: number;
  /** A revolver's cylinder: the height of its axis (a chamber lines up with the bore). */
  cylinderY: number;
  /** Where parts go on. */
  grip: { x: number; y: number };
  mag: { x: number; y: number };
  optic: { x: number; y: number };
  /** The front sight of iron sights: its height above what it stands on goes with it. */
  frontSight: { x: number; y: number; foot: number };
  under: { x: number; y: number };
  rail: { x: number; y: number; z: number };
}

/** How far back a grip leans, inches along x per inch down. */
export const GRIP_RAKE = 0.27;

const sizeOf = (b: Build): GunSize => {
  const cal = buildCaliber(b);
  if (cal.id === 'present') return 'present';
  if (cal.family === 'shotgun') return 'shell';
  if (cal.family === 'pistol') return 'pistol';
  return cal.class === 'full-power' ? 'full' : 'rifle';
};

export function gunFrame(b: Build): GunFrame {
  const size = sizeOf(b);
  const s = SIZES[size];
  const stockIn = PART[b.parts.stock].stockIn ?? 0;
  const { layout } = b;
  const L = b.barrelIn;
  const revolver = !!PART[b.parts.magazine].mag?.cylinder;
  const bull = layout === 'bullpup';
  // A short stockless gun with its magazine in the grip is a pistol: a slide over the barrel.
  const style: GunStyle = revolver ? 'revolver' : layout === 'grip' && !stockIn && L <= 8 && size === 'pistol' ? 'slide' : 'receiver';
  const slide = style === 'slide';
  // The receiver starts after the stock; a bullpup's sits inside it.
  const r0 = bull ? Math.max(0, stockIn - 6) : stockIn;
  const r1 = bull ? stockIn : stockIn + RIFLE_LAYOUTS[layout].receiverIn;
  const muzzleX = r1 + L;

  // A handguard on a long barrel. A short one stays bare until something hangs on it, then gets a stub.
  const hung = b.parts.underbarrel !== 'ub_none' || b.parts.rail !== 'rail_none';
  const pumped = b.parts.action === 'act_pump';
  const px = r1 + (slide ? 0.55 : 0.8);
  const pump = pumped ? { x0: px, x1: Math.max(px + 1.2, Math.min(muzzleX - 0.4, px + (slide ? 2.2 : 4.4))), y: slide ? -1.3 : -(s.barrel + 0.46), r: slide ? 0.36 : 0.5 } : null;
  const guard = slide || pumped ? 0 : L >= 8 ? Math.max(3, Math.min(13, L * 0.6)) : hung ? Math.min(L - 0.4, Math.max(2, L * 0.75)) : 0;
  const guardR = Math.max(0.66, s.barrel + 0.3);

  // A magazine (or cylinder) lying on top lifts the sights over it.
  const top = slide ? 0.56 : s.top;
  const cylinderY = s.cylinder * (layout === 'top' ? 0.56 : -0.56);
  const onTop = layout !== 'top' ? 0 : revolver ? s.cylinder * 1.56 + 0.3 - top : s.magWide + 0.12;
  const railY = slide ? top : top + 0.17 + onTop;

  const gx = bull ? r1 + 0.45 : slide ? r0 + 0.28 : r0 + 0.3;
  const grip = { x: gx, y: slide ? -0.86 : s.bot };
  const mag =
    layout === 'grip'
      ? { x: gx + 0.78, y: slide ? -0.5 : s.bot + 0.35 }
      : revolver
        ? { x: r1 - 0.4 - s.cylinderLong / 2, y: cylinderY }
        : layout === 'top'
          ? { x: r0 + 0.35, y: s.top + 0.17 }
          : { x: bull ? r0 + 0.55 + s.magDeep / 2 : r1 - 0.3 - s.magDeep / 2, y: s.bot + 0.25 };

  // On a revolver they go on the strap over the cylinder.
  const opticX = bull ? r1 + 1.4 : slide ? r0 + 1.0 : revolver && layout !== 'top' ? mag.x + 0.1 : layout === 'front' ? r0 + 2.6 : r0 + 1.6;
  // The front sight goes at the end of the handguard, or on the barrel itself (or the slide).
  const fx = slide ? muzzleX - 0.42 : guard ? r1 + guard - 0.45 : r1 + L - 0.5;
  const frontSight = { x: Math.max(opticX + 1.6, fx), y: railY, foot: slide ? top : guard ? guardR + 0.12 : s.barrel };

  const underY = pump ? pump.y - pump.r : slide ? -0.92 : guard ? -guardR * 0.93 : -s.barrel;
  const reach = pump ? pump.x1 - r1 : guard || L;
  const under = { x: slide ? (b.parts.underbarrel === 'ub_none' ? r1 + 1.45 : Math.max(r1 + 0.7, muzzleX - 1.5)) : r1 + Math.max(0.9, Math.min(reach - 1.6, 4)), y: underY };
  // Lights and lasers go on the right side of the handguard, or under a pistol's nose if that is free.
  const low = slide && !pump && b.parts.underbarrel === 'ub_none';
  const rail = pump
    ? { x: (pump.x0 + pump.x1) / 2, y: pump.y, z: pump.r }
    : low
      ? { x: Math.max(r1 + 0.75, muzzleX - (b.parts.rail === 'rail_none' ? 1.0 : 1.5)), y: underY, z: 0 }
      : { x: slide ? muzzleX - 1.4 : r1 + Math.max(0.9, reach - 1.35), y: slide ? -0.55 : 0, z: slide ? 0.45 : guard ? guardR * 0.93 : s.barrel };

  return { style, size, s, layout, oal: overallLength(b), stockIn, r0, r1, L, muzzleX, guard, guardR, pump, railY, cylinderY, grip, mag, optic: { x: opticX, y: railY }, frontSight, under, rail };
}

/** Which row of the picture a part's label goes in. */
export const labelSide = (slot: Slot | 'ammo' | 'cosmetics', layout: RifleLayout): 'top' | 'bottom' =>
  slot === 'action' || slot === 'chambering' || slot === 'barrel' || slot === 'muzzle' || slot === 'optic' || (slot === 'magazine' && layout === 'top') ? 'top' : 'bottom';
