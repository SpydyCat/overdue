// Building types: each changes the size, room mix, prefabs and how many people are about.
// The type is picked from the seed code, so it is part of the layout. Values here override the
// defaults in config.ts (building). The site (what is around the building) also comes from the code.
import type { EnemyTierId } from './enemyTiers';

/** What the ground outside looks like (art in data/art.ts, SITE_ART). */
export type SettingId = 'lot' | 'summer' | 'desert' | 'winter' | 'highway';
export const SETTING_NAMES: Record<SettingId, string> = {
  lot: 'Back lot',
  summer: 'Summer',
  desert: 'Desert',
  winter: 'Winter',
  highway: 'Highway',
};

/**
 * The yard around the building. A highway setting puts the site on a platform over water with a
 * highway bridge along one side. Sizes are in config.ts (building.site).
 */
export interface SiteSpec {
  settings: Partial<Record<SettingId, number>>; // weights
  road?: number; // chance of a road along one side of the yard (highway: always)
  station?: boolean; // a fuel bay off the road, with a pump island (needs a road down one side)
  parking?: 'cars' | 'police'; // a paved lot between the road and the building, with a row of parked cars
  pumps?: boolean; // pump islands on a paved forecourt by the road
}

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
  site: SiteSpec;
  // ---- who is inside (unset: the difficulty decides, see config.ts difficulty)
  /** Enemy tier weights here, instead of the difficulty's mix (data/enemyTiers.ts). */
  tiers?: Partial<Record<EnemyTierId, number>>;
  /** Each guard is this many tiers tougher than the difficulty would make them (capped at the toughest). */
  tierShift?: number;
  /** Multiplies the difficulty's guard count. */
  guardMul?: number;
  /** How many civilians when there are any, instead of config civilians.count. */
  civilianCount?: [number, number];
  /** Guard dogs kept on the site (data/enemies.ts dog), some inside and some in the yard. */
  dogs?: [number, number];
  /** Multiplies the difficulty's security camera count (0: none). */
  cameraMul?: number;
  /** A line for the recon card about what makes this place different. */
  note?: string;
}

export const BUILDING_TYPES: BuildingTypeData[] = [
  { id: 'office', name: 'Office', weight: 3, site: { settings: { lot: 3, summer: 2, winter: 1 }, road: 0.5 } },
  {
    id: 'warehouse',
    name: 'Warehouse',
    weight: 2,
    cols: [3, 5],
    rows: [2, 3],
    shapeWeights: { '1x1': 2, '2x1': 3, '1x2': 2, '2x2': 4 }, // big open floors
    extraDoorChance: 0.5,
    civilianChance: 0.25,
    site: { settings: { lot: 2, desert: 2, winter: 1 }, road: 0.5, parking: 'cars' },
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
    site: { settings: { summer: 3, winter: 1, desert: 1 }, road: 0.4 },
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
    site: { settings: { lot: 2, desert: 1, winter: 1, summer: 1 }, road: 0.3 },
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
    site: { settings: { lot: 3, summer: 1, winter: 1 }, road: 0.6, parking: 'cars' },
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
    site: { settings: { desert: 3, winter: 1, lot: 1 }, road: 0.3 },
  },
  // ---- roadside sites (art from Mini Pixel Pack 2)
  {
    id: 'gas-station',
    name: 'Gas station',
    weight: 2,
    cols: [2, 3],
    rows: [1, 2],
    shapeWeights: { '1x1': 5, '2x1': 2, '1x2': 0, '2x2': 0 }, // a shop and a few back rooms
    extraDoorChance: 0.5,
    civilianChance: 0.7,
    site: { settings: { summer: 2, desert: 2, winter: 1 }, station: true },
  },
  {
    id: 'motel',
    name: 'Motel',
    weight: 2,
    cols: [4, 6],
    rows: [1, 2],
    shapeWeights: { '1x1': 9, '2x1': 1, '1x2': 1, '2x2': 0 }, // a long row of rooms
    extraDoorChance: 0.45,
    civilianChance: 0.9,
    site: { settings: { desert: 2, summer: 2, winter: 1 }, road: 1, parking: 'cars' },
  },
  {
    id: 'services',
    name: 'Highway services',
    weight: 2,
    cols: [3, 4],
    rows: [2, 3],
    shapeWeights: { '1x1': 5, '2x1': 3, '1x2': 1, '2x2': 0 },
    extraDoorChance: 0.4,
    civilianChance: 0.85,
    site: { settings: { highway: 1 }, road: 1, pumps: true },
  },
  {
    id: 'sheriff',
    name: "Sheriff's station",
    weight: 1,
    cols: [3, 4],
    rows: [2, 3],
    shapeWeights: { '1x1': 6, '2x1': 3, '1x2': 1, '2x2': 0 },
    extraDoorChance: 0.3,
    civilianChance: 0.3,
    site: { settings: { summer: 1, winter: 1, lot: 1 }, road: 1, parking: 'police' },
  },
  {
    id: 'garage',
    name: 'Garage',
    weight: 2,
    cols: [2, 4],
    rows: [2, 3],
    shapeWeights: { '1x1': 4, '2x1': 3, '1x2': 2, '2x2': 1 }, // workshop bays
    extraDoorChance: 0.45,
    civilianChance: 0.3,
    site: { settings: { desert: 2, summer: 1, lot: 1 }, road: 1, parking: 'cars' },
  },
  {
    id: 'lodge',
    name: 'Ski lodge',
    weight: 1,
    cols: [3, 5],
    rows: [2, 3],
    shapeWeights: { '1x1': 7, '2x1': 2, '1x2': 2, '2x2': 1 },
    extraDoorChance: 0.45,
    civilianChance: 0.8,
    prefabTypes: ['mansion'],
    site: { settings: { winter: 1 }, road: 0.6, parking: 'cars' },
  },
  // ---- places with their own crowd
  {
    // Shacks and squats off narrow alleys, and every one of them full of tweakers.
    id: 'slums',
    name: 'Slums',
    weight: 2,
    cols: [4, 6],
    rows: [3, 4],
    shapeWeights: { '1x1': 10, '2x1': 2, '1x2': 2, '2x2': 0 }, // a warren of small rooms
    extraDoorChance: 0.6,
    civilianChance: 0.4,
    civilianCount: [2, 4],
    tiers: { tweaker: 1 },
    guardMul: 1.7,
    cameraMul: 0, // nobody here pays for cameras
    note: 'Crawling with tweakers',
    site: { settings: { lot: 3, desert: 2 }, road: 0.4 },
  },
  {
    // A dance floor packed wall to wall. Hard to see who is who, and one shot starts a stampede.
    id: 'nightclub',
    name: 'Nightclub',
    weight: 2,
    cols: [3, 4],
    rows: [2, 3],
    shapeWeights: { '1x1': 4, '2x1': 2, '1x2': 1, '2x2': 2 },
    extraDoorChance: 0.35,
    civilianChance: 1,
    civilianCount: [14, 22],
    note: 'Packed with clubbers',
    site: { settings: { lot: 3, summer: 1 }, road: 1, parking: 'cars' },
  },
  {
    // A candidate's rally in a hired hall: a crowd, a stage, a press pen and plenty of security.
    id: 'rally',
    name: 'Political rally',
    weight: 1,
    cols: [4, 5],
    rows: [3, 3],
    shapeWeights: { '1x1': 4, '2x1': 2, '1x2': 1, '2x2': 3 },
    extraDoorChance: 0.4,
    civilianChance: 1,
    civilianCount: [18, 28],
    note: 'A crowd and a stage',
    site: { settings: { summer: 2, lot: 1, winter: 1 }, road: 1, parking: 'cars' },
  },
  {
    // The cartel's own house: walls of hard men in good kit, and dogs loose in the yard.
    id: 'cartel',
    name: 'Cartel headquarters',
    weight: 1,
    cols: [5, 6],
    rows: [3, 4],
    shapeWeights: { '1x1': 6, '2x1': 2, '1x2': 2, '2x2': 1 },
    extraDoorChance: 0.4,
    civilianChance: 0.3,
    tierShift: 1,
    guardMul: 1.35,
    cameraMul: 1.5,
    dogs: [3, 5],
    note: 'Hardened guards and dogs',
    prefabTypes: ['mansion'],
    site: { settings: { desert: 3, summer: 1 }, road: 0.6, parking: 'cars' },
  },
  // ---- new maps (U5)
  {
    // Wards, an operating theatre, a pharmacy and the morgue. Patients and staff everywhere, and
    // one stray shot empties the corridors.
    id: 'hospital',
    name: 'Hospital',
    weight: 2,
    cols: [4, 5],
    rows: [3, 4],
    shapeWeights: { '1x1': 7, '2x1': 3, '1x2': 2, '2x2': 0 },
    extraDoorChance: 0.4,
    civilianChance: 1,
    civilianCount: [8, 14],
    cameraMul: 1.3,
    note: 'Patients and staff everywhere',
    site: { settings: { lot: 3, winter: 1, summer: 1 }, road: 0.8, parking: 'cars' },
  },
  {
    // A gaming floor, rows of slots, the cashier's cage and the vault, all watched from the camera room.
    id: 'casino',
    name: 'Casino',
    weight: 1,
    cols: [4, 5],
    rows: [3, 3],
    shapeWeights: { '1x1': 4, '2x1': 3, '1x2': 1, '2x2': 3 },
    extraDoorChance: 0.4,
    civilianChance: 1,
    civilianCount: [12, 20],
    guardMul: 1.2,
    cameraMul: 2,
    note: 'Gamblers, and cameras everywhere',
    site: { settings: { summer: 2, lot: 2, desert: 1 }, road: 1, parking: 'cars' },
  },
  {
    // Container stacks, boat sheds and the harbour office, out on the water. Dogs on the quay.
    id: 'docks',
    name: 'Docks',
    weight: 2,
    cols: [4, 6],
    rows: [3, 4],
    shapeWeights: { '1x1': 4, '2x1': 3, '1x2': 2, '2x2': 3 },
    extraDoorChance: 0.5,
    civilianChance: 0.3,
    dogs: [1, 2],
    prefabTypes: ['warehouse'],
    note: 'Containers and dogs, out on the water',
    site: { settings: { highway: 3, lot: 1, winter: 1 }, road: 0.5 },
  },
];
