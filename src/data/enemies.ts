// Enemy types: how they see and shoot. Their weapons and armor come from data/enemyLoadouts.ts.
// Guards are built from the base 'guard' type plus their tier (data/enemyTiers.ts).

/** How a guard fights once alert. */
export interface Tactics {
  warnChance: number; // chance that a guard who spots you on their own warns allies nearby
  shareIntel: boolean; // while alert, passes where you are to alert allies nearby, all the time
  cover: number; // 0..1 chance they fight from cover (hide, step out to shoot, hide again)
  dynamicCover: boolean; // move to fresh cover when you flank their spot; push on when you go quiet
  peek: boolean; // on losing sight, advance slowly aimed at where you were (slicing corners)
  squad: boolean; // bound (one team moves, one covers) and clear rooms together with squad allies
}

export const NO_TACTICS: Tactics = { warnChance: 1, shareIntel: false, cover: 0, dynamicCover: false, peek: false, squad: false };

export interface EnemyTypeData {
  id: string;
  sightRange: number; // px
  fov: number; // rad, full width of the vision cone
  awarenessRate: number; // awareness gained per second when seeing you at the edge of sight range
  reactionTime: number; // s of seeing you while alert before the first shot
  turnSpeed: number; // rad/s when alert
  aimTolerance: number; // rad, fires only when aim is this close to the target
  fireIntervalMul: number; // multiplies the weapon's fire interval (guards shoot slower than you)
  extraSpread: number; // rad added to the weapon spread
  loseSightGrace: number; // s they keep reaction "primed" after losing sight
  tactics?: Tactics; // unset: the old behaviour (stand and shoot, rush your last position)
  /** Morale breaking point multipliers (see data/enemyTiers.ts nerve). */
  nerve?: { breakMul: number; scaleMul: number; surrenderMul?: number };
  tier?: string; // the tier id, for display
  tierName?: string;
  neutral?: boolean; // will not start a fight: ignores you until attacked or warned
  flashbangs?: boolean; // throws flashbangs at where it last saw you
  /**
   * Fights up close instead of shooting (dogs): runs at you at speedMul x the run speed and bites
   * when within `range` px, every `interval` s. Bite wounds are in config.ts (dogs).
   */
  melee?: { range: number; interval: number; speedMul: number };
  /** Multiplies walking and running speed (specialists). */
  speedMul?: number;
  role?: string; // a specialist role id (data/specialists.ts), for display
  roleName?: string;
}

export const ENEMY_TYPES: Record<string, EnemyTypeData> = {
  guard: {
    id: 'guard',
    sightRange: 380,
    fov: (110 * Math.PI) / 180,
    awarenessRate: 0.9,
    reactionTime: 0.35,
    turnSpeed: 5,
    aimTolerance: 0.12,
    fireIntervalMul: 4.5,
    extraSpread: 0.04,
    loseSightGrace: 0.8,
  },
  // Assassination target: armed, a little slower on the draw and a worse shot than the guards.
  target: {
    id: 'target',
    sightRange: 340,
    fov: (110 * Math.PI) / 180,
    awarenessRate: 0.8,
    reactionTime: 0.55,
    turnSpeed: 4,
    aimTolerance: 0.15,
    fireIntervalMul: 5.5,
    extraSpread: 0.07,
    loseSightGrace: 0.8,
  },
  // Guard dogs (cartel sites): fast, sharp-eared, and they go straight for you. They bark when
  // they find you, never take cover and never surrender: a beaten dog runs.
  dog: {
    id: 'dog',
    sightRange: 300,
    fov: (200 * Math.PI) / 180,
    awarenessRate: 1.5,
    reactionTime: 0.25,
    turnSpeed: 9,
    aimTolerance: 0.6,
    fireIntervalMul: 1,
    extraSpread: 0,
    loseSightGrace: 1.5,
    tactics: { warnChance: 1, shareIntel: false, cover: 0, dynamicCover: false, peek: false, squad: false },
    nerve: { breakMul: 0.6, scaleMul: 0.3, surrenderMul: 0 },
    tier: 'dog',
    tierName: 'Guard dog',
    melee: { range: 26, interval: 0.9, speedMul: 1.6 },
  },
};
