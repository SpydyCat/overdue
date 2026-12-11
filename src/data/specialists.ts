// Specialists: a role layered on top of a tiered guard (data/enemyTiers.ts). Riot shield guards,
// heavies and marksmen. Which roles turn up, and how often, is per difficulty in config.ts
// (difficulty.*.roles); the role is picked from its own seeded stream, so adding roles never moves
// or changes the guards a building already had. Rules are in logic/specialists.ts.
import type { EnemyTypeData, Tactics } from './enemies';
import type { EnemyTierId } from './enemyTiers';

export type RoleId = 'shield' | 'heavy' | 'marksman';

export interface RoleData {
  id: RoleId;
  name: string;
  short: string; // for the recon card
  /** The weakest tier that can take the role (a tweaker never carries a riot shield). */
  minTier: EnemyTierId;
  /** Only a guard that holds a post (no patrol route) takes this role. */
  postedOnly?: boolean;
  /** Perception and shooting on top of the tier's. */
  perception: Partial<Omit<EnemyTypeData, 'id' | 'tactics' | 'nerve'>>;
  /** Tactics on top of the tier's. */
  tactics?: Partial<Tactics>;
  /** Morale on top of the tier's (breakMul 0: never breaks). */
  nerve?: { breakMul?: number; scaleMul?: number; surrenderMul?: number };
  speedMul: number; // walking and running speed
  stomachHits?: number;
  /** Weapon presets (data/enemyLoadouts.ts). */
  weapons: [string, number][];
  /** Armor they always wear at least (raised over the tier's, capped by ENEMY_ARMOR_MAX). */
  armorMin: string[];
  /** A ballistic shield over the front: stops every bullet that comes from inside this arc (rad). */
  shield?: { arc: number };
  /** Shows a laser along their aim (marksmen), so you can see where they are watching. */
  laser?: boolean;
  /** Drawn bigger than a normal guard. */
  scale?: number;
}

export const ROLES: Record<RoleId, RoleData> = {
  // Holds a ballistic shield in front and a pistol beside it. Walks straight at you; the shield is
  // his cover. Flank him, flash him (a stunned guard drops it), or wait for him to step past.
  shield: {
    id: 'shield',
    name: 'Riot shield',
    short: 'shield',
    minTier: 'wage',
    perception: { turnSpeed: 2.6, fireIntervalMul: 5.5, extraSpread: 0.06 },
    tactics: { cover: 0, dynamicCover: false, peek: false },
    nerve: { breakMul: 0.7 },
    speedMul: 0.72,
    weapons: [['sidearm', 1]],
    armorMin: ['head_2'],
    shield: { arc: (130 * Math.PI) / 180 },
  },
  // Heavy armor head to toe and a belt-fed gun. Slow to turn and slow on his feet, but he never
  // runs and never gives up. AP rounds, explosives, or a lot of patience.
  heavy: {
    id: 'heavy',
    name: 'Heavy',
    short: 'heavy',
    minTier: 'grunt',
    perception: { turnSpeed: 2.2, reactionTime: 0.6, fireIntervalMul: 2.6, extraSpread: 0.07 },
    tactics: { cover: 0, dynamicCover: false, peek: false, squad: false },
    nerve: { breakMul: 0, surrenderMul: 0 },
    speedMul: 0.62,
    stomachHits: 5,
    weapons: [['heavy_mg', 1]],
    armorMin: ['head_3', 'chest_3', 'arm_3', 'leg_3'],
    scale: 1.18,
  },
  // A scoped rifle on a long sight line. Sees very far down his narrow cone and hits what he aims
  // at, but turns slowly and takes his time. His laser shows where he is looking.
  marksman: {
    id: 'marksman',
    name: 'Marksman',
    short: 'marks',
    minTier: 'grunt',
    postedOnly: true,
    perception: { sightRange: 760, fov: (52 * Math.PI) / 180, turnSpeed: 1.7, reactionTime: 0.8, aimTolerance: 0.04, fireIntervalMul: 1.4, extraSpread: 0 },
    tactics: { cover: 0, dynamicCover: false, peek: false, squad: false },
    speedMul: 0.85,
    weapons: [['marksman', 1]],
    armorMin: [],
    laser: true,
  },
};

export const ROLE_ORDER: RoleId[] = ['heavy', 'shield', 'marksman'];
