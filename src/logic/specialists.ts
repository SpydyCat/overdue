// Specialist roles on top of a tiered guard (data/specialists.ts): picking them, their perception
// and gear, and the riot shield's rule. No Phaser here.
import type { EnemyTypeData } from '../data/enemies';
import { ENEMY_ARMOR_MAX, TIER_ORDER, type EnemyTierId } from '../data/enemyTiers';
import { ROLES, ROLE_ORDER, type RoleData, type RoleId } from '../data/specialists';
import type { Character } from './character';
import type { Vec2 } from './movement';
import type { Rng } from './rng';

export const isRole = (id: string | undefined): id is RoleId => !!id && id in ROLES;

/** Can a guard of this tier (holding a post or walking a route) take the role? */
export function canTakeRole(role: RoleData, tier: EnemyTierId | undefined, posted: boolean): boolean {
  if (!tier || !TIER_ORDER.includes(tier)) return false;
  if (role.postedOnly && !posted) return false;
  return TIER_ORDER.indexOf(tier) >= TIER_ORDER.indexOf(role.minTier);
}

/**
 * A role for one guard, or null. One roll per guard (so the count of draws never changes): the
 * roll falls into one of the eligible roles' chances, laid end to end, or past them all.
 */
export function pickRole(chances: Partial<Record<RoleId, number>>, tier: EnemyTierId | undefined, posted: boolean, rng: Rng): RoleId | null {
  const r = rng.next();
  let acc = 0;
  for (const id of ROLE_ORDER) {
    const c = chances[id] ?? 0;
    if (c <= 0 || !canTakeRole(ROLES[id], tier, posted)) continue;
    acc += c;
    if (r < acc) return id;
  }
  return null;
}

/** A tiered guard type with the role's perception, tactics, nerve and speed on top. */
export function roleType(t: EnemyTypeData, role: RoleData): EnemyTypeData {
  const nerve = t.nerve ?? { breakMul: 1, scaleMul: 1 };
  return {
    ...t,
    ...role.perception,
    id: `${t.id}:${role.id}`,
    tactics: t.tactics ? { ...t.tactics, ...role.tactics } : undefined,
    nerve: {
      breakMul: role.nerve?.breakMul !== undefined ? nerve.breakMul * role.nerve.breakMul : nerve.breakMul,
      scaleMul: nerve.scaleMul * (role.nerve?.scaleMul ?? 1),
      surrenderMul: role.nerve?.surrenderMul ?? nerve.surrenderMul,
    },
    speedMul: (t.speedMul ?? 1) * role.speedMul,
    role: role.id,
    roleName: role.name,
  };
}

/** The tier's armor with the role's minimum pieces raised in (capped like every guard's). */
export function roleArmor(tierArmor: readonly string[], role: RoleData): string[] {
  const byZone = new Map<string, number>();
  for (const id of tierArmor) {
    const [zone, t] = id.split('_');
    byZone.set(zone, Number(t));
  }
  for (const id of role.armorMin) {
    const [zone, t] = id.split('_');
    byZone.set(zone, Math.max(byZone.get(zone) ?? 0, Number(t)));
  }
  return [...byZone].map(([zone, t]) => `${zone}_${Math.min(ENEMY_ARMOR_MAX, t)}`);
}

/** Is the shield up? Not when its holder is dead, knocked down, stunned or has given up. */
export function shieldUp(c: Character): boolean {
  return !!c.shield && c.shield.up && c.alive && c.downFor <= 0;
}

/**
 * Does a riot shield stop a round travelling with velocity `vel`? Only from the front: the round
 * must be coming from inside the shield's arc around where its holder faces.
 */
export function shieldStops(c: Character, vel: Vec2): boolean {
  if (!shieldUp(c)) return false;
  const from = Math.atan2(-vel.y, -vel.x); // the direction the round comes from
  let d = from - c.facing;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= c.shield!.arc / 2;
}

/** Does the shield cover its holder from something at `from` (a taser dart, a bite)? */
export function shieldCovers(c: Character, from: Vec2): boolean {
  return shieldStops(c, { x: c.pos.x - from.x, y: c.pos.y - from.y });
}
