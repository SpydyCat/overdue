// Desert extraction: the rules in EXTRACTION.md, milestone by milestone.
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { POIS, POI_BY_ID, POI_VALUE, SITES } from '../src/data/extraction/world';
import { medicalBill, sellQuote, shopStock, traderLevel, traderRate } from '../src/logic/extraction/economy';
import { ammoItem, armorItem, itemValue, loadSpeedMul, lootItem, slotsUsed, weaponItem } from '../src/logic/extraction/items';
import { generateRaidMap, reachMap, ringOf, type RaidMap } from '../src/logic/extraction/raidMap';
import {
  applyDeath,
  backpackCapacity,
  beginRaid,
  migrateXRun,
  buy,
  buyUpgrade,
  canteenCapacity,
  emptyLoadout,
  endXDay,
  equip,
  fenceOpen,
  finishRaid,
  fitPart,
  forecastFor,
  isXRun,
  newXRun,
  raidMapConfig,
  raidParams,
  resolveBill,
  restDay,
  sell,
  stashCapacity,
  traderLevelOf,
  treat,
  unlockedPois,
  type RaidResult,
  type XRun,
} from '../src/logic/extraction/run';
import { starterBuild } from '../src/logic/weapons';

const X = CONFIG.extraction;
const cfgMap = raidMapConfig();
const allPois = POIS.map((p) => p.id);
const map = (seed: string, grid = 7, pool = allPois, tier1Only = false): RaidMap => generateRaidMap({ seed, grid, pool, tier1Only }, cfgMap);
const noWounds = { arm: 0, leg: 0, torso: 0, stomach: 0 };

function survive(run: XRun, found: string[] = []): void {
  const start = beginRaid(run);
  if (!start.ok) throw new Error(start.reason);
  const loadout = start.loadout;
  for (const id of found) loadout.pack.push(lootItem(run, id));
  finishRaid(run, { extracted: true, loadout, wounds: noWounds, banked: 0, kills: 0, poisCleared: 0, seconds: 600 });
}

function die(run: XRun, wounds = noWounds): void {
  const start = beginRaid(run);
  if (!start.ok) throw new Error(start.reason);
  finishRaid(run, { extracted: false, cause: 'test', loadout: start.loadout, wounds, banked: 0, kills: 0, poisCleared: 0, seconds: 300 });
}

// ---------------------------------------------------------------- X1
describe('X1 raid skeleton', () => {
  it('the same seed gives the same map and loot', () => {
    const a = map('SAME');
    const b = map('SAME');
    expect(b.rows).toEqual(a.rows);
    expect(b.containers.map((c) => [c.tile, c.items.map((i) => i.id)])).toEqual(a.containers.map((c) => [c.tile, c.items.map((i) => i.id)]));
    expect(map('OTHER').rows).not.toEqual(a.rows);
  });

  it('every POI and container can be reached from the drop, which is the extraction zone', () => {
    for (let i = 0; i < 25; i++) {
      const m = map(`REACH${i}`, i % 2 ? 7 : 5);
      const W = m.rows[0].length;
      const seen = reachMap(m);
      for (const c of m.containers) expect(seen[c.tile[1] * W + c.tile[0]], `${m.seed} ${c.id}`).toBe(1);
      for (const p of m.pois) expect(ringOf(p.cx, p.cy, m.grid)).toBeGreaterThan(0);
      // The drop is the middle of the extraction zone.
      const [sx, sy] = m.spawn;
      expect(sx).toBeGreaterThanOrEqual(m.zone.x);
      expect(sx).toBeLessThan(m.zone.x + m.zone.w);
      expect(sy).toBeGreaterThanOrEqual(m.zone.y);
      expect(m.rows[sy][sx]).toBe('P');
    }
  });

  it('loot outside POIs is in outposts and sheds, never lying in the sand', () => {
    for (let i = 0; i < 6; i++) {
      const m = map(`OUTPOST${i}`, X.raid.grid);
      expect(m.outposts.length, m.seed).toBeGreaterThan(5);
      for (const c of m.containers.filter((x) => !x.poi)) expect(m.rows[c.tile[1]][c.tile[0]], `${m.seed} ${c.id}`).toBe('.');
      // Every outpost has crates in it.
      for (const o of m.outposts) {
        const inside = (t: [number, number]) => o.inside.some((r) => t[0] >= r.x && t[0] < r.x + r.w && t[1] >= r.y && t[1] < r.y + r.h);
        expect(m.containers.some((c) => inside(c.tile)), `${m.seed} outpost ${o.cx},${o.cy}`).toBe(true);
      }
    }
  });

  it('the full map is bigger than the design minimum and still fully reachable', () => {
    const m = map('BIG', X.raid.grid);
    expect(m.rows.length).toBe(X.raid.grid * X.raid.chunkTiles);
    expect(m.rows.length).toBeGreaterThan(448);
    const W = m.rows[0].length;
    const seen = reachMap(m);
    for (const c of m.containers) expect(seen[c.tile[1] * W + c.tile[0]]).toBe(1);
  });

  it('the first raids use the small map with only tier 1 POIs', () => {
    const run = newXRun('SMALL');
    const p = raidParams(run);
    expect(p.grid).toBe(X.raid.smallGrid);
    expect(p.tier1Only).toBe(true);
    const m = generateRaidMap(p, cfgMap);
    expect(m.rows.length).toBe(X.raid.smallGrid * X.raid.chunkTiles);
    for (const poi of m.pois) expect(POI_BY_ID[poi.id].tier).toBe(1);
    run.raids = X.raid.smallRaids;
    expect(raidParams(run).grid).toBe(X.raid.grid);
  });

  it('a heavy load slows you: 2% per slot past 6', () => {
    expect(loadSpeedMul(6, X.freeSlots, X.slotSpeedPenalty)).toBe(1);
    expect(loadSpeedMul(8, X.freeSlots, X.slotSpeedPenalty)).toBeCloseTo(0.96);
    expect(loadSpeedMul(16, X.freeSlots, X.slotSpeedPenalty)).toBeCloseTo(0.8);
    const src = { nextUid: 0 };
    expect(slotsUsed([lootItem(src, 'crate_guns'), lootItem(src, 'scrap')])).toBe(5);
  });

  it('extracting adds the loot to the stash and shows its value', () => {
    const run = newXRun('LOOT');
    survive(run, ['gold', 'scrap']);
    expect(run.lastRaid?.extracted).toBe(true);
    expect(run.lastRaid?.lootValue).toBe(1225);
    expect(run.stash.map((i) => i.id).sort()).toEqual(['gold', 'scrap']);
  });
});

// ---------------------------------------------------------------- X2
describe('X2 hub and economy', () => {
  it('there is no rent: days pass free of charge and the run never ends, however broke you are', () => {
    const run = newXRun('NORENT');
    run.cash = 0;
    for (let d = 1; d <= 60; d++) restDay(run);
    expect(run.day).toBe(61);
    expect(run.cash).toBe(0);
    expect('over' in run).toBe(false);
  });

  it('a clinic debt does not grow, and half of each sale goes to it until it is paid', () => {
    const run = newXRun('DEBT');
    run.cash = 0;
    run.debt = 300;
    for (let d = 1; d <= 9; d++) restDay(run);
    expect(run.debt).toBe(300);
    run.stash.push(lootItem(run, 'gold')); // sells for 840
    sell(run, run.stash[0].uid, 'trader');
    expect(run.debt).toBe(0);
    expect(run.cash).toBe(840 - 300);
    run.debt = 1000;
    run.stash.push(lootItem(run, 'gold'));
    sell(run, run.stash[0].uid, 'trader');
    expect(run.debt).toBe(1000 - 420);
  });

  it('the trader pays 70% (+2 points a level); the fence takes contraband at 100%', () => {
    const src = { nextUid: 0 };
    const gold = lootItem(src, 'gold');
    const crate = lootItem(src, 'crate_meds');
    const ctx = { level: 1, morality: 0 };
    expect(sellQuote(gold, 'trader', ctx, X)).toBe(840);
    expect(sellQuote(gold, 'trader', { ...ctx, level: 5 }, X)).toBe(Math.round(1200 * 0.78));
    expect(sellQuote(crate, 'fence', ctx, X)).toBe(1800);
    expect(sellQuote(gold, 'fence', ctx, X)).toBe(0);
    expect(traderRate({ ...ctx, morality: 80 }, X)).toBeCloseTo(0.75);
  });

  it('the fence comes every second or third day', () => {
    const days = Array.from({ length: 30 }, (_, i) => i + 1).filter((d) => fenceOpen('FENCE', d));
    for (let i = 1; i < days.length; i++) expect([2, 3]).toContain(days[i] - days[i - 1]);
    expect(days[0]).toBeLessThanOrEqual(3);
  });

  it('selling counts toward trader levels; buying fills the stash', () => {
    const run = newXRun('TRADE');
    run.stash.push(lootItem(run, 'crate_guns'));
    expect(sell(run, run.stash[0].uid, 'trader').ok).toBe(true);
    expect(run.soldTotal).toBe(1680);
    expect(traderLevel(3000, X)).toBe(2);
    const entry = shopStock(1, X).find((e) => e.kind === 'loot' && e.id === 'bandage')!;
    const cash = run.cash;
    expect(buy(run, entry).ok).toBe(true);
    expect(run.cash).toBe(cash - entry.price);
    expect(run.stash[run.stash.length - 1]?.id).toBe('bandage');
  });

  it('a save survives JSON and is recognised', () => {
    const run = newXRun('SAVE');
    survive(run, ['gold']);
    const copy = JSON.parse(JSON.stringify(run));
    expect(isXRun(copy)).toBe(true);
    expect(copy).toEqual(run);
  });
});

// ---------------------------------------------------------------- X3
describe('X3 death and the clinic', () => {
  it('the four bill examples: $250, $550, $825 and $1,050', () => {
    expect(medicalBill(0, 0, X)).toBe(250);
    expect(medicalBill(2, 1500, X)).toBe(550);
    expect(medicalBill(1, 5000, X)).toBe(825);
    expect(medicalBill(4, 9000, X)).toBe(1050);
    expect(medicalBill(4, 1e6, X, -80)).toBeLessThanOrEqual(X.billMax);
  });

  it('a shortfall becomes debt; under $100 the bill is waived and you limp instead', () => {
    expect(resolveBill({ cash: 300, debt: 0, morality: 0 }, 2, 1500, X)).toMatchObject({ bill: 550, paid: 300, toDebt: 250, cash: 0, debt: 250, charity: false });
    expect(resolveBill({ cash: 99, debt: 0, morality: 0 }, 4, 9000, X)).toMatchObject({ bill: 0, charity: true, cash: 99 });
    const run = newXRun('CHARITY');
    run.cash = 50;
    die(run);
    expect(run.lastBill?.charity).toBe(true);
    expect(run.wounds.arm + run.wounds.leg).toBe(1);
    restDay(run);
    expect(run.wounds.arm + run.wounds.leg).toBe(0); // gone after 2 days
  });

  it('death loses the kit and loot, never ends the run, and leaves the stash alone', () => {
    const run = newXRun('DEATH');
    run.cash = 2000;
    run.stash.push(lootItem(run, 'gold'));
    run.loadout.armor.chest = armorItem(run, 'chest_2');
    run.loadout.primary = weaponItem(run, starterBuild('primary'));
    die(run);
    expect(run.deaths).toBe(1);
    expect(run.loadout).toEqual(emptyLoadout());
    expect(run.stash.map((i) => i.id)).toEqual(['gold']);
    expect(run.lastBill!.lostValue).toBeGreaterThan(0);
    expect(run.day).toBe(2);
  });

  it('the loaner kit is free and never billed', () => {
    const run = newXRun('LOANER');
    const start = beginRaid(run);
    expect(start.ok && start.loadout.secondary?.loaner).toBe(true);
    run.raidedToday = false;
    run.raidActive = false;
    die(run);
    expect(run.lastBill!.lostValue).toBe(0);
    expect(run.lastBill!.bill).toBe(X.billBase);
  });
});

// ---------------------------------------------------------------- X4
describe('X4 wounds and treatment', () => {
  it('wounds carry to the next raid after extracting, and the clinic prices them per point', () => {
    const run = newXRun('WOUNDS');
    const start = beginRaid(run);
    if (!start.ok) throw new Error();
    finishRaid(run, { extracted: true, loadout: start.loadout, wounds: { arm: 2, leg: 1, torso: 0, stomach: 1 }, banked: 0, kills: 0, poisCleared: 0, seconds: 1 });
    expect(run.wounds).toEqual({ arm: 2, leg: 1, torso: 0, stomach: 1 });
    const cash = run.cash;
    expect(treat(run, 'arm').ok).toBe(true);
    expect(run.cash).toBe(cash - 2 * X.woundPrices.arm);
    expect(treat(run, 'stomach').ok).toBe(true);
    expect(run.cash).toBe(cash - 2 * X.woundPrices.arm - X.woundPrices.stomach);
  });

  it('dying wounded raises the bill', () => {
    const a = newXRun('WB1');
    const b = newXRun('WB1');
    a.cash = b.cash = 2000;
    die(a);
    die(b, { arm: 1, leg: 2, torso: 1, stomach: 0 });
    expect(b.lastBill!.bill - a.lastBill!.bill).toBe(3 * X.billPerWoundedZone);
  });
});

// ---------------------------------------------------------------- X7 (logic)
describe('X7 POIs, sites and unlocks', () => {
  it('POIs unlock by trader level', () => {
    expect(unlockedPois(1).sort()).toEqual(['camp', 'convoy', 'oasis', 'wells']);
    expect(unlockedPois(2)).toContain('marrow');
    expect(unlockedPois(3)).toEqual(expect.arrayContaining(['mine', 'radar']));
    expect(unlockedPois(3)).not.toContain('airfield');
    expect(unlockedPois(4)).toContain('airfield');
  });

  it('no raid has two of the same POI, POIs keep an empty chunk apart, and ring 1 holds at most one tier 3+', () => {
    for (let i = 0; i < 30; i++) {
      const m = map(`POI${i}`);
      const ids = m.pois.map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(m.pois.length).toBeGreaterThanOrEqual(X.raid.poiCount[0] - 1);
      expect(m.pois.filter((p) => p.ring === 1 && POI_BY_ID[p.id].tier >= 3).length).toBeLessThanOrEqual(1);
      for (const a of m.pois)
        for (const b of m.pois) {
          if (a === b) continue;
          const gapX = Math.max(a.cx - (b.cx + b.size - 1), b.cx - (a.cx + a.size - 1));
          const gapY = Math.max(a.cy - (b.cy + b.size - 1), b.cy - (a.cy + a.size - 1));
          expect(Math.max(gapX, gapY), `${m.seed} ${a.id} ${b.id}`).toBeGreaterThanOrEqual(2);
        }
    }
  });

  it('all five extraction sites come up and generate valid layouts', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60 && seen.size < SITES.length; i++) seen.add(map(`SITE${i}`, 5).site.id);
    expect([...seen].sort()).toEqual(SITES.map((s) => s.id).sort());
  });

  it('POI loot is in the design ranges on average', () => {
    const values: Record<string, number[]> = {};
    for (let i = 0; i < 40; i++) {
      const m = map(`VAL${i}`);
      for (const p of m.pois) {
        const v = m.containers.filter((c) => c.poi === p.id && c.kind !== 'locked').reduce((s, c) => s + c.items.reduce((a, it) => a + itemValue(it), 0), 0);
        (values[p.id] ??= []).push(v);
      }
    }
    for (const [id, v] of Object.entries(values)) {
      const avg = v.reduce((s, x) => s + x, 0) / v.length;
      const [lo, hi] = POI_VALUE[id];
      expect(avg, id).toBeGreaterThanOrEqual(lo);
      expect(avg, id).toBeLessThanOrEqual(hi * 1.1);
    }
  });

  it('bosses sit in their POIs with an escort, and every boss POI has a locked cache', () => {
    const m = map('BOSS', 7, allPois);
    for (const p of m.pois.filter((x) => POI_BY_ID[x.id].boss)) {
      expect(m.squads.some((s) => s.poi === p.id && s.members.some((mm) => mm.boss === POI_BY_ID[p.id].boss))).toBe(true);
      expect(m.containers.some((c) => c.poi === p.id && c.kind === 'locked')).toBe(true);
    }
  });
});

// ---------------------------------------------------------------- X5 (forecast)
describe('X5 forecast', () => {
  it('storms come at minute 10 to 14 when they come, from the seed', () => {
    let storms = 0;
    for (let d = 1; d <= 200; d++) {
      const f = forecastFor('STORM', d);
      expect(forecastFor('STORM', d)).toEqual(f);
      if (f.stormAt !== null) {
        storms++;
        expect(f.stormAt).toBeGreaterThanOrEqual(600);
        expect(f.stormAt).toBeLessThanOrEqual(840);
      }
    }
    expect(storms).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- X8
describe('X8 progression', () => {
  it('upgrades cost and apply as listed', () => {
    const run = newXRun('UPG');
    run.cash = 10000;
    expect(stashCapacity(run)).toBe(12);
    for (const price of [300, 600, 1200]) {
      const cash = run.cash;
      expect(buyUpgrade(run, 'stash').ok).toBe(true);
      expect(cash - run.cash).toBe(price);
    }
    expect(stashCapacity(run)).toBe(36);
    expect(buyUpgrade(run, 'stash').ok).toBe(false);
    for (const _ of [1, 2, 3]) buyUpgrade(run, 'backpack');
    expect(backpackCapacity(run)).toBe(16);
    buyUpgrade(run, 'canteen');
    buyUpgrade(run, 'canteen');
    expect(canteenCapacity(run)).toBe(5);
  });

  it('insurance opens at trader level 3, covers at most 2 items, and lost insured items come back next day', () => {
    const run = newXRun('INS');
    run.cash = 10000;
    const rifle = weaponItem(run, starterBuild('primary'));
    const vest = armorItem(run, 'chest_2');
    const helmet = armorItem(run, 'head_2');
    run.loadout.primary = rifle;
    run.loadout.armor.chest = vest;
    run.loadout.armor.head = helmet;
    expect(beginRaid(run, [rifle.uid]).ok).toBe(false); // level 1
    run.soldTotal = X.traderLevels[2];
    expect(traderLevelOf(run)).toBe(3);
    expect(beginRaid(run, [rifle.uid, vest.uid, helmet.uid]).ok).toBe(false); // too many
    const cash = run.cash;
    const start = beginRaid(run, [rifle.uid, vest.uid]);
    expect(start.ok).toBe(true);
    expect(cash - run.cash).toBe(Math.round((itemValue(rifle) + itemValue(vest)) * 0.25));
    const r: RaidResult = { extracted: false, cause: 'x', loadout: start.ok ? start.loadout : emptyLoadout(), wounds: noWounds, banked: 0, kills: 0, poisCleared: 0, seconds: 1 };
    finishRaid(run, r);
    // Next day (finishRaid ended the day): the insured rifle and vest are back, the helmet is gone.
    expect(run.stash.map((i) => i.uid).sort()).toEqual([rifle.uid, vest.uid].sort());
    expect(run.lastBill!.lost.length).toBe(1);
  });

  it('the gunsmith fits a part from the stash and gives the old part back', () => {
    const run = newXRun('SMITH');
    const rifle = weaponItem(run, starterBuild('primary'));
    run.stash.push(rifle);
    run.stash.push({ uid: 'p1', kind: 'part', id: 'op_holo' });
    expect(fitPart(run, rifle.uid, 'p1').ok).toBe(true);
    expect(rifle.build!.parts.optic).toBe('op_holo');
    run.stash.push({ uid: 'p2', kind: 'part', id: 'op_dot' });
    expect(fitPart(run, rifle.uid, 'p2').ok).toBe(true);
    expect(run.stash.some((i) => i.kind === 'part' && i.id === 'op_holo')).toBe(true);
  });

  it('any part fits any gun: a 12 gauge kit turns the sidearm into a sawn-off', () => {
    const run = newXRun('SMITH2');
    const gun = weaponItem(run, starterBuild('secondary'));
    run.stash.push(gun, { uid: 'p1', kind: 'part', id: 'ch_12ga' });
    expect(fitPart(run, gun.uid, 'p1').ok).toBe(true);
    expect(gun.build!.ammo).toBe('buck');
  });

  it('old saves: the rifle and pistol slots become primary and secondary, with today\'s parts', () => {
    const run = newXRun('OLD');
    const old = { weapon: 'pistol', parts: { action: 'p_act_auto', chambering: 'p_ch_9mm', barrel: 'p_bar_std', grip: 'p_grip_std', magazine: 'p_mag_15', muzzle: 'p_mz_none', sight: 'p_sg_iron', rail: 'p_rail_none', brace: 'p_br_none' }, barrelIn: 4.5, layout: 'conventional', ammo: 'fmj', cosmetics: {} };
    const loadout = run.loadout as unknown as Record<string, unknown>;
    delete loadout.primary;
    delete loadout.secondary;
    loadout.rifle = null;
    loadout.pistol = { uid: 'g1', kind: 'weapon', id: 'pistol', build: old };
    run.stash.push({ uid: 'p1', kind: 'part', id: 'r_op_holo' });
    migrateXRun(run);
    expect(run.loadout.primary).toBeNull();
    expect(run.loadout.secondary?.build?.parts.action).toBe('act_rapid');
    expect(run.stash[0].id).toBe('op_holo');
    expect('pistol' in run.loadout).toBe(false);
  });

  it('kit moves between the stash and the loadout', () => {
    const run = newXRun('KIT');
    const ammo = ammoItem(run, '556:fmj', 60);
    run.stash.push(ammo);
    expect(equip(run, ammo.uid).ok).toBe(true);
    expect(run.loadout.pack).toContain(ammo);
    void endXDay;
    void applyDeath;
  });
});
