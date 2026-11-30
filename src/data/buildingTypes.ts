// Building types: each changes the size, room mix, prefabs and how many people are about.
// The type is picked from the seed code, so it is part of the layout. Values here override the
// defaults in config.ts (building).
export interface BuildingTypeData {
  id: string;
  name: string;
  weight: number; // how often it comes up
  cols?: [number, number];
  rows?: [number, number];
  shapeWeights?: Record<string, number>;
  extraDoorChance?: number;
  civilianChance?: number;
  /** Also use the prefabs of these building types (prefabs listing this type are always used). */
  prefabTypes?: string[];
}

export const BUILDING_TYPES: BuildingTypeData[] = [
  { id: 'office', name: 'Office', weight: 3 },
  {
    id: 'warehouse',
    name: 'Warehouse',
    weight: 2,
    cols: [3, 5],
    rows: [2, 3],
    shapeWeights: { '1x1': 2, '2x1': 3, '1x2': 2, '2x2': 4 }, // big open floors
    extraDoorChance: 0.5,
    civilianChance: 0.25,
  },
  {
    id: 'mansion',
    name: 'Mansion',
    weight: 2,
    cols: [4, 5],
    rows: [3, 4],
    shapeWeights: { '1x1': 9, '2x1': 1, '1x2': 2, '2x2': 1 }, // many small rooms
    extraDoorChance: 0.45,
    civilianChance: 0.85,
  },
  {
    id: 'safehouse',
    name: 'Safehouse',
    weight: 2,
    cols: [2, 3],
    rows: [2, 2],
    shapeWeights: { '1x1': 6, '2x1': 1, '1x2': 1, '2x2': 0 }, // small and quick
    extraDoorChance: 0.35,
    civilianChance: 0.2,
    prefabTypes: ['office', 'mansion'],
  },
  {
    id: 'apartments',
    name: 'Apartment block',
    weight: 2,
    cols: [3, 5],
    rows: [3, 4],
    shapeWeights: { '1x1': 8, '2x1': 3, '1x2': 1, '2x2': 0 }, // flats off long hallways
    extraDoorChance: 0.25,
    civilianChance: 0.95,
  },
  {
    id: 'compound',
    name: 'Compound',
    weight: 1,
    cols: [5, 6],
    rows: [3, 4],
    shapeWeights: { '1x1': 4, '2x1': 2, '1x2': 2, '2x2': 2 }, // sprawling
    extraDoorChance: 0.4,
    civilianChance: 0.2,
    prefabTypes: ['office', 'warehouse'],
  },
];
