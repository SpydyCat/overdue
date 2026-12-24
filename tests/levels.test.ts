import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { FLOOR, FURNITURE } from '../src/data/art';
import { LEVELS } from '../src/data/levels';
import { STORY_ART, storyRoom } from '../src/data/storyArt';
import { buildingFor, storyBuilding } from '../src/buildingFor';
import { parsePlans, roomAt } from '../src/logic/plan';
import { parseRoom } from '../src/logic/room';
import { findTilePath } from '../src/logic/pathfinding';
import LEVELS_MD from '../LEVELS.md?raw';

const plans = parsePlans(LEVELS_MD);

describe('story levels', () => {
  it('has a level for every plan in LEVELS.md, and a plan for every level', () => {
    expect(plans.map((p) => p.id).sort()).toEqual(LEVELS.map((l) => l.plan).sort());
  });

  it('dresses every level, with rooms its plan has and kinds of room there is art for', () => {
    expect(Object.keys(STORY_ART).sort()).toEqual(LEVELS.map((l) => l.plan).sort());
    for (const p of plans) {
      const art = STORY_ART[p.id];
      const [w, h] = [p.rows[0].length, p.rows.length];
      for (const [digit, kind] of Object.entries(art.rooms)) {
        expect(p.rows.some((r) => r.includes(digit)), `${p.id} room ${digit}`).toBe(true);
        expect(FLOOR[kind], `${p.id} ${kind}`).toBeDefined();
      }
      if (art.rest) expect(FLOOR[art.rest], `${p.id} rest`).toBeDefined();
      for (const [x, y, aw, ah, kind] of [...(art.areas ?? []), ...(art.pieces ?? [])]) {
        expect(FURNITURE[kind], `${p.id} ${kind}`).toBeDefined();
        expect(x >= 0 && y >= 0 && x + aw <= w && y + ah <= h, `${p.id} ${kind} at ${x},${y}`).toBe(true);
      }
      for (const [, , , , kind] of art.areas ?? []) expect(FLOOR[kind], `${p.id} ${kind}`).toBeDefined();
      // Every odd piece is laid over furniture on the plan.
      for (const [x, y, aw, ah, kind] of art.pieces ?? []) expect(p.rows.slice(y, y + ah).some((r) => r.slice(x, x + aw).includes('=')), `${p.id} ${kind} at ${x},${y}`).toBe(true);
    }
    expect(storyRoom(STORY_ART.job4, '3', 30, 11)).toBe('restroom');
    expect(storyRoom(STORY_ART.job4, '3', 35, 16)).toBe('motel-room');
  });

  for (const spec of LEVELS) {
    it(`${spec.plan} builds and plays`, () => {
      const b = storyBuilding(spec.code);
      const room = parseRoom(b.data, CONFIG.tileSize);
      expect(b.story?.level).toBe(spec.plan);
      // Every guard, camera and the objective stand on floor (parseRoom throws if not).
      expect(room.guards.length).toBe(b.data.guards.length);
      expect(room.objective).not.toBeNull();
      expect(room.exit).not.toBeNull();
      // From the start you can walk to the objective and to the extraction (doors count as open).
      const grid = { cols: room.cols, rows: room.rows, isWall: (c: number, r: number) => room.isWall(c, r) };
      expect(findTilePath(grid, b.spawn, b.objective), 'objective').not.toBeNull();
      expect(findTilePath(grid, b.spawn, b.exit), 'extraction').not.toBeNull();
      // Lit rooms got lamps.
      if (spec.lit) expect(b.lamps!.length).toBeGreaterThanOrEqual(spec.lit.length);
      // The seed code gives the same map through buildingFor.
      expect(buildingFor({ base: spec.code, difficulty: 'MDM', mission: 'WPOT', params: [] }).data.rows).toEqual(b.data.rows);
    });
  }

  it('turns plan marks into the map', () => {
    const b = storyBuilding('HAZRDP'); // job 8
    expect(b.data.guards.filter((g) => g.asleep).length).toBe(9);
    expect(b.data.guards.filter((g) => g.tier === 'dog').length).toBe(3);
    expect(b.data.guards.find((g) => g.role === 'marksman')?.tier).toBe('merc');
    expect(b.story!.fuses).toEqual([[59, 11]]);
    // The storm drain is a gap in the fence you can walk through.
    expect(b.data.rows[24][71]).toBe(',');
    const room = parseRoom(b.data, CONFIG.tileSize);
    // The fence blocks movement but is see-through.
    expect(room.isWall(6, 20)).toBe(true);
    expect(room.glass.length).toBeGreaterThan(0);
    expect(room.walls.some((w) => w.x <= 6 * 32 && w.x + w.w > 6 * 32 && w.y <= 20 * 32 && w.y + w.h > 20 * 32)).toBe(false);
  });

  it('knows the rooms, the keycard and the locks', () => {
    const b = storyBuilding('ESHCLB'); // job 3
    const s = b.story!;
    expect(s.roomNames['8']).toBe('VIP lounge');
    expect(roomAt(s, b.data.rows[0].length, 48, 22)).toBe('8');
    expect(roomAt(s, b.data.rows[0].length, 2, 34)).toBe(',');
    expect(b.data.guards.filter((g) => g.keycard).length).toBe(1);
    expect(b.data.guards.filter((g) => g.passive).length).toBe(5);
    expect(b.data.locks!.filter((l) => l.security).length).toBe(2);
  });

  it('job 10 starts on the terrace, or in the lobby by the elevator', () => {
    const roof = storyBuilding('JERCHT');
    const lift = storyBuilding('JERCHT', 'Q');
    expect(roof.spawn).toEqual([66, 3]);
    expect(lift.spawn).toEqual([7, 21]);
    expect(lift.data.rows[21][7]).toBe('P');
    expect(lift.data.rows[3][66]).not.toBe('P');
  });
});
