import { describe, expect, it } from 'vitest';
import { mergeWalls, parseRoom } from '../src/logic/room';
import { building } from './helpers';

const data = building('K7Q2XM-MDM-SSNT-NLL').data;

describe('room parsing', () => {
  it('parses spawn, exit, doors, guards and loot', () => {
    const room = parseRoom(data, 32);
    expect(room.isWall(Math.floor(room.spawn.x / 32), Math.floor(room.spawn.y / 32))).toBe(false);
    expect(room.exit).not.toBeNull();
    expect(room.doors.length).toBeGreaterThan(0);
    expect(room.guards.length).toBe(data.guards.length);
    expect(room.loot.length).toBe(data.loot!.length);
  });

  it('door orientation follows the wall it sits in', () => {
    const h = parseRoom({ id: 'h', rows: ['#####', '#.P.#', '##D##', '#...#', '#####'], guards: [] }, 32);
    expect(h.doors[0].inVerticalWall).toBe(false);
    const v = parseRoom({ id: 'v', rows: ['#####', '#.#.#', '#PD.#', '#.#.#', '#####'], guards: [] }, 32);
    expect(v.doors[0].inVerticalWall).toBe(true);
  });

  it('merged wall rects cover exactly the wall tiles', () => {
    const grid = data.rows.map((r) => [...r].map((c) => c === '#'));
    const covered = grid.map((r) => r.map(() => 0));
    for (const r of mergeWalls(grid))
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) covered[y][x]++;
    grid.forEach((row, y) => row.forEach((wall, x) => expect(covered[y][x]).toBe(wall ? 1 : 0)));
  });

  it('rejects ragged rows and guards inside walls', () => {
    expect(() => parseRoom({ id: 'bad', rows: ['###', '#P', '###'], guards: [] }, 32)).toThrow();
    expect(() => parseRoom({ id: 'bad', rows: ['###', '#P#', '###'], guards: [{ tile: [0, 0], facing: 0 }] }, 32)).toThrow();
  });
});
