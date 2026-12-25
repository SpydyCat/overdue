// Where things go in a building so that they make sense: what you came for lies on a piece of
// furniture, closets are built into a wall, dumpsters stand outside with their back to something.
// No Phaser here.
type Tile = [number, number];

/**
 * Somewhere to put a body. `x`, `y`, `w`, `h` are the tiles it takes up: a closet is a tile of wall,
 * a dumpster two tiles of solid cover. `out` is the way its doors face.
 */
export interface HideSpot {
  kind: 'closet' | 'dumpster';
  x: number;
  y: number;
  w: number;
  h: number;
  out: Tile;
}

/** The middle of a hiding place's front, in tiles: where you stash a body from. */
export function hideFront(s: HideSpot): { x: number; y: number } {
  return { x: s.x + s.w / 2 + (s.out[0] * s.w) / 2, y: s.y + s.h / 2 + (s.out[1] * s.h) / 2 };
}

/** The turn (radians) of something built facing down the screen so that it faces `out`. */
export function turnTo([dx, dy]: readonly [number, number]): number {
  return dy > 0 ? 0 : dx < 0 ? Math.PI / 2 : dx > 0 ? -Math.PI / 2 : Math.PI;
}

export const SIDES: readonly Tile[] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

/**
 * The furniture nearest `from` on foot, without leaving the room (`rows` as in RoomData: '.' is
 * floor), and the floor tile beside it: where an item lies, and where you stand to take it.
 */
export function itemPlace(rows: readonly (readonly string[] | string)[], from: Tile, isFurniture: (x: number, y: number) => boolean): { item: Tile; stand: Tile } | null {
  const seen = new Set([from.join()]);
  const queue: Tile[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of SIDES) if (isFurniture(x + dx, y + dy)) return { item: [x + dx, y + dy], stand: [x, y] };
    for (const [dx, dy] of SIDES) {
      const n: Tile = [x + dx, y + dy];
      if (rows[n[1]]?.[n[0]] !== '.' || seen.has(n.join())) continue;
      seen.add(n.join());
      queue.push(n);
    }
  }
  return null;
}
