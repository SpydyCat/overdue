// What enemies carry. Weapons are built from the same parts as the player's (with original
// names), and armor scales with the contract difficulty so ammo choice matters.
import type { DifficultyCode } from './missionTags';

export interface EnemyWeaponPreset {
  name: string;
  weapon: 'rifle' | 'pistol';
  parts: Record<string, string>; // slots that differ from the starter build
  barrelIn?: number; // barrel length if not the reference length
  ammo: string;
}

export const ENEMY_WEAPONS: Record<string, EnemyWeaponPreset> = {
  sidearm: { name: 'Warden service pistol', weapon: 'pistol', parts: {}, ammo: 'fmj' },
  carbine: { name: 'Halberd patrol carbine', weapon: 'rifle', parts: {}, ammo: 'fmj' },
  pdw: { name: 'Cordon PDW', weapon: 'pistol', parts: { action: 'p_act_auto', magazine: 'p_mag_33', brace: 'p_br_brace' }, ammo: 'fmj' },
  breacher: { name: 'Northline breaching rifle', weapon: 'rifle', parts: { action: 'r_act_burst' }, barrelIn: 12, ammo: 'ap' },
  // Mercenary kit: the good stuff.
  operator: {
    name: 'Kestrel operator carbine',
    weapon: 'rifle',
    parts: { action: 'r_act_select', optic: 'r_op_holo', underbarrel: 'r_ub_vert', muzzle: 'r_mz_comp', magazine: 'r_mag_30q' },
    ammo: 'ap',
  },
  // ---- desert extraction factions and bosses (data/extraction/world.ts)
  old_rifle: { name: 'Worn hunting rifle', weapon: 'rifle', parts: { action: 'r_act_bolt', chambering: 'r_ch_762x51' }, ammo: 'fmj' },
  sawnoff: { name: 'Cut-down raider carbine', weapon: 'rifle', parts: { action: 'r_act_auto', stock: 'r_stk_none' }, barrelIn: 10, ammo: 'hp' },
  marksman: {
    name: 'Rooftop marksman rifle',
    weapon: 'rifle',
    parts: { action: 'r_act_marksman', chambering: 'r_ch_762x51', barrel: 'r_bar_long', optic: 'r_op_4x' },
    barrelIn: 20,
    ammo: 'fmj',
  },
  sbr: { name: 'Syndicate short rifle', weapon: 'rifle', parts: { action: 'r_act_auto', barrel: 'r_bar_heavy', optic: 'r_op_dot', underbarrel: 'r_ub_angled' }, barrelIn: 10, ammo: 'ap' },
  warlord_rifle: {
    name: "Warlord's Guard rifle",
    weapon: 'rifle',
    parts: { action: 'r_act_select', muzzle: 'r_mz_sup', optic: 'r_op_holo', underbarrel: 'r_ub_angled', magazine: 'r_mag_30q' },
    ammo: 'ap',
  },
  mayor_rifle: {
    name: '"Mayor\'s Mercy" marksman rifle',
    weapon: 'rifle',
    parts: { action: 'r_act_marksman', chambering: 'r_ch_762x51', barrel: 'r_bar_long', optic: 'r_op_4x', muzzle: 'r_mz_brake', underbarrel: 'r_ub_bipod' },
    barrelIn: 22,
    ammo: 'ap',
  },
  warlord_named: {
    name: '"Salt King" assault rifle',
    weapon: 'rifle',
    parts: { action: 'r_act_select', chambering: 'r_ch_300blk', muzzle: 'r_mz_suph', optic: 'r_op_thermal', underbarrel: 'r_ub_combo', magazine: 'r_mag_40' },
    ammo: 'ap',
  },
  merc_pdw: {
    name: 'Kestrel compact PDW',
    weapon: 'pistol',
    parts: { action: 'p_act_auto', magazine: 'p_mag_33', brace: 'p_br_stock', sight: 'p_sg_reflex', rail: 'p_rail_laser' },
    ammo: 'ap',
  },
};

export interface EnemyKit {
  weapons: [string, number][]; // preset id, relative chance
  armor: string[]; // armor piece ids every guard wears
}

export const ENEMY_KITS: Record<DifficultyCode, EnemyKit> = {
  RKE: { weapons: [['sidearm', 1]], armor: [] },
  ESY: { weapons: [['sidearm', 1]], armor: [] },
  MDM: { weapons: [['sidearm', 7], ['carbine', 3]], armor: ['chest_1'] },
  HRD: { weapons: [['sidearm', 3], ['carbine', 6], ['pdw', 1]], armor: ['head_2', 'chest_2'] },
  VTR: { weapons: [['carbine', 6], ['breacher', 1], ['pdw', 2]], armor: ['head_2', 'chest_3', 'arm_2'] },
  PSB: { weapons: [['carbine', 5], ['breacher', 3], ['pdw', 2]], armor: ['head_3', 'chest_3', 'arm_2', 'leg_2'] },
};
