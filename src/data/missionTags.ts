// The tags at the end of a seed, e.g. K7Q2XM-MDM-SSNT-NLL.
// Tunable numbers for each difficulty live in config.ts under `difficulty`.

// Listed from easiest to hardest: the contract board climbs this ladder as the days go by.
export const DIFFICULTIES = {
  RKE: 'Rookie',
  ESY: 'Easy',
  MDM: 'Medium',
  HRD: 'Hard',
  VTR: 'Veteran',
  PSB: 'Impossible',
} as const;

export type MissionKind = 'rescue' | 'intel' | 'assassinate' | 'destroy' | 'wipeout' | 'plant';

export interface MissionTypeData {
  name: string;
  kind: MissionKind;
  /** Intel missions: what the player has been sent to find. */
  item?: { name: string; art: 'documents' | 'hard-drive' | 'laptop'; color: number }; // art: its model (art3d/things.ts); color: without the art
}

/**
 * Intel missions get one code per item (NTLA, NTLB, ...), so a seed says exactly what you are
 * looking for. Add more items by adding codes here.
 */
export const MISSION_TYPES = {
  RSCU: { name: 'Rescue', kind: 'rescue' },
  NTLA: { name: 'Intel: hard drive', kind: 'intel', item: { name: 'Hard drive', art: 'hard-drive', color: 0x9aa5b1 } },
  NTLB: { name: 'Intel: documents', kind: 'intel', item: { name: 'Documents', art: 'documents', color: 0xf5f0e1 } },
  NTLC: { name: 'Intel: laptop', kind: 'intel', item: { name: 'Laptop', art: 'laptop', color: 0x4a5568 } },
  SSNT: { name: 'Assassinate', kind: 'assassinate' },
  DSTYR: { name: 'Destroy', kind: 'destroy' },
  WPOT: { name: 'Wipe out', kind: 'wipeout' },
  PLNT: { name: 'Plant a bug', kind: 'plant' },
} as const satisfies Record<string, MissionTypeData>;

/**
 * Special mission parameters (contract modifiers). Several can be joined with +, e.g.
 * K7Q2XM-MDM-SSNT-BLKT+RAIN. Their effects and pay bonuses are tuned in config.ts (modifiers).
 */
export const MISSION_PARAMS: Record<string, string> = {
  BLKT: 'Blackout',
  RAIN: 'Rain',
  XGRD: 'Extra guards',
  TIME: 'Time limit',
};

/** Written in place of the parameter list when there are none. */
export const NO_PARAMS = 'NLL';

export type DifficultyCode = keyof typeof DIFFICULTIES;
export type MissionCode = keyof typeof MISSION_TYPES;

export function missionType(code: MissionCode): MissionTypeData {
  return MISSION_TYPES[code];
}
