// What enemies carry. Weapons are built from the same parts as the player's (with original
// names), and armor scales with the contract difficulty so ammo choice matters.
import type { DifficultyCode } from './missionTags';
import type { Slot, TemplateId } from './weaponParts';

export interface EnemyWeaponPreset {
  name: string;
  base: TemplateId; // the template it is built on
  parts: Partial<Record<Slot, string>>; // slots that differ from the template
  barrelIn?: number; // barrel length if not the template's
  ammo: string;
}

export const ENEMY_WEAPONS: Record<string, EnemyWeaponPreset> = {
  sidearm: { name: 'Warden service pistol', base: 'sidearm', parts: {}, ammo: 'fmj' },
  carbine: { name: 'Halberd patrol carbine', base: 'carbine', parts: {}, ammo: 'fmj' },
  pdw: { name: 'Cordon PDW', base: 'sidearm', parts: { action: 'act_rapid', magazine: 'mag_30', stock: 'stk_brace' }, barrelIn: 6, ammo: 'fmj' },
  riot: { name: 'Halberd riot shotgun', base: 'carbine', parts: { action: 'act_pump', chambering: 'ch_12ga', magazine: 'mag_30', rail: 'rail_light' }, barrelIn: 18, ammo: 'buck' },
  breacher: { name: 'Northline breaching rifle', base: 'carbine', parts: { action: 'act_burst' }, barrelIn: 12, ammo: 'ap' },
  // Mercenary kit: the good stuff.
  operator: {
    name: 'Kestrel operator carbine',
    base: 'carbine',
    parts: { action: 'act_select', optic: 'op_holo', underbarrel: 'ub_vert', muzzle: 'mz_comp', magazine: 'mag_30q' },
    ammo: 'ap',
  },
  // ---- desert extraction factions and bosses (data/extraction/world.ts)
  old_rifle: { name: 'Worn hunting rifle', base: 'carbine', parts: { action: 'act_bolt', chambering: 'ch_762x51' }, ammo: 'fmj' },
  sawnoff: { name: 'Cut-down raider carbine', base: 'carbine', parts: { action: 'act_auto', stock: 'stk_none' }, barrelIn: 10, ammo: 'hp' },
  scattergun: { name: 'Raider scattergun', base: 'carbine', parts: { action: 'act_semi', chambering: 'ch_12ga', stock: 'stk_none', magazine: 'mag_20' }, barrelIn: 12, ammo: 'buck' },
  marksman: {
    name: 'Rooftop marksman rifle',
    base: 'carbine',
    parts: { action: 'act_heavy', chambering: 'ch_762x51', barrel: 'bar_long', optic: 'op_4x' },
    barrelIn: 20,
    ammo: 'fmj',
  },
  sbr: { name: 'Syndicate short rifle', base: 'carbine', parts: { action: 'act_auto', barrel: 'bar_heavy', optic: 'op_dot', underbarrel: 'ub_angled' }, barrelIn: 10, ammo: 'ap' },
  warlord_rifle: {
    name: "Warlord's Guard rifle",
    base: 'carbine',
    parts: { action: 'act_select', muzzle: 'mz_sup', optic: 'op_holo', underbarrel: 'ub_angled', magazine: 'mag_30q' },
    ammo: 'ap',
  },
  mayor_rifle: {
    name: `"Mayor's Mercy" marksman rifle`,
    base: 'carbine',
    parts: { action: 'act_heavy', chambering: 'ch_762x51', barrel: 'bar_long', optic: 'op_4x', muzzle: 'mz_brake', underbarrel: 'ub_bipod' },
    barrelIn: 22,
    ammo: 'ap',
  },
  warlord_named: {
    name: '"Salt King" assault rifle',
    base: 'carbine',
    parts: { action: 'act_select', chambering: 'ch_300blk', muzzle: 'mz_suph', optic: 'op_thermal', rail: 'rail_combo', magazine: 'mag_40' },
    ammo: 'ap',
  },
  merc_pdw: {
    name: 'Kestrel compact PDW',
    base: 'sidearm',
    parts: { action: 'act_rapid', magazine: 'mag_30', stock: 'stk_folding', optic: 'op_reflex', rail: 'rail_laser' },
    barrelIn: 6,
    ammo: 'ap',
  },
};

/** A pistol-like preset (no stock): left out of kits for tiers that only carry long guns. */
export const isSidearmPreset = (id: string): boolean => ENEMY_WEAPONS[id].base === 'sidearm' && !ENEMY_WEAPONS[id].parts.stock;

export interface EnemyKit {
  weapons: [string, number][]; // preset id, relative chance
  armor: string[]; // armor piece ids every guard wears
}

export const ENEMY_KITS: Record<DifficultyCode, EnemyKit> = {
  RKE: { weapons: [['sidearm', 1]], armor: [] },
  ESY: { weapons: [['sidearm', 1]], armor: [] },
  MDM: { weapons: [['sidearm', 7], ['carbine', 3]], armor: ['chest_1'] },
  HRD: { weapons: [['sidearm', 3], ['carbine', 6], ['pdw', 1], ['riot', 1]], armor: ['head_2', 'chest_2'] },
  VTR: { weapons: [['carbine', 6], ['breacher', 1], ['pdw', 2], ['riot', 1]], armor: ['head_2', 'chest_3', 'arm_2'] },
  PSB: { weapons: [['carbine', 5], ['breacher', 3], ['pdw', 2]], armor: ['head_3', 'chest_3', 'arm_2', 'leg_2'] },
};
