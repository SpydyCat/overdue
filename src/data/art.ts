// Which tile from the art sheets (public/art, imported by scripts/import-art.mjs) is drawn where.
// Tiles are named 'sheet:N', N counting from 0 left to right, top to bottom: 'd' is desert_tiles.png
// (18 across), 'c' city_tiles.png (12 across), and the rest are the roadside sheets from Mini Pixel
// Pack 2 (public/art/roadside). All are 16 px tiles drawn at 2x.
// The sheets are bright and cheerful; the game grades them down when it loads them (config.look).

import type { SettingId } from './buildingTypes';

const R = 'art/roadside/';
export const SHEETS = {
  d: { key: 'art-desert', file: 'art/desert_tiles.png', cols: 18, rows: 13 },
  c: { key: 'art-city', file: 'art/city_tiles.png', cols: 12, rows: 11 },
  // Roads run down the sheet: four tiles across (edge, lane, lane, edge), repeating every row.
  sr: { key: 'art-summer-road', file: `${R}summer_road.png`, cols: 4, rows: 4 },
  dr: { key: 'art-desert-road', file: `${R}desert_road.png`, cols: 4, rows: 4 },
  wr: { key: 'art-winter-road', file: `${R}winter_road.png`, cols: 4, rows: 4 },
  hr: { key: 'art-highway-road', file: `${R}highway_road.png`, cols: 6, rows: 4 }, // a bridge: water at both edges
  // Ground: plain, tufts, flowers or cactus, then a bush, rock or snow mound (winter has no third).
  sd: { key: 'art-summer-ground', file: `${R}summer_details.png`, cols: 4, rows: 1 },
  dd: { key: 'art-desert-ground', file: `${R}desert_details.png`, cols: 4, rows: 1 },
  wd: { key: 'art-winter-ground', file: `${R}winter_details.png`, cols: 3, rows: 1 },
  // A road with a fuel bay off its right side (8 x 19), stamped whole beside the building.
  ss: { key: 'art-summer-station', file: `${R}summer_station.png`, cols: 8, rows: 19 },
  ds: { key: 'art-desert-station', file: `${R}desert_station.png`, cols: 8, rows: 19 },
  ws: { key: 'art-winter-station', file: `${R}winter_station.png`, cols: 8, rows: 19 },
  wa: { key: 'art-water', file: `${R}water.png`, cols: 1, rows: 1 },
  // Drawn as sprites (one frame per tile, named by index) as well as tiles.
  cars: { key: 'art-cars', file: `${R}cars.png`, cols: 4, rows: 4, frames: true }, // a colour per row: up, right, down, left
  pol: { key: 'art-police', file: `${R}police.png`, cols: 8, rows: 1, frames: true }, // 0 up, 2 right, 4 up, 6 right
  pr: { key: 'art-props', file: `${R}props.png`, cols: 8, rows: 1, frames: true }, // 2 is an oil stain
} as const;

export type SheetId = keyof typeof SHEETS;
export type TileRef = `${SheetId}:${number}`;
/** Tiles from the two original sheets (the walkable places use only these). */
export type BaseTileRef = `d:${number}` | `c:${number}`;

/**
 * Doors are seen from above, so they draw as a plank: the plain orange left edge of the door on
 * desert-sheet tile 208 (no window or handle), standing upright. [tile, x, y, w, h] in sheet
 * pixels inside the tile.
 */
export const DOOR_FRAMES = {
  'door-edge': [208, 3, 4, 2, 11],
} as const;

/** The guns sheet (24 px tiles, 10 across): what a dropped gun looks like. */
export const WEAPON_SHEET = { key: 'art-weapons', file: 'art/desert_weapons.png', size: 24 };
export const WEAPON_ICON = { pistol: 11, rifle: 13 } as const;

/** Floors, by room prefab (data/prefabs.ts). Several refs: picked per tile for variety. */
const CONCRETE: TileRef[] = ['c:19'];
const CARPET: TileRef[] = ['d:140'];
const WOOD: TileRef[] = ['c:44', 'c:44', 'c:43'];
const TILE: TileRef[] = ['c:88', 'c:88', 'c:100'];
const PLATE: TileRef[] = ['d:119'];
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
  // U5 (placeholders until hospital, casino and dock tiles are found; see ART_NEEDED.md)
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
export const GROUND: TileRef[] = ['d:157', 'd:157', 'd:158', 'd:175'];

/** Outer and room walls, by building type (data/buildingTypes.ts). */
export const WALL: Record<string, TileRef[]> = {
  office: ['c:37', 'c:38'],
  warehouse: ['c:37', 'c:38'],
  mansion: ['c:37', 'c:38'],
};
export const WALL_DEFAULT: TileRef[] = ['c:37', 'c:38'];

/**
 * Furniture (the '#' inside a prefab), by prefab. `pair` is a two-tile piece used for runs two
 * wide (a desk); `single` fills the rest.
 */
export interface FurnitureArt {
  pair?: [TileRef, TileRef];
  single: TileRef[];
}
const DESKS: FurnitureArt = { pair: ['d:229', 'd:230'], single: ['d:224'] };
const CRATES: FurnitureArt = { single: ['d:220', 'd:221', 'd:220', 'd:202', 'd:203'] };
const SHELVES: FurnitureArt = { pair: ['d:211', 'd:212'], single: ['d:223'] };
export const FURNITURE: Record<string, FurnitureArt> = {
  office: DESKS,
  'open-office': DESKS,
  meeting: DESKS,
  'loading-office': DESKS,
  storage: CRATES,
  warehouse: CRATES,
  'loading-bay': CRATES,
  archive: SHELVES,
  library: SHELVES,
  kitchen: { single: ['d:223', 'd:224'] },
  lobby: { single: ['c:82', 'c:81', 'c:83'] },
  hallway: { single: ['d:223'] },
  gallery: { single: ['d:224', 'd:222'] },
  'main-hall': { single: ['d:216', 'd:217', 'd:218'] },
  bedroom: { pair: ['d:229', 'd:230'], single: ['d:216', 'd:217'] },
  shop: SHELVES,
  'shop-counter': DESKS,
  'cold-store': { single: ['d:223'] },
  restroom: { single: ['d:223'] },
  'motel-room': { pair: ['d:229', 'd:230'], single: ['d:216', 'd:217'] },
  'motel-suite': { pair: ['d:229', 'd:230'], single: ['d:216', 'd:217'] },
  'motel-office': DESKS,
  diner: { pair: ['d:229', 'd:230'], single: ['d:224', 'd:216'] },
  'truck-lounge': { pair: ['d:229', 'd:230'], single: ['d:216', 'd:217'] },
  cells: { single: ['d:223'] },
  'locker-room': SHELVES,
  armory: SHELVES,
  workshop: { pair: ['c:122', 'c:123'], single: ['d:202', 'd:203', 'd:220'] }, // cars on the lifts
  'paint-shop': { pair: ['c:124', 'c:125'], single: ['d:202', 'd:220'] },
  'tool-room': CRATES,
  'ski-room': { single: ['d:216', 'd:217', 'd:223'] },
  squat: { pair: ['d:229', 'd:230'], single: ['d:202', 'd:220', 'c:109'] }, // mattresses and junk
  'drug-den': { single: ['d:223', 'd:224', 'd:202'] },
  shack: { single: ['d:202', 'd:220', 'c:109'] },
  flophouse: { pair: ['d:229', 'd:230'], single: ['d:216'] },
  'junk-yard': CRATES,
  'dance-floor': { single: ['d:224', 'd:222'] }, // speakers and pillars
  'club-bar': { single: ['d:223', 'd:224'] },
  'vip-lounge': { single: ['d:216', 'd:217', 'd:218'] },
  'dj-booth': { single: ['d:223', 'd:224'] },
  'coat-check': SHELVES,
  'club-corridor': { single: ['d:222', 'd:224'] },
  'rally-hall': { single: ['d:216', 'd:217', 'd:218'] }, // the stage and rows of chairs
  backstage: CRATES,
  'press-pen': { single: ['d:216', 'd:217'] },
  'green-room': { single: ['d:216', 'd:217', 'd:218'] },
  'security-post': DESKS,
  kennels: { single: ['d:202', 'd:220'] },
  'counting-room': DESKS,
  'cook-lab': { single: ['d:223', 'd:224'] },
  courtyard: { single: ['d:222', 'd:224'] },
  'gun-room': SHELVES,
  // U5 (placeholders: beds, slot machines, gaming tables and containers need their own tiles)
  ward: { pair: ['d:229', 'd:230'], single: ['d:216', 'd:217'] },
  'operating-theatre': { single: ['d:223', 'd:224'] },
  pharmacy: SHELVES,
  morgue: { single: ['d:223'] },
  'waiting-room': { single: ['d:216', 'd:217'] },
  'nurse-station': DESKS,
  'hospital-corridor': { single: ['d:223', 'd:216'] },
  'gaming-floor': { pair: ['d:229', 'd:230'], single: ['d:216', 'd:218'] },
  slots: { single: ['d:223', 'd:224'] },
  'cashier-cage': DESKS,
  vault: SHELVES,
  'camera-room': DESKS,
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
    ['c:122', 'c:123'],
    ['c:124', 'c:125'],
  ] as [TileRef, TileRef][],
  single: ['c:109', 'd:202', 'd:220', 'c:118'] as TileRef[],
  block: ['d:220', 'd:221', 'd:221', 'd:220'] as TileRef[], // 2 x 2: top-left, top-right, bottom-left, bottom-right
};

// ---------------------------------------------------------------- sites (data/buildingTypes.ts)

/** How each setting dresses the yard. */
export interface SiteArt {
  ground: TileRef[]; // picked per tile; repeats make a tile more common
  road: { sheet: SheetId; cols: number[] }; // sheet columns across the road, from the map edge in
  asphalt: TileRef; // lots and forecourts
  station: 'ss' | 'ds' | 'ws'; // the fuel bay stamp and pump islands
  scenery: TileRef[]; // one-tile cover
}
const PLAIN_ROAD = (sheet: SheetId) => ({ sheet, cols: [0, 1, 2, 3] });
export const SITE_ART: Record<SettingId, SiteArt> = {
  lot: { ground: GROUND, road: PLAIN_ROAD('dr'), asphalt: 'ds:61', station: 'ds', scenery: COVER.single },
  summer: {
    ground: ['sd:0', 'sd:0', 'sd:0', 'sd:0', 'sd:0', 'sd:0', 'sd:1', 'sd:1', 'sd:1', 'sd:2'],
    road: PLAIN_ROAD('sr'),
    asphalt: 'ss:61',
    station: 'ss',
    scenery: ['sd:3'],
  },
  desert: {
    ground: ['dd:0', 'dd:0', 'dd:0', 'dd:0', 'dd:0', 'dd:0', 'dd:0', 'dd:1', 'dd:1', 'dd:1', 'dd:2'],
    road: PLAIN_ROAD('dr'),
    asphalt: 'ds:61',
    station: 'ds',
    scenery: ['dd:3'],
  },
  winter: {
    ground: ['wd:0', 'wd:0', 'wd:0', 'wd:0', 'wd:0', 'wd:0', 'wd:0', 'wd:1', 'wd:1', 'wd:1'],
    road: PLAIN_ROAD('wr'),
    asphalt: 'ws:61',
    station: 'ws',
    scenery: ['wd:2'],
  },
  // The bridge's first column is its water edge (a wall); the last, the far water, is left off.
  highway: { ground: CONCRETE, road: { sheet: 'hr', cols: [0, 1, 2, 3, 4] }, asphalt: 'ds:61', station: 'ds', scenery: COVER.single },
};
export const WATER: TileRef = 'wa:0';
/** The pump island and its canopy: a row of the fuel bay stamp, columns 4 to 6 (on asphalt). */
export const PUMP_TILES = [76, 77, 78];
/** Oil stains on roads and lots. */
export const OIL: TileRef = 'pr:2';
/** Car sprites: [facing up/down, facing left/right] frames per sheet; cars pick a colour row. */
export const CAR_FRAMES = {
  car: { vertical: [0, 2], horizontal: [1, 3], rows: 4, cols: 4 },
  police: { vertical: [0, 4], horizontal: [2, 6], rows: 1, cols: 8 },
};
/** Sheet pixels to game pixels for a car sprite (a car is about 9 x 13 px; it covers 1 x 2 tiles). */
export const CAR_SCALE = 4;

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

/**
 * People (public/art/people.png, made by scripts/import-people.mjs): one row per player colourway
 * (P1 steel blue, P2 ochre, P3 green, P4 purple), one 48 x 48 frame per entry below, the body's
 * centre in the middle of each frame, facing east. Drawn at 1:1 (the sheet is already game size)
 * and not graded: the colours are the players' identity colours. Keep in step with FRAMES in the script.
 */
export const PEOPLE_SHEET = { key: 'art-people', file: 'art/people.png', size: 48, rows: 4 } as const;
export const PEOPLE_FRAMES = [
  'legs', 'torso', 'arms', 'head', 'walk0', 'walk1', 'walk2', 'walk3',
  'hurt-legL', 'hurt-legR', 'hurt-stomach', 'hurt-chest', 'hurt-armL', 'hurt-armR', 'hurt-head',
  'hurt-legL-0', 'hurt-legL-1', 'hurt-legL-2', 'hurt-legL-3', 'hurt-legR-0', 'hurt-legR-1', 'hurt-legR-2', 'hurt-legR-3',
  'dead', 'down', 'tied', 'surrender',
] as const;
export type PeopleFrame = (typeof PEOPLE_FRAMES)[number];
/** The spritesheet frame index of `name` in colourway `row`. */
export const peopleFrame = (row: number, name: PeopleFrame) => row * PEOPLE_FRAMES.length + PEOPLE_FRAMES.indexOf(name);

/**
 * The riot shield guard (public/art/riot.png, cut from "Top-Down Riot Officer Sprite Sheet.png" by
 * scripts/import-riot.mjs): one row of 48 x 48 frames, the helmet in the middle, facing east. One
 * piece per frame, not split by zone, so wounds are drawn over it. Drawn at 1:1, not graded (the
 * art is already dark). Keep in step with FRAMES in the script.
 */
export const RIOT_SHEET = { key: 'art-riot', file: 'art/riot.png', size: 48 } as const;
export const RIOT_FRAMES = ['shield', 'officer', 'shield-flat'] as const;
export type RiotFrame = (typeof RIOT_FRAMES)[number];
export const riotFrame = (name: RiotFrame) => RIOT_FRAMES.indexOf(name);
