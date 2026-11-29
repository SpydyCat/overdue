// Armor pieces, from WEAPONS_AND_ARMOR.md. One piece per body zone, four tiers each.
// Armor slows a bullet by a fixed number of m/s; what is left decides the damage (logic/combat.ts).
import type { ZoneKind } from '../config';

export interface ArmorData {
  id: string;
  zone: ZoneKind;
  tier: number;
  name: string;
  slows: number; // m/s it takes off a bullet's speed (times the round's armorMul)
  durability: number; // hits before it breaks
  weight: number; // kg, for reference
  speed: number; // move speed change, fraction
  noise: number; // footstep noise change, fraction
  sway: number; // aim sway change, fraction (arms only)
  cost: number;
}

/** m/s each tier takes off a bullet. Tunable: see scripts/simulate-armor.ts for what each one stops. */
export const ARMOR_SLOWS: Record<number, number> = { 1: 180, 2: 520, 3: 680, 4: 1000 };

const piece = (zone: ZoneKind, tier: number, name: string, durability: number, weight: number, speed: number, noise: number, cost: number, sway = 0): ArmorData => ({
  id: `${zone}_${tier}`,
  zone,
  tier,
  name,
  slows: ARMOR_SLOWS[tier],
  durability,
  weight,
  speed,
  noise,
  sway,
  cost,
});

export const ARMOR: ArmorData[] = [
  piece('head', 1, 'Padded cap', 1, 0.4, 0, 0.02, 90),
  piece('head', 2, 'Combat helmet', 2, 1.4, -0.01, 0.05, 320),
  piece('head', 3, 'Ballistic helmet', 2, 2.2, -0.02, 0.08, 800),
  piece('head', 4, 'Heavy helm with visor', 3, 3.5, -0.04, 0.12, 1700),
  piece('chest', 1, 'Soft vest', 1, 1.5, -0.02, 0.05, 180),
  piece('chest', 2, 'Steel plate carrier', 2, 4.0, -0.06, 0.15, 520),
  piece('chest', 3, 'Ceramic plate carrier', 2, 6.5, -0.1, 0.25, 1300),
  piece('chest', 4, 'Heavy assault rig', 3, 10.0, -0.16, 0.4, 2800),
  piece('arm', 1, 'Elbow pads', 1, 0.5, 0, 0.02, 70),
  piece('arm', 2, 'Padded sleeves', 2, 1.2, -0.01, 0.05, 240),
  piece('arm', 3, 'Ballistic sleeves', 2, 2.4, -0.03, 0.09, 600, 0.05),
  piece('arm', 4, 'Heavy arm guards', 3, 4.0, -0.05, 0.14, 1300, 0.1),
  piece('leg', 1, 'Knee pads', 1, 0.6, -0.01, 0.03, 80),
  piece('leg', 2, 'Padded leg guards', 2, 1.8, -0.03, 0.08, 280),
  piece('leg', 3, 'Ballistic leg guards', 2, 3.6, -0.06, 0.15, 700),
  piece('leg', 4, 'Heavy greaves', 3, 6.0, -0.1, 0.24, 1500),
];

export const ARMOR_BY_ID: Record<string, ArmorData> = Object.fromEntries(ARMOR.map((a) => [a.id, a]));
export const ARMOR_ZONES: ZoneKind[] = ['head', 'chest', 'arm', 'leg'];
export const ZONE_NAMES: Record<ZoneKind, string> = { head: 'Head', chest: 'Chest', stomach: 'Stomach', arm: 'Arms', leg: 'Legs' };

export const ARMOR_RULES = {
  maxSpeedPenalty: 0.45, // all pieces together slow you by at most this much
  maxNoisePenalty: 1.2, // footstep noise is multiplied by at most 1 + this
  repairShare: 0.35, // repairing costs this share of the price
};
