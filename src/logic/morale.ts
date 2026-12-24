// Enemy morale and the Fear / Mercy scale. No Phaser here.
//
// Each enemy has a morale value. Seeing allies die, getting hurt or disarmed, or being left alone
// against you lowers it. Below the breaking point an enemy gives up: with a Fear reputation they
// are more likely to run (shouting the alarm), with a Mercy reputation more likely to
// surrender. A stronger reputation either way makes them break sooner. One who has given up but is
// not yet out of it may think better of it while nobody is watching him (secondThoughts).
import { breakGuard, fightOn, goForGun, handsUp, isBroken, type AiWorld, type Guard } from './ai';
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
  surrenderPerScale: number; // added per point of scale (Mercy positive)
  minChance: number;
  maxChance: number;
  rally: RallyConfig;
}

/** Second thoughts (secondThoughts). */
export interface RallyConfig {
  after: number; // s with nobody watching before someone with his hands up thinks about his gun
  perSecond: number; // then, the chance each second that he goes for it
  fleeChance: number; // the chance that someone backing off, with nobody watching, fights on instead of running
  margin: number; // he comes back this far above his breaking point: it takes a fresh shock to break him
}

/**
 * Scale: -100 (Fear) .. +100 (Mercy). `nerve` is the enemy tier's: breakMul scales the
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

/**
 * Second thoughts. Someone who has given up but is not yet out of it may change his mind while no
 * player has eyes on him (`watched`, asked only when it matters):
 * - hands up but not tied: after `rally.after` s unwatched, each second a `rally.perSecond` chance
 *   that he goes back for the gun he dropped ('rearm'). Seen before he has it, his hands go back up
 *   ('caught').
 * - backing off and not yet turned to run (`backOff` s, CONFIG.ai.flee): as he would turn, a
 *   `rally.fleeChance` chance that he stands his ground and fights on ('fight'), or goes back for
 *   his gun first if it is not in his hands ('rearm').
 * Call once a frame per guard, before updateGuard.
 */
export function secondThoughts(
  g: Guard,
  watched: () => boolean,
  dt: number,
  scale: number,
  cfg: MoraleConfig,
  backOff: number,
  rng: Rng,
): 'rearm' | 'fight' | 'caught' | null {
  if (!g.char.alive || g.char.downFor > 0) return null;
  const r = cfg.rally;
  const steady = () => (g.morale = Math.max(g.morale, Math.min(100, breakingPoint(scale, cfg, g.type.nerve) + r.margin)));
  if (g.state === 'surrender') {
    g.unwatched = watched() ? 0 : g.unwatched + dt;
    if (g.unwatched < r.after || !g.weaponAt || rng.next() >= r.perSecond * dt) return null;
    steady();
    goForGun(g);
    return 'rearm';
  }
  if (g.state === 'rearm') {
    if (!watched()) return null;
    handsUp(g);
    return 'caught';
  }
  // The moment a guard backing off would turn his back and run (not a dog: it never backs off).
  if (g.state !== 'flee' || g.type.melee || !g.lastKnown || g.stateTime >= backOff || g.stateTime + dt < backOff) return null;
  if (!g.char.armed && !g.weaponAt) return null; // nothing to fight with
  if (watched() || rng.next() >= r.fleeChance) return null;
  steady();
  if (g.char.armed) {
    fightOn(g);
    return 'fight';
  }
  goForGun(g);
  return 'rearm';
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
  if (scale < 60) return 'Restrained';
  return 'Merciful';
}
