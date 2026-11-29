// Which tile from the art sheets (public/art, imported by scripts/import-art.mjs) is drawn where.
// Tiles are named 'd:N' (desert_tiles.png, 18 across) or 'c:N' (city_tiles.png, 12 across),
// N counting from 0 left to right, top to bottom. Both sheets are 16 px tiles drawn at 2x.
// The sheets are bright and cheerful; the game grades them down when it loads them (config.look).

export type TileRef = `d:${number}` | `c:${number}`;

export const SHEETS = {
  d: { key: 'art-desert', file: 'art/desert_tiles.png', cols: 18, rows: 13 },
  c: { key: 'art-city', file: 'art/city_tiles.png', cols: 12, rows: 11 },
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
