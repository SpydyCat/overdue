// Wound state and the effects arm and leg wounds have on aim and movement. No Phaser here.
import type { ZoneKind } from '../config';
import type { MoveParams, Vec2 } from './movement';
import type { Rng } from './rng';

export interface WoundConfig {
  head: { lethal: boolean };
  chest: { lethal: boolean };
  arm: {
    lethal: boolean;
    swayPerWound: number;
    spreadPerWound: number;
    dropChance: number;
    maxStacks: number;
  };
  leg: {
    lethal: boolean;
    speedMulPerWound: number;
    accelMulPerWound: number;
    stumbleRatePerWound: number;
    stumbleImpulse: number;
    maxStacks: number;
  };
  swayFrequency: number;
}

export interface Wounds {
  arm: number;
  leg: number;
  zones: string[]; // ids of every zone that has been hit, for display
}

export const noWounds = (): Wounds => ({ arm: 0, leg: 0, zones: [] });

export interface HitOutcome {
  lethal: boolean;
  dropWeapon: boolean;
}

/** Apply a hit on a zone. Mutates `wounds`. Limb hits never kill. */
export function applyHit(wounds: Wounds, kind: ZoneKind, zoneId: string, cfg: WoundConfig, rng: Rng): HitOutcome {
  if (!wounds.zones.includes(zoneId)) wounds.zones.push(zoneId);
  switch (kind) {
    case 'head':
      return { lethal: cfg.head.lethal, dropWeapon: false };
    case 'chest':
      return { lethal: cfg.chest.lethal, dropWeapon: false };
    case 'arm':
      wounds.arm = Math.min(cfg.arm.maxStacks, wounds.arm + 1);
      return { lethal: false, dropWeapon: rng.next() < cfg.arm.dropChance };
    case 'leg':
      wounds.leg = Math.min(cfg.leg.maxStacks, wounds.leg + 1);
      return { lethal: false, dropWeapon: false };
  }
}

/** Movement parameters after leg wounds. */
export function woundedMoveParams(base: MoveParams, wounds: Wounds, cfg: WoundConfig): MoveParams {
  const n = wounds.leg;
  return {
    maxSpeed: base.maxSpeed * cfg.leg.speedMulPerWound ** n,
    acceleration: base.acceleration * cfg.leg.accelMulPerWound ** n,
    deceleration: base.deceleration * cfg.leg.accelMulPerWound ** n,
  };
}

/**
 * Random sideways stumble while moving on wounded legs. Returns a velocity kick to add,
 * or null this frame. Probability per frame is rate * dt.
 */
export function stumble(velocity: Vec2, wounds: Wounds, cfg: WoundConfig, rng: Rng, dt: number): Vec2 | null {
  if (wounds.leg === 0) return null;
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed < 20) return null;
  if (rng.next() >= cfg.leg.stumbleRatePerWound * wounds.leg * dt) return null;
  const side = rng.next() < 0.5 ? -1 : 1;
  const k = (cfg.leg.stumbleImpulse * side) / speed;
  // Perpendicular to the direction of travel.
  return { x: -velocity.y * k, y: velocity.x * k };
}

/** Slow, smooth aim wobble in radians from arm wounds at time `t` seconds. */
export function aimSway(t: number, wounds: Wounds, cfg: WoundConfig, phase: number): number {
  if (wounds.arm === 0) return 0;
  const amp = cfg.arm.swayPerWound * wounds.arm;
  const f = cfg.swayFrequency * Math.PI * 2;
  return amp * (0.65 * Math.sin(f * t + phase) + 0.35 * Math.sin(f * 2.3 * t + phase * 1.7));
}

/** Total shot spread in radians (max deviation either side). */
export function shotSpread(baseSpread: number, wounds: Wounds, cfg: WoundConfig): number {
  return baseSpread + cfg.arm.spreadPerWound * wounds.arm;
}
