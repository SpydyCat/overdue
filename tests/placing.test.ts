import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { BUILDING_TYPES } from '../src/data/buildingTypes';
import { FURNITURE, FURNITURE_DEFAULT, isSurface, surfaceFor } from '../src/data/art';
import { LEVELS } from '../src/data/levels';
import { SANTA_LEVELS } from '../src/data/santaLevels';
import { santaBuilding, storyBuilding } from '../src/buildingFor';
import type { Building } from '../src/logic/building';
import { hideFront, itemPlace, turnTo } from '../src/logic/placing';
import { baseCode } from '../src/logic/seed';
import { building } from './helpers';

const SEEDS = Array.from({ length: 600 }, (_, i) => `${baseCode(i * 104729 + 11)}-MDM-NTLB-NLL`);
const BUILT = SEEDS.map((s) => ({ s, b: building(s) }));
const at = (b: Building, x: number, y: number) => b.data.rows[y]?.[x];
const apart = (a: readonly number[], b: readonly number[]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/** What holds for any map: closets are in a wall with floor before them, dumpsters stand outdoors. */
function checkHideSpots(b: Building, name: string): void {
  for (const s of b.hideSpots) {
    const front = hideFront(s);
    const before = [Math.floor(front.x + s.out[0] / 2), Math.floor(front.y + s.out[1] / 2)] as const;
    if (s.kind === 'closet') {
      expect(at(b, s.x, s.y), `${name} closet ${s.x},${s.y}`).toBe('#');
      expect(at(b, before[0], before[1]), `${name} closet front`).toBe('.');
    } else {
      expect([s.w, s.h].sort()).toEqual([1, 2]);
      for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) expect(at(b, s.x + i, s.y + j), `${name} dumpster`).toBe('%');
      expect(',_PX', `${name} dumpster front`).toContain(at(b, before[0], before[1]));
    }
  }
}

describe('what you came for lies on something', () => {
  it('in every building: on furniture in the objective room, beside open floor', () => {
    for (const { s, b } of BUILT) {
      const [x, y] = b.item!;
      const { cellW, cellH } = CONFIG.building;
      const r = b.rooms[b.objectiveRoom];
      const [ox, oy] = b.origin!;
      expect(at(b, x, y), s).toBe('#');
      // Inside the room's walls, not one of them.
      expect(x > ox + r.cx * cellW && x < ox + (r.cx + r.w) * cellW, s).toBe(true);
      expect(y > oy + r.cy * cellH && y < oy + (r.cy + r.h) * cellH, s).toBe(true);
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(b, x + dx, y + dy) === '.'), s).toBe(true);
    }
  });

  it('on the story maps with something to take or bug', () => {
    for (const code of ['CARMEL', 'ESHCLB', 'NEBHSE']) {
      const b = storyBuilding(code);
      expect(at(b, ...b.item!), code).toBe('=');
      expect(apart(b.item!, b.objective), code).toBeLessThanOrEqual(1);
    }
  });

  it('every kind of room has a piece with a top to put it on', () => {
    for (const art of [...Object.values(FURNITURE), FURNITURE_DEFAULT]) expect(isSurface(surfaceFor(art))).toBe(true);
  });

  it('does not reach through a wall for furniture', () => {
    const rows = ['#######', '#..#=.#', '#..#..#', '#######'];
    expect(itemPlace(rows, [1, 1], (x, y) => rows[y][x] === '=')).toBeNull();
    expect(itemPlace(rows, [5, 2], (x, y) => rows[y][x] === '=')).toEqual({ item: [4, 1], stand: [5, 1] });
  });
});

describe('places to hide a body', () => {
  it('closets are built into walls, clear of doors, never in a corridor; dumpsters are outdoors', () => {
    let closets = 0;
    let dumpsters = 0;
    const lots: number[] = [];
    for (const { s, b } of BUILT) {
      checkHideSpots(b, s);
      const doors = [...b.doors, ...b.entrances.map((e) => e.tile)];
      for (const h of b.hideSpots) {
        if (h.kind === 'dumpster') {
          dumpsters++;
          for (const e of b.entrances) expect(apart(e.tile, [h.x, h.y]), `${s} dumpster by a door`).toBeGreaterThan(2);
          expect(Math.hypot(h.x - b.spawn[0], h.y - b.spawn[1]), s).toBeGreaterThan(5);
          if (BUILDING_TYPES.find((t) => t.id === b.type)!.site.parking && b.site!.road) {
            lots.push(b.site!.paved.some(([x, y, w, hh]) => h.x >= x && h.x < x + w && h.y >= y && h.y < y + hh) ? 1 : 0);
          }
          continue;
        }
        closets++;
        for (const d of doors) expect(apart(d, [h.x, h.y]), `${s} closet by a door`).toBeGreaterThan(CONFIG.building.closetDoorGap);
        const f = [h.x + h.out[0], h.y + h.out[1]];
        const room = b.rooms.find((r) => r.floor.some((t) => t[0] === f[0] && t[1] === f[1]))!;
        expect(CONFIG.building.noClosets, `${s} ${room.prefab}`).not.toContain(room.prefab);
      }
    }
    expect(closets / SEEDS.length).toBeGreaterThan(2);
    expect(dumpsters / SEEDS.length).toBeGreaterThan(0.7);
    // Where there is a parking lot, that is where it nearly always is.
    expect(lots.reduce((a, x) => a + x, 0) / lots.length).toBeGreaterThan(0.8);
  });

  it('the hand-built maps too', () => {
    for (const l of LEVELS) checkHideSpots(storyBuilding(l.code), l.name);
    for (const l of SANTA_LEVELS) checkHideSpots(santaBuilding(l.code).building, l.name);
    // The smoker's dumpster in the alley behind Carmel Loans.
    expect(storyBuilding('CARMEL').hideSpots.map((s) => s.kind).sort()).toEqual(['closet', 'dumpster']);
  });

  it('turns to face the way out', () => {
    // Built facing down the screen (+y): turned, its front points along `out`.
    for (const out of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const a = turnTo(out);
      expect(-Math.sin(a)).toBeCloseTo(out[0]);
      expect(Math.cos(a)).toBeCloseTo(out[1]);
    }
  });
});
