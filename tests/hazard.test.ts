import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { buildingFor } from '../src/buildingFor';
import type { RoomData } from '../src/data/rooms';
import { hazardBonus, hazardLine, hazardOf } from '../src/logic/hazard';
import { generateBoard } from '../src/logic/run';
import type { SeedInfo } from '../src/logic/seed';

const NAMES = { shield: 'Riot shield', heavy: 'Heavy', marksman: 'Marksman' };

const room = (over: Partial<RoomData>): RoomData => ({ id: 't', rows: ['.'], guards: [], ...over });

describe('hazard pay', () => {
  it('counts specialists, cameras, dogs and a security door', () => {
    const h = hazardOf(
      room({
        guards: [
          { tile: [0, 0], facing: 0, role: 'marksman', tier: 'grunt' },
          { tile: [0, 0], facing: 0, role: 'marksman', tier: 'grunt' },
          { tile: [0, 0], facing: 0, role: 'heavy', tier: 'merc' },
          { tile: [0, 0], facing: 0, tier: 'dog' },
          { tile: [0, 0], facing: 0, tier: 'wage' },
        ],
        cameras: [
          { tile: [0, 0], facing: 0 },
          { tile: [0, 0], facing: 0 },
        ],
        locks: [{ tile: [0, 0] }, { tile: [1, 0], security: true }],
      }),
    );
    expect(h).toEqual({ roles: { marksman: 2, heavy: 1 }, cameras: 2, dogs: 1, security: true });
    const cfg = CONFIG.hazard;
    const expected = 2 * cfg.perRole.marksman + cfg.perRole.heavy + 2 * cfg.perCamera + cfg.perDog + cfg.securityDoor;
    expect(hazardBonus(h, cfg)).toBeCloseTo(Math.min(cfg.max, expected), 2);
    expect(hazardLine(h, NAMES)).toBe('a security door, 2 marksmen, a heavy, 2 cameras, a dog');
  });

  it('is nothing for a plain building, and never more than the cap', () => {
    expect(hazardBonus(hazardOf(room({ guards: [{ tile: [0, 0], facing: 0 }] })), CONFIG.hazard)).toBe(0);
    const swarm = hazardOf(room({ guards: Array.from({ length: 30 }, () => ({ tile: [0, 0] as [number, number], facing: 0, role: 'heavy', tier: 'merc' })) }));
    expect(hazardBonus(swarm, CONFIG.hazard)).toBe(CONFIG.hazard.max);
    expect(hazardLine(swarm, NAMES)).toBe('30 heavies');
  });

  it('pays more on harder buildings on average', () => {
    const avg = (d: SeedInfo['difficulty']) => {
      const xs = Array.from({ length: 12 }, (_, i) => hazardBonus(hazardOf(buildingFor({ base: `HZ${i}AB`, difficulty: d, mission: 'SSNT', params: [] }).data), CONFIG.hazard));
      return xs.reduce((s, x) => s + x, 0) / xs.length;
    };
    expect(avg('RKE')).toBeLessThan(avg('MDM'));
    expect(avg('MDM')).toBeLessThan(avg('VTR'));
  });

  it('is added to the fee on the board and kept on the contract', () => {
    const payMul = (d: SeedInfo['difficulty']) => CONFIG.difficulty[d].payMul;
    const plain = generateBoard('HAZARD', 8, CONFIG.run, payMul);
    const paid = generateBoard('HAZARD', 8, { ...CONFIG.run, hazard: () => 0.2 }, payMul);
    expect(paid.map((c) => c.seed)).toEqual(plain.map((c) => c.seed)); // the same jobs
    paid.forEach((c, i) => {
      expect(c.hazard).toBe(0.2);
      expect(Math.abs(c.fee - plain[i].fee * 1.2)).toBeLessThanOrEqual(1); // rounding
    });
  });
});
