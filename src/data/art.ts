// Which tile of the cel-shaded world sheet (src/art3d/world.ts, made with three.js when the game
// starts) is drawn where. Tiles are named; the names are WORLD_TILES in that file. Several names in
// a list: one is picked per tile (repeats make a tile more common).

import type { SettingId } from './buildingTypes';

/** A tile of the world sheet, by name (see WORLD_TILES in src/art3d/world.ts). */
export type TileRef = string;

/** `n` of a tile's name in a list: it is picked that much more often. */
const repeat = (n: number, ...t: TileRef[]) => Array.from({ length: n }, () => t).flat();

/** Floors, by room prefab (data/prefabs.ts). Marks you notice (cracks) are rare, each in a few shapes. */
const CONCRETE: TileRef[] = [...repeat(14, 'concrete', 'concrete-b', 'concrete-c', 'concrete-d'), 'crack', 'crack-b', 'crack-c'];
const CARPET: TileRef[] = ['carpet', 'carpet-b', 'carpet-c'];
const LOZENGE: TileRef[] = ['lozenge']; // a casino's patterned carpet
export const WOOD: TileRef[] = [...repeat(3, 'wood'), 'wood-b', 'wood-c', 'wood-d', 'wood-e'];
const DECK: TileRef[] = ['deck', 'deck-b']; // dock planks
const TILE: TileRef[] = ['tile', 'tile-b', 'tile-c'];
const VINYL: TileRef[] = ['vinyl', 'vinyl-b']; // hospital floors
const PLATE: TileRef[] = ['plate'];
const ASPHALT: TileRef[] = [...repeat(16, 'asphalt', 'asphalt-b', 'asphalt-c'), 'asphalt-crack', 'asphalt-crack', 'asphalt-patch'];
export const FLOOR: Record<string, TileRef[]> = {
  office: CARPET,
  'open-office': CARPET,
  meeting: CARPET,
  archive: CARPET,
  'loading-office': CONCRETE,
  storage: CONCRETE,
  warehouse: CONCRETE,
  'loading-bay': CONCRETE,
  lobby: TILE,
  hallway: TILE,
  gallery: TILE,
  'main-hall': WOOD,
  library: WOOD,
  bedroom: WOOD,
  kitchen: PLATE,
  shop: TILE,
  'shop-counter': TILE,
  'cold-store': PLATE,
  restroom: TILE,
  'motel-room': CARPET,
  'motel-suite': CARPET,
  'motel-office': WOOD,
  diner: TILE,
  'truck-lounge': CARPET,
  cells: CONCRETE,
  'locker-room': TILE,
  armory: CONCRETE,
  workshop: CONCRETE,
  'paint-shop': CONCRETE,
  'tool-room': CONCRETE,
  'ski-room': WOOD,
  squat: CONCRETE,
  'drug-den': CONCRETE,
  shack: WOOD,
  flophouse: CONCRETE,
  'junk-yard': CONCRETE,
  'dance-floor': TILE,
  'club-bar': WOOD,
  'vip-lounge': CARPET,
  'dj-booth': TILE,
  'coat-check': CARPET,
  'club-corridor': TILE,
  'rally-hall': WOOD,
  backstage: CONCRETE,
  'press-pen': CARPET,
  'green-room': CARPET,
  'security-post': TILE,
  kennels: CONCRETE,
  'counting-room': CARPET,
  'cook-lab': PLATE,
  courtyard: TILE,
  'gun-room': CONCRETE,
  ward: VINYL,
  'operating-theatre': TILE,
  pharmacy: VINYL,
  morgue: TILE,
  'waiting-room': VINYL,
  'nurse-station': VINYL,
  'hospital-corridor': VINYL,
  'gaming-floor': LOZENGE,
  slots: LOZENGE,
  'cashier-cage': WOOD,
  vault: PLATE,
  'camera-room': CARPET,
  'container-yard': ASPHALT,
  'boat-shed': DECK,
  'harbour-office': WOOD,
  'net-store': DECK,
  'customs-cage': CONCRETE,
  // Only in the story's levels (data/storyArt.ts).
  laundry: PLATE,
  dining: WOOD,
  flat: WOOD,
  barracks: CONCRETE,
  'fuel-store': CONCRETE,
};
export const FLOOR_DEFAULT = CONCRETE;
/** Outside the building: packed dirt and gravel. */
export const GROUND: TileRef[] = [...repeat(12, 'dirt', 'dirt-b'), 'dirt-stone', 'dirt-stone-b', 'dirt-stone-c', 'dirt-stone-d'];

/** Outer and room walls: one tile per way the wall joins its neighbours (wall-0 .. wall-15). */
export const wallTile = (north: boolean, east: boolean, south: boolean, west: boolean): TileRef =>
  `wall-${(north ? 1 : 0) | (east ? 2 : 0) | (south ? 4 : 0) | (west ? 8 : 0)}`;

/**
 * Furniture (the '#' inside a prefab), by prefab. `pairs` are two-tile pieces used for runs two wide
 * (a desk), one picked for each run; `single` fills the rest. All of it blocks the way and stops
 * bullets, so every piece is a solid one.
 */
export interface FurnitureArt {
  pairs?: [TileRef, TileRef][];
  single: TileRef[];
}
const two = (...names: string[]): [TileRef, TileRef][] => names.map((n) => [`${n}-l`, `${n}-r`]);
const DESKS: FurnitureArt = { pairs: two('desk', 'desk2'), single: ['desk', 'cabinet'] };
const CRATES: FurnitureArt = { single: ['crate', 'crate-b', 'crate', 'barrel', 'crate-b'] };
const SHELVES: FurnitureArt = { pairs: two('shelf', 'shelf2'), single: ['shelf'] };
const BEDS: FurnitureArt = { pairs: two('bed'), single: ['chair', 'cabinet'] };
const LOUNGE: FurnitureArt = { pairs: two('sofa'), single: ['chair', 'table', 'plant'] };
const COUNTERS: TileRef[] = ['counter', 'counter-b', 'stove', 'sink', 'fridge'];
export const FURNITURE: Record<string, FurnitureArt> = {
  office: DESKS,
  'open-office': DESKS,
  meeting: { pairs: two('desk', 'desk2'), single: ['table', 'hallchair'] },
  'loading-office': DESKS,
  storage: CRATES,
  warehouse: CRATES,
  'loading-bay': CRATES,
  archive: SHELVES,
  library: SHELVES,
  kitchen: { single: COUNTERS },
  lobby: { single: ['plant', 'chair', 'plant-b'] },
  hallway: { single: ['plant', 'cabinet', 'plant-b'] },
  gallery: { single: ['exhibit', 'exhibit', 'pillar', 'plant-b'] },
  'main-hall': LOUNGE,
  bedroom: BEDS,
  shop: SHELVES,
  'shop-counter': { pairs: two('till'), single: ['cabinet'] },
  'cold-store': { single: ['fridge', 'crate-b', 'fridge'] },
  restroom: { single: ['toilet', 'toilet', 'sink'] },
  'motel-room': BEDS,
  'motel-suite': BEDS,
  'motel-office': DESKS,
  diner: { pairs: two('booth'), single: ['table', 'counter'] },
  'truck-lounge': { pairs: two('sofa'), single: ['chair', 'table'] },
  cells: { pairs: two('bunk'), single: [...repeat(12, 'mattress'), 'bin', 'toilet'] },
  'locker-room': { pairs: two('shelf'), single: ['locker'] },
  armory: { pairs: two('shelf', 'shelf2'), single: ['locker', 'crate-b'] },
  workshop: { pairs: two('liftcar'), single: ['crate', 'barrel', 'cabinet'] },
  'paint-shop': { pairs: two('liftcar'), single: ['barrel', 'crate'] },
  'tool-room': CRATES,
  'ski-room': { single: ['locker', 'hallchair', 'shelf'] },
  squat: { pairs: two('sofa'), single: ['mattress', 'crate-b', 'bin'] },
  'drug-den': { single: ['table', 'counter-b', 'mattress'] },
  shack: { single: ['crate-b', 'barrel', 'bin'] },
  flophouse: { pairs: two('bunk'), single: ['mattress'] },
  'junk-yard': { single: ['crate', 'barrel', 'bin', 'crate-b'] },
  'dance-floor': { single: ['speaker', 'pillar'] },
  'club-bar': { single: ['bar', 'bar', 'bar', 'table'] },
  'vip-lounge': LOUNGE,
  'dj-booth': { single: ['decks', 'speaker'] },
  'coat-check': SHELVES,
  'club-corridor': { single: ['pillar', 'plant-b'] },
  'rally-hall': { single: ['hallchair'] },
  backstage: { ...CRATES, single: [...CRATES.single, 'lectern'] },
  'press-pen': { single: ['hallchair', 'hallchair', 'table'] },
  'green-room': LOUNGE,
  'security-post': { pairs: two('monitors'), single: ['terminal'] },
  kennels: { single: ['kennel'] },
  'counting-room': { pairs: two('counting'), single: ['pallet', 'cabinet'] },
  'cook-lab': { single: ['stove', 'counter-b', 'barrel', 'sink'] },
  courtyard: { single: ['planter', 'pillar', 'planter'] },
  'gun-room': SHELVES,
  ward: { pairs: two('wardbed'), single: ['vitals', 'trolley'] },
  'operating-theatre': { pairs: two('optable'), single: ['trolley', 'vitals'] },
  pharmacy: { pairs: two('medshelf'), single: ['trolley', 'fridge'] },
  morgue: { pairs: two('slab', 'slab2'), single: ['drawers'] },
  'waiting-room': { single: ['waiting', 'waiting', 'waiting', 'plant'] },
  'nurse-station': { pairs: two('desk', 'desk2'), single: ['terminal', 'cabinet'] },
  'hospital-corridor': { pairs: two('gurney'), single: ['waiting', 'plant-b', 'trolley'] },
  'gaming-floor': { pairs: two('cards', 'cards', 'roulette'), single: ['slot', 'table'] },
  slots: { single: ['slot', 'slot-b', 'slot-c'] },
  'cashier-cage': { pairs: two('till'), single: ['cabinet', 'safe'] },
  vault: { pairs: two('vaultbox'), single: ['safe', 'pallet', 'safe'] },
  'camera-room': { pairs: two('monitors'), single: ['terminal'] },
  'container-yard': { pairs: two('container', 'container2'), single: ['crate', 'barrel', 'crate-b'] },
  'boat-shed': { pairs: two('boat'), single: ['buoy', 'barrel', 'crate'] },
  'harbour-office': DESKS,
  'net-store': { single: ['nets', 'buoy', 'crate-b', 'nets'] },
  'customs-cage': { single: ['inspection', 'crate-b', 'crate'] },
  // Only in the story's levels (data/storyArt.ts).
  laundry: { single: ['washer', 'washer', 'washer', 'counter'] },
  dining: { pairs: two('dining'), single: ['hallchair'] },
  flat: { pairs: two('sofa'), single: ['chair', 'table', 'cabinet'] },
  bedside: { single: ['cabinet', 'chair'] },
  barracks: { single: ['locker'] },
  'fuel-store': { single: ['barrel'] },
  'bar-counter': { single: ['bar'] },
};

/**
 * How a one-tile piece may be turned, so the same one is not stamped the same way everywhere. `any`:
 * a quarter turn at random (it has no front). `out`: its front faces open floor (a chair is not sat
 * in from the wall side). Anything else stands as it is built, its front down the screen.
 */
export const TURNS: Record<string, 'any' | 'out'> = {
  ...Object.fromEntries(['barrel', 'bin', 'plant', 'plant-b', 'planter', 'bush', 'rock', 'snowmound', 'crate', 'crate-b', 'buoy', 'nets', 'table', 'mattress', 'pallet', 'trolley'].map((k) => [k, 'any' as const])),
  ...Object.fromEntries(['chair', 'hallchair', 'waiting', 'cabinet', 'toilet', 'sink', 'stove', 'counter', 'counter-b', 'washer', 'fridge', 'bar', 'drawers', 'locker', 'slot', 'slot-b', 'slot-c', 'speaker', 'lectern', 'vitals', 'terminal', 'decks', 'inspection', 'safe'].map((k) => [k, 'out' as const])),
};
export const FURNITURE_DEFAULT: FurnitureArt = CRATES;

/**
 * Pieces with a top to put something on: what you came for (papers, a laptop) lies on one. Where the
 * room's own piece is not one of these (a plant, a bed), another of its pieces that is, or a table,
 * takes its place.
 */
const SURFACES = new Set<TileRef>(['desk', 'cabinet', 'table', 'crate', 'crate-b', 'counter', 'counter-b', 'drawers', 'safe', 'pallet', 'inspection', 'desk-l', 'desk-r', 'desk2-l', 'desk2-r', 'counting-l', 'counting-r', 'dining-l', 'dining-r']);
export const isSurface = (ref: TileRef): boolean => SURFACES.has(ref);
export const surfaceFor = (art: FurnitureArt): TileRef => art.single.find(isSurface) ?? 'table';
export const DUMPSTER: [TileRef, TileRef] = ['dumpster-l', 'dumpster-r'];

/** Outdoor cover by its footprint: a car across two tiles, bins and crates on one, a crate stack on four. */
export const COVER = {
  container: two('container', 'container2'),
  hedge: 'bush' as TileRef,
  car: [
    ['car-l', 'car-r'],
    ['car2-l', 'car2-r'],
  ] as [TileRef, TileRef][],
  single: ['bin', 'crate', 'barrel', 'planter'] as TileRef[],
  block: ['crate-tl', 'crate-tr', 'crate-bl', 'crate-br'] as TileRef[], // 2 x 2: top-left, top-right, bottom-left, bottom-right
};

// ---------------------------------------------------------------- sites (data/buildingTypes.ts)

/** How each setting dresses the yard. */
export interface SiteArt {
  ground: TileRef[]; // picked per tile; repeats make a tile more common
  road: TileRef[]; // tiles across the road, from the map edge in (turned to run the road's way)
  asphalt: TileRef[]; // lots and forecourts
  scenery: TileRef[]; // one-tile cover
}
const ROAD: TileRef[] = ['road-edge', 'road-lane-l', 'road-lane-r', 'road-edge-r'];
export const SITE_ART: Record<SettingId, SiteArt> = {
  lot: { ground: GROUND, road: ROAD, asphalt: ASPHALT, scenery: COVER.single },
  summer: { ground: [...repeat(6, 'grass', 'grass-b', 'grass-c'), ...repeat(2, 'grass-tuft', 'grass-tuft-b', 'grass-tuft-c'), 'grass-flower', 'grass-flower-b'], road: ROAD, asphalt: ASPHALT, scenery: ['bush'] },
  desert: { ground: [...repeat(8, 'sand', 'sand-b', 'sand-c'), ...repeat(2, 'sand-tuft', 'sand-tuft-b'), 'sand-cactus'], road: ROAD, asphalt: ASPHALT, scenery: ['rock'] },
  winter: { ground: [...repeat(4, 'snow', 'snow-b', 'snow-c'), 'snow-bump', 'snow-bump-b'], road: ROAD, asphalt: ASPHALT, scenery: ['snowmound'] },
  // The bridge's first column is its water edge (a wall).
  highway: { ground: CONCRETE, road: ['bridge-rail', 'hw-edge', 'hw-lane-l', 'hw-lane-r', 'hw-edge-r'], asphalt: ASPHALT, scenery: COVER.single },
};
export const WATER: TileRef[] = ['water', 'water-b', 'water-c'];
/** The fuel bay beside the road, and its pump island (three tiles, across). */
export const BAY: TileRef = 'bay';
export const PUMP_TILES: TileRef[] = ['pump-l', 'pump-m', 'pump-r'];
/** Oil stains on roads and lots. */
export const OIL: TileRef = 'oil';

/**
 * UI pieces (public/ui, from the Kenney UI Pack: Space Expansion). They are light grey; the game
 * tints them dark (config look.ui) and stretches them as nine-slices. `slice` is the border that
 * does not stretch, in source pixels: [left, right, top, bottom].
 */
export const UI_PIECES = {
  button: { key: 'ui-button', file: 'ui/button.png', slice: [14, 14, 12, 14] }, // screws, deeper bottom edge
  chip: { key: 'ui-chip', file: 'ui/chip.png', slice: [6, 6, 6, 6] }, // small buttons, no screws
  panel: { key: 'ui-panel', file: 'ui/panel.png', slice: [14, 14, 14, 14] },
  glass: { key: 'ui-glass', file: 'ui/glass.png', slice: [16, 16, 16, 16] },
  track: { key: 'ui-bar-track', file: 'ui/bar_track.png', slice: [5, 5, 5, 5] },
  barRed: { key: 'ui-bar-red', file: 'ui/bar_red.png', slice: [5, 5, 5, 5] },
  barBlue: { key: 'ui-bar-blue', file: 'ui/bar_blue.png', slice: [5, 5, 5, 5] },
  // Cards with a 22 px coloured header band.
  cardGreen: { key: 'ui-card-green', file: 'ui/card_green.png', slice: [14, 14, 26, 14] },
  cardYellow: { key: 'ui-card-yellow', file: 'ui/card_yellow.png', slice: [14, 14, 26, 14] },
  cardRed: { key: 'ui-card-red', file: 'ui/card_red.png', slice: [14, 14, 26, 14] },
} as const satisfies Record<string, { key: string; file: string; slice: readonly [number, number, number, number] }>;

export type UiPiece = keyof typeof UI_PIECES;

/** The mouse pointer on menus and the workbench (CSS cursor value: image, hotspot, fallback). */
export const UI_CURSOR = 'url(ui/cursor.png) 3 2, default';
/** Display font for big headings (all capitals); body text stays monospace. Loaded in index.html. */
export const UI_FONT = '"Kenney Future", monospace';
