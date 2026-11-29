// Weapon baselines and every part, from WEAPONS_AND_ARMOR.md. One record per part, so adding a
// part needs no new code. Percentage modifiers are fractions (-0.1 = -10%) and add together per
// stat before applying once; noise reductions multiply instead (see logic/weapons.ts).
import type { CaliberClass, WeaponKind } from './calibers';

export type FireMode = 'semi' | 'burst' | 'auto' | 'select' | 'bolt';

export type ModStat = 'range' | 'speed' | 'spread' | 'noise' | 'recoil' | 'sway' | 'handling' | 'reload' | 'flash' | 'settle' | 'zoom';
export type Mods = Partial<Record<ModStat, number>>;

export interface WeaponBaseline {
  rate: number; // RPM
  spread: number; // degrees, full cone width
  recoil: number; // degrees of cone widening per shot
  sway: number; // degrees
  ready: number; // seconds
  flash: number; // tiles (not in the reference table; tunable)
  weight: number; // kg with every starter part
  settle: number; // seconds to settle the aim with iron sights
}

export const BASELINES: Record<WeaponKind, WeaponBaseline> = {
  rifle: { rate: 240, spread: 4.0, recoil: 2.0, sway: 1.5, ready: 0.5, flash: 12, weight: 3.6, settle: 0.15 },
  pistol: { rate: 300, spread: 5.0, recoil: 2.4, sway: 1.8, ready: 0.25, flash: 8, weight: 1.0, settle: 0.15 },
};

export const SLOTS: Record<WeaponKind, string[]> = {
  rifle: ['action', 'chambering', 'barrel', 'stock', 'magazine', 'muzzle', 'optic', 'underbarrel'],
  pistol: ['action', 'chambering', 'barrel', 'grip', 'magazine', 'muzzle', 'sight', 'rail', 'brace'],
};

export const SLOT_NAMES: Record<string, string> = {
  action: 'Action',
  chambering: 'Chambering',
  barrel: 'Barrel',
  stock: 'Stock',
  magazine: 'Magazine',
  muzzle: 'Muzzle',
  optic: 'Optic',
  underbarrel: 'Underbarrel',
  grip: 'Grip',
  sight: 'Sight',
  rail: 'Rail accessory',
  brace: 'Stock or brace',
};

export interface PartData {
  id: string;
  weapon: WeaponKind;
  slot: string;
  name: string;
  /** Purchase price. A starter part with a price can be sold and bought back; null means it cannot. */
  cost: number | null;
  starter?: boolean;
  weight: number; // kg, change from the starter part
  mods?: Mods;
  effect: string; // shown in the workbench
  action?: {
    accepts: CaliberClass[];
    mode: FireMode;
    rpm: number;
    burst?: { count: number; rpm: number; delay: number };
    holdRecoil?: number; // recoil builds by up to this much over sustained fire
    holdSpread?: number; // spread while holding the trigger
    cylinder?: { capacity: number; reload: number; perRound: number }; // revolver
  };
  caliber?: string;
  barrel?: { minIn: number; maxIn: number }; // barrel profile: the lengths it can be cut to
  muzzleIn?: number;
  mag?: { capacity: number; reload: number; sides?: number; swap?: number; needsModes?: FireMode[] };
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

const rifle = (p: Omit<PartData, 'weapon'>): PartData => ({ ...p, weapon: 'rifle' });
const pistol = (p: Omit<PartData, 'weapon'>): PartData => ({ ...p, weapon: 'pistol' });
const INT: CaliberClass[] = ['intermediate'];
const STD: CaliberClass[] = ['standard'];

export const PARTS: PartData[] = [
  // ================================================================ rifle: action
  rifle({ id: 'r_act_semi', slot: 'action', name: 'Semi-auto gas', cost: null, starter: true, weight: 0, effect: '240 RPM. The baseline.', action: { accepts: INT, mode: 'semi', rpm: 240 } }),
  rifle({ id: 'r_act_burst', slot: 'action', name: 'Burst gas', cost: 350, weight: 0.1, mods: { recoil: 0.2 }, effect: '3-round bursts at 800 RPM, 0.35 s between bursts. Recoil +20%.', action: { accepts: INT, mode: 'burst', rpm: 240, burst: { count: 3, rpm: 800, delay: 0.35 } } }),
  rifle({ id: 'r_act_auto', slot: 'action', name: 'Full-auto gas', cost: 900, weight: 0.2, effect: '600 RPM. Recoil builds +35% over sustained fire, spread +20% while holding the trigger.', action: { accepts: INT, mode: 'auto', rpm: 600, holdRecoil: 0.35, holdSpread: 0.2 } }),
  rifle({ id: 'r_act_select', slot: 'action', name: 'Select-fire gas', cost: 1400, weight: 0.3, effect: 'Toggle (B) between semi-auto 240 RPM and full-auto 600 RPM.', action: { accepts: INT, mode: 'select', rpm: 600, holdRecoil: 0.35, holdSpread: 0.2 } }),
  rifle({ id: 'r_act_bolt', slot: 'action', name: 'Bolt-action', cost: 450, weight: -0.2, mods: { spread: -0.45, range: 0.3, recoil: 0.5, handling: -0.1 }, effect: '50 RPM. Spread -45%, range +30%, recoil +50%, handling -10%. Takes full-power rounds.', action: { accepts: ['intermediate', 'full-power'], mode: 'bolt', rpm: 50 } }),
  rifle({ id: 'r_act_marksman', slot: 'action', name: 'Heavy semi-auto (marksman)', cost: 1100, weight: 0.8, mods: { range: 0.2, spread: -0.2, recoil: 0.25, handling: -0.08 }, effect: '150 RPM. Range +20%, spread -20%, recoil +25%, handling -8%. Full-power only.', action: { accepts: ['full-power'], mode: 'semi', rpm: 150 } }),
  // ---- rifle: chambering
  rifle({ id: 'r_ch_556', slot: 'chambering', name: '5.56x45mm', cost: null, starter: true, weight: 0, caliber: '556', effect: 'Light and fast.' }),
  rifle({ id: 'r_ch_762x39', slot: 'chambering', name: '7.62x39mm', cost: 200, weight: 0.1, caliber: '762x39', effect: 'Heavier bullet, harder hits, more recoil.' }),
  rifle({ id: 'r_ch_300blk', slot: 'chambering', name: '.300 Blackout', cost: 240, weight: 0, caliber: '300blk', effect: 'Quiet with subsonic ammo and short barrels.' }),
  rifle({ id: 'r_ch_762x51', slot: 'chambering', name: '7.62x51mm', cost: 350, weight: 0.3, caliber: '762x51', effect: 'Needs a bolt-action or marksman action. Magazines hold two thirds as many rounds.' }),
  // ---- rifle: barrel
  rifle({ id: 'r_bar_std', slot: 'barrel', name: 'Standard profile', cost: null, starter: true, weight: 0, barrel: { minIn: 8, maxIn: 20 }, effect: 'Cut to any length from 8 to 20 in.' }),
  rifle({ id: 'r_bar_heavy', slot: 'barrel', name: 'Heavy profile', cost: 240, weight: 0.5, barrel: { minIn: 10, maxIn: 20 }, mods: { range: 0.03, spread: -0.08, recoil: -0.05 }, effect: '10 to 20 in. Range +3%, spread -8%, recoil -5%.' }),
  rifle({ id: 'r_bar_long', slot: 'barrel', name: 'Precision profile', cost: 520, weight: 0.2, barrel: { minIn: 14, maxIn: 26 }, mods: { spread: -0.06 }, effect: '14 to 26 in: the only barrel that goes past 20 in. Spread -6%.' }),
  // ---- rifle: stock
  rifle({ id: 'r_stk_fixed', slot: 'stock', name: 'Fixed standard', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  rifle({ id: 'r_stk_none', slot: 'stock', name: 'None', cost: 40, weight: -0.8, mods: { sway: 0.3, recoil: 0.25, handling: 0.15 }, effect: 'Sway +30%, recoil +25%, handling +15%.' }),
  rifle({ id: 'r_stk_skeleton', slot: 'stock', name: 'Skeleton', cost: 60, weight: -0.4, mods: { sway: 0.12, recoil: 0.1, handling: 0.08 }, effect: 'Sway +12%, recoil +10%, handling +8%.' }),
  rifle({ id: 'r_stk_folding', slot: 'stock', name: 'Folding', cost: 150, weight: -0.2, mods: { sway: 0.06, recoil: 0.08 }, ready: -0.1, notAimingMove: 0.04, effect: 'Sway +6%, recoil +8%, ready -0.1 s. Move speed +4% while not aiming.' }),
  rifle({ id: 'r_stk_padded', slot: 'stock', name: 'Padded recoil', cost: 240, weight: 0.5, mods: { recoil: -0.25, sway: -0.08, handling: -0.06 }, effect: 'Recoil -25%, sway -8%, handling -6%.' }),
  rifle({ id: 'r_stk_precision', slot: 'stock', name: 'Heavy precision', cost: 320, weight: 0.8, mods: { sway: -0.25, recoil: -0.18, handling: -0.12 }, effect: 'Sway -25%, recoil -18%, handling -12%.' }),
  // ---- rifle: magazine
  rifle({ id: 'r_mag_10', slot: 'magazine', name: 'Short 10', cost: 25, weight: -0.2, mag: { capacity: 10, reload: 1.8 }, mods: { handling: 0.04 }, effect: '10 rounds, 1.8 s. Handling +4%.' }),
  rifle({ id: 'r_mag_20', slot: 'magazine', name: 'Standard 20', cost: 30, weight: -0.1, mag: { capacity: 20, reload: 2.0 }, effect: '20 rounds, 2.0 s.' }),
  rifle({ id: 'r_mag_30', slot: 'magazine', name: 'Standard 30', cost: null, starter: true, weight: 0, mag: { capacity: 30, reload: 2.2 }, effect: '30 rounds, 2.2 s. The baseline.' }),
  rifle({ id: 'r_mag_30q', slot: 'magazine', name: 'Quick-pull 30', cost: 90, weight: 0.05, mag: { capacity: 30, reload: 1.65 }, effect: '30 rounds, 1.65 s (reload -25%).' }),
  rifle({ id: 'r_mag_40', slot: 'magazine', name: 'Extended 40', cost: 60, weight: 0.3, mag: { capacity: 40, reload: 2.6 }, mods: { handling: -0.03 }, effect: '40 rounds, 2.6 s. Handling -3%.' }),
  rifle({ id: 'r_mag_dual', slot: 'magazine', name: 'Dual clamp (2 x 30)', cost: 140, weight: 0.5, mag: { capacity: 30, reload: 2.2, sides: 2, swap: 1.0 }, mods: { handling: -0.05 }, effect: '60 rounds: 1.0 s swap to the second magazine, then 2.2 s. Handling -5%.' }),
  rifle({ id: 'r_mag_drum', slot: 'magazine', name: 'Drum 75', cost: 380, weight: 1.2, mag: { capacity: 75, reload: 3.8 }, mods: { handling: -0.1, sway: 0.1 }, effect: '75 rounds, 3.8 s. Handling -10%, sway +10%.' }),
  rifle({ id: 'r_mag_belt', slot: 'magazine', name: 'Belt box 100', cost: 700, weight: 2.0, mag: { capacity: 100, reload: 5.5, needsModes: ['auto', 'select'] }, mods: { handling: -0.18 }, effect: '100 rounds, 5.5 s. Full-auto and select-fire only. Handling -18%.' }),
  // ---- rifle: muzzle
  rifle({ id: 'r_mz_none', slot: 'muzzle', name: 'None', cost: null, starter: true, weight: 0, muzzleIn: 0, effect: 'The baseline.' }),
  rifle({ id: 'r_mz_flash', slot: 'muzzle', name: 'Flash hider', cost: 60, weight: 0.1, muzzleIn: 2, mods: { flash: -0.8 }, effect: 'Flash -80%. 2 in.' }),
  rifle({ id: 'r_mz_comp', slot: 'muzzle', name: 'Compensator', cost: 90, weight: 0.15, muzzleIn: 2, mods: { recoil: -0.2, noise: 0.1 }, effect: 'Recoil -20%, noise +10%. 2 in.' }),
  rifle({ id: 'r_mz_brake', slot: 'muzzle', name: 'Muzzle brake', cost: 120, weight: 0.2, muzzleIn: 2.5, mods: { recoil: -0.3, noise: 0.18 }, effect: 'Recoil -30%, noise +18%. 2.5 in.' }),
  rifle({ id: 'r_mz_supc', slot: 'muzzle', name: 'Compact suppressor', cost: 280, weight: 0.2, muzzleIn: 3, mods: { flash: -0.85, range: -0.03 }, suppressor: { reduction: 0.45, subsonic: 0.65, shots: 250 }, effect: 'Noise -45% (-65% subsonic), flash -85%, range -3%. Lasts 250 shots. 3 in.' }),
  rifle({ id: 'r_mz_sup', slot: 'muzzle', name: 'Suppressor', cost: 450, weight: 0.4, muzzleIn: 5, mods: { flash: -0.9, range: -0.05, speed: -0.03 }, suppressor: { reduction: 0.65, subsonic: 0.85, shots: 400 }, effect: 'Noise -65% (-85% subsonic), flash -90%, range -5%, speed -3%. Lasts 400 shots. 5 in.' }),
  rifle({ id: 'r_mz_suph', slot: 'muzzle', name: 'Heavy suppressor', cost: 900, weight: 0.9, muzzleIn: 8, mods: { flash: -0.95, range: -0.08, speed: -0.05 }, suppressor: { reduction: 0.8, subsonic: 0.95, shots: 800 }, effect: 'Noise -80% (-95% subsonic), flash -95%, range -8%, speed -5%. Lasts 800 shots. 8 in.' }),
  rifle({ id: 'r_mz_bayonet', slot: 'muzzle', name: 'Bayonet', cost: 60, weight: 0.2, muzzleIn: 0, bayonet: true, effect: 'Silent melee stab (V) at close range; an instant kill from behind.' }),
  // ---- rifle: optic
  rifle({ id: 'r_op_iron', slot: 'optic', name: 'Iron sights', cost: null, starter: true, weight: 0, effect: 'Settle 0.15 s. The baseline.' }),
  rifle({ id: 'r_op_dot', slot: 'optic', name: 'Red dot', cost: 90, weight: 0.1, mods: { settle: -0.15 }, effect: 'Settle -15%.' }),
  rifle({ id: 'r_op_holo', slot: 'optic', name: 'Holographic', cost: 180, weight: 0.2, mods: { settle: -0.25 }, movingSpread: -0.08, effect: 'Settle -25%. Spread -8% while moving.' }),
  rifle({ id: 'r_op_2x', slot: 'optic', name: '2x scope', cost: 240, weight: 0.3, mods: { zoom: 0.2, settle: 0.1, spread: -0.05 }, effect: 'Aim zoom +20%, settle +10%, spread -5%.' }),
  rifle({ id: 'r_op_4x', slot: 'optic', name: '4x scope', cost: 520, weight: 0.5, mods: { zoom: 0.4, settle: 0.25, handling: -0.03 }, effect: 'Aim zoom +40%, settle +25%, handling -3%.' }),
  rifle({ id: 'r_op_8x', slot: 'optic', name: '8x scope', cost: 900, weight: 0.7, mods: { zoom: 0.8, settle: 0.5, handling: -0.08 }, narrowView: true, effect: 'Aim zoom +80%, settle +50%, handling -8%. Narrower side view while aiming.' }),
  rifle({ id: 'r_op_thermal', slot: 'optic', name: 'Thermal', cost: 2400, weight: 0.9, mods: { zoom: 0.3, settle: 0.3 }, thermal: true, effect: 'Aim zoom +30%, settle +30%. Shows enemies through smoke and in the dark.' }),
  // ---- rifle: underbarrel
  rifle({ id: 'r_ub_none', slot: 'underbarrel', name: 'None', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  rifle({ id: 'r_ub_vert', slot: 'underbarrel', name: 'Vertical foregrip', cost: 40, weight: 0.2, mods: { sway: -0.1, recoil: -0.08, handling: -0.04 }, effect: 'Sway -10%, recoil -8%, handling -4%.' }),
  rifle({ id: 'r_ub_angled', slot: 'underbarrel', name: 'Angled grip', cost: 50, weight: 0.15, mods: { sway: -0.06, recoil: -0.05, handling: 0.04 }, effect: 'Sway -6%, recoil -5%, handling +4%.' }),
  rifle({ id: 'r_ub_bipod', slot: 'underbarrel', name: 'Bipod', cost: 160, weight: 0.4, mods: { handling: -0.06 }, bipod: { sway: -0.4, recoil: -0.2, after: 1 }, effect: 'Sway -40% and recoil -20% after standing still for 1 s. Handling -6%.' }),
  rifle({ id: 'r_ub_laser', slot: 'underbarrel', name: 'Laser', cost: 120, weight: 0.1, hipSpread: -0.08, laser: true, effect: 'Spread -8% from the hip. Draws an aim dot that enemies within 6 tiles can see.' }),
  rifle({ id: 'r_ub_light', slot: 'underbarrel', name: 'Flashlight', cost: 60, weight: 0.15, flashlight: true, effect: 'Lights a cone ahead. Enemies spot you from 8 tiles in the dark.' }),
  rifle({ id: 'r_ub_combo', slot: 'underbarrel', name: 'Laser and light module', cost: 160, weight: 0.2, hipSpread: -0.08, laser: true, flashlight: true, effect: 'Laser and flashlight.' }),

  // ================================================================ pistol: action
  pistol({ id: 'p_act_semi', slot: 'action', name: 'Semi-auto slide', cost: null, starter: true, weight: 0, effect: '300 RPM. The baseline.', action: { accepts: STD, mode: 'semi', rpm: 300 } }),
  pistol({ id: 'p_act_burst', slot: 'action', name: 'Burst slide', cost: 280, weight: 0.05, mods: { recoil: 0.2 }, effect: '3-round bursts at 900 RPM, 0.3 s between bursts. Recoil +20%.', action: { accepts: STD, mode: 'burst', rpm: 300, burst: { count: 3, rpm: 900, delay: 0.3 } } }),
  pistol({ id: 'p_act_auto', slot: 'action', name: 'Auto slide (machine pistol)', cost: 750, weight: 0.1, effect: '900 RPM. Recoil builds +55% and spread +35% while holding the trigger.', action: { accepts: STD, mode: 'auto', rpm: 900, holdRecoil: 0.55, holdSpread: 0.35 } }),
  pistol({ id: 'p_act_heavy', slot: 'action', name: 'Heavy slide (handcannon)', cost: 600, weight: 0.5, mods: { range: 0.2, spread: -0.1, recoil: 0.6 }, effect: '140 RPM. Range +20%, spread -10%, recoil +60%. Takes heavy rounds.', action: { accepts: ['standard', 'heavy'], mode: 'semi', rpm: 140 } }),
  pistol({ id: 'p_act_revolver', slot: 'action', name: 'Revolver frame', cost: 420, weight: 0.4, mods: { spread: -0.12, recoil: 0.45 }, effect: '150 RPM. Spread -12%, recoil +45%. 6-round cylinder: 2.8 s full reload, 0.6 s per round.', action: { accepts: ['standard', 'heavy'], mode: 'semi', rpm: 150, cylinder: { capacity: 6, reload: 2.8, perRound: 0.6 } } }),
  // ---- pistol: chambering
  pistol({ id: 'p_ch_9mm', slot: 'chambering', name: '9mm Luger', cost: null, starter: true, weight: 0, caliber: '9mm', effect: 'Cheap and balanced.' }),
  pistol({ id: 'p_ch_45', slot: 'chambering', name: '.45 ACP', cost: 120, weight: 0.05, caliber: '45acp', effect: 'Naturally quiet, heavier hits, slow bullet.' }),
  pistol({ id: 'p_ch_57', slot: 'chambering', name: '5.7x28mm', cost: 260, weight: -0.05, caliber: '57', effect: 'Light recoil, good armor penetration, pricey ammo.' }),
  pistol({ id: 'p_ch_10mm', slot: 'chambering', name: '10mm Auto', cost: 200, weight: 0.1, caliber: '10mm', effect: 'Needs the heavy slide or revolver frame. Magazines hold two thirds as many rounds.' }),
  pistol({ id: 'p_ch_44', slot: 'chambering', name: '.44 Magnum', cost: 320, weight: 0.2, caliber: '44mag', effect: 'Needs the heavy slide or revolver frame. Massive recoil.' }),
  // ---- pistol: barrel
  pistol({ id: 'p_bar_std', slot: 'barrel', name: 'Standard slide', cost: null, starter: true, weight: 0, barrel: { minIn: 2.5, maxIn: 5.5 }, effect: 'Any length from 2.5 to 5.5 in.' }),
  pistol({ id: 'p_bar_match', slot: 'barrel', name: 'Match barrel', cost: 260, weight: 0.05, barrel: { minIn: 3.5, maxIn: 7 }, mods: { spread: -0.06 }, effect: '3.5 to 7 in: the only barrel that goes past 5.5 in. Spread -6%.' }),
  // ---- pistol: grip
  pistol({ id: 'p_grip_std', slot: 'grip', name: 'Standard', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  pistol({ id: 'p_grip_compact', slot: 'grip', name: 'Compact', cost: 60, weight: -0.08, maxMag: 10, mods: { handling: 0.06, sway: 0.06 }, effect: 'Fits magazines up to 10 rounds. Handling +6%, sway +6%.' }),
  pistol({ id: 'p_grip_comp', slot: 'grip', name: 'Competition frame', cost: 220, weight: 0.35, mods: { recoil: -0.18, sway: -0.12, handling: -0.06 }, effect: 'Recoil -18%, sway -12%, handling -6%.' }),
  pistol({ id: 'p_grip_ergo', slot: 'grip', name: 'Ergonomic', cost: 140, weight: 0.05, mods: { sway: -0.04 }, woundSway: 0.75, effect: 'Sway -4%. The sway penalty from arm wounds is 25% smaller.' }),
  pistol({ id: 'p_grip_twohand', slot: 'grip', name: 'Two-hand frame', cost: 180, weight: 0.2, mods: { sway: -0.15 }, ready: 0.1, effect: 'Sway -15%, ready +0.1 s.' }),
  pistol({ id: 'p_grip_magwell', slot: 'grip', name: 'Flared magwell', cost: 90, weight: 0.05, mods: { reload: -0.2 }, effect: 'Reload -20%.' }),
  // ---- pistol: magazine
  pistol({ id: 'p_mag_10', slot: 'magazine', name: 'Flush 10', cost: 15, weight: -0.1, mag: { capacity: 10, reload: 1.4 }, mods: { handling: 0.04 }, effect: '10 rounds, 1.4 s. Handling +4%.' }),
  pistol({ id: 'p_mag_15', slot: 'magazine', name: 'Standard 15', cost: null, starter: true, weight: 0, mag: { capacity: 15, reload: 1.6 }, effect: '15 rounds, 1.6 s. The baseline.' }),
  pistol({ id: 'p_mag_15q', slot: 'magazine', name: 'Quick-release 15', cost: 70, weight: 0.03, mag: { capacity: 15, reload: 1.25 }, effect: '15 rounds, 1.25 s (reload -22%).' }),
  pistol({ id: 'p_mag_20', slot: 'magazine', name: 'Extended 20', cost: 40, weight: 0.12, mag: { capacity: 20, reload: 1.9 }, mods: { handling: -0.03 }, effect: '20 rounds, 1.9 s. Handling -3%.' }),
  pistol({ id: 'p_mag_33', slot: 'magazine', name: 'Stick 33', cost: 110, weight: 0.28, mag: { capacity: 33, reload: 2.3 }, mods: { handling: -0.08 }, effect: '33 rounds, 2.3 s. Handling -8%.' }),
  pistol({ id: 'p_mag_50', slot: 'magazine', name: 'Drum 50', cost: 320, weight: 0.8, mag: { capacity: 50, reload: 3.2 }, mods: { handling: -0.14, sway: 0.08 }, effect: '50 rounds, 3.2 s. Handling -14%, sway +8%.' }),
  // ---- pistol: muzzle
  pistol({ id: 'p_mz_none', slot: 'muzzle', name: 'None', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  pistol({ id: 'p_mz_flash', slot: 'muzzle', name: 'Flash hider', cost: 45, weight: 0.04, mods: { flash: -0.75 }, effect: 'Flash -75%.' }),
  pistol({ id: 'p_mz_comp', slot: 'muzzle', name: 'Compensator', cost: 80, weight: 0.08, mods: { recoil: -0.18, noise: 0.08 }, effect: 'Recoil -18%, noise +8%.' }),
  pistol({ id: 'p_mz_weight', slot: 'muzzle', name: 'Weighted muzzle', cost: 60, weight: 0.15, mods: { sway: -0.08, recoil: -0.05 }, effect: 'Sway -8%, recoil -5%.' }),
  pistol({ id: 'p_mz_supc', slot: 'muzzle', name: 'Compact suppressor', cost: 380, weight: 0.3, mods: { flash: -0.85, range: -0.05 }, suppressor: { reduction: 0.6, subsonic: 0.75, shots: 300 }, effect: 'Noise -60% (-75% subsonic), flash -85%, range -5%. Lasts 300 shots.' }),
  pistol({ id: 'p_mz_sup', slot: 'muzzle', name: 'Suppressor', cost: 650, weight: 0.45, mods: { flash: -0.92, range: -0.08, speed: -0.04 }, suppressor: { reduction: 0.75, subsonic: 0.9, shots: 500 }, effect: 'Noise -75% (-90% subsonic), flash -92%, range -8%, speed -4%. Lasts 500 shots.' }),
  // ---- pistol: sight
  pistol({ id: 'p_sg_iron', slot: 'sight', name: 'Iron sights', cost: null, starter: true, weight: 0, effect: 'Settle 0.15 s. The baseline.' }),
  pistol({ id: 'p_sg_night', slot: 'sight', name: 'Night sights', cost: 90, weight: 0.02, mods: { settle: -0.1 }, nightSight: true, effect: 'Settle -10%. Glow in the dark, so you can aim in a blackout.' }),
  pistol({ id: 'p_sg_dot', slot: 'sight', name: 'Red dot', cost: 120, weight: 0.08, mods: { settle: -0.15 }, effect: 'Settle -15%.' }),
  pistol({ id: 'p_sg_reflex', slot: 'sight', name: 'Reflex', cost: 180, weight: 0.1, mods: { settle: -0.2 }, movingSpread: -0.05, effect: 'Settle -20%. Spread -5% while moving.' }),
  pistol({ id: 'p_sg_2x', slot: 'sight', name: '2x pistol scope', cost: 260, weight: 0.25, mods: { zoom: 0.15, settle: 0.1, handling: -0.04 }, effect: 'Aim zoom +15%, settle +10%, handling -4%.' }),
  // ---- pistol: rail
  pistol({ id: 'p_rail_none', slot: 'rail', name: 'None', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  pistol({ id: 'p_rail_laser', slot: 'rail', name: 'Laser', cost: 90, weight: 0.05, hipSpread: -0.1, laser: true, effect: 'Spread -10% from the hip. Draws an aim dot that enemies within 6 tiles can see.' }),
  pistol({ id: 'p_rail_light', slot: 'rail', name: 'Flashlight', cost: 50, weight: 0.1, flashlight: true, effect: 'Lights a cone ahead. Enemies spot you from 8 tiles in the dark.' }),
  pistol({ id: 'p_rail_combo', slot: 'rail', name: 'Laser and light module', cost: 120, weight: 0.12, hipSpread: -0.1, laser: true, flashlight: true, effect: 'Laser and flashlight.' }),
  // ---- pistol: stock or brace
  pistol({ id: 'p_br_none', slot: 'brace', name: 'None', cost: null, starter: true, weight: 0, effect: 'The baseline.' }),
  pistol({ id: 'p_br_brace', slot: 'brace', name: 'Pistol brace', cost: 110, weight: 0.25, mods: { sway: -0.12, recoil: -0.1, handling: -0.06 }, effect: 'Sway -12%, recoil -10%, handling -6%.' }),
  pistol({ id: 'p_br_stock', slot: 'brace', name: 'Folding shoulder stock', cost: 240, weight: 0.5, mods: { sway: -0.25, recoil: -0.2, handling: -0.12 }, ready: 0.15, effect: 'Sway -25%, recoil -20%, handling -12%, ready +0.15 s.' }),
];

export const PART: Record<string, PartData> = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** The starter build's part in each slot. */
export function starterParts(weapon: WeaponKind): Record<string, string> {
  return Object.fromEntries(SLOTS[weapon].map((slot) => [slot, PARTS.find((p) => p.weapon === weapon && p.slot === slot && p.starter)!.id]));
}

// ---------------------------------------------------------------- rifle layout and length

export type RifleLayout = 'conventional' | 'bullpup';

/**
 * Where the magazine sits. A bullpup puts it behind the trigger, so the chamber is further back:
 * the same barrel makes a shorter rifle, steadier but slower to reload.
 */
export const RIFLE_LAYOUTS: Record<RifleLayout, { name: string; chamberIn: number; reload: number; sway: number; recoil: number }> = {
  conventional: { name: 'Conventional', chamberIn: 13, reload: 0, sway: 0, recoil: 0 },
  bullpup: { name: 'Bullpup', chamberIn: 5, reload: 0.2, sway: -0.2, recoil: -0.1 },
};

export const RIFLE_LENGTH = {
  maxOal: 42, // in
  handlingRefOal: 28, // in
  handlingPerInchOver: -0.015,
  handlingPerInchUnder: 0.01,
  handlingUnderCap: 0.15,
};

// ---------------------------------------------------------------- barrel length

/**
 * What barrel length does, as fractions against the reference length, interpolated between the
 * anchors. Muzzle velocity comes from the ballistics curve in CONFIG.ballistics instead.
 * Rifle handling comes from overall length, so rifle anchors leave it at 0.
 */
export interface BarrelAnchor {
  in: number;
  range: number;
  spread: number;
  noise: number;
  handling: number;
  weight: number; // kg against the reference
}

export const BARREL_LENGTH: Record<WeaponKind, { refIn: number; stepIn: number; anchors: BarrelAnchor[] }> = {
  rifle: {
    refIn: 16,
    stepIn: 1,
    anchors: [
      { in: 8, range: -0.35, spread: 0.25, noise: 0.25, handling: 0, weight: -0.6 },
      { in: 12, range: -0.18, spread: 0.1, noise: 0.12, handling: 0, weight: -0.3 },
      { in: 16, range: 0, spread: 0, noise: 0, handling: 0, weight: 0 },
      { in: 20, range: 0.15, spread: -0.1, noise: -0.05, handling: 0, weight: 0.3 },
      { in: 26, range: 0.35, spread: -0.25, noise: -0.08, handling: 0, weight: 0.8 },
    ],
  },
  pistol: {
    refIn: 4.5,
    stepIn: 0.5,
    anchors: [
      { in: 2.5, range: -0.25, spread: 0.2, noise: 0.15, handling: 0.08, weight: -0.1 },
      { in: 3.5, range: -0.1, spread: 0.08, noise: 0.07, handling: 0.04, weight: -0.05 },
      { in: 4.5, range: 0, spread: 0, noise: 0, handling: 0, weight: 0 },
      { in: 5.5, range: 0.12, spread: -0.1, noise: -0.03, handling: -0.03, weight: 0.12 },
      { in: 7, range: 0.24, spread: -0.18, noise: -0.05, handling: -0.08, weight: 0.25 },
    ],
  },
};

// ---------------------------------------------------------------- cosmetics (appearance only)

export interface CosmeticData {
  id: string;
  weapon: WeaponKind;
  slot: string;
  name: string;
  cost: number;
  color?: number; // finishes and furniture: how the gun is drawn
  pickColor?: boolean; // any colour, chosen when equipped
  text?: boolean; // custom engraving text
  unlockDay?: number; // run day needed to buy it
  default?: boolean;
}

export const COSMETIC_SLOTS: Record<WeaponKind, string[]> = {
  rifle: ['finish', 'furniture', 'sling', 'charm', 'engraving', 'wraps', 'wear'],
  pistol: ['finish', 'grips', 'lanyard', 'charm', 'engraving', 'baseplate', 'wear'],
};

const cos = (weapon: WeaponKind, slot: string, list: [string, string, number, Partial<CosmeticData>?][]): CosmeticData[] =>
  list.map(([id, name, cost, extra]) => ({ id: `${weapon[0]}_${slot}_${id}`, weapon, slot, name, cost, ...extra }));

const CHARMS: [string, string, number][] = [
  ['none', 'None', 0],
  ['tag', 'Dog tag', 5],
  ['rabbit', "Rabbit's foot", 10],
  ['notice', 'Past-due notice', 15],
  ['coin', 'Challenge coin', 20],
  ['pine', 'Pine air freshener', 25],
];
const ENGRAVING: [string, string, number, Partial<CosmeticData>?][] = [
  ['none', 'None', 0, { default: true }],
  ['plate', 'Name plate', 25, { text: true }],
  ['custom', 'Custom text', 40, { text: true }],
];
const WEAR: [string, string, number, Partial<CosmeticData>?][] = [
  ['fresh', 'Factory fresh', 0, { default: true }],
  ['worn', 'Worn edges', 0],
];

export const COSMETICS: CosmeticData[] = [
  ...cos('rifle', 'finish', [
    ['black', 'Matte black', 0, { color: 0x222222, default: true }],
    ['tan', 'Desert tan', 15, { color: 0xb59a6a }],
    ['olive', 'Olive drab', 15, { color: 0x5b6236 }],
    ['gray', 'Urban gray', 10, { color: 0x6e7378 }],
    ['white', 'Arctic white', 25, { color: 0xdde3e6 }],
    ['woodland', 'Woodland camo', 30, { color: 0x4a5a32 }],
    ['desertcamo', 'Desert camo', 35, { color: 0xa88c5e }],
    ['digital', 'Urban digital camo', 40, { color: 0x7d838a }],
    ['red', 'Gloss red', 50, { color: 0xb3261e }],
    ['gold', 'Gold plating', 600, { color: 0xd4af37, unlockDay: 50 }],
  ]),
  ...cos('rifle', 'furniture', [
    ['polymer', 'Black polymer', 0, { default: true }],
    ['walnut', 'Walnut wood', 80],
    ['laminate', 'Laminate', 60],
    ['carbon', 'Carbon fiber', 150],
  ]),
  ...cos('rifle', 'sling', [
    ['none', 'None', 0, { default: true }],
    ['single', 'Single-point', 10],
    ['two', 'Two-point', 20],
    ['bungee', 'Bungee', 30],
  ]),
  ...cos('rifle', 'charm', CHARMS.map(([id, n, c]) => [id, n, c, id === 'none' ? { default: true } : {}] as [string, string, number, Partial<CosmeticData>])),
  ...cos('rifle', 'engraving', ENGRAVING),
  ...cos('rifle', 'wraps', [
    ['none', 'None', 0, { default: true }],
    ['tape', 'Grip tape', 5],
    ['handguard', 'Handguard wrap', 10, { pickColor: true }],
    ['pulltab', 'Magazine pull-tabs', 15, { pickColor: true }],
  ]),
  ...cos('rifle', 'wear', WEAR),
  ...cos('pistol', 'finish', [
    ['black', 'Black', 0, { color: 0x222222, default: true }],
    ['stainless', 'Stainless', 20, { color: 0xb8bec4 }],
    ['tan', 'Desert tan', 25, { color: 0xb59a6a }],
    ['olive', 'Olive drab', 30, { color: 0x5b6236 }],
    ['twotone', 'Two-tone', 40, { color: 0x8a8f94 }],
    ['woodland', 'Woodland camo', 30, { color: 0x4a5a32 }],
    ['desertcamo', 'Desert camo', 40, { color: 0xa88c5e }],
    ['digital', 'Urban digital camo', 50, { color: 0x7d838a }],
    ['red', 'Gloss red', 60, { color: 0xb3261e }],
    ['gold', 'Gold plating', 500, { color: 0xd4af37, unlockDay: 50 }],
  ]),
  ...cos('pistol', 'grips', [
    ['polymer', 'Black polymer', 0, { default: true }],
    ['rubber', 'Rubber', 20],
    ['wood', 'Wood', 60],
    ['carbon', 'Carbon fiber', 100],
  ]),
  ...cos('pistol', 'lanyard', [
    ['none', 'None', 0, { default: true }],
    ['paracord', 'Paracord', 10],
  ]),
  ...cos('pistol', 'charm', CHARMS.map(([id, n, c]) => [id, n, c, id === 'none' ? { default: true } : {}] as [string, string, number, Partial<CosmeticData>])),
  ...cos('pistol', 'engraving', ENGRAVING),
  ...cos('pistol', 'baseplate', [
    ['none', 'Standard', 0, { default: true }],
    ['color', 'Coloured base plate', 5, { pickColor: true }],
  ]),
  ...cos('pistol', 'wear', WEAR),
];

export const COSMETIC: Record<string, CosmeticData> = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));
