// The gun and every part, from WEAPONS_AND_ARMOR.md. There is one gun: whether it ends up a
// pocket pistol, a carbine or a buckshot machine gun depends only on the parts. One record per
// part, so adding a part needs no new code. Percentage modifiers are fractions (-0.1 = -10%) and
// add together per stat before applying once; noise reductions multiply instead (logic/weapons.ts).
import type { CaliberFamily } from './calibers';

export type FireMode = 'semi' | 'burst' | 'auto' | 'select' | 'bolt' | 'pump';

export type ModStat = 'range' | 'speed' | 'spread' | 'noise' | 'recoil' | 'sway' | 'handling' | 'reload' | 'flash' | 'settle' | 'zoom' | 'cone';
export type Mods = Partial<Record<ModStat, number>>;

/** The bare gun before parts: a receiver with a fixed stock and iron sights. */
export interface WeaponBaseline {
  rate: number; // RPM for semi-auto on select-fire actions
  spread: number; // degrees, full cone width, from a 4.5 in barrel (longer barrels tighten it)
  recoil: number; // degrees of cone widening per shot, with a fixed stock
  sway: number; // degrees, with a fixed stock
  flash: number; // tiles
  weight: number; // kg: the receiver alone
  settle: number; // seconds to settle the aim with iron sights
  /** Seconds to raise the gun: base plus this much per kg. */
  readyBase: number;
  readyPerKg: number;
}

export const BASELINE: WeaponBaseline = { rate: 280, spread: 5.0, recoil: 2.0, sway: 1.5, flash: 10, weight: 0.6, settle: 0.15, readyBase: 0.1, readyPerKg: 0.11 };

export const SLOTS = ['action', 'chambering', 'barrel', 'stock', 'grip', 'magazine', 'muzzle', 'optic', 'underbarrel', 'rail'] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_NAMES: Record<Slot, string> = {
  action: 'Action',
  chambering: 'Chambering',
  barrel: 'Barrel',
  stock: 'Stock',
  grip: 'Grip',
  magazine: 'Magazine',
  muzzle: 'Muzzle',
  optic: 'Optic',
  underbarrel: 'Underbarrel',
  rail: 'Rail',
};

export interface PartData {
  id: string;
  slot: Slot;
  name: string;
  /** Purchase price. A starter part with a price can be sold and bought back; null means it cannot. */
  cost: number | null;
  starter?: boolean;
  weight: number; // kg the part itself adds
  mods?: Mods;
  effect: string; // shown in the workbench
  action?: {
    mode: FireMode;
    rpm: number;
    burst?: { count: number; rpm: number; delay: number };
    holdRecoil?: number; // recoil builds by up to this much over sustained fire
    holdSpread?: number; // spread while holding the trigger
  };
  caliber?: string;
  barrel?: { minIn: number; maxIn: number; kgPerIn: number }; // barrel profile: the lengths it can be cut to
  stockIn?: number; // stock length added to the gun, in
  folds?: boolean; // folds away: a gun with it can still be concealed
  muzzleIn?: number;
  mag?: {
    capacity: number;
    reload: number;
    sides?: number;
    swap?: number;
    needsModes?: FireMode[];
    /** A revolver cylinder: loaded a round at a time; holds one fewer big round or shell. */
    cylinder?: { perRound: number };
    families?: CaliberFamily[]; // only these families fit (unset: any)
  };
  suppressor?: { reduction: number; subsonic: number; shots: number };
  ready?: number; // seconds added to ready time
  maxMag?: number; // grip: largest magazine it fits
  woundSway?: number; // multiplier on the arm-wound sway penalty
  movingSpread?: number; // spread change while moving
  hipSpread?: number; // spread change when not aiming
  notAimingMove?: number; // move speed change while not aiming
  bipod?: { sway: number; recoil: number; after: number };
  laser?: boolean;
  flashlight?: boolean;
  thermal?: boolean;
  nightSight?: boolean;
  narrowView?: boolean;
  bayonet?: boolean;
}

type P = Omit<PartData, 'slot'>;
const slot = (s: Slot) => (p: P): PartData => ({ ...p, slot: s });
const action = slot('action');
const chamber = slot('chambering');
const barrel = slot('barrel');
const stock = slot('stock');
const grip = slot('grip');
const mag = slot('magazine');
const muzzle = slot('muzzle');
const optic = slot('optic');
const under = slot('underbarrel');
const rail = slot('rail');

export const PARTS: PartData[] = [
  // ================================================================ action
  action({ id: 'act_semi', name: 'Semi-auto', cost: null, starter: true, weight: 0, effect: '280 RPM. One shot per pull.', action: { mode: 'semi', rpm: 280 } }),
  action({ id: 'act_burst', name: 'Burst', cost: 320, weight: 0.1, mods: { recoil: 0.2 }, effect: '3-round bursts at 850 RPM, 0.32 s between bursts. Recoil +20%.', action: { mode: 'burst', rpm: 280, burst: { count: 3, rpm: 850, delay: 0.32 } } }),
  action({ id: 'act_auto', name: 'Full-auto', cost: 850, weight: 0.2, effect: '650 RPM. Recoil builds +35% over sustained fire, spread +20% while holding the trigger.', action: { mode: 'auto', rpm: 650, holdRecoil: 0.35, holdSpread: 0.2 } }),
  action({ id: 'act_rapid', name: 'High-rate auto', cost: 950, weight: 0.15, effect: '950 RPM. Recoil builds +55% and spread +35% while holding the trigger. Empties anything fast.', action: { mode: 'auto', rpm: 950, holdRecoil: 0.55, holdSpread: 0.35 } }),
  action({ id: 'act_select', name: 'Select-fire', cost: 1400, weight: 0.3, effect: 'Toggle (B) between semi-auto 280 RPM and full-auto 650 RPM.', action: { mode: 'select', rpm: 650, holdRecoil: 0.35, holdSpread: 0.2 } }),
  action({ id: 'act_bolt', name: 'Bolt-action', cost: 450, weight: -0.2, mods: { spread: -0.45, range: 0.3, recoil: 0.5, handling: -0.1 }, effect: '50 RPM. Spread -45%, range +30%, recoil +50%, handling -10%.', action: { mode: 'bolt', rpm: 50 } }),
  action({ id: 'act_pump', name: 'Pump-action', cost: 300, weight: 0.2, mods: { spread: -0.1, recoil: -0.05 }, effect: '75 RPM, worked by hand between shots. Spread -10%, recoil -5%. Never jams on odd loads.', action: { mode: 'pump', rpm: 75 } }),
  action({ id: 'act_heavy', name: 'Heavy semi-auto', cost: 900, weight: 0.6, mods: { range: 0.2, spread: -0.15, recoil: 0.4, handling: -0.06 }, effect: '150 RPM. Range +20%, spread -15%, recoil +40%, handling -6%. Built for big rounds.', action: { mode: 'semi', rpm: 150 } }),
  // ================================================================ chambering (bolt, barrel bore and receiver sized for the round)
  chamber({ id: 'ch_556', name: '5.56x45mm', cost: 200, starter: true, weight: 0.9, caliber: '556', effect: 'Light and fast.' }),
  chamber({ id: 'ch_762x39', name: '7.62x39mm', cost: 200, weight: 1.0, caliber: '762x39', effect: 'Heavier bullet, harder hits, more recoil.' }),
  chamber({ id: 'ch_300blk', name: '.300 Blackout', cost: 240, weight: 0.9, caliber: '300blk', effect: 'Quiet with subsonic ammo and short barrels.' }),
  chamber({ id: 'ch_762x51', name: '7.62x51mm', cost: 350, weight: 1.3, caliber: '762x51', effect: 'Full-power: long range, big recoil. Magazines hold two thirds as many.' }),
  chamber({ id: 'ch_9mm', name: '9mm Luger', cost: null, starter: true, weight: 0, caliber: '9mm', effect: 'Cheap and balanced. A long barrel wrings a little more out of it.' }),
  chamber({ id: 'ch_45', name: '.45 ACP', cost: 120, weight: 0.05, caliber: '45acp', effect: 'Naturally quiet, heavier hits, slow bullet.' }),
  chamber({ id: 'ch_57', name: '5.7x28mm', cost: 260, weight: 0, caliber: '57', effect: 'Light recoil, good armor penetration, pricey ammo.' }),
  chamber({ id: 'ch_10mm', name: '10mm Auto', cost: 200, weight: 0.1, caliber: '10mm', effect: 'Hot pistol round. Magazines hold two thirds as many.' }),
  chamber({ id: 'ch_44', name: '.44 Magnum', cost: 320, weight: 0.2, caliber: '44mag', effect: 'Massive recoil. Magazines hold two thirds as many.' }),
  chamber({ id: 'ch_12ga', name: '12 gauge', cost: 300, weight: 1.1, caliber: '12ga', effect: 'Shells: buckshot, birdshot, slugs, flechettes, rubber, breaching. Magazines hold a quarter as many.' }),
  // Never sold (no price): Santa's campaign starts with it, nobody else can have it.
  chamber({ id: 'ch_present', name: 'Present launcher', cost: null, weight: 1.3, caliber: 'present', effect: 'Bored out for 40mm presents: explosive gifts, lumps of coal, jingle bells. Magazines hold a quarter as many.' }),
  // ================================================================ barrel profile (cut to length on the bench)
  barrel({ id: 'bar_match', name: 'Match short profile', cost: 260, weight: 0.05, barrel: { minIn: 3.5, maxIn: 10, kgPerIn: 0.06 }, mods: { spread: -0.06 }, effect: '3.5 to 10 in. Spread -6%.' }),
  barrel({ id: 'bar_std', name: 'Standard profile', cost: null, starter: true, weight: 0, barrel: { minIn: 2.5, maxIn: 20, kgPerIn: 0.06 }, effect: 'Any length from 2.5 in (a pocket pistol) to 20 in (a rifle).' }),
  barrel({ id: 'bar_heavy', name: 'Heavy profile', cost: 240, weight: 0.2, barrel: { minIn: 10, maxIn: 20, kgPerIn: 0.08 }, mods: { range: 0.03, spread: -0.08, recoil: -0.05 }, effect: '10 to 20 in, thicker walls. Range +3%, spread -8%, recoil -5%.' }),
  barrel({ id: 'bar_long', name: 'Precision profile', cost: 520, weight: 0.2, barrel: { minIn: 14, maxIn: 26, kgPerIn: 0.06 }, mods: { spread: -0.06 }, effect: '14 to 26 in: the only barrel that goes past 20 in. Spread -6%.' }),
  // ================================================================ stock (all against a fixed stock)
  stock({ id: 'stk_none', name: 'None', cost: null, starter: true, weight: 0, stockIn: 0, mods: { sway: 0.2, recoil: 0.2 }, effect: 'Held in the hands like a pistol. Sway +20%, recoil +20%. Short and light.' }),
  stock({ id: 'stk_brace', name: 'Brace', cost: 110, weight: 0.25, stockIn: 4, mods: { sway: 0.08, recoil: 0.1 }, effect: 'Sway +8%, recoil +10%. 4 in.' }),
  stock({ id: 'stk_skeleton', name: 'Skeleton', cost: 60, weight: 0.4, stockIn: 7, mods: { sway: 0.12, recoil: 0.1, handling: 0.08 }, effect: 'Sway +12%, recoil +10%, handling +8%. 7 in.' }),
  stock({ id: 'stk_folding', name: 'Folding', cost: 150, weight: 0.6, stockIn: 7, folds: true, mods: { sway: 0.06, recoil: 0.08 }, ready: -0.1, notAimingMove: 0.04, effect: 'Sway +6%, recoil +8%, ready -0.1 s. Move speed +4% while not aiming. 7 in.' }),
  stock({ id: 'stk_fixed', name: 'Fixed standard', cost: 100, starter: true, weight: 0.8, stockIn: 7, effect: 'The baseline. 7 in.' }),
  stock({ id: 'stk_padded', name: 'Padded recoil', cost: 240, weight: 1.3, stockIn: 8, mods: { recoil: -0.25, sway: -0.08, handling: -0.06 }, effect: 'Recoil -25%, sway -8%, handling -6%. 8 in.' }),
  stock({ id: 'stk_precision', name: 'Heavy precision', cost: 320, weight: 1.6, stockIn: 9, mods: { sway: -0.25, recoil: -0.18, handling: -0.12 }, effect: 'Sway -25%, recoil -18%, handling -12%. 9 in.' }),
  // ================================================================ grip
  grip({ id: 'grip_std', name: 'Standard', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  grip({ id: 'grip_compact', name: 'Compact', cost: 60, weight: -0.08, maxMag: 10, mods: { handling: 0.06, sway: 0.06 }, effect: 'Fits magazines up to 10 rounds. Handling +6%, sway +6%.' }),
  grip({ id: 'grip_comp', name: 'Competition', cost: 220, weight: 0.35, mods: { recoil: -0.18, sway: -0.12, handling: -0.06 }, effect: 'Recoil -18%, sway -12%, handling -6%.' }),
  grip({ id: 'grip_ergo', name: 'Ergonomic', cost: 140, weight: 0.05, mods: { sway: -0.04 }, woundSway: 0.75, effect: 'Sway -4%. The sway penalty from arm wounds is 25% smaller.' }),
  grip({ id: 'grip_twohand', name: 'Two-hand', cost: 180, weight: 0.2, mods: { sway: -0.15 }, ready: 0.1, effect: 'Sway -15%, ready +0.1 s.' }),
  grip({ id: 'grip_magwell', name: 'Flared magwell', cost: 90, weight: 0.05, mods: { reload: -0.2 }, effect: 'Reload -20%.' }),
  // ================================================================ magazine (capacity in standard rounds; see MAG_SHARE)
  mag({ id: 'mag_10', name: 'Flush 10', cost: 15, weight: 0.1, mag: { capacity: 10, reload: 1.4 }, mods: { handling: 0.04 }, effect: '10 rounds, 1.4 s. Handling +4%.' }),
  mag({ id: 'mag_15', name: 'Standard 15', cost: null, starter: true, weight: 0.15, mag: { capacity: 15, reload: 1.6 }, effect: '15 rounds, 1.6 s.' }),
  mag({ id: 'mag_15q', name: 'Quick-release 15', cost: 70, weight: 0.17, mag: { capacity: 15, reload: 1.25 }, effect: '15 rounds, 1.25 s.' }),
  mag({ id: 'mag_20', name: 'Standard 20', cost: 30, weight: 0.2, mag: { capacity: 20, reload: 1.9 }, effect: '20 rounds, 1.9 s.' }),
  mag({ id: 'mag_30', name: 'Standard 30', cost: 40, starter: true, weight: 0.3, mag: { capacity: 30, reload: 2.2 }, effect: '30 rounds, 2.2 s.' }),
  mag({ id: 'mag_30q', name: 'Quick-pull 30', cost: 90, weight: 0.33, mag: { capacity: 30, reload: 1.65 }, effect: '30 rounds, 1.65 s.' }),
  mag({ id: 'mag_40', name: 'Extended 40', cost: 60, weight: 0.45, mag: { capacity: 40, reload: 2.6 }, mods: { handling: -0.03 }, effect: '40 rounds, 2.6 s. Handling -3%.' }),
  mag({ id: 'mag_dual', name: 'Dual clamp (2 x 30)', cost: 140, weight: 0.75, mag: { capacity: 30, reload: 2.2, sides: 2, swap: 1.0 }, mods: { handling: -0.05 }, effect: '2 x 30: 1.0 s swap to the second magazine, then 2.2 s. Handling -5%.' }),
  mag({ id: 'mag_50', name: 'Drum 50', cost: 320, weight: 0.8, mag: { capacity: 50, reload: 3.2 }, mods: { handling: -0.08, sway: 0.06 }, effect: '50 rounds, 3.2 s. Handling -8%, sway +6%.' }),
  mag({ id: 'mag_75', name: 'Drum 75', cost: 380, weight: 1.5, mag: { capacity: 75, reload: 3.8 }, mods: { handling: -0.1, sway: 0.1 }, effect: '75 rounds, 3.8 s. Handling -10%, sway +10%.' }),
  mag({ id: 'mag_belt', name: 'Belt box 100', cost: 700, weight: 2.3, mag: { capacity: 100, reload: 5.5, needsModes: ['auto', 'select'] }, mods: { handling: -0.18 }, effect: '100 rounds, 5.5 s. Automatic actions only. Handling -18%.' }),
  mag({ id: 'mag_cyl', name: 'Revolver cylinder', cost: 420, weight: 0.4, mods: { spread: -0.12, recoil: 0.45 }, mag: { capacity: 6, reload: 2.8, cylinder: { perRound: 0.6 }, families: ['pistol', 'shotgun'] }, effect: '6 pistol rounds, 5 big ones or shells, loaded by hand: 2.8 s full, 0.6 s a round. Spread -12%, recoil +45%. Pistol rounds and shells only. Sits in front of the trigger, behind it (bullpup) or on top; never in the grip.' }),
  // ================================================================ muzzle
  muzzle({ id: 'mz_none', name: 'None', cost: null, starter: true, weight: 0, muzzleIn: 0, effect: 'The baseline.' }),
  muzzle({ id: 'mz_flash', name: 'Flash hider', cost: 60, weight: 0.1, muzzleIn: 2, mods: { flash: -0.8 }, effect: 'Flash -80%. 2 in.' }),
  muzzle({ id: 'mz_comp', name: 'Compensator', cost: 90, weight: 0.12, muzzleIn: 2, mods: { recoil: -0.2, noise: 0.1 }, effect: 'Recoil -20%, noise +10%. 2 in.' }),
  muzzle({ id: 'mz_brake', name: 'Muzzle brake', cost: 120, weight: 0.2, muzzleIn: 2.5, mods: { recoil: -0.3, noise: 0.18 }, effect: 'Recoil -30%, noise +18%. 2.5 in.' }),
  muzzle({ id: 'mz_weight', name: 'Weighted muzzle', cost: 60, weight: 0.15, muzzleIn: 1, mods: { sway: -0.08, recoil: -0.05 }, effect: 'Sway -8%, recoil -5%. 1 in.' }),
  muzzle({ id: 'mz_choke', name: 'Full choke', cost: 80, weight: 0.1, muzzleIn: 1.5, mods: { cone: -0.4, range: 0.1 }, effect: 'Shells: pellets spread 40% less, range +10%. 1.5 in.' }),
  muzzle({ id: 'mz_spreader', name: 'Spreader choke', cost: 80, weight: 0.1, muzzleIn: 1.5, mods: { cone: 0.5, range: -0.15 }, effect: 'Shells: pellets spread 50% wider, range -15%. 1.5 in.' }),
  muzzle({ id: 'mz_supc', name: 'Compact suppressor', cost: 300, weight: 0.25, muzzleIn: 3, mods: { flash: -0.85, range: -0.03 }, suppressor: { reduction: 0.5, subsonic: 0.7, shots: 300 }, effect: 'Noise -50% (-70% subsonic), flash -85%, range -3%. Lasts 300 shots. 3 in.' }),
  muzzle({ id: 'mz_sup', name: 'Suppressor', cost: 500, weight: 0.4, muzzleIn: 5, mods: { flash: -0.9, range: -0.05, speed: -0.03 }, suppressor: { reduction: 0.68, subsonic: 0.87, shots: 450 }, effect: 'Noise -68% (-87% subsonic), flash -90%, range -5%, speed -3%. Lasts 450 shots. 5 in.' }),
  muzzle({ id: 'mz_suph', name: 'Heavy suppressor', cost: 900, weight: 0.9, muzzleIn: 8, mods: { flash: -0.95, range: -0.08, speed: -0.05 }, suppressor: { reduction: 0.8, subsonic: 0.95, shots: 800 }, effect: 'Noise -80% (-95% subsonic), flash -95%, range -8%, speed -5%. Lasts 800 shots. 8 in.' }),
  muzzle({ id: 'mz_bayonet', name: 'Bayonet', cost: 60, weight: 0.2, muzzleIn: 0, bayonet: true, effect: 'Silent melee stab (V) at close range; an instant kill from behind.' }),
  // ================================================================ optic
  optic({ id: 'op_iron', name: 'Iron sights', cost: null, starter: true, weight: 0, effect: 'Settle 0.15 s. The baseline.' }),
  optic({ id: 'op_night', name: 'Night sights', cost: 90, weight: 0.02, mods: { settle: -0.1 }, nightSight: true, effect: 'Settle -10%. Glow in the dark, so you can aim in a blackout.' }),
  optic({ id: 'op_dot', name: 'Red dot', cost: 100, weight: 0.08, mods: { settle: -0.15 }, effect: 'Settle -15%.' }),
  optic({ id: 'op_reflex', name: 'Reflex', cost: 160, weight: 0.1, mods: { settle: -0.2 }, movingSpread: -0.05, effect: 'Settle -20%. Spread -5% while moving.' }),
  optic({ id: 'op_holo', name: 'Holographic', cost: 180, weight: 0.2, mods: { settle: -0.25 }, movingSpread: -0.08, effect: 'Settle -25%. Spread -8% while moving.' }),
  optic({ id: 'op_2x', name: '2x scope', cost: 240, weight: 0.3, mods: { zoom: 0.2, settle: 0.1, spread: -0.05 }, effect: 'Aim zoom +20%, settle +10%, spread -5%.' }),
  optic({ id: 'op_4x', name: '4x scope', cost: 520, weight: 0.5, mods: { zoom: 0.4, settle: 0.25, handling: -0.03 }, effect: 'Aim zoom +40%, settle +25%, handling -3%.' }),
  optic({ id: 'op_8x', name: '8x scope', cost: 900, weight: 0.7, mods: { zoom: 0.8, settle: 0.5, handling: -0.08 }, narrowView: true, effect: 'Aim zoom +80%, settle +50%, handling -8%. Narrower side view while aiming.' }),
  optic({ id: 'op_thermal', name: 'Thermal', cost: 2400, weight: 0.9, mods: { zoom: 0.3, settle: 0.3 }, thermal: true, effect: 'Aim zoom +30%, settle +30%. Shows enemies through smoke and in the dark.' }),
  // ================================================================ underbarrel
  under({ id: 'ub_none', name: 'None', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  under({ id: 'ub_vert', name: 'Vertical foregrip', cost: 40, weight: 0.2, mods: { sway: -0.1, recoil: -0.08, handling: -0.04 }, effect: 'Sway -10%, recoil -8%, handling -4%.' }),
  under({ id: 'ub_angled', name: 'Angled grip', cost: 50, weight: 0.15, mods: { sway: -0.06, recoil: -0.05, handling: 0.04 }, effect: 'Sway -6%, recoil -5%, handling +4%.' }),
  under({ id: 'ub_bipod', name: 'Bipod', cost: 160, weight: 0.4, mods: { handling: -0.06 }, bipod: { sway: -0.4, recoil: -0.2, after: 1 }, effect: 'Sway -40% and recoil -20% after standing still for 1 s. Handling -6%.' }),
  // ================================================================ rail
  rail({ id: 'rail_none', name: 'None', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  rail({ id: 'rail_laser', name: 'Laser', cost: 100, weight: 0.05, hipSpread: -0.1, laser: true, effect: 'Spread -10% from the hip. Draws an aim dot that enemies within 6 tiles can see.' }),
  rail({ id: 'rail_light', name: 'Flashlight', cost: 55, weight: 0.12, flashlight: true, effect: 'Lights a cone ahead. Enemies spot you from 8 tiles in the dark.' }),
  rail({ id: 'rail_combo', name: 'Laser and light module', cost: 140, weight: 0.15, hipSpread: -0.1, laser: true, flashlight: true, effect: 'Laser and flashlight.' }),
];

export const PART: Record<string, PartData> = Object.fromEntries(PARTS.map((p) => [p.id, p]));

// ---------------------------------------------------------------- starting guns

/**
 * The base gun. Every gun in the game (yours, the enemies', the trader's) is this one with parts
 * swapped: a plain semi-auto 9mm, short barrel, no stock.
 */
export const BASE_GUN: { parts: Record<Slot, string>; barrelIn: number } = {
  parts: { action: 'act_semi', chambering: 'ch_9mm', barrel: 'bar_std', stock: 'stk_none', grip: 'grip_std', magazine: 'mag_15', muzzle: 'mz_none', optic: 'op_iron', underbarrel: 'ub_none', rail: 'rail_none' },
  barrelIn: 4.5,
};

/** A gun as the parts that differ from the base gun. */
export interface GunRecipe {
  parts: Partial<Record<Slot, string>>;
  barrelIn?: number; // if not the base's
  layout?: RifleLayout; // if not the default for its caliber and stock
  ammo?: string; // if not the caliber's default
}

/** What turns the base gun into a basic 5.56 rifle: the recipe many other guns start from. */
export const RIFLE_PARTS: Partial<Record<Slot, string>> = { chambering: 'ch_556', barrel: 'bar_std', stock: 'stk_fixed', magazine: 'mag_30' };

/** The two starter guns, both the base gun made of starter parts. */
export type StarterGun = 'rifle' | 'pistol';
export const STARTER_RECIPES: Record<StarterGun, GunRecipe> = {
  rifle: { parts: RIFLE_PARTS, barrelIn: 16 },
  pistol: { parts: {} },
};

/**
 * Starter parts a new run does not own: the rifle parts. They are sold at the workbench. A new run
 * carries only the pistol.
 */
export const NOT_STARTING_PARTS: readonly string[] = ['ch_556', 'stk_fixed', 'mag_30'];

// ---------------------------------------------------------------- layout and length

export type RifleLayout = 'front' | 'bullpup' | 'top' | 'grip';

export interface LayoutData {
  name: string;
  where: string; // where the magazine sits, for the workbench
  receiverIn: number; // receiver length added to the gun
  reload: number;
  sway: number;
  recoil: number;
  handling: number;
  /** What the layout needs: a stock to sit in (bullpup), or a pistol-sized round to fit in the grip. */
  needs?: 'stock' | 'pistol';
}

/**
 * Where the magazine sits. In front of the trigger is the baseline. A bullpup puts the action
 * inside the stock, so the same barrel makes a much shorter gun, steadier but slower to reload; it
 * needs a stock to sit in. A top magazine lies flat along the receiver: shorter, a little steadier,
 * slow to reload. A magazine in the grip makes a short, quick gun, but only pistol rounds fit a hand.
 */
export const RIFLE_LAYOUTS: Record<RifleLayout, LayoutData> = {
  front: { name: 'Front', where: 'In front of the trigger', receiverIn: 6, reload: 0, sway: 0, recoil: 0, handling: 0 },
  bullpup: { name: 'Bullpup', where: 'Behind the trigger, in the stock', receiverIn: 0, reload: 0.2, sway: -0.2, recoil: -0.1, handling: 0, needs: 'stock' },
  top: { name: 'Top', where: 'Flat along the top of the receiver', receiverIn: 3, reload: 0.3, sway: -0.1, recoil: 0, handling: 0 },
  grip: { name: 'Grip', where: 'Inside the pistol grip', receiverIn: 3, reload: -0.1, sway: 0, recoil: 0, handling: 0.03, needs: 'pistol' },
};

/**
 * The layout a gun gets when nothing says otherwise: a stockless pistol-round gun is a handgun with
 * the magazine in the grip (a revolver cylinder, which never fits a grip, sits in front of the trigger).
 */
export function defaultLayout(family: CaliberFamily, stocked: boolean, cylinder = false): RifleLayout {
  return family === 'pistol' && !stocked && !cylinder ? 'grip' : 'front';
}

/** Overall length (receiver + barrel + muzzle + stock): long guns turn slowly, short ones quickly. */
export const GUN_LENGTH = {
  maxOal: 42, // in
  handlingRefOal: 28, // in
  handlingPerInchOver: -0.015,
  handlingPerInchUnder: 0.01,
  handlingUnderCap: 0.15,
  /** A gun this long, or any gun with a stock, is carried and drawn like a rifle. */
  longOal: 20,
};

// ---------------------------------------------------------------- barrel length

/**
 * What barrel length does. Spread comes from the absolute length (a longer sight radius and more
 * time in the bore); noise and range compare the barrel with the caliber's reference barrel (a
 * short barrel on a rifle round is loud). Muzzle velocity follows CONFIG.ballistics.
 */
export const BARREL = {
  stepIn: 0.5,
  spread: [
    { in: 2.5, v: 0.2 },
    { in: 4.5, v: 0 },
    { in: 8, v: -0.08 },
    { in: 12, v: -0.14 },
    { in: 16, v: -0.2 },
    { in: 20, v: -0.28 },
    { in: 26, v: -0.4 },
  ],
  /** noise += noisePerLog x ln(ref / length), clamped. */
  noisePerLog: 0.3,
  noiseMin: -0.1,
  noiseMax: 0.5,
  /** range x= 1 + rangePerLog x ln(length / ref), clamped; on top of the velocity change. */
  rangePerLog: 0.3,
  rangeMin: -0.4,
  rangeMax: 0.4,
};

// ---------------------------------------------------------------- cosmetics (appearance only)

export interface CosmeticData {
  id: string;
  slot: string;
  name: string;
  cost: number;
  color?: number; // finishes and furniture: how the gun is drawn
  pickColor?: boolean; // any colour, chosen when equipped
  text?: boolean; // custom engraving text
  unlockDay?: number; // run day needed to buy it
  default?: boolean;
}

export const COSMETIC_SLOTS = ['finish', 'furniture', 'sling', 'charm', 'engraving', 'wraps', 'wear'];

const cos = (slot: string, list: [string, string, number, Partial<CosmeticData>?][]): CosmeticData[] =>
  list.map(([id, name, cost, extra]) => ({ id: `c_${slot}_${id}`, slot, name, cost, ...extra }));

export const COSMETICS: CosmeticData[] = [
  ...cos('finish', [
    ['black', 'Matte black', 0, { color: 0x222222, default: true }],
    ['stainless', 'Stainless', 20, { color: 0xb8bec4 }],
    ['tan', 'Desert tan', 15, { color: 0xb59a6a }],
    ['olive', 'Olive drab', 15, { color: 0x5b6236 }],
    ['gray', 'Urban gray', 10, { color: 0x6e7378 }],
    ['twotone', 'Two-tone', 40, { color: 0x8a8f94 }],
    ['white', 'Arctic white', 25, { color: 0xdde3e6 }],
    ['woodland', 'Woodland camo', 30, { color: 0x4a5a32 }],
    ['desertcamo', 'Desert camo', 35, { color: 0xa88c5e }],
    ['digital', 'Urban digital camo', 40, { color: 0x7d838a }],
    ['red', 'Gloss red', 50, { color: 0xb3261e }],
    ['gold', 'Gold plating', 600, { color: 0xd4af37, unlockDay: 50 }],
  ]),
  ...cos('furniture', [
    ['polymer', 'Black polymer', 0, { default: true }],
    ['rubber', 'Rubber', 20],
    ['walnut', 'Walnut wood', 80],
    ['laminate', 'Laminate', 60],
    ['carbon', 'Carbon fiber', 150],
  ]),
  ...cos('sling', [
    ['none', 'None', 0, { default: true }],
    ['lanyard', 'Paracord lanyard', 10],
    ['single', 'Single-point', 10],
    ['two', 'Two-point', 20],
    ['bungee', 'Bungee', 30],
  ]),
  ...cos('charm', [
    ['none', 'None', 0, { default: true }],
    ['tag', 'Dog tag', 5],
    ['rabbit', "Rabbit's foot", 10],
    ['notice', 'Past-due notice', 15],
    ['coin', 'Challenge coin', 20],
    ['pine', 'Pine air freshener', 25],
  ]),
  ...cos('engraving', [
    ['none', 'None', 0, { default: true }],
    ['plate', 'Name plate', 25, { text: true }],
    ['custom', 'Custom text', 40, { text: true }],
  ]),
  ...cos('wraps', [
    ['none', 'None', 0, { default: true }],
    ['tape', 'Grip tape', 5],
    ['handguard', 'Handguard wrap', 10, { pickColor: true }],
    ['pulltab', 'Magazine pull-tabs', 15, { pickColor: true }],
    ['baseplate', 'Coloured base plate', 5, { pickColor: true }],
  ]),
  ...cos('wear', [
    ['fresh', 'Factory fresh', 0, { default: true }],
    ['worn', 'Worn edges', 0],
  ]),
];

export const COSMETIC: Record<string, CosmeticData> = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));

// ---------------------------------------------------------------- old saves (separate rifle and pistol parts)

/** Old rifle-only and pistol-only part ids, as the shared part that replaced them. */
export const OLD_PART_IDS: Record<string, string> = {
  r_act_semi: 'act_semi',
  r_act_burst: 'act_burst',
  r_act_auto: 'act_auto',
  r_act_select: 'act_select',
  r_act_bolt: 'act_bolt',
  r_act_marksman: 'act_heavy',
  p_act_semi: 'act_semi',
  p_act_burst: 'act_burst',
  p_act_auto: 'act_rapid',
  p_act_heavy: 'act_heavy',
  p_act_revolver: 'mag_cyl',
  act_revolver: 'mag_cyl', // the revolver cylinder was an action; it is now a magazine (see migrateBuild)
  r_ch_556: 'ch_556',
  r_ch_762x39: 'ch_762x39',
  r_ch_300blk: 'ch_300blk',
  r_ch_762x51: 'ch_762x51',
  p_ch_9mm: 'ch_9mm',
  p_ch_45: 'ch_45',
  p_ch_57: 'ch_57',
  p_ch_10mm: 'ch_10mm',
  p_ch_44: 'ch_44',
  r_bar_std: 'bar_std',
  r_bar_heavy: 'bar_heavy',
  r_bar_long: 'bar_long',
  p_bar_std: 'bar_std',
  p_bar_match: 'bar_match',
  bar_short: 'bar_std', // the short profile (2.5 to 8 in) merged into the standard one
  r_stk_fixed: 'stk_fixed',
  r_stk_none: 'stk_none',
  r_stk_skeleton: 'stk_skeleton',
  r_stk_folding: 'stk_folding',
  r_stk_padded: 'stk_padded',
  r_stk_precision: 'stk_precision',
  p_br_none: 'stk_none',
  p_br_brace: 'stk_brace',
  p_br_stock: 'stk_folding',
  p_grip_std: 'grip_std',
  p_grip_compact: 'grip_compact',
  p_grip_comp: 'grip_comp',
  p_grip_ergo: 'grip_ergo',
  p_grip_twohand: 'grip_twohand',
  p_grip_magwell: 'grip_magwell',
  r_mag_10: 'mag_10',
  r_mag_20: 'mag_20',
  r_mag_30: 'mag_30',
  r_mag_30q: 'mag_30q',
  r_mag_40: 'mag_40',
  r_mag_dual: 'mag_dual',
  r_mag_drum: 'mag_75',
  r_mag_belt: 'mag_belt',
  p_mag_10: 'mag_10',
  p_mag_15: 'mag_15',
  p_mag_15q: 'mag_15q',
  p_mag_20: 'mag_20',
  p_mag_33: 'mag_30',
  p_mag_50: 'mag_50',
  r_mz_none: 'mz_none',
  r_mz_flash: 'mz_flash',
  r_mz_comp: 'mz_comp',
  r_mz_brake: 'mz_brake',
  r_mz_supc: 'mz_supc',
  r_mz_sup: 'mz_sup',
  r_mz_suph: 'mz_suph',
  r_mz_bayonet: 'mz_bayonet',
  p_mz_none: 'mz_none',
  p_mz_flash: 'mz_flash',
  p_mz_comp: 'mz_comp',
  p_mz_weight: 'mz_weight',
  p_mz_supc: 'mz_supc',
  p_mz_sup: 'mz_sup',
  r_op_iron: 'op_iron',
  r_op_dot: 'op_dot',
  r_op_holo: 'op_holo',
  r_op_2x: 'op_2x',
  r_op_4x: 'op_4x',
  r_op_8x: 'op_8x',
  r_op_thermal: 'op_thermal',
  p_sg_iron: 'op_iron',
  p_sg_night: 'op_night',
  p_sg_dot: 'op_dot',
  p_sg_reflex: 'op_reflex',
  p_sg_2x: 'op_2x',
  r_ub_none: 'ub_none',
  r_ub_vert: 'ub_vert',
  r_ub_angled: 'ub_angled',
  r_ub_bipod: 'ub_bipod',
  r_ub_laser: 'rail_laser',
  r_ub_light: 'rail_light',
  r_ub_combo: 'rail_combo',
  p_rail_none: 'rail_none',
  p_rail_laser: 'rail_laser',
  p_rail_light: 'rail_light',
  p_rail_combo: 'rail_combo',
  // Fixed-length barrels from before barrels were cut on the bench.
  r_bar_8: 'bar_std',
  r_bar_12: 'bar_std',
  r_bar_16: 'bar_std',
  r_bar_16h: 'bar_heavy',
  r_bar_20: 'bar_std',
  r_bar_26: 'bar_long',
  p_bar_25: 'bar_std',
  p_bar_35: 'bar_std',
  p_bar_45: 'bar_std',
  p_bar_55: 'bar_std',
  p_bar_7: 'bar_match',
};

/** Lengths of the old fixed barrels. */
export const OLD_BARREL_IN: Record<string, number> = {
  r_bar_8: 8,
  r_bar_12: 12,
  r_bar_16: 16,
  r_bar_16h: 16,
  r_bar_20: 20,
  r_bar_26: 26,
  p_bar_25: 2.5,
  p_bar_35: 3.5,
  p_bar_45: 4.5,
  p_bar_55: 5.5,
  p_bar_7: 7,
};

/** An old cosmetic id (r_finish_tan, p_grips_wood) as the shared one, or null if it is gone. */
export function migrateCosmeticId(id: string): string | null {
  if (COSMETIC[id]) return id;
  const m = /^[rp]_([a-z]+)_(.+)$/.exec(id);
  if (!m) return null;
  const [, slot, name] = m;
  const mapped =
    slot === 'grips' ? `c_furniture_${name === 'wood' ? 'walnut' : name}` : slot === 'lanyard' ? `c_sling_${name === 'paracord' ? 'lanyard' : name}` : slot === 'baseplate' ? `c_wraps_${name === 'color' ? 'baseplate' : name}` : `c_${slot}_${name}`;
  return COSMETIC[mapped] ? mapped : null;
}
