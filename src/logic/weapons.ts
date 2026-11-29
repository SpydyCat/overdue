// Weapon builds and their final stats, following the rules in WEAPONS_AND_ARMOR.md. No Phaser here.
//
// Final stats = baseline + caliber + ammo variant + every part + barrel length. Percentage modifiers
// on the same stat add together, then apply to the baseline once. Noise is the exception: increases
// add, but each reduction multiplies, and noise never drops below 10% of the caliber's base value.
//
// Damage: muzzle velocity comes from the caliber and the barrel length; a hit does
// power x velocity / 100 (see logic/combat.ts for what armor does to it).
import { CONFIG } from '../config';
import { AMMO_AVAILABLE, AMMO_VARIANTS, BIG_CLASSES, BIG_CLASS_MAG_SHARE, CALIBERS, pricePerRound, type CaliberData, type WeaponKind } from '../data/calibers';
import {
  BARREL_LENGTH,
  BASELINES,
  PART,
  RIFLE_LAYOUTS,
  RIFLE_LENGTH,
  SLOTS,
  starterParts,
  type BarrelAnchor,
  type FireMode,
  type ModStat,
  type PartData,
  type RifleLayout,
} from '../data/weaponParts';

export interface CosmeticChoice {
  id: string;
  color?: number;
  text?: string;
}

export interface Build {
  weapon: WeaponKind;
  parts: Record<string, string>; // slot -> part id
  barrelIn: number; // barrel length, inches, within the barrel profile's range
  layout: RifleLayout; // rifle: where the magazine sits (pistols ignore it)
  ammo: string; // loaded ammo variant
  cosmetics: Record<string, CosmeticChoice>;
}

export function starterBuild(weapon: WeaponKind): Build {
  return { weapon, parts: starterParts(weapon), barrelIn: BARREL_LENGTH[weapon].refIn, layout: 'conventional', ammo: 'fmj', cosmetics: {} };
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
  speed: number; // tiles per second on screen
  velocity: number; // m/s at the muzzle
  power: number; // the round's power (caliber x ammo)
  damage: number; // power x velocity / 100, before armor
  armorMul: number; // how hard armor slows this round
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
  barrelIn: number;
  oal: number | null; // rifle overall length, inches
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

// ---------------------------------------------------------------- length and layout

/** Rifle overall length: chamber offset (from the layout) + barrel + muzzle device. */
export function overallLength(layout: RifleLayout, barrelIn: number, muzzleIn: number): number {
  return RIFLE_LAYOUTS[layout].chamberIn + barrelIn + muzzleIn;
}

/** Handling change from overall length (fraction). */
export function lengthHandling(oal: number): number {
  const L = RIFLE_LENGTH;
  const d = oal - L.handlingRefOal;
  return d > 0 ? d * L.handlingPerInchOver : Math.min(L.handlingUnderCap, -d * L.handlingPerInchUnder);
}

/** The barrel lengths a build allows: the profile's range, and for rifles what fits under 42 in. */
export function barrelRange(b: Build): { min: number; max: number } {
  const profile = slotPart(b, 'barrel').barrel!;
  let max = profile.maxIn;
  if (b.weapon === 'rifle') {
    max = Math.min(max, RIFLE_LENGTH.maxOal - RIFLE_LAYOUTS[b.layout].chamberIn - (slotPart(b, 'muzzle').muzzleIn ?? 0));
  }
  return { min: profile.minIn, max };
}

/** Barrel length effects (fractions), interpolated between the anchors. */
export function barrelEffects(weapon: WeaponKind, barrelIn: number): Omit<BarrelAnchor, 'in'> {
  const a = BARREL_LENGTH[weapon].anchors;
  const x = Math.max(a[0].in, Math.min(a[a.length - 1].in, barrelIn));
  let i = 0;
  while (i < a.length - 2 && x > a[i + 1].in) i++;
  const t = (x - a[i].in) / (a[i + 1].in - a[i].in);
  const lerp = (k: 'range' | 'spread' | 'noise' | 'handling' | 'weight') => a[i][k] + (a[i + 1][k] - a[i][k]) * t;
  return { range: lerp('range'), spread: lerp('spread'), noise: lerp('noise'), handling: lerp('handling'), weight: lerp('weight') };
}

/** Muzzle velocity for a caliber from a barrel this long: v ~ 1 - exp(-L / k), equal to the caliber's at the reference length. */
export function muzzleVelocity(cal: CaliberData, barrelIn: number): number {
  const k = CONFIG.ballistics.barrelK[cal.weapon];
  const f = (L: number) => 1 - Math.exp(-L / k);
  return (cal.velocity * f(barrelIn)) / f(BARREL_LENGTH[cal.weapon].refIn);
}

// ---------------------------------------------------------------- validity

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
  const r = barrelRange(b);
  if (r.max < r.min - 1e-9) {
    out.push(`No ${slotPart(b, 'barrel').name.toLowerCase()} barrel fits: the rifle would be over ${RIFLE_LENGTH.maxOal} in`);
  } else if (b.barrelIn < r.min - 1e-9 || b.barrelIn > r.max + 1e-9) {
    out.push(
      b.weapon === 'rifle' && b.barrelIn > r.max
        ? `A ${b.barrelIn} in barrel makes the rifle over ${RIFLE_LENGTH.maxOal} in (longest that fits: ${r.max} in)`
        : `${slotPart(b, 'barrel').name} barrels run ${r.min} to ${r.max} in`,
    );
  }
  if (!AMMO_AVAILABLE[cal.id].includes(b.ammo)) out.push(`${AMMO_VARIANTS[b.ammo].name} is not made for ${cal.name}`);
  return out;
}

// ---------------------------------------------------------------- stats

export function computeStats(b: Build, suppressorShots: Record<string, number> = {}): WeaponStats {
  const base = BASELINES[b.weapon];
  const ps = parts(b);
  const action = slotPart(b, 'action').action!;
  const cal = buildCaliber(b);
  const variant = AMMO_VARIANTS[b.ammo] ?? AMMO_VARIANTS.fmj;
  const barrel = barrelEffects(b.weapon, b.barrelIn);

  // ---- percentage modifiers
  const pct: Record<ModStat, number> = { range: 0, speed: 0, spread: 0, noise: 0, recoil: 0, sway: 0, handling: 0, reload: 0, flash: 0, settle: 0, zoom: 0 };
  const noiseCuts: number[] = []; // each multiplies
  const add = (stat: ModStat, v: number) => {
    if (stat === 'noise' && v < 0) noiseCuts.push(v);
    else pct[stat] += v;
  };
  for (const p of ps) for (const [k, v] of Object.entries(p.mods ?? {})) add(k as ModStat, v!);
  for (const [k, v] of Object.entries(variant.mods ?? {})) add(k as ModStat, v!);
  for (const k of ['range', 'spread', 'noise', 'handling'] as const) if (barrel[k]) add(k, barrel[k]);

  let oal: number | null = null;
  if (b.weapon === 'rifle') {
    const lay = RIFLE_LAYOUTS[b.layout];
    pct.reload += lay.reload;
    pct.sway += lay.sway;
    pct.recoil += lay.recoil;
    oal = overallLength(b.layout, b.barrelIn, slotPart(b, 'muzzle').muzzleIn ?? 0);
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
  const noise = Math.max(
    cal.noise * 0.1,
    noiseCuts.reduce((n, c) => n * (1 + c), cal.noise * (1 + pct.noise)),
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

  // ---- ballistics: velocity from the barrel, then the ammo; damage is power x velocity
  let velocity = muzzleVelocity(cal, b.barrelIn) * (1 + pct.speed);
  if (variant.maxVelocity) velocity = Math.min(velocity, variant.maxVelocity);
  const power = cal.power * (variant.powerMulFor?.[cal.id] ?? variant.powerMul ?? 1);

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
    speed: (cal.speed * velocity) / cal.velocity,
    velocity,
    power,
    damage: (power * velocity) / 100,
    armorMul: variant.armorMul ?? 1,
    noise,
    flash: Math.max(0, base.flash * (1 + pct.flash)),
    handling: Math.max(0.2, 1 + pct.handling),
    ready: Math.max(0.05, base.ready + sum('ready')),
    capacity,
    sides,
    reload,
    swapReload,
    perRoundReload,
    weight: base.weight + barrel.weight + ps.reduce((s, p) => s + p.weight, 0),
    barrelIn: b.barrelIn,
    oal,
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

// ---------------------------------------------------------------- changing a build

export interface InstallCheck {
  ok: boolean;
  reason: string | null;
  build: Build; // the build after installing (with any automatic swaps)
  swaps: string[]; // parts swapped automatically to keep the build valid
}

/** Bring the barrel length back inside what the build allows, noting any change. */
function fitBarrel(next: Build, swaps: string[]): void {
  const r = barrelRange(next);
  if (r.max < r.min) return; // nothing fits; buildProblems reports it
  const fitted = Math.max(r.min, Math.min(r.max, next.barrelIn));
  if (fitted !== next.barrelIn) {
    swaps.push(`barrel ${fitted < next.barrelIn ? 'cut' : 'lengthened'} to ${fitted} in`);
    next.barrelIn = fitted;
  }
}

/**
 * Try installing a part. Where a swap keeps the build valid using parts you own (e.g. a new action
 * that needs another chambering kit, ammo not made for a new caliber, or a barrel that has to be
 * cut to fit), it is done automatically. Otherwise the part is refused with the reason.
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
  fitBarrel(next, swaps);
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

/** Cut the barrel to a length (snapped to the slider step), refusing lengths the build cannot take. */
export function trySetBarrel(b: Build, barrelIn: number): InstallCheck {
  const step = BARREL_LENGTH[b.weapon].stepIn;
  const next = { ...b, barrelIn: Math.round(barrelIn / step) * step };
  const problems = buildProblems(next);
  return problems.length ? refuse(b, problems[0]) : { ok: true, reason: null, build: next, swaps: [] };
}

/** Switch the rifle between a conventional and a bullpup layout, cutting the barrel if it no longer fits. */
export function trySetLayout(b: Build, layout: RifleLayout): InstallCheck {
  const next = { ...b, layout };
  const swaps: string[] = [];
  fitBarrel(next, swaps);
  const problems = buildProblems(next);
  return problems.length ? refuse(b, problems[0]) : { ok: true, reason: null, build: next, swaps };
}

// ---------------------------------------------------------------- old saves

const OLD_BARRELS: Record<string, [string, number]> = {
  r_bar_8: ['r_bar_std', 8],
  r_bar_12: ['r_bar_std', 12],
  r_bar_16: ['r_bar_std', 16],
  r_bar_16h: ['r_bar_heavy', 16],
  r_bar_20: ['r_bar_std', 20],
  r_bar_26: ['r_bar_long', 26],
  p_bar_25: ['p_bar_std', 2.5],
  p_bar_35: ['p_bar_std', 3.5],
  p_bar_45: ['p_bar_std', 4.5],
  p_bar_55: ['p_bar_std', 5.5],
  p_bar_7: ['p_bar_match', 7],
};

/** Saves from before barrel lengths and layouts: fixed barrels become a profile and a length. */
export function migrateBuild(b: Build & { magPos?: number }): Build {
  const out: Build & { magPos?: number } = { ...b, parts: { ...b.parts } };
  const old = OLD_BARRELS[out.parts.barrel];
  if (old) {
    out.parts.barrel = old[0];
    out.barrelIn ??= old[1];
  }
  out.barrelIn ??= BARREL_LENGTH[b.weapon].refIn;
  out.layout ??= (out.magPos ?? 0.5) < 0.25 ? 'bullpup' : 'conventional';
  delete out.magPos;
  return out;
}

/** Old fixed-barrel part ids in an owned list, as the profile ids that replaced them. */
export function migrateOwnedParts(owned: string[]): string[] {
  return [...new Set(owned.map((id) => OLD_BARRELS[id]?.[0] ?? id))];
}
