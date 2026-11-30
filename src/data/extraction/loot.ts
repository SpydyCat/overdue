// Desert extraction loot. Weapon parts and armor pieces found in raids are the real parts and
// pieces from data/weaponParts.ts and data/armor.ts; everything else is listed here.
// Values are the listed (full) value: the trader pays a share of it (config extraction).

export type LootTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'contraband';
export const LOOT_TIERS: LootTier[] = ['common', 'uncommon', 'rare', 'epic', 'contraband'];

export interface LootData {
  id: string;
  name: string;
  tier: LootTier;
  value: number;
  slots: number;
  /** What it does besides being sold. */
  use?: 'bandage' | 'medkit' | 'canteen' | 'mapFragment' | 'key';
}

export const LOOT: LootData[] = [
  // common: $20 to $80, 1 slot
  { id: 'scrap', name: 'Scrap metal', tier: 'common', value: 25, slots: 1 },
  { id: 'water', name: 'Bottled water', tier: 'common', value: 20, slots: 1 },
  { id: 'cans', name: 'Canned food', tier: 'common', value: 35, slots: 1 },
  { id: 'rope', name: 'Rope', tier: 'common', value: 30, slots: 1 },
  { id: 'batteries', name: 'Batteries', tier: 'common', value: 45, slots: 1 },
  { id: 'tools', name: 'Spare tools', tier: 'common', value: 60, slots: 1 },
  { id: 'bandage', name: 'Bandages', tier: 'common', value: 40, slots: 1, use: 'bandage' },
  { id: 'cigs', name: 'Cigarettes', tier: 'common', value: 75, slots: 1 },
  // uncommon: $80 to $200, 1 slot
  { id: 'medkit', name: 'Medkit', tier: 'uncommon', value: 150, slots: 1, use: 'medkit' },
  { id: 'fuel', name: 'Fuel can', tier: 'uncommon', value: 120, slots: 1 },
  { id: 'wire', name: 'Copper wire', tier: 'uncommon', value: 95, slots: 1 },
  { id: 'electronics', name: 'Electronics', tier: 'uncommon', value: 180, slots: 1 },
  { id: 'gasmask', name: 'Gas mask', tier: 'uncommon', value: 140, slots: 1 },
  { id: 'binoculars', name: 'Binoculars', tier: 'uncommon', value: 160, slots: 1 },
  { id: 'canteen', name: 'Canteen', tier: 'uncommon', value: 90, slots: 1, use: 'canteen' },
  // rare: $200 to $600 (plus real weapon parts and armor pieces in that range)
  { id: 'radio', name: 'Field radio', tier: 'rare', value: 350, slots: 2 },
  { id: 'solar', name: 'Solar panel', tier: 'rare', value: 480, slots: 3 },
  { id: 'antibiotics', name: 'Antibiotics', tier: 'rare', value: 260, slots: 1 },
  { id: 'mapfrag', name: 'Map fragment', tier: 'rare', value: 220, slots: 1, use: 'mapFragment' },
  // epic: $800 to $1,500 (plus T3 armor and named parts)
  { id: 'gold', name: 'Gold ingots', tier: 'epic', value: 1200, slots: 2 },
  { id: 'nvg', name: 'Night-vision goggles', tier: 'epic', value: 950, slots: 2 },
  { id: 'servers', name: 'Server drives', tier: 'epic', value: 1100, slots: 3 },
  // contraband: $1,000 to $2,500, 4 slots; the fence pays full price
  { id: 'crate_cigs', name: 'Crate of cigarettes', tier: 'contraband', value: 1100, slots: 4 },
  { id: 'crate_meds', name: 'Crate of pharmaceuticals', tier: 'contraband', value: 1800, slots: 4 },
  { id: 'crate_guns', name: 'Crate of rifles', tier: 'contraband', value: 2400, slots: 4 },
  // keys: opened locked caches; worthless to the trader
  { id: 'key', name: 'Cache key', tier: 'rare', value: 0, slots: 1, use: 'key' },
];

export const LOOT_BY_ID: Record<string, LootData> = Object.fromEntries(LOOT.map((l) => [l.id, l]));

/**
 * Value bands for real weapon parts and armor pieces found as loot, by tier. A rare roll can be a
 * part or piece priced in the rare band, and so on.
 */
export const GEAR_BANDS: Partial<Record<LootTier, [number, number]>> = {
  uncommon: [80, 200],
  rare: [200, 600],
  epic: [800, 1500],
};

/** Chance that a rare or epic roll is a real part or armor piece rather than a listed item. */
export const GEAR_SHARE = 0.45;

/** Slots a weapon part or armor piece takes in a backpack, by price. */
export const gearSlots = (value: number): number => (value >= 800 ? 2 : 1);
