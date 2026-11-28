// Faction reputation. No Phaser here.
//
// Every contract has a client faction (who pays) and a target faction (whose people you hit).
// Doing a job raises the client's opinion of you and lowers the target's; your Fear and
// Professionalism moves shift factions that care about them. Reputation changes pay, decides who
// offers you work at all, makes rivals of your friends post jobs against them, and makes factions
// that hate you send people to your door.
import { FACTIONS, FACTION_BY_ID } from '../data/factions';
import type { Rng } from './rng';

export type Standing = Record<string, number>; // faction id -> -100 .. +100

export interface FactionConfig {
  min: number;
  max: number;
  jobDone: number; // client, on success
  jobFailed: number; // client, on failure
  targetHit: number; // target, on success
  targetFailed: number; // target, on failure (they still know you came)
  moralityWeight: number; // per point of scale shift, times the faction's morality preference
  payPerRep: number; // pay multiplier change per point
  refuseBelow: number; // they offer no work below this
  weightPerRep: number; // how much more often liked factions offer work
  minWeight: number;
  rivalAbove: number; // a faction this fond of you makes its rivals post jobs against it
  rivalChance: number;
  rivalPayBonus: number;
  hitBelow: number; // a faction this hostile may send a hit
  hitChance: number; // per day, per hostile faction
  hitCash: [number, number];
  hitWounds: [number, number];
}

export const newStanding = (): Standing => Object.fromEntries(FACTIONS.map((f) => [f.id, 0]));

const clamp = (v: number, cfg: FactionConfig) => Math.max(cfg.min, Math.min(cfg.max, v));

/** Pay multiplier from the client's opinion of you. */
export function factionPayMul(rep: number, cfg: FactionConfig): number {
  return 1 + rep * cfg.payPerRep;
}

/** Factions still willing to hire you. Never empty: the least hostile one always will. */
export function offering(standing: Standing, cfg: FactionConfig): string[] {
  const ok = FACTIONS.filter((f) => (standing[f.id] ?? 0) >= cfg.refuseBelow).map((f) => f.id);
  if (ok.length) return ok;
  return [FACTIONS.reduce((a, b) => ((standing[a.id] ?? 0) >= (standing[b.id] ?? 0) ? a : b)).id];
}

/** Pick who offers a job: liked factions offer more often. */
export function pickClient(standing: Standing, allowed: string[], rng: Rng, cfg: FactionConfig): string {
  return rng.weighted(allowed, (id) => Math.max(cfg.minWeight, 1 + (standing[id] ?? 0) * cfg.weightPerRep));
}

/** A faction that likes you this much makes enemies: who would post a job against it. */
export function rivalsOf(friend: string): string[] {
  return FACTIONS.filter((f) => f.rival === friend).map((f) => f.id);
}

/** After a job: the client and target change their minds, and your methods matter to some. */
export function applyJob(
  standing: Standing,
  client: string,
  target: string,
  success: boolean,
  scaleShift: number,
  cfg: FactionConfig,
): Standing {
  const next = { ...standing };
  if (FACTION_BY_ID[client]) next[client] = clamp((next[client] ?? 0) + (success ? cfg.jobDone : cfg.jobFailed), cfg);
  if (FACTION_BY_ID[target]) next[target] = clamp((next[target] ?? 0) + (success ? cfg.targetHit : cfg.targetFailed), cfg);
  for (const f of FACTIONS) {
    if (f.morality !== 0) next[f.id] = clamp(next[f.id] + scaleShift * f.morality * cfg.moralityWeight, cfg);
  }
  for (const id of Object.keys(next)) next[id] = Math.round(next[id] * 10) / 10;
  return next;
}

/** Does a hostile faction send someone after you tonight? Returns the faction id, or null. */
export function hitTonight(standing: Standing, rng: Rng, cfg: FactionConfig): string | null {
  for (const f of FACTIONS) {
    if ((standing[f.id] ?? 0) <= cfg.hitBelow && rng.next() < cfg.hitChance) return f.id;
  }
  return null;
}

export function relation(rep: number): string {
  if (rep <= -60) return 'wants you dead';
  if (rep <= -30) return 'hostile';
  if (rep < -10) return 'wary';
  if (rep <= 10) return 'neutral';
  if (rep < 40) return 'friendly';
  return 'trusted';
}
