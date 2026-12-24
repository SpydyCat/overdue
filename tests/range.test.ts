import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { RANGE_LAYOUT, RANGE_TARGETS } from '../src/data/range';
import { PARTS } from '../src/data/weaponParts';
import { accuracy, describeHit, newTally, rangeBuilding, rangeKit, tallyHit, targetTiles } from '../src/logic/range';
import { parseRoom } from '../src/logic/room';
import { starterBuild, tryInstall } from '../src/logic/weapons';

describe('firing range', () => {
  const room = parseRoom(rangeBuilding().data, CONFIG.tileSize);
  const ts = CONFIG.tileSize;

  it('is walled in, with the spawn on the firing line', () => {
    expect(room.cols).toBe(RANGE_LAYOUT.cols);
    expect(room.rows).toBe(RANGE_LAYOUT.rows);
    expect(room.spawn).toEqual({ x: (RANGE_LAYOUT.spawn[0] + 0.5) * ts, y: (RANGE_LAYOUT.spawn[1] + 0.5) * ts });
    expect(room.exit).toBeNull();
    expect(room.guards).toEqual([]);
    for (let c = 0; c < room.cols; c++) expect(room.isWall(c, 0) && room.isWall(c, room.rows - 1)).toBe(true);
  });

  it('every target stands on open ground at its distance, movers stay inside', () => {
    targetTiles().forEach(([c, r], i) => {
      expect(room.isWall(c, r)).toBe(false);
      expect(c - RANGE_LAYOUT.spawn[0]).toBe(RANGE_TARGETS[i].distance);
      const m = RANGE_TARGETS[i].mover;
      if (m) for (let row = m.fromRow; row <= m.toRow; row++) expect(room.isWall(c, row)).toBe(false);
    });
  });

  it('the range kit owns every part that is sold, and keeps valid saved builds only', () => {
    const all = new Set(PARTS.map((p) => p.id));
    const part = PARTS.find((p) => p.cost && tryInstall(starterBuild('pistol'), p.id, all).ok)!;
    const built = tryInstall(starterBuild('pistol'), part.id, all).build;
    const kit = rangeKit(CONFIG.shop, { secondary: built, primary: { ...starterBuild('rifle'), parts: { action: 'nope' } } as never });
    expect(kit.owned).toEqual(PARTS.filter((p) => p.id !== 'ch_present').map((p) => p.id));
    expect(kit.builds.secondary).toEqual(built);
    expect(kit.builds.primary).toEqual(starterBuild('rifle'));
    expect(rangeKit(CONFIG.shop, null).builds.primary).toEqual(starterBuild('rifle'));
    // Builds saved under the old rifle and pistol names still load.
    expect(rangeKit(CONFIG.shop, { pistol: built }).builds.secondary).toEqual(built);
  });

  it('counts shots, hits and kills, newest hit first', () => {
    const t = newTally();
    t.shots = 4;
    tallyHit(t, { distance: 12.34, zone: 'CHEST', damage: 300, outcome: 'kill' }, 2);
    tallyHit(t, { distance: 5, zone: 'ARM', damage: 120, outcome: 'wound' }, 2);
    tallyHit(t, { distance: 30, zone: 'HEAD', damage: 0, outcome: 'blocked' }, 2);
    expect(t.hits).toBe(3);
    expect(t.kills).toBe(1);
    expect(accuracy(t)).toBe(0.75);
    expect(t.log).toHaveLength(2);
    expect(t.log[0]).toMatch(/HEAD .*stopped by armor/);
    expect(describeHit({ distance: 12.34, zone: 'CHEST', damage: 300, outcome: 'kill' })).toBe('12.3 t  CHEST  300 dmg  KILL');
  });
});
