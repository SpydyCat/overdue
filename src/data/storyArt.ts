// How the story's hand-built levels are dressed: which kind of room (a key of FLOOR and FURNITURE in
// data/art.ts) each numbered room on a plan in LEVELS.md is drawn as. Drawing only: what blocks the
// way, the light and the guards all come from the plan.

/** x, y, width, height in plan tiles, and the kind of room. */
export type ArtArea = [number, number, number, number, string];

export interface StoryArt {
  /** Room kind by the plan's room digit. */
  rooms: Record<string, string>;
  /** Indoor floor with no digit of its own (corridors, unnamed rooms). */
  rest?: string;
  /** Parts of the plan that are another kind of room; the first that covers a tile counts. */
  areas?: ArtArea[];
  /** Furniture that is not the room's usual (a desk in a library); the floor stays the room's. */
  pieces?: ArtArea[];
  /** What two-by-two outdoor cover is here (crates if left out). */
  blocks?: 'car' | 'container';
  /** Where outdoor cover is clipped hedges: x, y, width, height. */
  hedges?: [number, number, number, number];
}

const JERICHO: StoryArt = {
  rooms: { 1: 'lobby', 2: 'locker-room', 4: 'camera-room', 5: 'library', 6: 'gallery', 7: 'laundry', 8: 'kitchen', 9: 'dining' },
  rest: 'hallway',
  areas: [
    [7, 30, 11, 7, 'warehouse'], // the stairwell
    [57, 7, 6, 7, 'tool-room'], // the plant room
    [51, 7, 5, 7, 'armory'],
    [33, 31, 17, 6, 'meeting'],
  ],
  pieces: [
    [37, 10, 7, 1, 'office'], // Baal's desk
    [31, 10, 1, 2, 'main-hall'],
  ],
};
/** The same floor of the tower, cut out of the plan `by` tiles in from its left and top. */
const shifted = (a: StoryArt, by: number): StoryArt => {
  const move = (l?: ArtArea[]) => l?.map(([x, y, w, h, kind]): ArtArea => [x - by, y - by, w, h, kind]);
  return { ...a, areas: move(a.areas), pieces: move(a.pieces) };
};

/** By plan id. */
export const STORY_ART: Record<string, StoryArt> = {
  job1: {
    rooms: { 1: 'shop-counter', 2: 'storage', 3: 'office', 4: 'hallway', 5: 'office' },
    pieces: [[9, 18, 14, 1, 'waiting-room']],
    blocks: 'car',
  },
  job2: { rooms: { 1: 'loading-office', 2: 'warehouse', 3: 'cold-store' }, blocks: 'container' },
  job3: {
    rooms: { 1: 'kitchen', 2: 'storage', 3: 'restroom', 4: 'office', 5: 'club-corridor', 8: 'vip-lounge' },
    // The bar, the dance floor and the foyer are open to each other.
    areas: [
      [7, 15, 7, 13, 'club-bar'],
      [15, 23, 7, 5, 'coat-check'],
      [23, 22, 10, 6, 'lobby'],
      [34, 23, 7, 5, 'restroom'],
      [14, 15, 27, 8, 'dance-floor'],
    ],
    pieces: [
      [7, 16, 1, 11, 'archive'], // the bottles behind the bar
      [10, 17, 1, 9, 'bar-counter'],
      [26, 15, 5, 1, 'dj-booth'],
    ],
    blocks: 'car',
  },
  job4: {
    rooms: { 1: 'motel-office', 5: 'laundry' },
    rest: 'motel-room',
    areas: [
      [14, 10, 39, 3, 'restroom'],
      [14, 14, 39, 5, 'motel-room'],
    ],
    pieces: [[14, 16, 39, 1, 'bedside']],
    blocks: 'car',
  },
  job5: {
    rooms: { 1: 'kitchen', 2: 'security-post', 3: 'library', 4: 'office', 5: 'dining', 6: 'main-hall', 7: 'bedroom' },
    rest: 'main-hall',
    pieces: [[50, 25, 2, 1, 'bedside']],
    blocks: 'car',
    hedges: [4, 4, 56, 31],
  },
  job6: {
    rooms: { 3: 'boat-shed', 4: 'counting-room', 5: 'archive', 6: 'harbour-office' },
    pieces: [[34, 33, 5, 2, 'customs-cage']],
    blocks: 'container',
  },
  job7: {
    rooms: { 1: 'tool-room', 2: 'flat', 3: 'flat', 4: 'flat', 5: 'flat', 6: 'flat', 7: 'lobby', 8: 'flat', 9: 'flat' },
    rest: 'hallway',
    pieces: [
      [26, 9, 3, 1, 'kitchen'],
      [40, 9, 4, 1, 'kitchen'],
      [15, 11, 2, 1, 'bedside'],
      [15, 10, 2, 3, 'bedroom'],
      [57, 11, 2, 1, 'bedside'],
      [57, 10, 2, 3, 'bedroom'],
      [4, 33, 60, 1, 'bedside'],
      [4, 32, 60, 3, 'bedroom'],
      [31, 31, 4, 1, 'waiting-room'],
    ],
    blocks: 'car',
  },
  job8: {
    rooms: { 1: 'workshop', 2: 'barracks', 4: 'armory', 5: 'fuel-store', 7: 'kennels', 8: 'office' },
    areas: [[51, 41, 7, 6, 'office']],
    blocks: 'car',
  },
  job9: {
    rooms: { 2: 'office', 3: 'gun-room', 4: 'loading-bay', 5: 'cells', 6: 'open-office', 7: 'lobby', 8: 'locker-room', 9: 'armory' },
    rest: 'hallway',
    areas: [[37, 12, 21, 6, 'cells']],
    pieces: [
      [27, 25, 9, 1, 'security-post'], // the front desk
      [26, 31, 12, 1, 'waiting-room'],
    ],
    blocks: 'car',
  },
  job10: JERICHO,
  epilogue: shifted(JERICHO, 6),
};

const covers = (x: number, y: number) => ([ax, ay, w, h]: readonly [number, number, number, number, ...unknown[]]) => x >= ax && x < ax + w && y >= ay && y < ay + h;

/** The kind of room drawn at an indoor tile whose room digit is `digit` ('.' for none). */
export const storyRoom = (a: StoryArt, digit: string, x: number, y: number): string | undefined => a.areas?.find(covers(x, y))?.[4] ?? a.rooms[digit] ?? a.rest;
/** The kind of furniture that differs from the room's at a tile, if any. */
export const storyPiece = (a: StoryArt, x: number, y: number): string | undefined => a.pieces?.find(covers(x, y))?.[4];
/** Is the cover at a tile a clipped hedge? */
export const storyHedge = (a: StoryArt, x: number, y: number): boolean => !!a.hedges && covers(x, y)(a.hedges);
