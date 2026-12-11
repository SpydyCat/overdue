import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { BUILDING_TYPES } from '../src/data/buildingTypes';
import { GADGET } from '../src/data/gadgets';
import { DIFFICULTIES } from '../src/data/missionTags';
import { PREFABS } from '../src/data/prefabs';
import { buyGadget, newKit } from '../src/logic/kit';
import { generateBuilding, type Building } from '../src/logic/building';
import { parseRoom } from '../src/logic/room';
import { baseCode, parseSeedString } from '../src/logic/seed';
import { building } from './helpers';

const DIFFS = Object.keys(DIFFICULTIES) as (keyof typeof CONFIG.difficulty)[];
const SEEDS = Array.from({ length: 150 }, (_, i) => `${baseCode(i * 2654435761 + 7)}-${DIFFS[i % DIFFS.length]}-SSNT-NLL`);
const key = (t: readonly number[]) => `${t[0]},${t[1]}`;

/** Rooms reachable from outside without walking through `avoid`. */
function reachable(b: Building, avoid: number): Set<number> {
  const seen = new Set(b.entrances.map((e) => e.room).filter((r) => r !== avoid));
  const queue = [...seen];
  while (queue.length) {
    const r = queue.shift()!;
    for (const [a, c] of b.links) {
      const n = a === r ? c : c === r ? a : -1;
      if (n >= 0 && n !== avoid && !seen.has(n)) (seen.add(n), queue.push(n));
    }
  }
  return seen;
}

describe('locked doors and security doors', () => {
  it('a security door seals every way into the objective room, and its keycard is on a guard you can reach', () => {
    let secured = 0;
    for (const s of SEEDS) {
      const b = building(s);
      const locks = b.data.locks ?? [];
      const security = new Set(locks.filter((l) => l.security).map((l) => key(l.tile)));
      const holders = b.data.guards.filter((g) => g.keycard);
      expect(holders.length, s).toBeLessThanOrEqual(1);
      if (!security.size) {
        expect(holders.length, s).toBe(0);
        continue;
      }
      secured++;
      const diff = CONFIG.difficulty[s.split('-')[1] as keyof typeof CONFIG.difficulty];
      expect(diff.security, s).toBeGreaterThan(0);
      b.links.forEach(([a, c], i) => {
        const into = a === b.objectiveRoom || c === b.objectiveRoom;
        expect(security.has(key(b.doors[i])), `${s} door ${i}`).toBe(into);
      });
      expect(holders).toHaveLength(1);
      const roomOf = new Map(b.rooms.flatMap((r) => r.floor.map((t) => [key(t), r.id] as const)));
      const where = roomOf.get(key(holders[0].tile))!;
      expect(where, s).not.toBe(b.objectiveRoom);
      expect(reachable(b, b.objectiveRoom).has(where), `${s} keycard behind the security door`).toBe(true);
      expect(holders[0].tier).not.toBe('dog');
    }
    expect(secured).toBeGreaterThan(10);
  });

  it('there is always one way in that is not locked', () => {
    for (const s of SEEDS) {
      const b = building(s);
      const locked = new Set((b.data.locks ?? []).map((l) => key(l.tile)));
      expect(b.entrances.some((e) => !locked.has(key(e.tile))), s).toBe(true);
    }
  });

  it('locks sit on doors, and the parsed doors carry them', () => {
    for (const s of SEEDS.slice(0, 60)) {
      const b = building(s);
      const room = parseRoom(b.data, CONFIG.tileSize);
      for (const l of b.data.locks ?? []) {
        const d = room.doors.find((x) => x.col === l.tile[0] && x.row === l.tile[1]);
        expect(d, `${s} lock not on a door`).toBeDefined();
        expect(d!.lock).toBe(l.security ? 'security' : 'locked');
      }
    }
  });

  it('locks never move a guard or change the layout', () => {
    for (const s of SEEDS.slice(0, 60)) {
      const seed = parseSeedString(s);
      if (!seed.ok) throw new Error(seed.error);
      const diff = CONFIG.difficulty[seed.seed.difficulty];
      const plain = generateBuilding(seed.seed, CONFIG.building, { ...diff, locks: 0, security: 0 }, PREFABS, {
        civ: CONFIG.civilians,
        types: BUILDING_TYPES,
        extraGuards: CONFIG.modifiers.extraGuards,
        consoleRooms: CONFIG.cameras.consoleRooms,
      });
      const full = building(s);
      expect(full.data.rows).toEqual(plain.data.rows);
      expect(full.data.cameras).toEqual(plain.data.cameras);
      expect(full.data.guards.map(({ keycard: _k, ...g }) => g)).toEqual(plain.data.guards);
    }
  });

  it('the easiest jobs never have a security door', () => {
    for (const s of SEEDS.filter((x) => /-(RKE|ESY)-/.test(x))) expect((building(s).data.locks ?? []).some((l) => l.security), s).toBe(false);
  });
});

describe('the door charge', () => {
  it('is a consumable gadget you can buy and carry', () => {
    const g = GADGET.breach;
    expect(g.consumable).toBe(true);
    expect(g.lethal).toBe(false);
    const kit = newKit(CONFIG.shop);
    const wallet = { cash: 1000, day: 1 };
    expect(buyGadget(kit, wallet, 'breach').ok).toBe(true);
    expect(kit.gadgets.breach).toBe(1);
    expect(wallet.cash).toBe(1000 - g.price);
  });
});
