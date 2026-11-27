// The tags at the end of a seed, e.g. K7Q2XM-MDM-SSNT-NLL.
// Tunable numbers for each difficulty live in config.ts under `difficulty`.

export const DIFFICULTIES = {
  ESY: 'Easy',
  MDM: 'Medium',
  HRD: 'Hard',
  PSB: 'Impossible',
} as const;

export const MISSION_TYPES = {
  RSCU: 'Rescue',
  NTLL: 'Intel',
  SSNT: 'Assassinate',
  DSTYR: 'Destroy',
} as const;

/** Special mission parameters (time limit, armed civilians, ...) get added here later. */
export const MISSION_PARAMS: Record<string, string> = {};

/** Written in place of the parameter list when there are none. */
export const NO_PARAMS = 'NLL';

export type DifficultyCode = keyof typeof DIFFICULTIES;
export type MissionCode = keyof typeof MISSION_TYPES;
