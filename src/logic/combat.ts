// Bullets, impacts and hit effects. No Phaser here.
import { resolveHit, type HitResolution, type ZoneDef } from './body';
import type { Character } from './character';
import { segmentCircle, segmentWallsT, toLocal } from './geometry';
import type { Vec2 } from './movement';
import type { Rect } from './room';
import type { Rng } from './rng';
import { aimSway, applyHit, shotSpread, type WoundConfig } from './wounds';
import type { WeaponData } from '../data/weapons';

export interface Bullet {
  pos: Vec2;
  vel: Vec2;
  ownerId: string;
  ignore: Set<string>; // owner plus anyone this bullet already grazed past
  traveled: number;
  alive: boolean;
}

export interface CombatConfig {
  zones: readonly ZoneDef[];
  areas: ReadonlyMap<string, number>;
  impactRadius: number;
  impactScatter: number;
  maxRange: number;
  wounds: WoundConfig;
}

export type BulletEvent =
  | { type: 'wall'; point: Vec2 }
  | { type: 'graze'; point: Vec2; target: Character }
  | {
      type: 'hit';
      point: Vec2;
      target: Character;
      zone: ZoneDef;
      resolution: HitResolution;
      lethal: boolean;
      dropWeapon: boolean;
    }
  | { type: 'expired'; point: Vec2 };

/** Shot direction for a character pulling the trigger now: facing + wound sway + random spread. */
export function shotAngle(
  shooter: Character,
  weapon: WeaponData,
  extraSpread: number,
  cfg: WoundConfig,
  timeS: number,
  rng: Rng,
): number {
  const spread = shotSpread(weapon.spread + extraSpread, shooter.wounds, cfg);
  return shooter.facing + aimSway(timeS, shooter.wounds, cfg, shooter.swayPhase) + rng.range(-spread, spread);
}

/** Bullets start at the shooter's centre so a wall between centre and muzzle still stops them. */
export function spawnBullet(shooter: Character, angle: number, speed: number): Bullet {
  return {
    pos: { ...shooter.pos },
    vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    ownerId: shooter.id,
    ignore: new Set([shooter.id]),
    traveled: 0,
    alive: true,
  };
}

/**
 * Advance one bullet by dt. Returns the events it produced (at most one terminal event).
 * Mutates the bullet and any character it hits.
 */
export function stepBullet(
  b: Bullet,
  dt: number,
  walls: readonly Rect[],
  characters: readonly Character[],
  cfg: CombatConfig,
  rng: Rng,
  shooterName: (id: string) => string,
): BulletEvent[] {
  if (!b.alive) return [];
  const events: BulletEvent[] = [];
  const a = b.pos;
  const end = { x: a.x + b.vel.x * dt, y: a.y + b.vel.y * dt };
  const wallT = segmentWallsT(a, end, walls) ?? Infinity;

  const crossings = characters
    .filter((c) => c.alive && !b.ignore.has(c.id))
    .map((c) => ({ c, hit: segmentCircle(a, end, c.pos, c.hitRadius) }))
    .filter((x): x is { c: Character; hit: NonNullable<typeof x.hit> } => x.hit !== null && x.hit.tEnter < wallT)
    .sort((p, q) => p.hit.tEnter - q.hit.tEnter);

  for (const { c, hit } of crossings) {
    const impact = {
      x: hit.closest.x + rng.range(-cfg.impactScatter, cfg.impactScatter),
      y: hit.closest.y + rng.range(-cfg.impactScatter, cfg.impactScatter),
    };
    const local = toLocal({ x: impact.x - c.pos.x, y: impact.y - c.pos.y }, c.facing);
    const res = resolveHit(cfg.zones, cfg.areas, local, cfg.impactRadius, rng);
    if (!res.zone) {
      b.ignore.add(c.id);
      events.push({ type: 'graze', point: impact, target: c });
      continue;
    }
    const outcome = applyHit(c.wounds, res.zone.kind, res.zone.id, cfg.wounds, rng);
    if (outcome.lethal) {
      c.alive = false;
      c.deathCause = `${res.zone.kind === 'head' ? 'Head shot' : 'Chest shot'} by ${shooterName(b.ownerId)}`;
    }
    if (outcome.dropWeapon) c.armed = false;
    b.alive = false;
    b.pos = impact;
    events.push({ type: 'hit', point: impact, target: c, zone: res.zone, resolution: res, ...outcome });
    return events;
  }

  if (wallT !== Infinity) {
    b.alive = false;
    b.pos = { x: a.x + (end.x - a.x) * wallT, y: a.y + (end.y - a.y) * wallT };
    events.push({ type: 'wall', point: { ...b.pos } });
    return events;
  }

  b.traveled += Math.hypot(end.x - a.x, end.y - a.y);
  b.pos = end;
  if (b.traveled > cfg.maxRange) {
    b.alive = false;
    events.push({ type: 'expired', point: { ...end } });
  }
  return events;
}
