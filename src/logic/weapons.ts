// Gun builds and their final stats, following the rules in WEAPONS_AND_ARMOR.md. No Phaser here.
//
// There is one gun. Any chambering goes with any action, barrel and stock; the physics decides
// whether the result is any good. A 9mm in a 16 in barrel gains little, a rifle round in a 4 in
// barrel is loud and slow, buckshot through a belt-fed action eats cash.
//
// Final stats = baseline + caliber + ammo variant + every part + barrel length + overall length.
// Percentage modifiers on the same stat add together, then apply to the baseline once. Noise is the
// exception: increases add, but each reduction multiplies, and noise never drops below 10% of the
// caliber's base value.
//
// Damage: muzzle velocity comes from the caliber and the barrel length; a hit does
// power x velocity / 100 (see logic/combat.ts for what armor does to it). Shells fire several
// pellets, each its own hit.
import { CONFIG } from '../config';
import { AMMO_AVAILABLE, AMMO_VARIANTS, CALIBERS, MAG_SHARE, REF_BARREL, defaultAmmo, pricePerRound, type AmmoVariantData, type CaliberData } from '../data/calibers';
import {
  BARREL,
  BASELINE,
  GUN_LENGTH,
  OLD_BARREL_IN,
  OLD_PART_IDS,
  PART,
  RIFLE_LAYOUTS,
  SLOTS,
  BASE_GUN,
  STARTER_RECIPES,
  defaultLayout,
  migrateCosmeticId,
  type FireMode,
  type ModStat,
  type PartData,
  type RifleLayout,
  type GunRecipe,
  type StarterGun,
  type Slot,
} from '../data/weaponParts';

/** The two guns you carry. Either can be any build. */
export type WeaponSlot = 'primary' | 'secondary';
export const WEAPON_SLOTS: WeaponSlot[] = ['primary', 'secondary'];
export const SLOT_LABEL: Record<WeaponSlot, string> = { primary: 'Primary', secondary: 'Secondary' };

/** How a build looks and sounds in the world: carried like a rifle, or like a pistol. Never a rule. */
export type GunShape = 'rifle' | 'pistol';

export interface CosmeticChoice {
  id: string;
  color?: number;
  text?: string;
}

export interface Build {
  parts: Record<Slot, string>; // slot -> part id
  barrelIn: number; // barrel length, inches, within the barrel profile's range
  layout: RifleLayout; // where the magazine sits
  ammo: string; // loaded ammo variant
  cosmetics: Record<string, CosmeticChoice>;
}

/** The base gun every other gun is built from (data/weaponParts.ts BASE_GUN). */
export function baseBuild(): Build {
  const parts = { ...BASE_GUN.parts };
  const cal = CALIBERS[PART[parts.chambering].caliber!];
  return { parts, barrelIn: BASE_GUN.barrelIn, layout: defaultLayout(cal.family, !!PART[parts.stock].stockIn), ammo: defaultAmmo(cal.id), cosmetics: {} };
}

/** The base gun with a recipe's parts swapped in (starting guns, enemy guns). An invalid recipe gives the base gun. */
export function recipeBuild(r: GunRecipe): Build {
  const b = baseBuild();
  const next: Build = { ...b, parts: { ...b.parts, ...r.parts } as Record<Slot, string>, barrelIn: r.barrelIn ?? b.barrelIn };
  const cal = buildCaliber(next);
  next.layout = r.layout ?? defaultLayout(cal.family, !!PART[next.parts.stock].stockIn, !!PART[next.parts.magazine].mag?.cylinder);
  next.ammo = r.ammo && AMMO_AVAILABLE[cal.id].includes(r.ammo) ? r.ammo : defaultAmmo(cal.id);
  return buildProblems(next).length ? b : next;
}

/** A starter gun: the 5.56 rifle or the 9mm pistol, both the base gun with starter parts. */
export function starterBuild(gun: StarterGun): Build {
  return recipeBuild(STARTER_RECIPES[gun]);
}

export interface WeaponStats {
  shape: GunShape;
  /** Small enough to hide under a jacket: a short barrel, and no stock or one that folds. */
  concealable: boolean;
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
  power: number; // one projectile's power (caliber x ammo)
  damage: number; // power x velocity / 100 per projectile, before armor
  pellets: number; // projectiles per shot
  cone: number; // degrees the pellets spread over, on top of the aim spread
  breach: boolean; // opens a closed door it hits
  blast: AmmoVariantData['blast'] | null; // explodes on contact
  jingle: number; // stuns whoever sees it burst this close, tiles (0 = it does not)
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
  oal: number; // overall length, inches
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

const parts = (b: Build): PartData[] => SLOTS.map((slot) => PART[b.parts[slot]]).filter(Boolean);
const slotPart = (b: Build, slot: Slot): PartData => PART[b.parts[slot]];

export function buildCaliber(b: Build): CaliberData {
  return CALIBERS[slotPart(b, 'chambering').caliber!];
}

// ---------------------------------------------------------------- length and layout

/** Overall length: receiver (from the layout) + barrel + muzzle device + stock. */
export function overallLength(b: Build): number {
  return RIFLE_LAYOUTS[b.layout].receiverIn + b.barrelIn + (slotPart(b, 'muzzle').muzzleIn ?? 0) + (slotPart(b, 'stock').stockIn ?? 0);
}

/** Handling change from overall length (fraction). */
export function lengthHandling(oal: number): number {
  const L = GUN_LENGTH;
  const d = oal - L.handlingRefOal;
  return d > 0 ? d * L.handlingPerInchOver : Math.min(L.handlingUnderCap, -d * L.handlingPerInchUnder);
}

/** The barrel lengths a build allows: the profile's range, cut to what keeps the gun under the length limit. */
export function barrelRange(b: Build): { min: number; max: number } {
  const profile = slotPart(b, 'barrel').barrel!;
  const rest = overallLength(b) - b.barrelIn;
  return { min: profile.minIn, max: Math.min(profile.maxIn, GUN_LENGTH.maxOal - rest) };
}

const interp = (table: readonly { in: number; v: number }[], x: number): number => {
  const c = Math.max(table[0].in, Math.min(table[table.length - 1].in, x));
  let i = 0;
  while (i < table.length - 2 && c > table[i + 1].in) i++;
  const t = (c - table[i].in) / (table[i + 1].in - table[i].in);
  return table[i].v + (table[i + 1].v - table[i].v) * t;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Barrel length effects (fractions) for this caliber. */
export function barrelEffects(cal: CaliberData, barrelIn: number): { spread: number; noise: number; range: number } {
  const ref = REF_BARREL[cal.family];
  return {
    spread: interp(BARREL.spread, barrelIn),
    noise: clamp(BARREL.noisePerLog * Math.log(ref / barrelIn), BARREL.noiseMin, BARREL.noiseMax),
    range: clamp(BARREL.rangePerLog * Math.log(barrelIn / ref), BARREL.rangeMin, BARREL.rangeMax),
  };
}

/** Muzzle velocity for a caliber from a barrel this long: v ~ 1 - exp(-L / k), equal to the caliber's at its reference length. */
export function muzzleVelocity(cal: CaliberData, barrelIn: number): number {
  const k = CONFIG.ballistics.barrelK[cal.family];
  const f = (L: number) => 1 - Math.exp(-L / k);
  return (cal.velocity * f(barrelIn)) / f(REF_BARREL[cal.family]);
}

/** Rounds a magazine part holds of this caliber. */
export function magCapacity(listed: number, cal: CaliberData): number {
  return Math.max(1, Math.floor(listed * MAG_SHARE[cal.class]));
}

// ---------------------------------------------------------------- validity

/** Why a build cannot take a magazine layout (empty when it can). */
export function layoutProblems(layout: RifleLayout, b: Build): string[] {
  const lay = RIFLE_LAYOUTS[layout];
  if (!lay) return [`Unknown magazine layout: ${layout}`];
  if (lay.needs === 'stock' && !slotPart(b, 'stock').stockIn) return ['A bullpup needs a stock for the action to sit in'];
  if (layout === 'grip' && slotPart(b, 'magazine').mag?.cylinder) return ['A revolver cylinder does not fit inside a grip'];
  if (lay.needs === 'pistol' && buildCaliber(b).family !== 'pistol') return [`A magazine in the grip needs a pistol-sized round, not ${buildCaliber(b).name}`];
  return [];
}

/** Everything wrong with a build (empty when it can be used). */
export function buildProblems(b: Build): string[] {
  const out: string[] = [];
  for (const slot of SLOTS) if (PART[b.parts[slot]]?.slot !== slot) out.push(`Nothing fitted as the ${slot}`);
  if (out.length) return out;
  const action = slotPart(b, 'action').action!;
  const cal = buildCaliber(b);
  const magPart = slotPart(b, 'magazine');
  const mag = magPart.mag;
  if (mag?.families && !mag.families.includes(cal.family)) {
    out.push(`A ${magPart.name.toLowerCase()} cannot take ${cal.name}: ${mag.families.map((f) => (f === 'shotgun' ? 'shells' : `${f} rounds`)).join(' and ')} only`);
  }
  if (mag?.needsModes && !mag.needsModes.includes(action.mode)) out.push(`${magPart.name} needs an automatic action`);
  if (b.layout === 'grip') {
    const max = slotPart(b, 'grip').maxMag;
    if (max !== undefined && mag && mag.capacity > max) out.push(`${slotPart(b, 'grip').name} grip fits magazines up to ${max} rounds`);
  }
  out.push(...layoutProblems(b.layout, b));
  const r = barrelRange(b);
  if (r.max < r.min - 1e-9) {
    out.push(`No ${slotPart(b, 'barrel').name.toLowerCase()} barrel fits: the gun would be over ${GUN_LENGTH.maxOal} in`);
  } else if (b.barrelIn < r.min - 1e-9 || b.barrelIn > r.max + 1e-9) {
    out.push(
      b.barrelIn > r.max && r.max < slotPart(b, 'barrel').barrel!.maxIn
        ? `A ${b.barrelIn} in barrel makes the gun over ${GUN_LENGTH.maxOal} in (longest that fits: ${r.max} in)`
        : `${slotPart(b, 'barrel').name} barrels run ${r.min} to ${r.max} in`,
    );
  }
  if (!AMMO_AVAILABLE[cal.id].includes(b.ammo)) out.push(`${AMMO_VARIANTS[b.ammo]?.name ?? b.ammo} is not made for ${cal.name}`);
  return out;
}

// ---------------------------------------------------------------- stats

export function computeStats(b: Build, suppressorShots: Record<string, number> = {}): WeaponStats {
  const base = BASELINE;
  const ps = parts(b);
  const action = slotPart(b, 'action').action!;
  const cal = buildCaliber(b);
  const variant = AMMO_VARIANTS[b.ammo] ?? AMMO_VARIANTS[defaultAmmo(cal.id)];
  const barrel = barrelEffects(cal, b.barrelIn);
  const profile = slotPart(b, 'barrel').barrel!;

  // ---- percentage modifiers
  const pct: Record<ModStat, number> = { range: 0, speed: 0, spread: 0, noise: 0, recoil: 0, sway: 0, handling: 0, reload: 0, flash: 0, settle: 0, zoom: 0, cone: 0 };
  const noiseCuts: number[] = []; // each multiplies
  const add = (stat: ModStat, v: number) => {
    if (stat === 'noise' && v < 0) noiseCuts.push(v);
    else pct[stat] += v;
  };
  for (const p of ps) for (const [k, v] of Object.entries(p.mods ?? {})) add(k as ModStat, v!);
  for (const [k, v] of Object.entries(variant.mods ?? {})) add(k as ModStat, v!);
  add('spread', barrel.spread);
  add('noise', barrel.noise);

  const lay = RIFLE_LAYOUTS[b.layout];
  pct.reload += lay.reload;
  pct.sway += lay.sway;
  pct.recoil += lay.recoil;
  pct.handling += lay.handling;
  const oal = overallLength(b);
  pct.handling += lengthHandling(oal);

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
  let capacity: number;
  let reload: number;
  let sides = 1;
  let swapReload: number | null = null;
  let perRoundReload: number | null = null;
  const mag = magPart.mag!;
  if (mag.cylinder) {
    capacity = cal.class === 'standard' ? mag.capacity : mag.capacity - 1;
    reload = mag.reload * (1 + pct.reload);
    perRoundReload = mag.cylinder.perRound * (1 + pct.reload);
  } else {
    capacity = magCapacity(mag.capacity, cal);
    reload = mag.reload * (1 + pct.reload);
    if (mag.sides) {
      sides = mag.sides;
      swapReload = (mag.swap ?? mag.reload) * (1 + pct.reload);
    }
  }

  // ---- ballistics: velocity from the barrel, then the ammo; damage is power x velocity
  const barrelVelocity = muzzleVelocity(cal, b.barrelIn);
  let velocity = barrelVelocity * (1 + pct.speed);
  if (variant.maxVelocity) velocity = Math.min(velocity, variant.maxVelocity);
  const power = cal.power * (variant.powerMulFor?.[cal.id] ?? variant.powerMul ?? 1);
  const range = cal.range * (barrelVelocity / cal.velocity) * (1 + barrel.range) * (1 + pct.range);

  const flag = <K extends keyof PartData>(k: K) => ps.some((p) => !!p[k]);
  const sum = (k: 'movingSpread' | 'hipSpread' | 'notAimingMove' | 'ready') => ps.reduce((s, p) => s + (p[k] ?? 0), 0);
  const weight = base.weight + b.barrelIn * profile.kgPerIn + ps.reduce((s, p) => s + p.weight, 0);
  const stockPart = slotPart(b, 'stock');
  const stocked = (stockPart.stockIn ?? 0) > 0;

  return {
    shape: stocked || oal >= GUN_LENGTH.longOal ? 'rifle' : 'pistol',
    concealable: b.barrelIn < CONFIG.conceal.maxBarrelIn && (!stocked || !!stockPart.folds),
    caliber: cal,
    ammo: variant.id,
    mode: action.mode,
    rate: action.mode === 'select' ? base.rate : action.rpm,
    autoRate: action.rpm,
    burst: action.burst ?? null,
    holdRecoil: action.holdRecoil ?? 0,
    holdSpread: action.holdSpread ?? 0,
    spread: base.spread * Math.max(0.1, 1 + pct.spread),
    recoil: base.recoil * cal.recoil * Math.max(0.1, 1 + pct.recoil),
    sway: base.sway * Math.max(0.1, 1 + pct.sway),
    range,
    speed: (cal.speed * velocity) / cal.velocity,
    velocity,
    power,
    damage: (power * velocity) / 100,
    pellets: variant.pellets ?? 1,
    cone: (variant.cone ?? 0) * Math.max(0, 1 + pct.cone),
    breach: !!variant.breach,
    blast: variant.blast ?? null,
    jingle: variant.jingle ?? 0,
    armorMul: variant.armorMul ?? 1,
    noise,
    flash: Math.max(0, base.flash * (1 + pct.flash)),
    handling: Math.max(0.2, 1 + pct.handling),
    ready: Math.max(0.05, base.readyBase + base.readyPerKg * weight + sum('ready')),
    capacity,
    sides,
    reload,
    swapReload,
    perRoundReload,
    weight,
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

/** Move speed multiplier from the weight of every gun you carry: each kg above the free weight costs `perKg`. */
export function weightSpeedMul(weightKg: number, freeKg = 4.5, perKg = 0.02): number {
  return Math.max(0.5, 1 - Math.max(0, weightKg - freeKg) * perKg);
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
 * Try installing a part. Where a swap keeps the build valid using parts you own (a magazine the
 * new grip or action can take, ammo made for a new caliber, a barrel cut to fit, the magazine
 * moving in front of the trigger when its layout no longer fits), it is done automatically. Otherwise the part is refused
 * with the reason.
 */
export function tryInstall(b: Build, partId: string, owned: ReadonlySet<string>): InstallCheck {
  const part = PART[partId];
  const next: Build = { ...b, parts: { ...b.parts, [part.slot]: partId }, cosmetics: b.cosmetics };
  const swaps: string[] = [];
  const own = (slot: Slot) => [...owned].map((id) => PART[id]).filter((p) => p && p.slot === slot);
  const action = PART[next.parts.action].action!;
  const cal = buildCaliber(next);

  // The layout no longer fits (no stock for a bullpup, no pistol round for the grip, a revolver
  // cylinder): the magazine goes in front of the trigger. Done before checking magazines, since the
  // grip only limits them there.
  if (layoutProblems(next.layout, next).length) {
    next.layout = 'front';
    swaps.push('magazine in front of the trigger');
  }
  // Magazines that need an automatic action, that the grip cannot take, or (a revolver cylinder)
  // that cannot take the round: swapped for the biggest owned magazine that fits.
  const gripMax = next.layout === 'grip' ? PART[next.parts.grip].maxMag : undefined;
  const magFits = (p: PartData) =>
    !(p.mag!.needsModes && !p.mag!.needsModes.includes(action.mode)) &&
    !(gripMax !== undefined && p.mag!.capacity > gripMax) &&
    !(p.mag!.families && !p.mag!.families.includes(cal.family));
  if (!magFits(PART[next.parts.magazine])) {
    if (part.slot === 'magazine') return refuse(b, buildProblems(next)[0] ?? 'Does not fit');
    const fallback = own('magazine')
      .filter(magFits)
      .sort((x, y) => y.mag!.capacity - x.mag!.capacity)[0];
    if (!fallback) return refuse(b, 'Needs a different magazine first');
    next.parts.magazine = fallback.id;
    swaps.push(fallback.name);
  }
  // A new caliber may not be sold in the loaded variant: back to its default load.
  if (!AMMO_AVAILABLE[cal.id].includes(next.ammo)) {
    next.ammo = defaultAmmo(cal.id);
    swaps.push(`${AMMO_VARIANTS[next.ammo].short} ammo`);
  }
  fitBarrel(next, swaps);
  const problems = buildProblems(next);
  if (problems.length) return refuse(b, problems[0]);
  return { ok: true, reason: null, build: next, swaps };
}

function refuse(b: Build, reason: string): InstallCheck {
  return { ok: false, reason, build: b, swaps: [] };
}

/** Cut the barrel to a length (snapped to the slider step), refusing lengths the build cannot take. */
export function trySetBarrel(b: Build, barrelIn: number): InstallCheck {
  const next = { ...b, barrelIn: Math.round(barrelIn / BARREL.stepIn) * BARREL.stepIn };
  const problems = buildProblems(next);
  return problems.length ? refuse(b, problems[0]) : { ok: true, reason: null, build: next, swaps: [] };
}

/** Move the magazine (front, bullpup, top or grip), cutting the barrel if it no longer fits. */
export function trySetLayout(b: Build, layout: RifleLayout): InstallCheck {
  const next = { ...b, layout };
  const swaps: string[] = [];
  fitBarrel(next, swaps);
  const problems = buildProblems(next);
  return problems.length ? refuse(b, problems[0]) : { ok: true, reason: null, build: next, swaps };
}

// ---------------------------------------------------------------- old saves

const OLD_COSMETIC_SLOTS: Record<string, string> = { grips: 'furniture', lanyard: 'sling', baseplate: 'wraps' };

/** An old part id as today's, or null if it means nothing now. */
export const migratePartId = (id: string): string | null => (PART[id] ? id : (OLD_PART_IDS[id] ?? null));

/**
 * Any saved build, today's or from before the rifle and pistol became one gun (or before barrels
 * were cut on the bench), as a valid build. What cannot be saved falls back to the template.
 */
export function migrateBuild(raw: unknown, fallback: StarterGun = 'rifle'): Build {
  const old = (raw && typeof raw === 'object' ? raw : {}) as {
    weapon?: string;
    parts?: Record<string, string>;
    barrelIn?: number;
    layout?: string;
    magPos?: number;
    ammo?: string;
    cosmetics?: Record<string, CosmeticChoice>;
  };
  const template: StarterGun = old.weapon === 'pistol' ? 'pistol' : old.weapon === 'rifle' ? 'rifle' : fallback;
  const out = starterBuild(template);
  let oldBarrelIn: number | undefined;
  let cylinder: string | null = null;
  for (const id of Object.values(old.parts ?? {})) {
    const now = typeof id === 'string' ? migratePartId(id) : null;
    if (!now) continue;
    // The revolver cylinder was once an action: it wins over the gun's old magazine.
    if (PART[now].mag?.cylinder) cylinder = now;
    else out.parts[PART[now].slot] = now;
    oldBarrelIn ??= OLD_BARREL_IN[id];
  }
  if (cylinder) out.parts.magazine = cylinder;
  out.barrelIn = typeof old.barrelIn === 'number' ? old.barrelIn : (oldBarrelIn ?? out.barrelIn);
  const cal = buildCaliber(out);
  // 'conventional' was the old name for front, and a plain handgun then drew its magazine in the grip.
  const natural = defaultLayout(cal.family, !!PART[out.parts.stock].stockIn, !!PART[out.parts.magazine].mag?.cylinder);
  const oldBullpup = !old.layout && old.weapon === 'rifle' && (old.magPos ?? 0.5) < 0.25;
  const saved = oldBullpup ? 'bullpup' : !old.layout || old.layout === 'conventional' ? natural : old.layout;
  out.layout = saved in RIFLE_LAYOUTS ? (saved as RifleLayout) : natural;
  if (layoutProblems(out.layout, out).length) out.layout = 'front';
  out.ammo = old.ammo && AMMO_AVAILABLE[cal.id].includes(old.ammo) ? old.ammo : defaultAmmo(cal.id);
  for (const [slot, choice] of Object.entries(old.cosmetics ?? {})) {
    const id = choice && migrateCosmeticId(choice.id);
    if (id) out.cosmetics[OLD_COSMETIC_SLOTS[slot] ?? slot] = { ...choice, id };
  }
  fitBarrel(out, []);
  if (buildProblems(out).length) return { ...starterBuild(template), cosmetics: out.cosmetics };
  return out;
}

/** Old part ids in an owned list as today's, plus every starter part except those in `notGiven`. */
export function migrateOwnedParts(owned: readonly string[], notGiven: readonly string[] = []): string[] {
  const starters = Object.values(PART)
    .filter((p) => p.starter && !notGiven.includes(p.id))
    .map((p) => p.id);
  return [...new Set([...owned.map(migratePartId).filter((id): id is string => !!id), ...starters])];
}
