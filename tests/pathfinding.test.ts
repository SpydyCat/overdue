import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { TEST_ROOM } from '../src/data/rooms';
import { clearPath, findPath, findTilePath } from '../src/logic/pathfinding';
import { parseRoom } from '../src/logic/room';

const room = parseRoom(TEST_ROOM, CONFIG.tileSize);
const C = CONFIG.pathfinding.clearance;

describe('pathfinding', () => {
  it('finds a path around walls that keeps clear of them', () => {
    const from = room.spawn;
    const to = { x: 2.5 * 32, y: 1.5 * 32 };
    const path = findPath(room, room.walls, 32, from, to, C)!;
    expect(path).not.toBeNull();
    expect(path[path.length - 1]).toEqual(to);
    let prev = from;
    for (const p of path) {
      expect(clearPath(prev, p, room.walls, C - 1)).toBe(true);
      prev = p;
    }
  });

  it('never cuts wall corners on the tile grid', () => {
    const grid = {
      cols: 3,
      rows: 3,
      isWall: (c: number, r: number) => c < 0 || r < 0 || c > 2 || r > 2 || (c === 1 && r === 0),
    };
    // Going from (0,0) to (2,0) must go down and around the wall at (1,0), not squeeze past its corners.
    const p = findTilePath(grid, [0, 0], [2, 0])!;
    expect(p.length).toBeGreaterThan(3);
  });

  it('returns null when unreachable', () => {
    const grid = { cols: 3, rows: 1, isWall: (c: number) => c === 1 || c < 0 || c > 2 };
    expect(findTilePath(grid, [0, 0], [2, 0])).toBeNull();
  });
});
