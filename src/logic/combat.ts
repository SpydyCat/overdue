// Bullets, impacts, armor and hit effects. No Phaser here.
import { armorHit } from './armor';
import { resolveHit, type HitResolution, type ZoneDef } from './body';
import type { Character } from './character';
import { segmentCircle, segmentWallsT, toLocal } from './geometry';
import type { Vec2 } from './movement';
import type { Rect } from './room';
import type { Rng } from './rng';
import { applyHit, type WoundConfig } from './wounds';
import { armorZone } from '../config';

/** What a round does when it lands. */
export interface RoundInfo {
  pv: number; // penetration, against armor Stops
  wound: number; // limb wound severity 1..3
  bleed: number;
  lessLethal: boolean;
  tranq?: boolean; // a dart: sedates instead of wounding
  range: number; // px before it stops being effective
}

export const DEFAULT_ROUND: RoundInfo = { pv: 1, wound: 1, bleed: 1, lessLethal: false, range: 1400 };

export interface Bullet {
  pos: Vec2;
  vel: Vec2;
  ownerId: string;
  ignore: Set<string>; // owner plus anyone this bullet already grazed past
  traveled: number;
  alive: boolean;
  round: RoundInfo;
}

export interface CombatConfig {
  zones: readonly ZoneDef[];
  areas: ReadonlyMap<string, number>;
  impactRadius: number;
  impactScatter: number;
  wounds: WoundConfig;
}

export type BulletEvent =
  | { type: 'wall'; point: Vec2 }
  | { type: 'graze'; point: Vec2; target: Character }
  | { type: 'blocked'; point: Vec2; target: Character; zone: ZoneDef; broke: boolean }
  | {
      type: 'hit';
      point: Vec2;
      target: Character;
      zone: ZoneDef;
      resolution: HitResolution;
      lethal: boolean;
      dropWeapon: boolean;
      knockdown: boolean;
      sedate: boolean;
    }
  | { type: 'expired'; point: Vec2 };

/** Bullets start at the shooter's centre so a wall between centre and muzzle still stops them. */
export function spawnBullet(shooter: Character, angle: number, speed: number, round: RoundInfo = DEFAULT_ROUND): Bullet {
  return {
    pos: { ...shooter.pos },
    vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
    ownerId: shooter.id,
    ignore: new Set([shooter.id]),
    traveled: 0,
    alive: true,
    round,
  };
}

/**
 * Advance one bullet by dt. Returns the events it produced (at most one terminal event).
 * Mutates the bullet and any character (and armor) it hits.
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
    b.alive = false;
    b.pos = impact;
    const piece = c.armor[armorZone(res.zone.kind)];
    const hadArmor = !!piece && piece.durability > 0;
    const armor = armorHit(piece, b.round.pv);
    if (armor.absorbed) {
      // The plate stopped it, but the blow still bruises: a torso wound.
      if (res.zone.kind === 'chest' || res.zone.kind === 'stomach') {
        c.wounds.torso = Math.min(cfg.wounds.torso.maxPoints, c.wounds.torso + 1);
        c.wounds.bleed += 0.5;
      }
      events.push({ type: 'blocked', point: impact, target: c, zone: res.zone, broke: armor.broke });
      return events;
    }
    const outcome = applyHit(
      c.wounds,
      res.zone.kind,
      res.zone.id,
      { severity: b.round.wound, bleed: b.round.bleed, lessLethal: b.round.lessLethal, tranq: b.round.tranq },
      cfg.wounds,
      rng,
    );
    if (outcome.lethal) {
      c.alive = false;
      // Say why, so a death reads as something you could have done differently.
      const why = hadArmor ? ` (penetration ${b.round.pv} went through armor that stops ${piece!.stops})` : piece ? ' (your armor there was already broken)' : '';
      const what = res.zone.kind === 'head' ? 'Head shot' : res.zone.kind === 'stomach' ? `Gut shot (${c.wounds.stomach} of ${cfg.wounds.stomach.lethalHits})` : 'Chest shot';
      c.deathCause = `${what} by ${shooterName(b.ownerId)}${why}`;
    }
    if (outcome.dropWeapon) c.armed = false;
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
  if (b.traveled > b.round.range) {
    b.alive = false;
    events.push({ type: 'expired', point: { ...end } });
  }
  return events;
}
