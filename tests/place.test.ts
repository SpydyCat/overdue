import { describe, expect, it } from 'vitest';
import { distToRect, parsePlace, stationInReach } from '../src/logic/place';
import { FLAT_LAYOUT, FLAT_STATIONS, TOWN_LAYOUT, TOWN_STATIONS } from '../src/data/places';

const T = 32;

describe('walkable places', () => {
  it('parses a small layout: walls, spawn, a station', () => {
    const m = parsePlace(['#####', '#.A.#', '#.P.#', '#####'], [{ char: 'A', id: 'a', label: 'A', color: 0 }], T);
    expect(m.cols).toBe(5);
    expect(m.spawn).toEqual({ x: 2.5 * T, y: 2.5 * T });
    expect(m.stations).toHaveLength(1);
    expect(m.stations[0].rect).toEqual({ x: 2 * T, y: T, w: T, h: T });
    // Top and bottom walls merge into one rect each; the side walls are one tile each per row.
    expect(m.walls).toContainEqual({ x: 0, y: 0, w: 5 * T, h: T });
    expect(m.kind(2, 1)).toBe('station');
    expect(m.kind(-1, 0)).toBe('wall');
  });

  it('rejects ragged rows, unknown tiles and a missing spawn', () => {
    expect(() => parsePlace(['###', '##'], [], T)).toThrow();
    expect(() => parsePlace(['#?P'], [], T)).toThrow();
    expect(() => parsePlace(['#.#'], [], T)).toThrow(/spawn/);
  });

  it('finds the closest station within reach', () => {
    const m = parsePlace(['#######', '#A...B#', '#..P..#', '#######'], [
      { char: 'A', id: 'a', label: 'A', color: 0 },
      { char: 'B', id: 'b', label: 'B', color: 0 },
    ], T);
    expect(stationInReach(m, { x: 2 * T, y: 1.5 * T }, 20)?.id).toBe('a');
    expect(stationInReach(m, { x: 5 * T - 4, y: 1.5 * T }, 20)?.id).toBe('b');
    expect(stationInReach(m, m.spawn, 20)).toBeNull();
    expect(stationInReach(m, { x: 2 * T, y: 1.5 * T }, 20, (s) => s.id !== 'a')).toBeNull();
    expect(distToRect({ x: 5, y: 5 }, { x: 0, y: 0, w: 10, h: 10 })).toBe(0);
  });

  it('the flat and Redwell parse, every station is placed and reachable from the spawn', () => {
    for (const [rows, defs] of [[FLAT_LAYOUT, FLAT_STATIONS], [TOWN_LAYOUT, TOWN_STATIONS]] as const) {
      const m = parsePlace(rows, defs, T);
      expect(m.stations.map((s) => s.id).sort()).toEqual(defs.map((d) => d.id).sort());
      // Flood fill the walkable tiles from the spawn; each station must touch one of them.
      const open = (x: number, y: number) => ['floor', 'ground'].includes(m.kind(x, y));
      const seen = new Set<string>();
      const stack = [[Math.floor(m.spawn.x / T), Math.floor(m.spawn.y / T)]];
      while (stack.length) {
        const [x, y] = stack.pop()!;
        const k = `${x},${y}`;
        if (seen.has(k) || !open(x, y)) continue;
        seen.add(k);
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      for (const s of m.stations) {
        const x0 = s.rect.x / T - 1, y0 = s.rect.y / T - 1, x1 = (s.rect.x + s.rect.w) / T, y1 = (s.rect.y + s.rect.h) / T;
        let touches = false;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (seen.has(`${x},${y}`)) touches = true;
        expect(touches, `${s.id} reachable`).toBe(true);
      }
    }
  });
});
