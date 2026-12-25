// Bullets, impacts, armor and hit effects. No Phaser here.
import { armorHit } from './armor';
import { hitLine, resolveLineHit, type HitResolution, type ZoneDef } from './body';
import type { Character } from './character';
import { shieldStops } from './specialists';
import { segmentCircle, segmentWallsT, toLocal, toWorld } from './geometry';
import type { Vec2 } from './movement';
import type { Rect } from './room';
import type { Rng } from './rng';
import { applyHit, type WoundConfig } from './wounds';
import { armorZone, type ZoneKind } from '../config';
import { ARMOR_BY_ID } from '../data/armor';

/** What a round does when it lands. */
export interface RoundInfo {
  power: number; // damage = power x velocity / 100
  velocity: number; // m/s at the muzzle
  armorMul: number; // how hard armor slows it (AP < 1, hollow point > 1)
  bleed: number;
  lessLethal: boolean;
  tranq?: boolean; // a dart: sedates instead of wounding
  breach?: boolean; // a breaching round: blows open a closed door it hits
  blast?: { lethal: number; wound: number; noise: number }; // explodes where it stops (tiles)
  jingle?: number; // bursts into a stunning flash where it stops (tiles)
  range: number; // px before it stops being effective
}

/** A 9mm FMJ from the standard pistol. */
export const DEFAULT_ROUND: RoundInfo = { power: 50, velocity: 360, armorMul: 1, bleed: 1, lessLethal: false, range: 1400 };

export interface BallisticsConfig {
  lethalDamage: number; // a head, chest or stomach hit needs this much to count
  woundSteps: readonly number[]; // limb damage thresholds for severity 2 and 3
  minLimbDamage: number; // an armored limb hit under this is stopped
}

export const hitDamage = (power: number, velocity: number): number => (power * velocity) / 100;

/**
 * A head or chest hit from this round against bare skin and each armor tier (by the m/s each takes
 * off): the damage that gets through and whether it kills. Even on bare skin a hit needs
 * `lethalDamage` to kill, which only weak pellets (birdshot) fall short of.
 */
export function vitalOutcomes(
  round: Pick<RoundInfo, 'power' | 'velocity' | 'armorMul' | 'lessLethal'>,
  slows: readonly number[],
  lethalDamage: number,
): { damage: number; lethal: boolean }[] {
  return [0, ...slows].map((s) => {
    const left = s === 0 ? round.velocity : round.lessLethal ? 0 : Math.max(0, round.velocity - s * round.armorMul);
    const damage = hitDamage(round.power, left);
    return { damage, lethal: !round.lessLethal && damage >= lethalDamage };
  });
}

/** Limb wound severity (1..3) from the damage that got through. */
export function woundSeverity(damage: number, steps: readonly number[]): number {
  return 1 + steps.filter((s) => damage >= s).length;
}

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
  /** px: the line a hit is resolved along is nudged sideways by up to this. */
  impactScatter: number;
  /** How much each kind of zone counts, on top of the length of line inside it. */
  lineWeight?: Partial<Record<ZoneKind, number>>;
  wounds: WoundConfig;
  ballistics: BallisticsConfig;
}

export type BulletEvent =
  | { type: 'wall'; point: Vec2 }
  | { type: 'graze'; point: Vec2; target: Character }
  | { type: 'shield'; point: Vec2; target: Character } // a riot shield stopped it
  | { type: 'blocked'; point: Vec2; target: Character; zone: ZoneDef; broke: boolean; damage: number }
  | {
      type: 'hit';
      point: Vec2;
      target: Character;
      zone: ZoneDef;
      resolution: HitResolution;
      damage: number; // what got through the armor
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
    if (shieldStops(c, b.vel)) {
      b.alive = false;
      b.pos = { ...hit.closest };
      events.push({ type: 'shield', point: { ...hit.closest }, target: c });
      return events;
    }
    // An invisible line across the body along the bullet's path (nudged a little sideways): one of
    // the zones it crosses is hit, each with a chance in proportion to how much of the line it holds.
    const speed = Math.hypot(b.vel.x, b.vel.y) || 1;
    const side = rng.range(-cfg.impactScatter, cfg.impactScatter);
    const through = { x: hit.closest.x - (b.vel.y / speed) * side - c.pos.x, y: hit.closest.y + (b.vel.x / speed) * side - c.pos.y };
    const [la, lb] = hitLine(toLocal(through, c.facing), toLocal(b.vel, c.facing), c.hitRadius + 2);
    const res = resolveLineHit(c.zones?.defs ?? cfg.zones, la, lb, rng, cfg.lineWeight);
    if (!res.zone) {
      b.ignore.add(c.id);
      events.push({ type: 'graze', point: { x: c.pos.x + through.x, y: c.pos.y + through.y }, target: c });
      continue;
    }
    const at = toWorld(res.impactLocal, c.facing);
    const impact = { x: c.pos.x + at.x, y: c.pos.y + at.y };
    b.alive = false;
    b.pos = impact;
    const r = b.round;
    const kind = res.zone.kind;
    const piece = c.armor[armorZone(kind)];
    const armor = armorHit(piece, r.velocity, r.armorMul, r.lessLethal || !!r.tranq);
    const damage = hitDamage(r.power, armor.velocity);
    const vital = kind === 'head' || kind === 'chest' || kind === 'stomach';
    // Armor slowed it too much to do real harm: a vital hit that would not count, or a limb hit too weak to wound.
    const held =
      armor.armored &&
      (armor.velocity <= 0 || (vital && !r.lessLethal && damage < cfg.ballistics.lethalDamage) || (!vital && damage < cfg.ballistics.minLimbDamage));
    if (held) {
      // The plate held, but the blow still bruises: a torso wound.
      if (kind === 'chest' || kind === 'stomach') {
        c.wounds.torso = Math.min(cfg.wounds.torso.maxPoints, c.wounds.torso + 1);
        c.wounds.bleed += 0.5;
      }
      events.push({ type: 'blocked', point: impact, target: c, zone: res.zone, broke: armor.broke, damage });
      return events;
    }
    const outcome = applyHit(
      c.wounds,
      kind,
      res.zone.id,
      {
        severity: woundSeverity(damage, cfg.ballistics.woundSteps),
        bleed: r.bleed,
        lessLethal: r.lessLethal,
        tranq: r.tranq,
        weak: vital && damage < cfg.ballistics.lethalDamage,
      },
      cfg.wounds,
      rng,
      c.stomachHits,
      c.chestWound,
    );
    if (outcome.lethal) {
      c.alive = false;
      // Say why, so a death reads as something you could have done differently.
      const why = armor.armored
        ? ` (through ${ARMOR_BY_ID[piece!.id]?.name.toLowerCase() ?? 'armor'}: slowed from ${Math.round(r.velocity)} to ${Math.round(armor.velocity)} m/s, still ${Math.round(damage)} damage)`
        : piece
          ? ' (your armor there was already broken)'
          : '';
      const what = kind === 'head' ? 'Head shot' : kind === 'stomach' ? `Gut shot (${c.wounds.stomach} of ${c.stomachHits ?? cfg.wounds.stomach.lethalHits})` : 'Chest shot';
      c.deathCause = `${what} by ${shooterName(b.ownerId)}${why}`;
    }
    // Knocked out of his hands: only a gun he is holding (the scene puts it on the floor).
    const dropWeapon = outcome.dropWeapon && c.armed;
    if (dropWeapon) c.armed = false;
    events.push({ type: 'hit', point: impact, target: c, zone: res.zone, resolution: res, damage, ...outcome, dropWeapon });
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
