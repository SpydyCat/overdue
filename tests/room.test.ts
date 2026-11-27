import { describe, expect, it } from 'vitest';
import { TEST_ROOM } from '../src/data/rooms';
import { mergeWalls, parseRoom } from '../src/logic/room';

describe('room parsing', () => {
  it('parses the test room', () => {
    const room = parseRoom(TEST_ROOM, 32);
    expect(room.cols).toBe(40);
    expect(room.rows).toBe(30);
    expect(room.isWall(Math.floor(room.spawn.x / 32), Math.floor(room.spawn.y / 32))).toBe(false);
  });

  it('merged wall rects cover exactly the wall tiles', () => {
    const grid = TEST_ROOM.rows.map((r) => [...r].map((c) => c === '#'));
    const covered = grid.map((r) => r.map(() => 0));
    for (const r of mergeWalls(grid))
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) covered[y][x]++;
    grid.forEach((row, y) => row.forEach((wall, x) => expect(covered[y][x]).toBe(wall ? 1 : 0)));
  });

  it('every floor tile is reachable from spawn', () => {
    const room = parseRoom(TEST_ROOM, 32);
    const start: [number, number] = [Math.floor(room.spawn.x / 32), Math.floor(room.spawn.y / 32)];
    const seen = new Set([start.join(',')]);
    const queue: [number, number][] = [start];
    while (queue.length) {
      const [x, y] = queue.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${x + dx},${y + dy}`;
        if (!room.isWall(x + dx, y + dy) && !seen.has(k)) {
          seen.add(k);
          queue.push([x + dx, y + dy]);
        }
      }
    }
    const floor = TEST_ROOM.rows.join('').replace(/#/g, '').length;
    expect(seen.size).toBe(floor);
  });

  it('rejects ragged rows', () => {
    expect(() => parseRoom({ id: 'bad', rows: ['###', '#P', '###'], guards: [] }, 32)).toThrow();
  });
});
