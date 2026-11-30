// The wasteland around Redwell: chunk templates, points of interest, extraction sites, factions,
// bosses and the weather. Generation code is in logic/extraction/raidMap.ts.
import type { EnemyTierId } from '../enemyTiers';
import type { LootTier } from './loot';

// ---------------------------------------------------------------- chunks

export interface ChunkTemplate {
  id: string;
  name: string;
  weight: number; // how often it is picked for an ordinary chunk
  rocks: [number, number]; // rock clusters (cover)
  bushes: [number, number]; // scrub (cover, no shade)
  wrecks: [number, number]; // burnt-out cars (cover and shade)
  shacks: [number, number]; // small huts (indoors: shade)
  ridges: number; // long rock walls with gaps
  canyon?: boolean; // two thick walls with a pass through the middle
  containers: [number, number]; // loot crates
  /** Placed by the generator along the map's road or river line, not picked at random. */
  line?: 'road' | 'river';
}

export const CHUNK_TEMPLATES: ChunkTemplate[] = [
  { id: 'dunes', name: 'Dunes', weight: 3, rocks: [2, 5], bushes: [1, 4], wrecks: [0, 0], shacks: [0, 0], ridges: 0, containers: [1, 2] },
  { id: 'ridge', name: 'Rocky ridge', weight: 2, rocks: [3, 6], bushes: [0, 2], wrecks: [0, 0], shacks: [0, 0], ridges: 2, containers: [1, 2] },
  { id: 'scrub', name: 'Scrub plain', weight: 3, rocks: [1, 3], bushes: [5, 10], wrecks: [0, 1], shacks: [0, 0], ridges: 0, containers: [1, 2] },
  { id: 'shacks', name: 'Shack cluster', weight: 2, rocks: [0, 2], bushes: [1, 3], wrecks: [0, 2], shacks: [2, 4], ridges: 0, containers: [2, 3] },
  { id: 'canyon', name: 'Canyon pass', weight: 1, rocks: [1, 3], bushes: [0, 2], wrecks: [0, 0], shacks: [0, 0], ridges: 0, canyon: true, containers: [1, 2] },
  { id: 'saltflat', name: 'Salt flat', weight: 2, rocks: [0, 2], bushes: [0, 1], wrecks: [0, 1], shacks: [0, 0], ridges: 0, containers: [1, 1] },
  { id: 'road', name: 'Ruined road', weight: 0, rocks: [1, 2], bushes: [1, 3], wrecks: [2, 4], shacks: [0, 1], ridges: 0, containers: [1, 2], line: 'road' },
  { id: 'riverbed', name: 'Dry riverbed', weight: 0, rocks: [2, 4], bushes: [2, 5], wrecks: [0, 1], shacks: [0, 0], ridges: 0, containers: [1, 2], line: 'river' },
];

// ---------------------------------------------------------------- points of interest

export type FactionId = 'scavengers' | 'raiders' | 'marrow' | 'syndicate' | 'warlord' | 'smugglers';

export interface PoiData {
  id: string;
  name: string;
  size: 1 | 2; // chunks per side
  tier: 1 | 2 | 3 | 4;
  /** Trader level that adds it to the pool (EXTRACTION.md, Progression). */
  unlock: number;
  faction: FactionId;
  garrison: [number, number];
  /** Buildings: count and size in tiles. */
  structures: { count: [number, number]; w: [number, number]; h: [number, number] };
  layout: 'wells' | 'convoy' | 'oasis' | 'camp' | 'town' | 'radar' | 'mine' | 'airfield';
  containers: number;
  loot: Partial<Record<LootTier, number>>; // tier weights for each container roll
  guaranteed?: string[]; // loot ids always found here
  well?: boolean; // refill the canteen
  stall?: boolean; // the smugglers' stall
  noHeat?: boolean; // underground: no heat inside the buildings
  boss?: string; // data id in BOSSES
  note: string;
}

export const POIS: PoiData[] = [
  {
    id: 'wells', name: 'Dry Wells', size: 1, tier: 1, unlock: 1, faction: 'scavengers', garrison: [3, 5],
    structures: { count: [2, 3], w: [5, 7], h: [4, 6] }, layout: 'wells', containers: 6,
    loot: { common: 0.7, uncommon: 0.3 }, well: true, note: 'Pumpjacks and sheds. A well for the canteen.',
  },
  {
    id: 'convoy', name: 'Convoy Wreck', size: 1, tier: 1, unlock: 1, faction: 'raiders', garrison: [3, 5],
    structures: { count: [0, 1], w: [5, 6], h: [4, 5] }, layout: 'convoy', containers: 7,
    loot: { common: 0.5, uncommon: 0.5 }, note: 'Wrecked trucks on a road: supplies, medical, fuel.',
  },
  {
    id: 'oasis', name: 'Oasis', size: 1, tier: 1, unlock: 1, faction: 'scavengers', garrison: [1, 2],
    structures: { count: [0, 1], w: [4, 5], h: [4, 4] }, layout: 'oasis', containers: 2,
    loot: { common: 1 }, well: true, note: 'Palms, water and shade. A place to cool off.',
  },
  {
    id: 'camp', name: 'Smuggler Camp', size: 1, tier: 2, unlock: 1, faction: 'smugglers', garrison: [3, 4],
    structures: { count: [3, 4], w: [4, 6], h: [4, 5] }, layout: 'camp', containers: 4,
    loot: { common: 0.8, uncommon: 0.2 }, stall: true, note: 'Tents and crates. The stall buys at 50% and banks the cash.',
  },
  {
    id: 'marrow', name: 'Marrow', size: 2, tier: 2, unlock: 2, faction: 'marrow', garrison: [7, 10],
    structures: { count: [8, 11], w: [7, 11], h: [6, 9] }, layout: 'town', containers: 7,
    loot: { common: 0.3, uncommon: 0.4, rare: 0.3 }, boss: 'mayor', note: 'A ghost town of streets and rooftops.',
  },
  {
    id: 'radar', name: 'Radar Station', size: 1, tier: 3, unlock: 3, faction: 'warlord', garrison: [4, 6],
    structures: { count: [2, 2], w: [7, 10], h: [6, 8] }, layout: 'radar', containers: 4,
    loot: { uncommon: 0.7, rare: 0.3 }, guaranteed: ['mapfrag'], boss: 'signal', note: 'Tower and bunker. A map fragment shows every POI.',
  },
  {
    id: 'mine', name: 'Dustwater Mine', size: 1, tier: 3, unlock: 3, faction: 'syndicate', garrison: [5, 7],
    structures: { count: [1, 1], w: [26, 30], h: [22, 26] }, layout: 'mine', containers: 5,
    loot: { uncommon: 0.4, rare: 0.45, epic: 0.15 }, noHeat: true, boss: 'foreman', note: 'Tunnels and shafts, no heat inside.',
  },
  {
    id: 'airfield', name: 'Salt Flats Airfield', size: 2, tier: 4, unlock: 4, faction: 'warlord', garrison: [8, 11],
    structures: { count: [3, 4], w: [12, 16], h: [9, 12] }, layout: 'airfield', containers: 4,
    loot: { rare: 0.5, epic: 0.3, contraband: 0.2 }, boss: 'warlord', note: 'Hangars and a runway. Contraband and named parts.',
  },
];

export const POI_BY_ID: Record<string, PoiData> = Object.fromEntries(POIS.map((p) => [p.id, p]));

/** Typical cleared value per POI, from the design (used by tests and the harness). */
export const POI_VALUE: Record<string, [number, number]> = {
  oasis: [50, 150],
  wells: [250, 500],
  camp: [100, 300],
  convoy: [400, 800],
  radar: [500, 1000],
  marrow: [600, 1400],
  mine: [1000, 2200],
  airfield: [1500, 3500],
};

/** Loot in ordinary chunks, by ring (index = ring). */
export const WILD_LOOT: Partial<Record<LootTier, number>>[] = [
  { common: 1 },
  { common: 1 },
  { common: 0.8, uncommon: 0.2 },
  { common: 0.6, uncommon: 0.35, rare: 0.05 },
];

// ---------------------------------------------------------------- extraction sites

export interface SiteData {
  id: string;
  name: string;
  layout: 'canyon' | 'junction' | 'railyard' | 'reservoir' | 'hilltop';
  note: string;
}

export const SITES: SiteData[] = [
  { id: 'canyon', name: 'Canyon Floor', layout: 'canyon', note: 'Enclosed by ridges, two narrow lanes.' },
  { id: 'junction', name: 'Highway Junction', layout: 'junction', note: 'Roads from four sides, wrecks as cover.' },
  { id: 'railyard', name: 'Rail Yard', layout: 'railyard', note: 'Wagons, sheds and a water tower.' },
  { id: 'reservoir', name: 'Dry Reservoir', layout: 'reservoir', note: 'A concrete bowl with ramps.' },
  { id: 'hilltop', name: 'Hilltop Ruin', layout: 'hilltop', note: 'Ruined walls on a rise with two ramps.' },
];

// ---------------------------------------------------------------- factions and bosses

export interface FactionData {
  id: FactionId;
  name: string;
  tier: EnemyTierId; // how they fight (data/enemyTiers.ts)
  armor: [number, number]; // armor tier range (0 = none)
  weapons: [string, number][]; // presets in data/enemyLoadouts.ts
  /** Changes to the tier's tactics and nerve. */
  radio?: boolean; // calls for help and shares your position
  holdCover?: boolean; // always fights from cover
  surrenderMul?: number; // < 1: rarely surrenders
  nerve?: number; // starting morale
  flashbangs?: boolean;
  neutral?: boolean; // will not start a fight
  loot: Partial<Record<LootTier, number>>; // what they carry besides their gear
  color: string;
}

export const FACTIONS_X: Record<FactionId, FactionData> = {
  scavengers: {
    id: 'scavengers', name: 'Scavengers', tier: 'tweaker', armor: [0, 1], weapons: [['sidearm', 3], ['old_rifle', 2]],
    loot: { common: 1 }, color: '#c8b27a',
  },
  raiders: {
    id: 'raiders', name: 'Dust Raiders', tier: 'wage', armor: [1, 2], weapons: [['pdw', 3], ['sawnoff', 2]], radio: true, nerve: 55,
    loot: { common: 0.7, uncommon: 0.3 }, color: '#d9813f',
  },
  marrow: {
    id: 'marrow', name: 'Marrow Gangs', tier: 'wage', armor: [1, 2], weapons: [['carbine', 4], ['marksman', 1], ['sidearm', 1]], holdCover: true,
    surrenderMul: 0.25, nerve: 60, loot: { common: 0.4, uncommon: 0.4, rare: 0.2 }, color: '#9b7bb5',
  },
  syndicate: {
    id: 'syndicate', name: "Miners' Syndicate", tier: 'grunt', armor: [2, 3], weapons: [['sbr', 1]], flashbangs: true, nerve: 75,
    loot: { uncommon: 0.6, rare: 0.4 }, color: '#7fa0b8',
  },
  warlord: {
    id: 'warlord', name: "Warlord's Guard", tier: 'merc', armor: [3, 4], weapons: [['warlord_rifle', 3], ['operator', 2]], nerve: 90,
    loot: { uncommon: 0.4, rare: 0.4, epic: 0.2 }, color: '#c0392b',
  },
  smugglers: {
    id: 'smugglers', name: 'Smugglers', tier: 'wage', armor: [1, 1], weapons: [['pdw', 1], ['carbine', 1]], neutral: true, nerve: 50,
    loot: { common: 0.5, uncommon: 0.5 }, color: '#5fb39b',
  },
};

/** A boss: tougher kit, an escort and a guaranteed drop (loot ids, part / armor ids or a weapon preset). */
export interface BossData {
  id: string;
  name: string;
  faction: FactionId;
  armor: string[];
  weapon: string; // preset
  escort: number;
  drops: { loot?: string[]; armor?: string[]; weapon?: string; parts?: string[] };
}

export const BOSSES: Record<string, BossData> = {
  mayor: {
    id: 'mayor', name: 'The Mayor of Marrow', faction: 'marrow', armor: ['head_2', 'chest_3', 'arm_2', 'leg_2'], weapon: 'marksman', escort: 2,
    drops: { loot: ['key'], weapon: 'mayor_rifle' },
  },
  signal: {
    id: 'signal', name: 'Signal Chief Ostrava', faction: 'warlord', armor: ['head_3', 'chest_3', 'arm_2', 'leg_2'], weapon: 'operator', escort: 2,
    drops: { loot: ['key', 'nvg'] },
  },
  foreman: {
    id: 'foreman', name: 'Foreman Kade', faction: 'syndicate', armor: ['head_3', 'chest_3', 'arm_3', 'leg_3'], weapon: 'sbr', escort: 3,
    drops: { loot: ['key'], armor: ['chest_3', 'head_3'] },
  },
  warlord: {
    id: 'warlord', name: 'The Warlord', faction: 'warlord', armor: ['head_4', 'chest_4', 'arm_3', 'leg_3'], weapon: 'warlord_rifle', escort: 4,
    drops: { loot: ['key', 'crate_guns'], weapon: 'warlord_named' },
  },
};

// ---------------------------------------------------------------- the forecast

export type TimeOfDay = 'dawn' | 'midday' | 'dusk' | 'night';

export interface WeatherData {
  id: string;
  name: string;
  weight: number;
  heat: number; // heat gain multiplier
  scorching?: boolean; // sprinting at midday heats you twice as fast
  stormRisk: number; // chance a storm comes
}

export const WEATHER: WeatherData[] = [
  { id: 'clear', name: 'Clear', weight: 4, heat: 1.0, stormRisk: 0.05 },
  { id: 'hot', name: 'Hot', weight: 3, heat: 1.2, stormRisk: 0.1 },
  { id: 'scorching', name: 'Scorching', weight: 2, heat: 1.4, scorching: true, stormRisk: 0.15 },
  { id: 'windy', name: 'Windy', weight: 2, heat: 0.9, stormRisk: 0.55 },
  { id: 'dusty', name: 'Dust haze', weight: 2, heat: 1.1, stormRisk: 0.3 },
];

export const TIMES: { id: TimeOfDay; name: string; weight: number }[] = [
  { id: 'dawn', name: 'Dawn', weight: 3 },
  { id: 'midday', name: 'Midday', weight: 3 },
  { id: 'dusk', name: 'Dusk', weight: 2 },
  { id: 'night', name: 'Night', weight: 2 },
];

export const RUMORS: { id: 'scout' | 'patrol' | 'storm' | 'boss'; name: string; reveals: string }[] = [
  { id: 'scout', name: 'Scout report', reveals: 'The type and place of one random POI' },
  { id: 'patrol', name: 'Patrol report', reveals: 'The squads patrolling around the extraction site' },
  { id: 'storm', name: 'Storm warning', reveals: 'Whether a storm hits and when, give or take 2 minutes' },
  { id: 'boss', name: 'Boss sighting', reveals: 'A boss, its place and the key it carries' },
];
