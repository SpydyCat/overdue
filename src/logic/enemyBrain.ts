// M1 guard brain: stationary, turns toward the player and shoots on sight. No Phaser here.
import type { EnemyTypeData } from '../data/enemies';
import type { WeaponData } from '../data/weapons';
import type { Character } from './character';
import { turnToward, wrapAngle } from './geometry';
import type { Vec2 } from './movement';

export interface EnemyBrain {
  reaction: number; // s spent seeing the target
  sinceSeen: number; // s since last sight
  cooldown: number; // s until the next shot is allowed
  seesTarget: boolean;
}

export const newBrain = (): EnemyBrain => ({ reaction: 0, sinceSeen: Infinity, cooldown: 0, seesTarget: false });

/** Returns true when the enemy pulls the trigger this frame. Mutates self.facing and brain. */
export function updateEnemy(
  self: Character,
  brain: EnemyBrain,
  type: EnemyTypeData,
  weapon: WeaponData,
  canSee: boolean,
  target: Vec2,
  dt: number,
): boolean {
  brain.cooldown = Math.max(0, brain.cooldown - dt);
  brain.seesTarget = canSee;
  if (!self.alive) return false;

  if (!canSee) {
    brain.sinceSeen += dt;
    if (brain.sinceSeen > type.loseSightGrace) brain.reaction = 0;
    return false;
  }

  brain.sinceSeen = 0;
  brain.reaction += dt;
  const want = Math.atan2(target.y - self.pos.y, target.x - self.pos.x);
  self.facing = turnToward(self.facing, want, type.turnSpeed * dt);

  const aimed = Math.abs(wrapAngle(want - self.facing)) <= type.aimTolerance;
  if (self.armed && aimed && brain.reaction >= type.reactionTime && brain.cooldown <= 0) {
    brain.cooldown = weapon.fireInterval * type.fireIntervalMul;
    return true;
  }
  return false;
}

/** Can `self` see `target`: in range and with nothing in the way. */
export function canSeeTarget(
  self: Vec2,
  target: Vec2,
  range: number,
  lineOfSight: (a: Vec2, b: Vec2) => boolean,
): boolean {
  if (Math.hypot(target.x - self.x, target.y - self.y) > range) return false;
  return lineOfSight(self, target);
}
