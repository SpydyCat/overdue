// Which tile of the cel-shaded world sheet (src/art3d/world.ts, made with three.js when the game
// starts) is drawn where. Tiles are named; the names are WORLD_TILES in that file. Several names in
// a list: one is picked per tile (repeats make a tile more common).

import type { SettingId } from './buildingTypes';

/** A tile of the world sheet, by name (see WORLD_TILES in src/art3d/world.ts). */
export type TileRef = string;

/** Floors, by room prefab (data/prefabs.ts). */
const CONCRETE: TileRef[] = ['concrete', 'concrete', 'concrete', 'concrete-b'];
const CARPET: TileRef[] = ['carpet', 'carpet-b'];
const WOOD: TileRef[] = ['wood', 'wood-b'];
const TILE: TileRef[] = ['tile', 'tile-b'];
const PLATE: TileRef[] = ['plate'];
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
  ward: TILE,
  'operating-theatre': PLATE,
  pharmacy: TILE,
  morgue: PLATE,
  'waiting-room': TILE,
  'nurse-station': TILE,
  'hospital-corridor': TILE,
  'gaming-floor': CARPET,
  slots: CARPET,
  'cashier-cage': WOOD,
  vault: PLATE,
  'camera-room': CARPET,
  'container-yard': CONCRETE,
  'boat-shed': WOOD,
  'harbour-office': WOOD,
  'net-store': CONCRETE,
  'customs-cage': CONCRETE,
};
export const FLOOR_DEFAULT = CONCRETE;
/** Outside the building: packed dirt and gravel. */
export const GROUND: TileRef[] = ['dirt', 'dirt', 'dirt-b', 'dirt-c'];

/** Outer and room walls: one tile per way the wall joins its neighbours (wall-0 .. wall-15). */
export const wallTile = (north: boolean, east: boolean, south: boolean, west: boolean): TileRef =>
  `wall-${(north ? 1 : 0) | (east ? 2 : 0) | (south ? 4 : 0) | (west ? 8 : 0)}`;

/**
 * Furniture (the '#' inside a prefab), by prefab. `pair` is a two-tile piece used for runs two
 * wide (a desk); `single` fills the rest.
 */
export interface FurnitureArt {
  pair?: [TileRef, TileRef];
  single: TileRef[];
}
const DESKS: FurnitureArt = { pair: ['desk-l', 'desk-r'], single: ['desk', 'cabinet'] };
const CRATES: FurnitureArt = { single: ['crate', 'crate-b', 'crate', 'barrel', 'crate-b'] };
const SHELVES: FurnitureArt = { pair: ['shelf-l', 'shelf-r'], single: ['shelf'] };
const BEDS: FurnitureArt = { pair: ['bed-l', 'bed-r'], single: ['chair', 'table'] };
const LOUNGE: FurnitureArt = { single: ['chair', 'table', 'plant'] };
const CONSOLES: FurnitureArt = { pair: ['desk-l', 'desk-r'], single: ['terminal'] };
export const FURNITURE: Record<string, FurnitureArt> = {
  office: DESKS,
  'open-office': DESKS,
  meeting: { pair: ['desk-l', 'desk-r'], single: ['table', 'chair'] },
  'loading-office': DESKS,
  storage: CRATES,
  warehouse: CRATES,
  'loading-bay': CRATES,
  archive: SHELVES,
  library: SHELVES,
  kitchen: { single: ['counter', 'counter', 'cabinet'] },
  lobby: { single: ['plant', 'chair', 'table'] },
  hallway: { single: ['plant', 'cabinet'] },
  gallery: { single: ['pillar', 'plant'] },
  'main-hall': LOUNGE,
  bedroom: BEDS,
  shop: SHELVES,
  'shop-counter': { pair: ['desk-l', 'desk-r'], single: ['counter'] },
  'cold-store': { single: ['counter', 'shelf'] },
  restroom: { single: ['counter'] },
  'motel-room': BEDS,
  'motel-suite': BEDS,
  'motel-office': DESKS,
  diner: { pair: ['bed-l', 'bed-r'], single: ['table', 'counter'] },
  'truck-lounge': { single: ['chair', 'table'] },
  cells: { single: ['mattress', 'bin'] },
  'locker-room': { pair: ['shelf-l', 'shelf-r'], single: ['locker'] },
  armory: { pair: ['shelf-l', 'shelf-r'], single: ['locker', 'crate'] },
  workshop: { pair: ['liftcar-l', 'liftcar-r'], single: ['crate', 'barrel', 'cabinet'] },
  'paint-shop': { pair: ['liftcar-l', 'liftcar-r'], single: ['barrel', 'crate'] },
  'tool-room': CRATES,
  'ski-room': { single: ['locker', 'chair', 'shelf'] },
  squat: { pair: ['bed-l', 'bed-r'], single: ['mattress', 'crate-b', 'bin'] },
  'drug-den': { single: ['table', 'counter', 'mattress'] },
  shack: { single: ['crate-b', 'barrel', 'bin'] },
  flophouse: { pair: ['bed-l', 'bed-r'], single: ['mattress'] },
  'junk-yard': CRATES,
  'dance-floor': { single: ['speaker', 'pillar'] },
  'club-bar': { single: ['counter', 'table'] },
  'vip-lounge': LOUNGE,
  'dj-booth': { single: ['terminal', 'speaker'] },
  'coat-check': SHELVES,
  'club-corridor': { single: ['pillar', 'plant'] },
  'rally-hall': { single: ['chair', 'chair', 'table'] },
  backstage: CRATES,
  'press-pen': { single: ['chair', 'table'] },
  'green-room': LOUNGE,
  'security-post': CONSOLES,
  kennels: { single: ['crate-b', 'bin'] },
  'counting-room': DESKS,
  'cook-lab': { single: ['counter', 'barrel', 'table'] },
  courtyard: { single: ['pillar', 'plant'] },
  'gun-room': SHELVES,
  ward: BEDS,
  'operating-theatre': { single: ['table', 'terminal'] },
  pharmacy: SHELVES,
  morgue: { single: ['table', 'cabinet'] },
  'waiting-room': { single: ['chair', 'plant'] },
  'nurse-station': CONSOLES,
  'hospital-corridor': { single: ['plant', 'chair'] },
  'gaming-floor': { pair: ['desk-l', 'desk-r'], single: ['slot', 'table'] },
  slots: { single: ['slot', 'slot', 'chair'] },
  'cashier-cage': DESKS,
  vault: SHELVES,
  'camera-room': CONSOLES,
  'container-yard': CRATES,
  'boat-shed': CRATES,
  'harbour-office': DESKS,
  'net-store': CRATES,
  'customs-cage': CRATES,
};
export const FURNITURE_DEFAULT: FurnitureArt = CRATES;

/** Outdoor cover by its footprint: a car across two tiles, bins and crates on one, a crate stack on four. */
export const COVER = {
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
const repeat = (n: number, t: TileRef) => Array<TileRef>(n).fill(t);
export const SITE_ART: Record<SettingId, SiteArt> = {
  lot: { ground: GROUND, road: ROAD, asphalt: ['asphalt', 'asphalt-b'], scenery: COVER.single },
  summer: { ground: [...repeat(6, 'grass'), ...repeat(3, 'grass-tuft'), 'grass-flower'], road: ROAD, asphalt: ['asphalt', 'asphalt-b'], scenery: ['bush'] },
  desert: { ground: [...repeat(7, 'sand'), ...repeat(3, 'sand-tuft'), 'sand-cactus'], road: ROAD, asphalt: ['asphalt', 'asphalt-b'], scenery: ['rock'] },
  winter: { ground: [...repeat(7, 'snow'), ...repeat(3, 'snow-bump')], road: ROAD, asphalt: ['asphalt', 'asphalt-b'], scenery: ['snowmound'] },
  // The bridge's first column is its water edge (a wall).
  highway: { ground: CONCRETE, road: ['bridge-rail', 'hw-edge', 'hw-lane-l', 'hw-lane-r', 'hw-edge-r'], asphalt: ['asphalt', 'asphalt-b'], scenery: COVER.single },
};
export const WATER: TileRef = 'water';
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
