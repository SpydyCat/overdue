// Enemy morale and the Fear / Professionalism scale. No Phaser here.
//
// Each enemy has a morale value. Seeing allies die, getting hurt or disarmed, or being left alone
// against you lowers it. Below the breaking point an enemy gives up: with a Fear reputation they
// are more likely to run (shouting the alarm), with a Professionalism reputation more likely to
// surrender. A stronger reputation either way makes them break sooner.
import { breakGuard, isBroken, type AiWorld, type Guard } from './ai';
import type { Rng } from './rng';

export interface MoraleConfig {
  base: number;
  spread: number;
  allyDeathSeen: number;
  wounded: number;
  blocked: number;
  disarmed: number;
  knockedDown: number;
  alonePerSecond: number;
  threshold: number; // breaking point at a neutral scale
  thresholdPerScale: number; // added per point of |scale|
  surrenderBase: number; // chance to surrender rather than flee at a neutral scale
  surrenderPerScale: number; // added per point of scale (Professionalism positive)
  minChance: number;
  maxChance: number;
}

/**
 * Scale: -100 (Fear) .. +100 (Professionalism). `nerve` is the enemy tier's: breakMul scales the
 * whole breaking point, scaleMul how much your reputation adds to it.
 */
export function breakingPoint(scale: number, cfg: MoraleConfig, nerve?: { breakMul: number; scaleMul: number }): number {
  return (cfg.threshold + Math.abs(scale) * cfg.thresholdPerScale * (nerve?.scaleMul ?? 1)) * (nerve?.breakMul ?? 1);
}

export function surrenderChance(scale: number, cfg: MoraleConfig): number {
  return Math.max(cfg.minChance, Math.min(cfg.maxChance, cfg.surrenderBase + scale * cfg.surrenderPerScale));
}

export function startingMorale(cfg: MoraleConfig, rng: Rng): number {
  return Math.max(0, Math.min(100, cfg.base + rng.range(-cfg.spread, cfg.spread)));
}

/**
 * Lower a guard's morale. If it falls below the breaking point the guard flees or surrenders.
 * Returns what happened (or null if they keep fighting).
 */
export function shakeMorale(
  g: Guard,
  amount: number,
  scale: number,
  cfg: MoraleConfig,
  rng: Rng,
  world: AiWorld,
): 'flee' | 'surrender' | null {
  if (!g.char.alive || isBroken(g)) return null;
  g.morale = Math.max(0, g.morale - amount);
  if (g.morale >= breakingPoint(scale, cfg, g.type.nerve)) return null;
  const how = rng.next() < surrenderChance(scale, cfg) * (g.type.nerve?.surrenderMul ?? 1) ? 'surrender' : 'flee';
  breakGuard(g, how, world);
  return how;
}

// ---------------------------------------------------------------- the scale

export interface MoralityConfig {
  combatantKill: number;
  civilianKill: number;
  executed: number; // killing someone who had surrendered or been tied up
  nonLethal: number;
  surrender: number;
  cleanSuccess: number; // finishing a job without killing anyone
  min: number;
  max: number;
}

/** What you did on a mission that the scale cares about. */
export interface Conduct {
  combatantKills: number;
  civilianKills: number;
  executions: number;
  nonLethal: number; // enemies taken down without killing (knocked down and left alive, or tied up)
  surrenders: number; // surrenders accepted (left alive)
}

export const noConduct = (): Conduct => ({ combatantKills: 0, civilianKills: 0, executions: 0, nonLethal: 0, surrenders: 0 });

/** How far the scale moves for a mission's conduct (negative = towards Fear). */
export function scaleShift(c: Conduct, success: boolean, cfg: MoralityConfig): number {
  const kills = c.combatantKills + c.civilianKills + c.executions;
  return (
    c.combatantKills * cfg.combatantKill +
    c.civilianKills * cfg.civilianKill +
    c.executions * cfg.executed +
    c.nonLethal * cfg.nonLethal +
    c.surrenders * cfg.surrender +
    (success && kills === 0 ? cfg.cleanSuccess : 0)
  );
}

export function applyShift(scale: number, shift: number, cfg: MoralityConfig): number {
  return Math.max(cfg.min, Math.min(cfg.max, scale + shift));
}

export function scaleLabel(scale: number): string {
  if (scale <= -60) return 'Feared';
  if (scale <= -20) return 'Ruthless';
  if (scale < 20) return 'Unknown quantity';
  if (scale < 60) return 'Professional';
  return 'Consummate professional';
}
