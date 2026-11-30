// The firing range: an open yard with a firing line on the left and targets at set distances.
// Distances are in tiles from the firing line (the spawn column). Tunable numbers are in CONFIG.range.

export interface RangeTargetData {
  distance: number; // tiles from the firing line
  row: number; // tile row
  /** A target that walks up and down between these rows. */
  mover?: { fromRow: number; toRow: number };
}

export const RANGE_LAYOUT = {
  cols: 48,
  rows: 21,
  spawn: [2, 10] as [number, number], // the firing line is this column
  /** Distance lines painted on the ground every this many tiles. */
  markEvery: 5,
};

export const RANGE_TARGETS: RangeTargetData[] = [
  { distance: 5, row: 9 },
  { distance: 10, row: 12 },
  { distance: 15, row: 6 },
  { distance: 20, row: 15 },
  { distance: 30, row: 3 },
  { distance: 40, row: 18 },
  { distance: 25, row: 10, mover: { fromRow: 2, toRow: 18 } },
];

/** Which way the targets face, cycled in the range. Radians: the firing line is to the west. */
export const TARGET_FACINGS = [
  { name: 'facing you', angle: Math.PI },
  { name: 'side-on', angle: -Math.PI / 2 },
  { name: 'back turned', angle: 0 },
] as const;
