// Desert extraction: factions and reinforcements (X6), heat and storms (X5), the balance
// harness (X9) and the co-op rules (X10).
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { ENEMY_WEAPONS } from '../src/data/enemyLoadouts';
import { BOSSES, FACTIONS_X } from '../src/data/extraction/world';
import { makeAlert, makeGuard, updateGuard, hearNoise, type AiWorld } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { ItemLedger, dropBag, pickUpBag, recoverBag, squadRent, stepBag, stepDowned } from '../src/logic/extraction/coop';
import { factionArmor, factionType, newWaves, stepWaves } from '../src/logic/extraction/enemies';
import { drink, heatEffects, heatRate, raidCloses, stepHeat, stormPhase } from '../src/logic/extraction/hazards';
import { runHarness } from '../src/logic/extraction/harness';
import { lootItem, presetBuild } from '../src/logic/extraction/items';
import { bossDrop } from '../src/logic/extraction/raidMap';
import { shakeMorale } from '../src/logic/morale';
import { Rng } from '../src/logic/rng';
import { buildProblems } from '../src/logic/weapons';

const X = CONFIG.extraction;

// ---------------------------------------------------------------- X5
describe('X5 heat and storms', () => {
  const base = { moving: 'walk' as const, shade: false, timeMul: 1, weatherMul: 1, scorchingMidday: false, armorTier: 0 };

  it('heat gain per armor tier matches the table', () => {
    const rates = [0, 1, 2, 3, 4].map((t) => heatRate({ ...base, armorTier: t }, X.heat) / X.heat.walk);
    expect(rates).toEqual([1, 1.15, 1.4, 1.8, 2.3]);
  });

  it('walking, sprinting, scorching midday and shade', () => {
    expect(heatRate(base, X.heat)).toBe(0.5);
    expect(heatRate({ ...base, moving: 'sprint' }, X.heat)).toBe(1.0);
    expect(heatRate({ ...base, moving: 'sprint', scorchingMidday: true }, X.heat)).toBe(2.0);
    expect(heatRate({ ...base, shade: true, armorTier: 4 }, X.heat)).toBe(-2);
    expect(heatRate({ ...base, noHeat: true }, X.heat)).toBe(-2);
    expect(heatRate({ ...base, timeMul: X.time.night.heat }, X.heat)).toBeCloseTo(0.15);
  });

  it('the meter: tired at 50, sway at 75, heatstroke at 100 until cooled; a sip takes 25', () => {
    let s = { heat: 0, stroke: false };
    s = stepHeat(s, 1, 50, X.heat);
    expect(heatEffects(s, X.heat).sprintShare).toBe(X.heat.tiredSprintMul);
    s = stepHeat(s, 1, 25, X.heat);
    expect(heatEffects(s, X.heat).swayMul).toBe(1.3);
    s = stepHeat(s, 1, 30, X.heat);
    expect(s).toEqual({ heat: 100, stroke: true });
    expect(heatEffects(s, X.heat).speedMul).toBe(0.7);
    s = drink(s, X.heat);
    expect(s.heat).toBe(75);
    expect(s.stroke).toBe(false);
  });

  it('a storm warns 60 s ahead and the pickup closes 3 minutes after it hits', () => {
    expect(stormPhase(500, 600, X.storm)).toBe('none');
    expect(stormPhase(545, 600, X.storm)).toBe('warning');
    expect(stormPhase(600, 600, X.storm)).toBe('storm');
    expect(raidCloses(20, 600, X.storm)).toBe(780);
    expect(raidCloses(20, null, X.storm)).toBe(1200);
    expect(X.storm.noiseMul).toBe(0.5);
    expect(X.storm.sightMul).toBe(0.5);
  });
});

// ---------------------------------------------------------------- X6
describe('X6 factions and enemy behavior', () => {
  const base = ENEMY_TYPES.guard;

  it('every faction and boss weapon is a valid build', () => {
    const ids = new Set([...Object.values(FACTIONS_X).flatMap((f) => f.weapons.map(([id]) => id)), ...Object.values(BOSSES).flatMap((b) => [b.weapon, b.drops.weapon].filter(Boolean) as string[])]);
    for (const id of ids) {
      expect(ENEMY_WEAPONS[id], id).toBeDefined();
      expect(buildProblems(presetBuild(id)), id).toEqual([]);
    }
  });

  it('each faction matches its row: armor range, how it fights, how it breaks', () => {
    const rng = new Rng(3);
    const tiers = (id: keyof typeof FACTIONS_X) => {
      const all = Array.from({ length: 200 }, () => factionArmor(FACTIONS_X[id], rng)).flat();
      return all.filter((a) => a.startsWith('chest_')).map((a) => Number(a.split('_')[1]));
    };
    expect(Math.max(0, ...tiers('scavengers'))).toBeLessThanOrEqual(1);
    expect(Math.min(...tiers('syndicate'))).toBeGreaterThanOrEqual(2);
    expect(Math.min(...tiers('warlord'))).toBeGreaterThanOrEqual(3);
    expect(Math.max(...tiers('warlord'))).toBe(4);
    const raiders = factionType(base, FACTIONS_X.raiders);
    expect(raiders.tactics?.shareIntel).toBe(true); // radios
    const marrow = factionType(base, FACTIONS_X.marrow);
    expect(marrow.tactics?.cover).toBe(1); // hold rooms
    expect(marrow.nerve?.surrenderMul).toBeLessThan(0.5); // rarely surrender
    expect(factionType(base, FACTIONS_X.syndicate).flashbangs).toBe(true);
    expect(factionType(base, FACTIONS_X.scavengers).tactics?.cover).toBe(0); // take cover poorly
    expect(factionType(base, FACTIONS_X.warlord).tactics?.squad).toBe(true); // disciplined squads
  });

  it('Marrow gangs rarely surrender: they run instead', () => {
    let surrender = 0;
    for (let i = 0; i < 300; i++) {
      const g = makeGuard(makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, 14, 0), 'g', factionType(base, FACTIONS_X.marrow), 0.2, []);
      const world = { exitPoint: () => ({ x: 500, y: 0 }) } as unknown as AiWorld;
      if (shakeMorale(g, 100, 80, CONFIG.morale, new Rng(i), world) === 'surrender') surrender++;
    }
    expect(surrender / 300).toBeLessThan(0.3);
  });

  it('smugglers leave you alone until someone starts a fight', () => {
    const g = makeGuard(makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, 14, 0), 'g', factionType(base, FACTIONS_X.smugglers), 0.2, []);
    const world: AiWorld = { los: () => true, clearShot: () => true, findPath: (_a, b) => [b], randomFloorNear: (c) => c, exitPoint: () => null, rng: new Rng(1) };
    for (let i = 0; i < 120; i++) updateGuard(g, { pos: { x: 60, y: 0 }, alive: true }, world, CONFIG.ai, 1 / 60);
    expect(g.state).not.toBe('alert');
    expect(hearNoise(g, { pos: { x: 30, y: 0 }, radius: 500, source: 'player' }, CONFIG.ai)).toBe(false);
    makeAlert(g, { x: 60, y: 0 }, true); // shot at
    expect(g.state).toBe('alert');
  });

  it('an alarm sends a wave; a second alarm sends a larger one; loud shots call one too', () => {
    const w = X.reinforcements;
    const s = newWaves();
    expect(stepWaves(s, false, 0, 0, w)).toBe(0);
    const first = stepWaves(s, true, 0, 1, w);
    expect(first).toBe(w.waves[0]);
    expect(stepWaves(s, true, 0, 2, w)).toBe(0); // the same alarm
    stepWaves(s, false, 0, 30, w);
    const second = stepWaves(s, true, 0, 30 + w.cooldown, w);
    expect(second).toBeGreaterThan(first);
    const loud = newWaves();
    expect(stepWaves(loud, false, w.loudShots, 5, w)).toBe(w.waves[0]);
  });

  it('every boss drops its guaranteed item', () => {
    for (const b of Object.values(BOSSES)) {
      const drop = bossDrop(b.id, { nextUid: 0 });
      expect(drop.length, b.id).toBeGreaterThan(0);
      expect(drop.some((it) => it.kind === 'loot' && it.id === 'key'), b.id).toBe(true);
    }
  });
});

// ---------------------------------------------------------------- X9
describe('X9 balance harness', () => {
  it('a careful bot reaches day 30 in at least half its runs; a reckless one is evicted before day 15', () => {
    const careful = runHarness('careful', 200, 60);
    const reckless = runHarness('reckless', 200, 30);
    expect(careful.reached30).toBeGreaterThanOrEqual(0.5);
    expect(reckless.evictedBy15).toBeGreaterThanOrEqual(0.8);
    expect(careful.reached60).toBeLessThanOrEqual(0.9);
  }, 60000);
});

// ---------------------------------------------------------------- X10
describe('X10 co-op rules', () => {
  it('rent scales 1.5 / 2.0 / 2.5 for 2 / 3 / 4 players, after the ceiling', () => {
    expect([1, 2, 3, 4].map((n) => squadRent(0, n, X, X.coop))).toEqual([400, 600, 800, 1000]);
    expect(squadRent(30, 4, X, X.coop)).toBe(5000);
  });

  it('no item can be duplicated: moves are checked against who holds it', () => {
    const ledger = new ItemLedger();
    const src = { nextUid: 0 };
    const gold = lootItem(src, 'gold');
    ledger.add('alice', gold);
    expect(() => ledger.add('bob', gold)).toThrow();
    expect(ledger.move(gold.uid, 'bob', 'bob')).toBe(false); // bob does not have it
    expect(ledger.move(gold.uid, 'alice', 'bob')).toBe(true);
    expect(ledger.move(gold.uid, 'alice', 'carol')).toBe(false); // alice no longer has it
    expect(ledger.held('bob')).toEqual([gold]);
    expect(ledger.size).toBe(1);
  });

  it('a rescued gear bag returns its items to the shared stash; an abandoned one is gone', () => {
    const src = { nextUid: 0 };
    const ledger = new ItemLedger();
    ledger.add('alice', lootItem(src, 'gold'));
    ledger.add('alice', lootItem(src, 'scrap'));
    const bag = dropBag(ledger, 'alice', 0, X.coop);
    expect(ledger.held('alice')).toEqual([]);
    expect(pickUpBag(ledger, bag, 'bob', 16)).toBe(true);
    stepBag(ledger, bag, 200); // carried: no timer
    const back = recoverBag(ledger, bag, 'stash');
    expect(back.map((i) => i.id).sort()).toEqual(['gold', 'scrap']);
    expect(ledger.held('stash')).toHaveLength(2);

    const ledger2 = new ItemLedger();
    ledger2.add('carl', lootItem(src, 'gold'));
    const lost = dropBag(ledger2, 'carl', 0, X.coop);
    stepBag(ledger2, lost, X.coop.bagSeconds + 1);
    expect(ledger2.size).toBe(0);
    expect(pickUpBag(ledger2, lost, 'bob', 16)).toBe(false);
  });

  it('a downed player bleeds out in 20 s unless revived', () => {
    const d = { player: 'a', left: X.coop.downedSeconds, revive: 0 };
    expect(stepDowned(d, 10, false, 3)).toBe('down');
    expect(stepDowned(d, 2, true, 3)).toBe('down');
    expect(stepDowned(d, 1.5, true, 3)).toBe('revived');
    const e = { player: 'b', left: X.coop.downedSeconds, revive: 0 };
    expect(stepDowned(e, 21, false, 3)).toBe('dead');
  });
});
