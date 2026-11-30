// Items in desert extraction: what sits in the stash, what you carry in, and what you find.
// Each item has a unique id so it can never be duplicated (co-op transfers check it). No Phaser.
import { ARMOR_BY_ID } from '../../data/armor';
import { BOX_SIZE, ammoKey, pricePerRound } from '../../data/calibers';
import { ENEMY_WEAPONS } from '../../data/enemyLoadouts';
import { GEAR_BANDS, LOOT_BY_ID, gearSlots, type LootTier } from '../../data/extraction/loot';
import { PART } from '../../data/weaponParts';
import { buildCaliber, starterBuild, type Build } from '../weapons';

export type ItemKind = 'loot' | 'part' | 'armor' | 'weapon' | 'ammo';

export interface Item {
  uid: string;
  kind: ItemKind;
  /** loot id, part id, armor id, 'rifle' / 'pistol' for a weapon, or "caliber:variant" for ammo. */
  id: string;
  durability?: number; // armor
  build?: Build; // weapon
  name?: string; // a named weapon
  rounds?: number; // ammo
  sips?: number; // canteen
  loaner?: boolean; // the clinic's loaner kit: never lost, never sold
}

/** Hands out unique item ids. The counter lives in the run so ids stay unique across saves. */
export interface UidSource {
  nextUid: number;
}

export function newUid(src: UidSource, prefix = 'i'): string {
  src.nextUid += 1;
  return `${prefix}${src.nextUid.toString(36)}`;
}

export function lootItem(src: UidSource, id: string): Item {
  const data = LOOT_BY_ID[id];
  if (!data) throw new Error(`no loot ${id}`);
  return { uid: newUid(src), kind: 'loot', id, ...(data.use === 'canteen' ? { sips: 0 } : {}) };
}

export function partItem(src: UidSource, id: string): Item {
  if (!PART[id]) throw new Error(`no part ${id}`);
  return { uid: newUid(src), kind: 'part', id };
}

export function armorItem(src: UidSource, id: string, durability?: number): Item {
  const a = ARMOR_BY_ID[id];
  if (!a) throw new Error(`no armor ${id}`);
  return { uid: newUid(src), kind: 'armor', id, durability: durability ?? a.durability };
}

export function weaponItem(src: UidSource, build: Build, name?: string): Item {
  return { uid: newUid(src), kind: 'weapon', id: build.weapon, build: structuredClone(build), ...(name ? { name } : {}) };
}

export function ammoItem(src: UidSource, key: string, rounds: number): Item {
  return { uid: newUid(src), kind: 'ammo', id: key, rounds };
}

/** A weapon built from an enemy preset (data/enemyLoadouts.ts). */
export function presetBuild(presetId: string): Build {
  const preset = ENEMY_WEAPONS[presetId];
  if (!preset) throw new Error(`no weapon preset ${presetId}`);
  const base = starterBuild(preset.weapon);
  return { ...base, parts: { ...base.parts, ...preset.parts }, barrelIn: preset.barrelIn ?? base.barrelIn, ammo: preset.ammo };
}

export function presetWeapon(src: UidSource, presetId: string): Item {
  return weaponItem(src, presetBuild(presetId), ENEMY_WEAPONS[presetId].name);
}

/** The ammo key a weapon build feeds on. */
export function ammoFor(build: Build): string {
  return ammoKey(buildCaliber(build).id, build.ammo);
}

// ---------------------------------------------------------------- value and size

/** Listed value: what the trader's rates are a share of. */
export function itemValue(it: Item): number {
  if (it.loaner) return 0;
  switch (it.kind) {
    case 'loot':
      return LOOT_BY_ID[it.id]?.value ?? 0;
    case 'part':
      return PART[it.id]?.cost ?? 40;
    case 'armor': {
      const a = ARMOR_BY_ID[it.id];
      return a ? Math.round(a.cost * Math.max(0.2, (it.durability ?? a.durability) / a.durability)) : 0;
    }
    case 'weapon': {
      const parts = Object.values(it.build?.parts ?? {}).reduce((s, id) => s + (PART[id]?.starter ? 0 : (PART[id]?.cost ?? 0)), 0);
      return (it.id === 'rifle' ? 300 : 150) + Math.round(parts * 0.8);
    }
    case 'ammo': {
      const [cal, variant] = it.id.split(':');
      return Math.round((it.rounds ?? 0) * pricePerRound(cal, variant));
    }
  }
}

/** Backpack slots an item takes when carried (worn armor and slung weapons take none). */
export function itemSlots(it: Item): number {
  switch (it.kind) {
    case 'loot':
      return LOOT_BY_ID[it.id]?.slots ?? 1;
    case 'part':
    case 'armor':
      return gearSlots(itemValue(it));
    case 'weapon':
      return it.id === 'rifle' ? 3 : 1;
    case 'ammo':
      return Math.max(1, Math.ceil((it.rounds ?? 0) / (BOX_SIZE.rifle * 2)));
  }
}

export function itemName(it: Item): string {
  switch (it.kind) {
    case 'loot': {
      const l = LOOT_BY_ID[it.id];
      return l?.use === 'canteen' ? `${l.name} (${it.sips ?? 0} sips)` : (l?.name ?? it.id);
    }
    case 'part':
      return PART[it.id]?.name ?? it.id;
    case 'armor': {
      const a = ARMOR_BY_ID[it.id];
      return a ? `${a.name} (T${a.tier}, ${it.durability ?? a.durability}/${a.durability})` : it.id;
    }
    case 'weapon':
      return it.name ?? (it.id === 'rifle' ? 'Rifle' : 'Pistol');
    case 'ammo': {
      const [cal, variant] = it.id.split(':');
      return `${it.rounds} rds ${cal} ${variant.toUpperCase()}`;
    }
  }
}

/** The loot tier an item counts as (contraband goes to the fence). */
export function itemTier(it: Item): LootTier {
  if (it.kind === 'loot') return LOOT_BY_ID[it.id]?.tier ?? 'common';
  const v = itemValue(it);
  if (v >= (GEAR_BANDS.epic?.[0] ?? 800)) return 'epic';
  if (v >= (GEAR_BANDS.rare?.[0] ?? 200)) return 'rare';
  if (v >= 80) return 'uncommon';
  return 'common';
}

export const isContraband = (it: Item) => itemTier(it) === 'contraband';

export const slotsUsed = (items: readonly Item[]) => items.reduce((s, it) => s + itemSlots(it), 0);

/** Speed multiplier for a load: each slot beyond `free` costs `perSlot`. */
export function loadSpeedMul(slots: number, free: number, perSlot: number): number {
  return Math.max(0.4, 1 - Math.max(0, slots - free) * perSlot);
}
