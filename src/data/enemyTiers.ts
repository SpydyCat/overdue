// Enemy tiers: who the guards are. Each tier changes how they see and shoot, how they fight
// (cover, teamwork, peeking corners, clearing rooms), how easily they break, how much punishment
// they take and what they carry. Which tiers turn up is set per difficulty in config.ts
// (difficulty.*.tiers); their gear also scales with the difficulty's kit (data/enemyLoadouts.ts).
import type { EnemyTypeData, Tactics } from './enemies';

export type EnemyTierId = 'tweaker' | 'wage' | 'grunt' | 'merc';

export interface EnemyTierData {
  id: EnemyTierId;
  name: string;
  short: string; // for the recon card
  /** Perception and shooting. Unset values come from the base guard (data/enemies.ts). */
  perception: Partial<Omit<EnemyTypeData, 'id' | 'tactics' | 'nerve'>>;
  tactics: Tactics;
  /**
   * Morale: starting value, and the breaking point. breakMul scales the whole breaking point;
   * scaleMul scales how much your reputation (either way) adds to it, so a tier with a high
   * scaleMul runs (Fear) or surrenders (Professionalism) at a weaker reputation.
   */
  nerve: { base: number; spread: number; breakMul: number; scaleMul: number };
  /** Gut shots that kill (the default is config wounds.stomach.lethalHits). Head and chest always kill. */
  stomachHits: number;
  gear: {
    /** Weapon presets (data/enemyLoadouts.ts) instead of the difficulty's kit. 'kit' = use the kit. */
    weapons: [string, number][] | 'kit' | 'kit-no-pistols';
    armorShift: number; // armor tiers added to (or taken from) the difficulty's kit; 0 or less removes a piece
    armorMin?: string[]; // pieces they always wear at least
  };
}

export const ENEMY_TIERS: Record<EnemyTierId, EnemyTierData> = {
  // Slow, sloppy, alone. Bad shots who stand in the open, rarely tell anyone, and fold fast.
  tweaker: {
    id: 'tweaker',
    name: 'Tweaker',
    short: 'tweak',
    perception: {
      sightRange: 320,
      awarenessRate: 0.6,
      reactionTime: 0.9,
      turnSpeed: 3.2,
      aimTolerance: 0.2,
      fireIntervalMul: 6,
      extraSpread: 0.12,
      loseSightGrace: 0.4,
    },
    tactics: { warnChance: 0.1, shareIntel: false, cover: 0, dynamicCover: false, peek: false, squad: false },
    nerve: { base: 45, spread: 15, breakMul: 1.15, scaleMul: 2.5 },
    stomachHits: 2,
    gear: { weapons: [['sidearm', 1]], armorShift: -2 },
  },
  // Security on minimum wage: decent shots, quick to shout for help, hide behind anything, and
  // still not paid enough to die for this.
  wage: {
    id: 'wage',
    name: 'Minimum-wage guard',
    short: 'wage',
    perception: {
      sightRange: 370,
      awarenessRate: 0.85,
      reactionTime: 0.55,
      turnSpeed: 4.5,
      aimTolerance: 0.13,
      fireIntervalMul: 4.8,
      extraSpread: 0.05,
      loseSightGrace: 0.8,
    },
    tactics: { warnChance: 0.85, shareIntel: false, cover: 0.85, dynamicCover: false, peek: false, squad: false },
    nerve: { base: 50, spread: 15, breakMul: 1.1, scaleMul: 1.6 },
    stomachHits: 3,
    gear: { weapons: 'kit', armorShift: 0 },
  },
  // Trained soldiers: good shots, always fight as a team, move between cover and pie corners.
  grunt: {
    id: 'grunt',
    name: 'Grunt',
    short: 'grunt',
    perception: {
      sightRange: 400,
      awarenessRate: 1.0,
      reactionTime: 0.42,
      turnSpeed: 5.5,
      aimTolerance: 0.1,
      fireIntervalMul: 3.8,
      extraSpread: 0.03,
      loseSightGrace: 1.0,
    },
    tactics: { warnChance: 1, shareIntel: true, cover: 0.7, dynamicCover: true, peek: true, squad: false },
    nerve: { base: 70, spread: 10, breakMul: 0.9, scaleMul: 0.8 },
    stomachHits: 4,
    gear: { weapons: 'kit-no-pistols', armorShift: 0, armorMin: ['chest_1'] },
  },
  // Professionals in the best kit money buys. Everything a grunt does, and they clear rooms
  // together: one team moves while the other covers, and they search as a stack.
  merc: {
    id: 'merc',
    name: 'Mercenary',
    short: 'merc',
    perception: {
      sightRange: 420,
      awarenessRate: 1.1,
      reactionTime: 0.34,
      turnSpeed: 6,
      aimTolerance: 0.09,
      fireIntervalMul: 3.2,
      extraSpread: 0.02,
      loseSightGrace: 1.2,
    },
    tactics: { warnChance: 1, shareIntel: true, cover: 0.6, dynamicCover: true, peek: true, squad: true },
    nerve: { base: 85, spread: 8, breakMul: 0.75, scaleMul: 0.5 },
    stomachHits: 4,
    gear: {
      weapons: [['operator', 5], ['breacher', 3], ['merc_pdw', 2]],
      armorShift: 1,
      armorMin: ['head_2', 'chest_3', 'arm_2', 'leg_1'],
    },
  },
};

export const TIER_ORDER: EnemyTierId[] = ['tweaker', 'wage', 'grunt', 'merc'];

/** Armor never goes past this tier on a guard (tier 4 shrugs off nearly everything). */
export const ENEMY_ARMOR_MAX = 3;
