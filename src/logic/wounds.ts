// Wound state and the effects arm and leg wounds have on aim and movement. No Phaser here.
//
// Limb hits add wound points equal to the round's wound severity (1 light .. 3 heavy), so a
// 7.62x39 leg hit hurts more than a 9mm one. Limb hits never kill. Stomach hits do, but not at once:
// each one bleeds and slows you, and only the last of a few is lethal. Bleeding is tracked for the
// blood trail; it never kills by itself.
import type { ZoneKind } from '../config';
import type { MoveParams, Vec2 } from './movement';
import type { Rng } from './rng';

export interface WoundConfig {
  head: { lethal: boolean };
  chest: { lethal: boolean };
  arm: {
    lethal: boolean;
    swayPerPoint: number; // aim sway multiplied by 1 + this per point
    spreadPerPoint: number; // shot spread multiplied by 1 + this per point
    dropChance: number; // chance per arm hit that the weapon is knocked loose
    maxPoints: number;
  };
  leg: {
    lethal: boolean;
    speedMulPerPoint: number;
    accelMulPerPoint: number;
    stumbleRatePerPoint: number;
    stumbleImpulse: number;
    maxPoints: number;
  };
  torso: { maxPoints: number }; // blunt trauma from hits your armor stopped: bleeding, no sprinting
  stomach: { lethalHits: number; speedMulPerHit: number; bleedPerHit: number };
  swayFrequency: number;
}

export interface Wounds {
  arm: number; // points
  leg: number; // points
  torso: number; // points: bruised and bleeding (armor stopped a chest hit)
  stomach: number; // gut shots taken; lethalHits of them kill
  bleed: number; // bleeding intensity, for the blood trail
  zones: string[]; // ids of every zone that has been hit, for display
}

export const noWounds = (): Wounds => ({ arm: 0, leg: 0, torso: 0, stomach: 0, bleed: 0, zones: [] });

export interface HitInfo {
  severity: number; // 1..3
  bleed: number; // bleeding multiplier (hollow point 1.5, less-lethal 0)
  lessLethal: boolean;
  tranq?: boolean; // a dart: no wound, the target is sedated
  weak?: boolean; // a head, chest or stomach hit too weak to kill (a birdshot pellet): a torso wound instead
}

export const FMJ_HIT: HitInfo = { severity: 1, bleed: 1, lessLethal: false };

export interface HitOutcome {
  lethal: boolean;
  dropWeapon: boolean;
  knockdown: boolean; // less-lethal head, chest or stomach hit
  sedate: boolean; // a tranquilizer dart got through: asleep shortly
}

/** Apply a hit on a zone. Mutates `wounds`. Limb hits never kill; stomach hits kill on the last one. */
export function applyHit(
  wounds: Wounds,
  kind: ZoneKind,
  zoneId: string,
  hit: HitInfo,
  cfg: WoundConfig,
  rng: Rng,
  lethalStomach = cfg.stomach.lethalHits,
  chestWound = 0,
): HitOutcome {
  if (hit.tranq) return { lethal: false, dropWeapon: false, knockdown: false, sedate: true };
  if (!wounds.zones.includes(zoneId)) wounds.zones.push(zoneId);
  const out = applyWound(wounds, kind, hit, cfg, rng, lethalStomach, chestWound);
  return { ...out, sedate: false };
}

function applyWound(wounds: Wounds, kind: ZoneKind, hit: HitInfo, cfg: WoundConfig, rng: Rng, lethalStomach: number, chestWound: number): Omit<HitOutcome, 'sedate'> {
  if (hit.weak && !hit.lessLethal && (kind === 'head' || kind === 'chest' || kind === 'stomach')) {
    wounds.torso = Math.min(cfg.torso.maxPoints, wounds.torso + 1);
    wounds.bleed += 0.5 * hit.bleed;
    return { lethal: false, dropWeapon: false, knockdown: false };
  }
  switch (kind) {
    case 'head':
    case 'chest':
      if (hit.lessLethal) return { lethal: false, dropWeapon: false, knockdown: true };
      if (kind === 'chest' && chestWound > 0 && !chestKills(wounds, chestWound, cfg)) {
        wounds.torso += chestWound;
        wounds.bleed += hit.bleed;
        return { lethal: false, dropWeapon: false, knockdown: false };
      }
      return { lethal: cfg[kind].lethal, dropWeapon: false, knockdown: false };
    case 'stomach':
      if (hit.lessLethal) return { lethal: false, dropWeapon: false, knockdown: true };
      wounds.stomach++;
      wounds.bleed += cfg.stomach.bleedPerHit * hit.bleed;
      return { lethal: wounds.stomach >= lethalStomach, dropWeapon: false, knockdown: false };
    case 'arm':
      wounds.arm = Math.min(cfg.arm.maxPoints, wounds.arm + hit.severity);
      wounds.bleed += hit.severity * hit.bleed;
      return { lethal: false, dropWeapon: rng.next() < cfg.arm.dropChance, knockdown: false };
    case 'leg':
      wounds.leg = Math.min(cfg.leg.maxPoints, wounds.leg + hit.severity);
      wounds.bleed += hit.severity * hit.bleed;
      return { lethal: false, dropWeapon: false, knockdown: false };
  }
}

/** Someone who can take a chest shot (`chestWound` torso points each): would the next one kill? */
export function chestKills(wounds: Wounds, chestWound: number, cfg: WoundConfig): boolean {
  return wounds.torso + chestWound > cfg.torso.maxPoints;
}

/** Movement parameters after leg and stomach wounds. */
export function woundedMoveParams(base: MoveParams, wounds: Wounds, cfg: WoundConfig): MoveParams {
  const n = wounds.leg;
  return {
    maxSpeed: base.maxSpeed * cfg.leg.speedMulPerPoint ** n * cfg.stomach.speedMulPerHit ** wounds.stomach,
    acceleration: base.acceleration * cfg.leg.accelMulPerPoint ** n,
    deceleration: base.deceleration * cfg.leg.accelMulPerPoint ** n,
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
  if (rng.next() >= cfg.leg.stumbleRatePerPoint * wounds.leg * dt) return null;
  const side = rng.next() < 0.5 ? -1 : 1;
  const k = (cfg.leg.stumbleImpulse * side) / speed;
  // Perpendicular to the direction of travel.
  return { x: -velocity.y * k, y: velocity.x * k };
}

/**
 * Aim wobble in radians at time `t`. `swayDeg` is the weapon's sway; arm wounds multiply it
 * (scaled by `woundSway`, e.g. 0.75 for an ergonomic grip).
 */
export function aimSway(t: number, swayDeg: number, wounds: Wounds, cfg: WoundConfig, phase: number, woundSway = 1): number {
  const amp = ((swayDeg * Math.PI) / 180) * (1 + wounds.arm * cfg.arm.swayPerPoint * woundSway);
  const f = cfg.swayFrequency * Math.PI * 2;
  return amp * (0.65 * Math.sin(f * t + phase) + 0.35 * Math.sin(f * 2.3 * t + phase * 1.7));
}

/** Can you sprint? Not while bleeding from the torso or gut-shot. */
export function canSprint(wounds: Wounds): boolean {
  return wounds.torso === 0 && wounds.stomach === 0;
}

/** Shot spread multiplier from arm wounds. */
export function woundSpreadMul(wounds: Wounds, cfg: WoundConfig): number {
  return 1 + cfg.arm.spreadPerPoint * wounds.arm;
}

/**
 * A medkit: stops all bleeding (and the torso bruising that stops you sprinting), then heals up to
 * `points` wound points, gut shots first, then legs, then arms. Mutates `wounds`.
 */
export function useMedkit(wounds: Wounds, points: number): void {
  wounds.bleed = 0;
  wounds.torso = 0;
  for (const k of ['stomach', 'leg', 'arm'] as const) {
    const n = Math.min(points, wounds[k]);
    wounds[k] -= n;
    points -= n;
  }
  wounds.zones = wounds.zones.filter(
    (id) => !((id.startsWith('arm') && wounds.arm === 0) || (id.startsWith('leg') && wounds.leg === 0) || (id === 'stomach' && wounds.stomach === 0)),
  );
}
