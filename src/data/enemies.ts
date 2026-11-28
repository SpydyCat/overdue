// Enemy types: how they see and shoot. Their weapons and armor come from data/enemyLoadouts.ts.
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
};
