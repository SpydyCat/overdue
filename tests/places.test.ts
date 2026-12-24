// Places with their own crowd (data/buildingTypes.ts) and the guard dogs that live at some of them.
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { BUILDING_TYPES } from '../src/data/buildingTypes';
import { ENEMY_TYPES } from '../src/data/enemies';
import { TIER_ORDER } from '../src/data/enemyTiers';
import { breakGuard, makeAlert, makeGuard, updateGuard, type AiWorld } from '../src/logic/ai';
import type { ZoneDef } from '../src/logic/body';
import type { Building } from '../src/logic/building';
import { makeCharacter } from '../src/logic/character';
import { spawnBullet, stepBullet } from '../src/logic/combat';
import { bite } from '../src/logic/dog';
import { armorSet } from '../src/logic/armor';
import { Rng } from '../src/logic/rng';
import { baseCode } from '../src/logic/seed';
import { building, combatCfg, zones } from './helpers';

/** The first few buildings of a type at a difficulty. */
function ofType(type: string, diff = 'MDM', n = 6): Building[] {
  const out: Building[] = [];
  for (let i = 0; out.length < n && i < 4000; i++) {
    const b = building(`${baseCode(i * 104729 + 7)}-${diff}-SSNT-NLL`);
    if (b.type === type) out.push(b);
  }
  expect(out.length, `no ${type} found`).toBe(n);
  return out;
}

const typeData = (id: string) => BUILDING_TYPES.find((t) => t.id === id)!;
const people = (b: Building) => b.data.guards.filter((g) => g.tier !== 'dog');

describe('places with their own crowd', () => {
  it('the slums are all tweakers, and more of them', () => {
    for (const diff of ['ESY', 'HRD', 'PSB']) {
      for (const b of ofType('slums', diff, 4)) {
        expect(people(b).every((g) => g.tier === 'tweaker'), b.data.id).toBe(true);
        const d = CONFIG.difficulty[diff as keyof typeof CONFIG.difficulty];
        const plain = Math.min(d.maxGuards, Math.max(d.minGuards, Math.round(b.rooms.length * d.guardsPerRoom)));
        expect(people(b).length, b.data.id).toBeGreaterThan(plain);
      }
    }
  });

  it('a nightclub and a rally are packed with civilians', () => {
    for (const id of ['nightclub', 'rally']) {
      const [min] = typeData(id).civilianCount!;
      for (const b of ofType(id)) expect(b.data.civilians!.length, b.data.id).toBeGreaterThanOrEqual(min);
    }
  });

  it('a hospital and a casino are full of people, and the docks keep dogs', () => {
    for (const id of ['hospital', 'casino']) {
      const [min] = typeData(id).civilianCount!;
      for (const b of ofType(id, 'MDM', 4)) expect(b.data.civilians!.length, b.data.id).toBeGreaterThanOrEqual(min);
    }
    const [min, max] = typeData('docks').dogs!;
    for (const b of ofType('docks', 'MDM', 4)) {
      const dogs = b.data.guards.filter((g) => g.tier === 'dog').length;
      expect(dogs, b.data.id).toBeGreaterThanOrEqual(min);
      expect(dogs, b.data.id).toBeLessThanOrEqual(max);
    }
  });

  it('the new places are built from their own rooms', () => {
    const own: Record<string, string[]> = {
      hospital: ['ward', 'operating-theatre', 'pharmacy', 'morgue', 'waiting-room', 'nurse-station', 'hospital-corridor'],
      casino: ['gaming-floor', 'slots', 'cashier-cage', 'vault', 'camera-room'],
      docks: ['container-yard', 'boat-shed', 'harbour-office', 'net-store', 'customs-cage'],
    };
    for (const [id, rooms] of Object.entries(own)) {
      const used = new Set(ofType(id, 'HRD', 5).flatMap((b) => b.rooms.map((r) => r.prefab)));
      expect(rooms.filter((r) => used.has(r)).length, `${id}: ${[...used].join(', ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('a casino watches its floor with more cameras than an office', () => {
    const cams = (id: string) => ofType(id, 'VTR', 5).reduce((n, b) => n + (b.data.cameras?.length ?? 0), 0);
    expect(cams('casino')).toBeGreaterThan(cams('office'));
  });

  it('cartel guards are a tier tougher than the difficulty makes them', () => {
    for (const b of ofType('cartel', 'RKE')) expect(people(b).some((g) => g.tier === 'tweaker'), b.data.id).toBe(false);
    const hard = ofType('cartel', 'HRD').flatMap(people);
    expect(hard.some((g) => g.tier === 'wage')).toBe(false);
    expect(hard.every((g) => TIER_ORDER.includes(g.tier as never))).toBe(true);
  });

  it('the cartel keeps dogs, some loose in the yard but away from where you come in', () => {
    const [min, max] = typeData('cartel').dogs!;
    let outside = 0;
    for (const b of ofType('cartel')) {
      const dogs = b.data.guards.filter((g) => g.tier === 'dog');
      expect(dogs.length).toBeGreaterThanOrEqual(min);
      expect(dogs.length).toBeLessThanOrEqual(max);
      const spawn = b.data.rows.flatMap((r, y) => [...r].map((c, x) => (c === 'P' ? [x, y] : null))).find(Boolean)!;
      for (const d of dogs) {
        if (b.data.rows[d.tile[1]][d.tile[0]] !== ',') continue;
        outside++;
        expect(Math.hypot(d.tile[0] - spawn[0], d.tile[1] - spawn[1])).toBeGreaterThanOrEqual(CONFIG.building.dogSpawnClear);
      }
    }
    expect(outside).toBeGreaterThan(0);
  });

  it('dogs do not move the guards: same posts as without them', () => {
    // Dogs come last from their own stream, so the people match the same code at another tag.
    for (const b of ofType('cartel', 'MDM', 2)) {
      const again = building(b.data.id.replace('-SSNT-', '-RSCU-'));
      expect(people(again).map((g) => g.tile)).toEqual(people(b).map((g) => g.tile));
    }
  });

  it('other places have no dogs', () => {
    for (const id of ['office', 'nightclub', 'slums']) for (const b of ofType(id, 'MDM', 3)) expect(b.data.guards.some((g) => g.tier === 'dog')).toBe(false);
  });
});

describe('guard dogs', () => {
  const dog = ENEMY_TYPES.dog;
  const open = (): AiWorld => ({
    los: () => true,
    clearShot: () => true,
    findPath: (_f, to) => [to],
    randomFloorNear: (c) => c,
    exitPoint: (f) => ({ x: f.x + 500, y: f.y }),
    rng: new Rng(3),
  });
  const dogAt = (x: number) => makeGuard(makeCharacter('d', 'enemy', { x, y: 0 }, Math.PI, 14, 0), 'Dog', dog, 1, []);

  it('runs at you faster than a guard runs, then bites when close', () => {
    const g = dogAt(200);
    const world = open();
    const you = { pos: { x: 0, y: 0 }, alive: true };
    makeAlert(g, you.pos, true);
    const out = updateGuard(g, you, world, CONFIG.ai, 1 / 60);
    expect(out.fire).toBe(false);
    expect(Math.hypot(out.velocity.x, out.velocity.y)).toBeGreaterThan(CONFIG.ai.runSpeed * 1.2);
    expect(out.velocity.x).toBeLessThan(0); // toward you
    let bites = 0;
    for (let t = 0; t < 5; t += 1 / 60) {
      const o = updateGuard(g, you, world, CONFIG.ai, 1 / 60);
      g.char.pos.x += o.velocity.x / 60;
      g.char.pos.y += o.velocity.y / 60;
      if (o.fire) bites++;
    }
    expect(g.char.pos.x).toBeLessThanOrEqual(dog.melee!.range);
    expect(bites).toBeGreaterThanOrEqual(3); // about one every melee.interval
    expect(bites).toBeLessThanOrEqual(Math.ceil(5 / dog.melee!.interval) + 1);
  });

  it('a beaten dog runs, it never surrenders', () => {
    const g = dogAt(100);
    breakGuard(g, 'surrender', open());
    expect(g.state).toBe('flee');
  });

  it('a bite to the arm knocks the gun out of your hands, if you have one in them', () => {
    const wounds = { ...CONFIG.wounds, arm: { ...CONFIG.wounds.arm, dropChance: 1 } };
    const rng = new Rng(4);
    let arms = 0;
    for (let i = 0; i < 200; i++) {
      const you = makeCharacter('p', 'player', { x: 0, y: 0 }, 0, 14, 0);
      you.armed = i % 2 === 0;
      const armed = you.armed;
      const r = bite(you, zones, CONFIG.dogs, wounds, rng)!;
      if (r.blocked || r.zone.kind !== 'arm') {
        expect(r.dropWeapon).toBe(false);
        continue;
      }
      arms++;
      expect(r.dropWeapon).toBe(armed);
      expect(you.armed).toBe(false);
    }
    expect(arms).toBeGreaterThan(20);
  });

  it('bites go mostly for arms and legs; armor there stops them', () => {
    const rng = new Rng(9);
    const kinds: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const you = makeCharacter('p', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const r = bite(you, zones, CONFIG.dogs, CONFIG.wounds, rng)!;
      kinds[r.zone.kind] = (kinds[r.zone.kind] ?? 0) + 1;
      if (r.lethal) expect(you.deathCause).toMatch(/dog/);
    }
    expect((kinds.arm ?? 0) + (kinds.leg ?? 0)).toBeGreaterThan(300);
    expect(kinds.head ?? 0).toBe(0);
    for (let i = 0; i < 20; i++) {
      const armored = makeCharacter('p', 'player', { x: 0, y: 0 }, 0, 14, 0, armorSet([{ id: 'leg_1' }, { id: 'arm_1' }, { id: 'chest_1' }]));
      const r = bite(armored, zones, CONFIG.dogs, CONFIG.wounds, rng)!;
      expect(r.blocked, r.zone.kind).toBe(true);
    }
  });

  it('bullets hit a dog on its own body', () => {
    const defs = CONFIG.body.dogZones as unknown as ZoneDef[];
    const ids = new Set(defs.map((z) => z.id));
    const rng = new Rng(5);
    let hits = 0;
    for (let i = 0; i < 200; i++) {
      const d = makeCharacter('dog', 'enemy', { x: 100, y: rng.range(-10, 10) }, rng.range(-Math.PI, Math.PI), 14, 0);
      d.zones = { defs };
      const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const b = spawnBullet(shooter, 0, 2000);
      for (let k = 0; k < 10 && b.alive; k++) {
        for (const ev of stepBullet(b, 0.01, [], [d], combatCfg(), rng, () => 'you')) {
          if (ev.type === 'hit' || ev.type === 'blocked') {
            hits++;
            expect(ids.has(ev.zone.id)).toBe(true);
          }
        }
      }
    }
    expect(hits).toBeGreaterThan(50);
  });
});
