// Weapon builds and their final stats, following the rules in WEAPONS_AND_ARMOR.md. No Phaser here.
//
// Final stats = baseline + caliber + ammo variant + every part. Percentage modifiers on the same
// stat add together, then apply to the baseline once. Noise is the exception: increases add, but
// each reduction multiplies, and noise never drops below 10% of the caliber's base value.
import {
  AMMO_AVAILABLE,
  AMMO_VARIANTS,
  BIG_CLASSES,
  BIG_CLASS_MAG_SHARE,
  CALIBERS,
  pricePerRound,
  type CaliberData,
  type WeaponKind,
} from '../data/calibers';
import { BASELINES, MAG_PLACEMENT, PART, SLOTS, starterParts, type FireMode, type ModStat, type PartData } from '../data/weaponParts';

export interface CosmeticChoice {
  id: string;
  color?: number;
  text?: string;
}

export interface Build {
  weapon: WeaponKind;
  parts: Record<string, string>; // slot -> part id
  magPos: number; // rifle magazine position 0 (rear) .. 1 (front)
  ammo: string; // loaded ammo variant
  cosmetics: Record<string, CosmeticChoice>;
}

export function starterBuild(weapon: WeaponKind): Build {
  return { weapon, parts: starterParts(weapon), magPos: 0.5, ammo: 'fmj', cosmetics: {} };
}

export interface WeaponStats {
  weapon: WeaponKind;
  caliber: CaliberData;
  ammo: string;
  mode: FireMode;
  rate: number; // RPM (semi rate for select-fire)
  autoRate: number; // RPM when firing full-auto
  burst: { count: number; rpm: number; delay: number } | null;
  holdRecoil: number;
  holdSpread: number;
  spread: number; // degrees, full cone
  recoil: number; // degrees per shot
  sway: number; // degrees
  range: number; // tiles
  speed: number; // tiles per second
  noise: number; // tiles
  flash: number; // tiles
  handling: number; // 1 = 100%
  ready: number; // seconds
  capacity: number; // per magazine (per side for dual magazines)
  sides: number; // 2 for dual-clamp magazines
  reload: number; // seconds for a full reload
  swapReload: number | null; // dual clamp: seconds to swap to the second magazine
  perRoundReload: number | null; // revolvers: seconds per round loaded by hand
  weight: number; // kg
  oal: number | null; // rifle overall length, inches
  pv: number;
  wound: number;
  bleed: number;
  lessLethal: boolean;
  tranq: boolean;
  zoom: number; // fraction added to the aim look-ahead
  settle: number; // seconds to settle the aim
  pricePerRound: number;
  suppressor: { id: string; shots: number; limit: number } | null;
  wear: number; // suppressor wear per shot
  woundSway: number; // multiplier on the arm-wound sway penalty
  movingSpread: number;
  hipSpread: number;
  notAimingMove: number;
  bipod: { sway: number; recoil: number; after: number } | null;
  laser: boolean;
  flashlight: boolean;
  thermal: boolean;
  nightSight: boolean;
  narrowView: boolean;
  bayonet: boolean;
}

const parts = (b: Build): PartData[] => SLOTS[b.weapon].map((slot) => PART[b.parts[slot]]).filter(Boolean);
const slotPart = (b: Build, slot: string): PartData => PART[b.parts[slot]];

export function buildCaliber(b: Build): CaliberData {
  return CALIBERS[slotPart(b, 'chambering').caliber!];
}

/** Rifle: chamber offset, overall length and the longest barrel that still fits. */
export function chamberOffset(magPos: number): number {
  return MAG_PLACEMENT.chamberBase + MAG_PLACEMENT.chamberPerP * magPos;
}

export function overallLength(magPos: number, barrelIn: number, muzzleIn: number): number {
  return chamberOffset(magPos) + barrelIn + muzzleIn;
}

export function longestBarrel(magPos: number, muzzleIn: number): number {
  return MAG_PLACEMENT.maxOal - chamberOffset(magPos) - muzzleIn;
}

/** Handling change from overall length (fraction). */
export function lengthHandling(oal: number): number {
  const d = oal - MAG_PLACEMENT.handlingRefOal;
  return d > 0 ? d * MAG_PLACEMENT.handlingPerInchOver : Math.min(MAG_PLACEMENT.handlingUnderCap, -d * MAG_PLACEMENT.handlingPerInchUnder);
}

/** Balance modifiers from the magazine position, interpolated between the anchors. */
export function placementBalance(magPos: number): { reload: number; sway: number; recoil: number; name: string } {
  const a = MAG_PLACEMENT.anchors;
  const p = Math.max(0, Math.min(1, magPos));
  for (let i = 0; i < a.length - 1; i++) {
    if (p <= a[i + 1].p) {
      const t = (p - a[i].p) / (a[i + 1].p - a[i].p);
      const lerp = (k: 'reload' | 'sway' | 'recoil') => a[i][k] + (a[i + 1][k] - a[i][k]) * t;
      const name = (t < 0.5 ? a[i] : a[i + 1]).name;
      return { reload: lerp('reload'), sway: lerp('sway'), recoil: lerp('recoil'), name };
    }
  }
  const last = a[a.length - 1];
  return { reload: last.reload, sway: last.sway, recoil: last.recoil, name: last.name };
}

/** Everything wrong with a build (empty when it can be used). */
export function buildProblems(b: Build): string[] {
  const out: string[] = [];
  const action = slotPart(b, 'action').action!;
  const cal = buildCaliber(b);
  if (!action.accepts.includes(cal.class)) {
    out.push(`${slotPart(b, 'action').name} does not take ${cal.name} (${cal.class} rounds)`);
  }
  const mag = slotPart(b, 'magazine')?.mag;
  if (mag?.needsModes && !mag.needsModes.includes(action.mode)) {
    out.push(`${slotPart(b, 'magazine').name} needs a full-auto or select-fire action`);
  }
  if (b.weapon === 'pistol' && !action.cylinder) {
    const max = slotPart(b, 'grip').maxMag;
    if (max !== undefined && mag && mag.capacity > max) out.push(`${slotPart(b, 'grip').name} grip fits magazines up to ${max} rounds`);
  }
  if (b.weapon === 'rifle') {
    const oal = overallLength(b.magPos, slotPart(b, 'barrel').barrelIn!, slotPart(b, 'muzzle').muzzleIn ?? 0);
    if (oal > MAG_PLACEMENT.maxOal + 1e-9) out.push(`Overall length ${oal.toFixed(1)} in is over the ${MAG_PLACEMENT.maxOal} in limit`);
  }
  if (!AMMO_AVAILABLE[cal.id].includes(b.ammo)) out.push(`${AMMO_VARIANTS[b.ammo].name} is not made for ${cal.name}`);
  return out;
}

export function computeStats(b: Build, suppressorShots: Record<string, number> = {}): WeaponStats {
  const base = BASELINES[b.weapon];
  const ps = parts(b);
  const actionPart = slotPart(b, 'action');
  const action = actionPart.action!;
  const cal = buildCaliber(b);
  const variant = AMMO_VARIANTS[b.ammo] ?? AMMO_VARIANTS.fmj;

  // ---- percentage modifiers
  const pct: Record<ModStat, number> = { range: 0, speed: 0, spread: 0, noise: 0, recoil: 0, sway: 0, handling: 0, reload: 0, flash: 0, settle: 0, zoom: 0 };
  const noiseCuts: number[] = []; // each multiplies
  const add = (stat: ModStat, v: number) => {
    if (stat === 'noise' && v < 0) noiseCuts.push(v);
    else pct[stat] += v;
  };
  for (const p of ps) for (const [k, v] of Object.entries(p.mods ?? {})) add(k as ModStat, v!);
  for (const [k, v] of Object.entries(variant.mods ?? {})) add(k as ModStat, v!);

  let oal: number | null = null;
  if (b.weapon === 'rifle') {
    const bal = placementBalance(b.magPos);
    pct.reload += bal.reload;
    pct.sway += bal.sway;
    pct.recoil += bal.recoil;
    oal = overallLength(b.magPos, slotPart(b, 'barrel').barrelIn!, slotPart(b, 'muzzle').muzzleIn ?? 0);
    pct.handling += lengthHandling(oal);
  }

  // ---- suppressor: works better with subsonic rounds, wears out past its shot limit
  const supPart = ps.find((p) => p.suppressor);
  let suppressor: WeaponStats['suppressor'] = null;
  if (supPart) {
    const s = supPart.suppressor!;
    const subsonic = !!variant.subsonic || !!cal.nativeSubsonic;
    const shots = suppressorShots[supPart.id] ?? 0;
    const worn = Math.max(0, shots - s.shots) / 100;
    const reduction = Math.max(0, (subsonic ? s.subsonic : s.reduction) - 0.1 * worn);
    noiseCuts.push(-reduction);
    suppressor = { id: supPart.id, shots, limit: s.shots };
  }
  const noiseInc = pct.noise;
  const noise = Math.max(
    cal.noise * 0.1,
    noiseCuts.reduce((n, c) => n * (1 + c), cal.noise * (1 + noiseInc)),
  );

  // ---- magazine / cylinder
  const magPart = slotPart(b, 'magazine');
  const big = BIG_CLASSES.includes(cal.class);
  let capacity: number;
  let reload: number;
  let sides = 1;
  let swapReload: number | null = null;
  let perRoundReload: number | null = null;
  if (action.cylinder) {
    capacity = action.cylinder.capacity;
    reload = action.cylinder.reload * (1 + pct.reload);
    perRoundReload = action.cylinder.perRound * (1 + pct.reload);
  } else {
    const mag = magPart.mag!;
    capacity = big ? Math.floor(mag.capacity * BIG_CLASS_MAG_SHARE) : mag.capacity;
    reload = mag.reload * (1 + pct.reload);
    if (mag.sides) {
      sides = mag.sides;
      swapReload = (mag.swap ?? mag.reload) * (1 + pct.reload);
    }
  }

  const clampPv = (v: number) => Math.max(0, Math.min(5, v));
  let pv = cal.pv + (variant.pv && !(variant.pvExempt ?? []).includes(cal.id) ? variant.pv : 0);
  if (variant.lessLethal) pv = 0;
  const wound = Math.max(1, Math.min(3, cal.wound + (variant.wound ?? 0)));
  const flag = <K extends keyof PartData>(k: K) => ps.some((p) => !!p[k]);
  const sum = (k: 'movingSpread' | 'hipSpread' | 'notAimingMove' | 'ready') => ps.reduce((s, p) => s + (p[k] ?? 0), 0);

  return {
    weapon: b.weapon,
    caliber: cal,
    ammo: variant.id,
    mode: action.mode,
    rate: action.mode === 'select' ? BASELINES[b.weapon].rate : action.rpm,
    autoRate: action.rpm,
    burst: action.burst ?? null,
    holdRecoil: action.holdRecoil ?? 0,
    holdSpread: action.holdSpread ?? 0,
    spread: base.spread * (1 + pct.spread),
    recoil: base.recoil * cal.recoil * (1 + pct.recoil),
    sway: base.sway * (1 + pct.sway),
    range: cal.range * (1 + pct.range),
    speed: cal.speed * (1 + pct.speed),
    noise,
    flash: Math.max(0, base.flash * (1 + pct.flash)),
    handling: Math.max(0.2, 1 + pct.handling),
    ready: Math.max(0.05, base.ready + sum('ready')),
    capacity,
    sides,
    reload,
    swapReload,
    perRoundReload,
    weight: base.weight + ps.reduce((s, p) => s + p.weight, 0),
    oal,
    pv: clampPv(pv),
    wound,
    bleed: variant.bleed ?? 1,
    lessLethal: !!variant.lessLethal,
    tranq: !!variant.tranq,
    zoom: pct.zoom,
    settle: base.settle * (1 + pct.settle),
    pricePerRound: pricePerRound(cal.id, variant.id),
    suppressor,
    wear: variant.wear ?? 1,
    woundSway: ps.reduce((m, p) => m * (p.woundSway ?? 1), 1),
    movingSpread: sum('movingSpread'),
    hipSpread: sum('hipSpread'),
    notAimingMove: sum('notAimingMove'),
    bipod: ps.find((p) => p.bipod)?.bipod ?? null,
    laser: flag('laser'),
    flashlight: flag('flashlight'),
    thermal: flag('thermal'),
    nightSight: flag('nightSight'),
    narrowView: flag('narrowView'),
    bayonet: flag('bayonet'),
  };
}

/** Move speed multiplier from the weapon in hand: each kg above 3.0 costs 1.5%. */
export function weightSpeedMul(weightKg: number, freeKg = 3.0, perKg = 0.015): number {
  return 1 - Math.max(0, weightKg - freeKg) * perKg;
}

export interface InstallCheck {
  ok: boolean;
  reason: string | null;
  build: Build; // the build after installing (with any automatic swaps)
  swaps: string[]; // parts swapped automatically to keep the build valid
}

/**
 * Try installing a part. Where a swap keeps the build valid using parts you own (e.g. a new action
 * that needs another chambering kit, or ammo not made for a new caliber), it is done automatically.
 * Otherwise the part is refused with the reason.
 */
export function tryInstall(b: Build, partId: string, owned: ReadonlySet<string>): InstallCheck {
  const part = PART[partId];
  const next: Build = { ...b, parts: { ...b.parts, [part.slot]: partId }, cosmetics: b.cosmetics };
  const swaps: string[] = [];
  const own = (slot: string) => [...owned].map((id) => PART[id]).filter((p) => p && p.weapon === b.weapon && p.slot === slot);

  // The action decides which caliber class is accepted.
  const action = PART[next.parts.action].action!;
  if (!action.accepts.includes(buildCaliber(next).class)) {
    if (part.slot === 'chambering') {
      const needs = PARTS_ACCEPTING(b.weapon, buildCaliber(next).class);
      return refuse(b, `Needs ${needs}`);
    }
    const kit = own('chambering').find((p) => action.accepts.includes(CALIBERS[p.caliber!].class));
    if (!kit) return refuse(b, `Needs a ${action.accepts.join(' or ')} chambering kit`);
    next.parts.chambering = kit.id;
    swaps.push(kit.name);
  }
  // Magazines that need an automatic action.
  const mag = PART[next.parts.magazine]?.mag;
  if (mag?.needsModes && !mag.needsModes.includes(action.mode)) {
    if (part.slot === 'magazine') return refuse(b, 'Needs a full-auto or select-fire action');
    const fallback = own('magazine').find((p) => !p.mag!.needsModes);
    if (!fallback) return refuse(b, 'Needs a different magazine first');
    next.parts.magazine = fallback.id;
    swaps.push(fallback.name);
  }
  // A new caliber may not be sold in the loaded variant: fall back to FMJ.
  if (!AMMO_AVAILABLE[buildCaliber(next).id].includes(next.ammo)) {
    next.ammo = 'fmj';
    swaps.push('FMJ ammo');
  }
  const problems = buildProblems(next);
  if (problems.length) return refuse(b, problems[0]);
  return { ok: true, reason: null, build: next, swaps };
}

function refuse(b: Build, reason: string): InstallCheck {
  return { ok: false, reason, build: b, swaps: [] };
}

function PARTS_ACCEPTING(weapon: WeaponKind, cls: string): string {
  const names = Object.values(PART)
    .filter((p) => p.weapon === weapon && p.slot === 'action' && p.action!.accepts.includes(cls as never))
    .map((p) => p.name.toLowerCase());
  return `a ${names.join(' or ')} action`;
}

/** Set the rifle magazine position, refusing positions that make the rifle too long. */
export function trySetMagPos(b: Build, magPos: number): InstallCheck {
  const next = { ...b, magPos: Math.max(0, Math.min(1, magPos)) };
  const problems = buildProblems(next);
  return problems.length ? refuse(b, problems[0]) : { ok: true, reason: null, build: next, swaps: [] };
}
