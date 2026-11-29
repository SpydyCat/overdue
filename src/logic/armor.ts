// Armor on a character: what a hit does to it, and what wearing it costs. No Phaser here.
import type { ZoneKind } from '../config';
import { ARMOR_BY_ID, ARMOR_RULES } from '../data/armor';

export interface ArmorPiece {
  id: string;
  slows: number; // m/s taken off a bullet
  durability: number;
  max: number;
}

export type ArmorSet = Partial<Record<ZoneKind, ArmorPiece>>;

/** Build a character's armor from piece ids and their current durability. */
export function armorSet(pieces: { id: string; durability?: number }[]): ArmorSet {
  const set: ArmorSet = {};
  for (const p of pieces) {
    const a = ARMOR_BY_ID[p.id];
    set[a.zone] = { id: a.id, slows: a.slows, durability: p.durability ?? a.durability, max: a.durability };
  }
  return set;
}

export interface ArmorResult {
  velocity: number; // m/s left after the armor (0 = stopped dead)
  armored: boolean; // an intact piece was in the way
  broke: boolean; // this hit used up its last durability
}

/**
 * A bullet hits a zone. Intact armor takes `slows x armorMul` m/s off its speed and loses one
 * durability; `stoppedByAny` rounds (rubber, darts) are stopped by any intact piece.
 * A broken piece (0 durability) protects nothing.
 */
export function armorHit(piece: ArmorPiece | undefined, velocity: number, armorMul = 1, stoppedByAny = false): ArmorResult {
  if (!piece || piece.durability <= 0) return { velocity, armored: false, broke: false };
  piece.durability--;
  const left = stoppedByAny ? 0 : Math.max(0, velocity - piece.slows * armorMul);
  return { velocity: left, armored: true, broke: piece.durability === 0 };
}

/** Speed and footstep-noise multipliers, and aim sway multiplier, for the pieces worn. */
export function armorPenalties(ids: string[]): { speedMul: number; noiseMul: number; swayMul: number } {
  const pieces = ids.map((id) => ARMOR_BY_ID[id]).filter(Boolean);
  const speed = Math.min(ARMOR_RULES.maxSpeedPenalty, -pieces.reduce((s, p) => s + p.speed, 0));
  const noise = Math.min(ARMOR_RULES.maxNoisePenalty, pieces.reduce((s, p) => s + p.noise, 0));
  const sway = pieces.reduce((s, p) => s + p.sway, 0);
  return { speedMul: 1 - speed, noiseMul: 1 + noise, swayMul: 1 + sway };
}
