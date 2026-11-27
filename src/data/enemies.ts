// Enemy types. M1 guards are stationary and shoot on sight.
export interface EnemyTypeData {
  id: string;
  weapon: string;
  sightRange: number; // px
  reactionTime: number; // s from first seeing the player to the first shot
  turnSpeed: number; // rad/s
  aimTolerance: number; // rad, fires only when aim is this close to the target
  fireIntervalMul: number; // multiplies the weapon's fire interval (guards shoot slower than you)
  extraSpread: number; // rad added to the weapon spread
  loseSightGrace: number; // s they keep reaction "primed" after losing sight
}

export const ENEMY_TYPES: Record<string, EnemyTypeData> = {
  guard: {
    id: 'guard',
    weapon: 'pistol',
    sightRange: 520,
    reactionTime: 0.55,
    turnSpeed: 5,
    aimTolerance: 0.12,
    fireIntervalMul: 4.5,
    extraSpread: 0.04,
    loseSightGrace: 0.8,
  },
};
