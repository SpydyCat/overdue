// The balance harness: simple bots play whole desert extraction runs headless. Raids are played
// in the abstract (which POIs, did you live, what did you find), but everything around them is
// the real thing: the real loot tables, trader, rent, bills, debt, insurance and upgrades.
// No Phaser here.
import { CONFIG } from '../../config';
import { POI_BY_ID, WILD_LOOT, type PoiData } from '../../data/extraction/world';
import { shopStock } from './economy';
import { ammoFor, ammoItem, itemValue, slotsUsed, type Item } from './items';
import { rollContainer } from './loot';
import { Rng, parseSeed } from '../rng';
import {
  backpackCapacity,
  beginRaid,
  buy,
  buyWeapon,
  fitPart,
  buyUpgrade,
  equip,
  fenceOpen,
  finishRaid,
  newXRun,
  payDebt,
  raidParams,
  restDay,
  sleep,
  sell,
  traderLevelOf,
  treat,
  type XConfig,
  type XRun,
} from './run';
import { rentFor } from './economy';

export type Strategy = 'careful' | 'reckless' | 'scavenger' | 'grinder';

export interface BotResult {
  days: number;
  evicted: boolean;
  deaths: number;
  ceilingDay: number | null;
  /** Cash change per rent cycle once rent hit the ceiling (after paying rent). */
  ceilingNet: number[];
}

interface Plan {
  pois: PoiData[];
}

function chestTier(run: XRun): number {
  const c = run.loadout.armor.chest;
  return c ? Number(c.id.split('_')[1]) : 0;
}
function headTier(run: XRun): number {
  const c = run.loadout.armor.head;
  return c ? Number(c.id.split('_')[1]) : 0;
}

/** Death risk for one POI visit. */
export function visitRisk(run: XRun, poi: PoiData, nth: number, cfg: XConfig = CONFIG.extraction, reckless = false): number {
  const h = cfg.harness;
  let r = ((h.risk[poi.id] ?? 0.1) + h.travelRisk) * (reckless ? h.recklessMul : 1);
  r *= Math.max(0.25, 1 - h.armorCut * chestTier(run) - (h.armorCut / 2) * headTier(run));
  if (run.loadout.rifle && itemValue(run.loadout.rifle) > 700) r *= 1 - h.gunCut;
  const w = run.wounds.arm + run.wounds.leg + run.wounds.torso + run.wounds.stomach;
  r *= 1 + h.woundRisk * w;
  if (nth >= 2) r *= 1 + h.greedRisk * (nth - 1);
  return Math.min(0.9, r);
}

/** Which POIs today's map holds (a sample of the unlocked pool, as the generator does). */
function poisToday(run: XRun, rng: Rng, cfg: XConfig): PoiData[] {
  const p = raidParams(run, cfg);
  const pool = p.pool.map((id) => POI_BY_ID[id]).filter((x) => !p.tier1Only || x.tier === 1);
  return rng.shuffle(pool).slice(0, rng.int(cfg.raid.poiCount[0], cfg.raid.poiCount[1]));
}

function plan(run: XRun, s: Strategy, today: PoiData[], cfg: XConfig): Plan {
  const byTier = [...today].sort((a, b) => b.tier - a.tier);
  if (s === 'reckless') return { pois: byTier.slice(0, 3) };
  if (s === 'scavenger') return { pois: today.filter((p) => p.tier === 1).slice(0, 1) };
  if (s === 'grinder') return { pois: today.filter((p) => p.tier <= 2).slice(0, 2) };
  // careful: the best value for the risk, keeping each visit's risk under a limit that grows with kit.
  const value = (p: PoiData) => cfg.harness.lootShare * mid(p);
  const limit = 0.045 + 0.03 * chestTier(run);
  const ok = today.filter((p) => visitRisk(run, p, 0, cfg) <= limit).sort((a, b) => value(b) * (1 - visitRisk(run, b, 0, cfg)) - value(a) * (1 - visitRisk(run, a, 0, cfg)));
  // One POI a day until there is a cushion of two rents, then two.
  const cushion = run.cash >= 2 * rentFor(run.rentCycle, cfg);
  const pick = ok.slice(0, cushion ? 2 : 1);
  return { pois: pick.length ? pick : today.filter((p) => p.tier === 1).slice(0, 1) };
}

const mid = (p: PoiData) => ({ oasis: 100, wells: 375, camp: 200, convoy: 600, radar: 750, marrow: 1000, mine: 1600, airfield: 2500 })[p.id] ?? 300;

/** Spend money in the morning, the way each bot would. */
function shop(run: XRun, s: Strategy, cfg: XConfig): void {
  const rent = rentFor(run.rentCycle, cfg);
  const reserve = s === 'reckless' ? 0 : s === 'careful' ? rent : rent + 150;
  if (s !== 'reckless') {
    // Careful players treat wounds whenever rent is still covered; the others only with money to spare.
    const spare = s === 'careful' ? rent : reserve + 200;
    for (const z of ['stomach', 'torso', 'leg', 'arm'] as const) if (run.wounds[z] > 0 && run.cash - spare > 0) treat(run, z, cfg);
    if (run.debt > 0 && run.cash - reserve > 0) payDebt(run, run.cash - reserve);
  }
  const level = traderLevelOf(run, cfg);
  const stock = shopStock(level, cfg);
  // A rifle first, then armor up to what the trader sells, then a backpack.
  if (!run.loadout.rifle && !run.stash.some((it) => it.kind === 'weapon' && it.id === 'rifle') && run.cash - reserve > 400) buyWeapon(run, 'rifle', cfg);
  // Careful money goes into the rifle once the basics are covered.
  const rifle = run.loadout.rifle;
  if (s === 'careful' && rifle && itemValue(rifle) <= 700 && run.cash - reserve > 1500) {
    const part = stock.find((e) => e.kind === 'part' && e.id === 'r_act_auto');
    if (part && buy(run, part, cfg).ok) fitPart(run, rifle.uid, run.stash[run.stash.length - 1].uid);
  }
  for (const zone of ['chest', 'head'] as const) {
    const have = zone === 'chest' ? chestTier(run) : headTier(run);
    const best = stock
      .filter((e): e is Extract<typeof e, { kind: 'armor' }> => e.kind === 'armor' && e.id.startsWith(`${zone}_`) && Number(e.id.split('_')[1]) > have)
      .filter((e) => run.cash - reserve - e.price > 0)
      .sort((a, b) => b.price - a.price)[0];
    if (best && (s !== 'scavenger' || zone === 'chest') && buy(run, best, cfg).ok) equip(run, run.stash[run.stash.length - 1].uid, cfg);
  }
  if (run.cash - reserve > 700 && s !== 'scavenger') buyUpgrade(run, 'backpack', cfg);
  if (run.cash - reserve > 900 && run.stash.length > 10) buyUpgrade(run, 'stash', cfg);
  // Weapons in the stash go into the kit.
  for (const it of [...run.stash]) if (it.kind === 'weapon' && !run.loadout[it.id === 'rifle' ? 'rifle' : 'pistol']) equip(run, it.uid, cfg);
  // Ammo for the rifle.
  if (run.loadout.rifle?.build) {
    const key = ammoFor(run.loadout.rifle.build);
    if (!run.loadout.pack.some((it) => it.kind === 'ammo' && it.id === key) && run.cash > 60) {
      run.cash -= 50;
      run.loadout.pack.push(ammoItem(run, key, 60));
    }
  }
}

/** Sell everything that is loot (contraband to the fence when it is in town). */
function sellAll(run: XRun, cfg: XConfig): void {
  const fence = fenceOpen(run.runSeed, run.day, cfg);
  for (const it of [...run.stash]) {
    if (it.kind === 'weapon') continue;
    if (fence && sell(run, it.uid, 'fence', cfg).ok) continue;
    sell(run, it.uid, 'trader', cfg);
  }
}

/** One whole run for a bot. */
export function playBot(seed: string, s: Strategy, maxDays: number, cfg: XConfig = CONFIG.extraction, trace?: (line: string) => void): BotResult {
  const run = newXRun(seed, cfg);
  const rng = new Rng(parseSeed(`${seed}|bot`));
  const ceilingNet: number[] = [];
  let cycleStartCash: number | null = null;
  let lastCycle = run.rentCycle;
  while (!run.over && run.day <= maxDays) {
    sellAll(run, cfg);
    shop(run, s, cfg);
    const today = poisToday(run, rng, cfg);
    const p = plan(run, s, today, cfg);
    const start = beginRaid(run, [], cfg);
    if (!start.ok) {
      // Stash over capacity or similar: sell and try once more, else rest.
      sellAll(run, cfg);
      const again = beginRaid(run, [], cfg);
      if (!again.ok) {
        restDay(run, cfg);
        continue;
      }
    }
    const loadout = structuredClone(run.loadout);
    let died = false;
    const wounds = { ...run.wounds };
    const found: Item[] = [];
    p.pois.forEach((poi, nth) => {
      if (died) return;
      if (rng.next() < visitRisk(run, poi, nth, cfg, s === 'reckless')) {
        died = true;
        return;
      }
      if (rng.next() < cfg.harness.woundChance) wounds[rng.pick(['arm', 'leg', 'torso'] as const)] += 1;
      const n = Math.round(poi.containers * cfg.harness.lootShare);
      found.push(...rollContainer(poi.loot, n, rng, run));
      // Crates in the chunks crossed on the way out (and back), from the real wilderness tables.
      const ring = rng.int(1, Math.floor(raidParams(run, cfg).grid / 2));
      for (let k = 1; k <= ring; k++) {
        const crates = Math.round(cfg.harness.wildCrates * cfg.harness.lootShare);
        found.push(...rollContainer(WILD_LOOT[Math.min(WILD_LOOT.length - 1, k)], crates, rng, run));
      }
    });
    // Carry what fits, best value first.
    const room = backpackCapacity(run, cfg) - slotsUsed(loadout.pack);
    const carried: Item[] = [];
    for (const it of found.sort((a, b) => itemValue(b) - itemValue(a))) if (slotsUsed(carried) + slotsUsed([it]) <= room) carried.push(it);
    loadout.pack.push(...carried);
    trace?.(
      `day ${run.day} cash ${Math.round(run.cash)} debt ${run.debt} stash ${run.stash.length} pack ${loadout.pack.length} ` +
        `pois ${p.pois.map((x) => x.id).join('+') || '-'} ${died ? 'DIED' : `found $${carried.reduce((a, it) => a + itemValue(it), 0)}`} ` +
        `chest T${chestTier(run)} rifle ${run.loadout.rifle ? itemValue(run.loadout.rifle) : '-'}`,
    );
    finishRaid(run, { extracted: !died, cause: died ? 'bot' : undefined, loadout, wounds, banked: 0, kills: 0, poisCleared: p.pois.length, seconds: 900 }, cfg);
    if (!died) {
      // The evening: sell the haul, then sleep (rent is taken now if due).
      sellAll(run, cfg);
      sleep(run, cfg);
    }
    if (run.ceilingDay !== null && run.rentCycle !== lastCycle) {
      if (cycleStartCash !== null) ceilingNet.push(run.cash - cycleStartCash);
      cycleStartCash = run.cash;
    }
    lastCycle = run.rentCycle;
  }
  return { days: run.over?.daysSurvived ?? maxDays, evicted: !!run.over, deaths: run.deaths, ceilingDay: run.ceilingDay, ceilingNet };
}

export interface HarnessReport {
  strategy: Strategy;
  runs: number;
  reached30: number; // share of runs still going on day 30
  evictedBy15: number; // share evicted before day 15
  reached60: number;
  medianDays: number;
  avgDeaths: number;
  ceilingNet: number | null; // average cash change per rent cycle after the ceiling
}

export function runHarness(s: Strategy, runs: number, maxDays = 70, cfg: XConfig = CONFIG.extraction): HarnessReport {
  const res = Array.from({ length: runs }, (_, i) => playBot(`H${s}${i}`, s, maxDays, cfg));
  const days = res.map((r) => r.days).sort((a, b) => a - b);
  const nets = res.flatMap((r) => r.ceilingNet);
  return {
    strategy: s,
    runs,
    reached30: res.filter((r) => r.days >= 30).length / runs,
    evictedBy15: res.filter((r) => r.evicted && r.days < 15).length / runs,
    reached60: res.filter((r) => r.days >= 60).length / runs,
    medianDays: days[Math.floor(runs / 2)],
    avgDeaths: res.reduce((s2, r) => s2 + r.deaths, 0) / runs,
    ceilingNet: nets.length ? nets.reduce((a, b) => a + b, 0) / nets.length : null,
  };
}
