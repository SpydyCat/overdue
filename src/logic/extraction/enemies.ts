// Wasteland enemies: turning a faction (data/extraction/world.ts) into a guard type, armor and a
// weapon pool, and the reinforcement rules. No Phaser here.
import type { EnemyTypeData } from '../../data/enemies';
import { ENEMY_TIERS } from '../../data/enemyTiers';
import { BOSSES, FACTIONS_X, type FactionData, type FactionId } from '../../data/extraction/world';
import { tierType } from '../enemyTier';
import type { Rng } from '../rng';

/** The guard type for a faction: its tier's way of fighting, with the faction's changes. */
export function factionType(base: EnemyTypeData, f: FactionData): EnemyTypeData {
  const t = tierType(base, ENEMY_TIERS[f.tier]);
  const tactics = { ...t.tactics! };
  if (f.radio) {
    tactics.warnChance = 1;
    tactics.shareIntel = true;
  }
  if (f.holdCover) {
    tactics.cover = 1;
    tactics.dynamicCover = false;
  }
  return {
    ...t,
    id: `${base.id}:${f.id}`,
    tactics,
    nerve: { ...t.nerve!, ...(f.surrenderMul !== undefined ? { surrenderMul: f.surrenderMul } : {}) },
    tierName: f.name,
    ...(f.neutral ? { neutral: true } : {}),
    ...(f.flashbangs ? { flashbangs: true } : {}),
  };
}

/** Armor for one faction member: a tier in the faction's range for the head and chest, a step less on the limbs. */
export function factionArmor(f: FactionData, rng: Rng): string[] {
  const [lo, hi] = f.armor;
  const body = rng.int(lo, hi);
  const out: string[] = [];
  if (body > 0) out.push(`chest_${body}`);
  const head = rng.int(lo, hi);
  if (head > 0) out.push(`head_${head}`);
  if (body - 1 > 0) out.push(`arm_${body - 1}`, `leg_${body - 1}`);
  return out;
}

export const faction = (id: FactionId): FactionData => FACTIONS_X[id];
export const bossData = (id: string) => BOSSES[id];

// ---------------------------------------------------------------- reinforcements

export interface WaveConfig {
  waves: readonly number[]; // squad size per wave
  loudShots: number;
  cooldown: number;
}

export interface WaveState {
  alarms: number; // alarm events so far
  waves: number; // waves sent
  loudShots: number; // loud shots since the last wave
  lastWave: number; // time of the last wave (s)
  alerted: boolean; // was anyone alert last frame
}

export const newWaves = (): WaveState => ({ alarms: 0, waves: 0, loudShots: 0, lastWave: -Infinity, alerted: false });

/**
 * Call each frame with whether anyone is alert. A new alarm (nobody alert, then someone) sends a
 * wave; the next alarm a larger one. Several loud shots also send one. Returns the size of the
 * squad to send now, or 0.
 */
export function stepWaves(s: WaveState, anyAlert: boolean, loudShotsNow: number, t: number, cfg: WaveConfig): number {
  const newAlarm = anyAlert && !s.alerted;
  s.alerted = anyAlert;
  if (newAlarm) s.alarms += 1;
  s.loudShots += loudShotsNow;
  if (s.waves >= cfg.waves.length || t - s.lastWave < cfg.cooldown) return 0;
  if (newAlarm || s.loudShots >= cfg.loudShots) {
    const size = cfg.waves[s.waves];
    s.waves += 1;
    s.loudShots = 0;
    s.lastWave = t;
    return size;
  }
  return 0;
}
