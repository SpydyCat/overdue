// Armor on a character: what a hit does to it, and what wearing it costs. No Phaser here.
import type { ZoneKind } from '../config';
import { ARMOR_BY_ID, ARMOR_RULES } from '../data/armor';

export interface ArmorPiece {
  id: string;
  stops: number;
  durability: number;
  max: number;
}

export type ArmorSet = Partial<Record<ZoneKind, ArmorPiece>>;

/** Build a character's armor from piece ids and their current durability. */
export function armorSet(pieces: { id: string; durability?: number }[]): ArmorSet {
  const set: ArmorSet = {};
  for (const p of pieces) {
    const a = ARMOR_BY_ID[p.id];
    set[a.zone] = { id: a.id, stops: a.stops, durability: p.durability ?? a.durability, max: a.durability };
  }
  return set;
}

/**
 * A bullet hits an armored zone. Penetration at or below Stops is absorbed; above it pierces.
 * Either way the piece loses one durability. A broken piece (0) protects nothing.
 */
export function armorHit(piece: ArmorPiece | undefined, pv: number): { absorbed: boolean; broke: boolean } {
  if (!piece || piece.durability <= 0) return { absorbed: false, broke: false };
  piece.durability--;
  return { absorbed: pv <= piece.stops, broke: piece.durability === 0 };
}

/** Speed and footstep-noise multipliers, and aim sway multiplier, for the pieces worn. */
export function armorPenalties(ids: string[]): { speedMul: number; noiseMul: number; swayMul: number } {
  const pieces = ids.map((id) => ARMOR_BY_ID[id]).filter(Boolean);
  const speed = Math.min(ARMOR_RULES.maxSpeedPenalty, -pieces.reduce((s, p) => s + p.speed, 0));
  const noise = Math.min(ARMOR_RULES.maxNoisePenalty, pieces.reduce((s, p) => s + p.noise, 0));
  const sway = pieces.reduce((s, p) => s + p.sway, 0);
  return { speedMul: 1 - speed, noiseMul: 1 + noise, swayMul: 1 + sway };
}
