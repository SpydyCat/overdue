// Shooting the padlock off a locked door. No Phaser here.
import { hitDamage, type RoundInfo } from './combat';
import type { Vec2 } from './movement';
import type { Door } from './room';

export interface LockConfig {
  hp: number; // damage (power x velocity / 100) a padlock takes before it breaks
  radius: number; // px either side of the door's middle, along the door, that counts as the lock
}

/**
 * Whether a round that stopped at `point` hit the lock. A closed door's whole tile stops bullets, so
 * they land on its edge: only how far along the door from its middle counts, not the depth.
 */
export function hitsLock(point: Vec2, door: Pick<Door, 'centre' | 'rect' | 'inVerticalWall'>, cfg: LockConfig): boolean {
  const r = door.rect;
  if (point.x < r.x - 2 || point.x > r.x + r.w + 2 || point.y < r.y - 2 || point.y > r.y + r.h + 2) return false;
  const along = door.inVerticalWall ? point.y - door.centre.y : point.x - door.centre.x;
  return Math.abs(along) <= cfg.radius;
}

/** What one round (or one pellet) does to a lock: rubber, beanbags and darts do nothing. */
export const lockDamage = (round: Pick<RoundInfo, 'power' | 'velocity' | 'lessLethal' | 'tranq'>): number =>
  round.lessLethal || round.tranq ? 0 : hitDamage(round.power, round.velocity);

/** How many hits from this round break a fresh lock (Infinity if it never can). */
export function hitsToBreak(round: Pick<RoundInfo, 'power' | 'velocity' | 'lessLethal' | 'tranq'>, cfg: LockConfig): number {
  const d = lockDamage(round);
  return d > 0 ? Math.ceil(cfg.hp / d) : Infinity;
}
