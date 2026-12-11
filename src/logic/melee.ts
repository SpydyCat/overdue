// A melee swing: who it hits and what it does. No Phaser here. Weapons are in data/melee.ts.
import { armorZone } from '../config';
import type { MeleeData } from '../data/melee';
import { armorHit } from './armor';
import { resolveHit, type ZoneDef } from './body';
import type { Character } from './character';
import type { Vec2 } from './movement';
import type { Rng } from './rng';
import { shieldCovers } from './specialists';
import { applyHit, type WoundConfig } from './wounds';

export type MeleeResult =
  | { kind: 'kill' } // a lethal weapon from behind, or on someone helpless
  | { kind: 'wound'; zone: ZoneDef['kind']; lethal: boolean; dropWeapon: boolean } // a lethal weapon from the front
  | { kind: 'knockout' } // a blunt weapon from behind, or on someone already down
  | { kind: 'stun' } // a blunt weapon from the front
  | { kind: 'blocked'; zone: ZoneDef['kind'] | null }; // armor (zone) or a riot shield (null)

export interface MeleeContext {
  zones: readonly ZoneDef[];
  areas: ReadonlyMap<string, number>;
  impactRadius: number;
  wounds: WoundConfig;
  rng: Rng;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** The target is facing away from the attacker (more than 90 degrees off). */
export function fromBehind(attacker: Vec2, target: Character): boolean {
  const toAttacker = Math.atan2(attacker.y - target.pos.y, attacker.x - target.pos.x);
  return Math.abs(wrap(toAttacker - target.facing)) > Math.PI / 2;
}

/** Can a swing from `from`, facing `facing`, reach `target`? */
export function inReach(from: Vec2, facing: number, target: Character, w: Pick<MeleeData, 'reach' | 'cone'>): boolean {
  const d = Math.hypot(target.pos.x - from.x, target.pos.y - from.y);
  if (d > w.reach + target.hitRadius) return false;
  const a = Math.atan2(target.pos.y - from.y, target.pos.x - from.x);
  return d < 1 || Math.abs(wrap(a - facing)) <= w.cone / 2;
}

/** The nearest living candidate the swing reaches, or null. */
export function pickMeleeTarget<T extends { char: Character }>(from: Vec2, facing: number, candidates: readonly T[], w: Pick<MeleeData, 'reach' | 'cone'>): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    if (!c.char.alive || !inReach(from, facing, c.char, w)) continue;
    const d = Math.hypot(c.char.pos.x - from.x, c.char.pos.y - from.y);
    if (d < bestD) (best = c), (bestD = d);
  }
  return best;
}

/**
 * Land a swing on `target` from `attacker`. Mutates the target (alive, wounds, downFor, armor wear).
 * `helpless`: already down, stunned, asleep, tied or giving up, so the swing lands as if from behind.
 */
export function meleeStrike(w: MeleeData, target: Character, attacker: Vec2, helpless: boolean, ctx: MeleeContext): MeleeResult {
  const easy = helpless || target.downFor > 0 || target.sedate > 0 || fromBehind(attacker, target);
  if (!easy && shieldCovers(target, attacker)) return { kind: 'blocked', zone: null };
  if (!w.lethal) {
    if (easy) {
      target.downFor = Math.max(target.downFor, w.knockout);
      return { kind: 'knockout' };
    }
    target.downFor = Math.max(target.downFor, w.stun);
    return { kind: 'stun' };
  }
  if (easy) {
    target.alive = false;
    target.deathCause = w.name;
    return { kind: 'kill' };
  }
  const res = resolveHit(ctx.zones, ctx.areas, { x: 0, y: 0 }, ctx.impactRadius, ctx.rng);
  if (!res.zone) return { kind: 'blocked', zone: null };
  const kind = res.zone.kind;
  if (armorHit(target.armor[armorZone(kind)], w.pierce).velocity <= 0) return { kind: 'blocked', zone: kind };
  const out = applyHit(target.wounds, kind, res.zone.id, { severity: w.severity, bleed: w.bleed, lessLethal: false }, ctx.wounds, ctx.rng);
  if (out.lethal) {
    target.alive = false;
    target.deathCause = w.name;
  }
  return { kind: 'wound', zone: kind, lethal: out.lethal, dropWeapon: out.dropWeapon };
}
