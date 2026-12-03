// A desert extraction run: the day loop, the stash and the kit you take in, the trader,
// death and the clinic. Pure functions over a plain state object, so the run can be tested and
// simulated without the canvas. No Phaser here.
import { CONFIG, type ZoneKind } from '../../config';
import { ARMOR_BY_ID } from '../../data/armor';
import { LOOT_BY_ID } from '../../data/extraction/loot';
import { POIS, TIMES, WEATHER, type TimeOfDay, type WeatherData } from '../../data/extraction/world';
import { PART } from '../../data/weaponParts';
import { applyShift, scaleShift, type Conduct } from '../morale';
import { Rng, parseSeed } from '../rng';
import { WEAPON_SLOTS, baseBuild, migrateBuild, migratePartId, starterBuild, tryInstall, type WeaponSlot } from '../weapons';
import {
  insuranceAvailable,
  insurancePremium,
  medicalBill,
  nextUpgrade,
  sellQuote,
  shopStock,
  traderLevel,
  upgradedTo,
  woundedZoneCount,
  type ShopEntry,
  type TradeContext,
} from './economy';
import { ammoFor, ammoItem, armorItem, itemName, itemSlots, itemValue, lootItem, newUid, partItem, slotsUsed, weaponItem, type Item } from './items';
import type { RaidMapConfig, RaidMapParams } from './raidMap';

export type XConfig = typeof CONFIG.extraction;
const X = (): XConfig => CONFIG.extraction;

export type ArmorZone = Exclude<ZoneKind, 'stomach'>;

/** What you take into a raid. Everything here is lost if you die. */
export interface Loadout {
  primary: Item | null; // the two guns you carry: any build in either
  secondary: Item | null;
  armor: Partial<Record<ArmorZone, Item>>;
  pack: Item[]; // ammo, medical, canteen, and whatever you find
}

export interface XWounds {
  arm: number;
  leg: number;
  torso: number;
  stomach: number;
}

export interface Bill {
  day: number;
  cause: string;
  woundedZones: number;
  lost: { name: string; value: number }[];
  lostValue: number;
  bill: number;
  paid: number;
  toDebt: number;
  charity: boolean;
  cashAfter: number;
}

export interface RaidSummary {
  day: number;
  extracted: boolean;
  lootValue: number;
  poisCleared: number;
  kills: number;
  morality: number;
  seconds: number;
  banked: number;
}

export interface XRun {
  version: 1;
  kind: 'extraction';
  runSeed: string;
  day: number;
  cash: number;
  debt: number;
  stash: Item[];
  loadout: Loadout;
  nextUid: number;
  soldTotal: number;
  upgrades: { stash: number; backpack: number; canteen: number };
  raids: number; // raids started
  raidedToday: boolean;
  raidActive: boolean; // set while a raid is being played (a reload mid-raid counts as dying)
  deaths: number;
  morality: number;
  wounds: XWounds;
  lingering: { zone: 'arm' | 'leg'; points: number; days: number }[];
  insured: string[]; // item uids insured for the raid in progress
  returning: Item[]; // insured items lost: back in the stash tomorrow
  rumors: string[]; // bought for today's raid
  lastBill: Bill | null;
  lastRaid: RaidSummary | null;
  log: string[];
  best?: { lootValue: number };
}

export const emptyLoadout = (): Loadout => ({ primary: null, secondary: null, armor: {}, pack: [] });

// ---------------------------------------------------------------- setup

export function newXRun(runSeed: string, cfg: XConfig = X()): XRun {
  return {
    version: 1,
    kind: 'extraction',
    runSeed,
    day: 1,
    cash: cfg.startingCash,
    debt: 0,
    stash: [],
    loadout: emptyLoadout(),
    nextUid: 0,
    soldTotal: 0,
    upgrades: { stash: 0, backpack: 0, canteen: 0 },
    raids: 0,
    raidedToday: false,
    raidActive: false,
    deaths: 0,
    morality: 0,
    wounds: { arm: 0, leg: 0, torso: 0, stomach: 0 },
    lingering: [],
    insured: [],
    returning: [],
    rumors: [],
    lastBill: null,
    lastRaid: null,
    log: ['Day 1 in Redwell. No landlord out here: raid, sell, gear up. Dying costs your kit and a clinic bill, never the run.'],
  };
}

export function isXRun(x: unknown): x is XRun {
  const r = x as XRun;
  return !!r && r.version === 1 && r.kind === 'extraction' && typeof r.day === 'number' && Array.isArray(r.stash) && !!r.loadout;
}

/**
 * A saved run from before the rifle and pistol became one gun: the rifle and pistol slots become
 * primary and secondary, and every weapon's build is brought up to date. Mutates and returns it.
 */
export function migrateXRun(run: XRun): XRun {
  const l = run.loadout as Partial<Loadout> & { rifle?: Item | null; pistol?: Item | null } & Pick<Loadout, 'armor' | 'pack'>;
  if (l.primary === undefined) {
    l.primary = l.rifle ?? null;
    l.secondary = l.pistol ?? null;
    delete l.rifle;
    delete l.pistol;
  }
  const fix = (it: Item | null | undefined) => {
    if (it?.kind === 'weapon') it.build = migrateBuild(it.build, it.id === 'pistol' ? 'secondary' : 'primary');
    if (it?.kind === 'part') it.id = migratePartId(it.id) ?? it.id;
  };
  for (const it of [l.primary, l.secondary, ...l.pack, ...run.stash, ...run.returning]) fix(it);
  return run;
}

function log(run: XRun, line: string): void {
  run.log.push(line);
  if (run.log.length > 12) run.log.splice(0, run.log.length - 12);
}

// ---------------------------------------------------------------- capacities

export const traderLevelOf = (run: XRun, cfg: XConfig = X()) => traderLevel(run.soldTotal, cfg);
export const stashCapacity = (run: XRun, cfg: XConfig = X()) => upgradedTo(cfg.stashSlots, cfg.stashUpgrades, run.upgrades.stash);
export const backpackCapacity = (run: XRun, cfg: XConfig = X()) => upgradedTo(cfg.backpackSlots, cfg.backpackUpgrades, run.upgrades.backpack);
export const canteenCapacity = (run: XRun, cfg: XConfig = X()) => upgradedTo(cfg.canteenSips, cfg.canteenUpgrades, run.upgrades.canteen);
/** The stash counts one slot per item: it is shelving, not a backpack. */
export const stashUsed = (run: XRun) => run.stash.length;

export function tradeContext(run: XRun, cfg: XConfig = X()): TradeContext {
  return { level: traderLevelOf(run, cfg), morality: run.morality };
}

/** POI ids the player has unlocked at their trader level. */
export function unlockedPois(level: number): string[] {
  return POIS.filter((p) => p.unlock <= level).map((p) => p.id);
}

// ---------------------------------------------------------------- the forecast

export interface Forecast {
  weather: WeatherData;
  time: TimeOfDay;
  stormRisk: number;
  /** Seconds after the drop the storm hits, or null. Hidden unless the storm rumor is bought. */
  stormAt: number | null;
}

export function forecastFor(runSeed: string, day: number, cfg: XConfig = X()): Forecast {
  const rng = new Rng(parseSeed(`${runSeed}|forecast-${day}`));
  const weather = rng.weighted(WEATHER, (w) => w.weight);
  const time = rng.weighted(TIMES, (t) => t.weight).id;
  const hits = rng.next() < weather.stormRisk;
  const stormAt = hits ? Math.round(rng.range(cfg.storm.fromMinute, cfg.storm.toMinute) * 60) : null;
  return { weather, time, stormRisk: weather.stormRisk, stormAt };
}

/** The fence comes every second or third day. */
export function fenceOpen(runSeed: string, day: number, cfg: XConfig = X()): boolean {
  const rng = new Rng(parseSeed(`${runSeed}|fence`));
  let d = rng.int(cfg.fenceGap[0], cfg.fenceGap[1]);
  while (d < day) d += rng.int(cfg.fenceGap[0], cfg.fenceGap[1]);
  return d === day;
}

export function raidMapConfig(cfg: XConfig = X()): RaidMapConfig {
  return { ...cfg.raid, rings: cfg.rings, patrolSize: cfg.patrolSize, outposts: cfg.outposts, enemiesPerPlayer: cfg.coop.enemiesPerPlayer, lootPerPlayer: cfg.coop.lootPerPlayer };
}

/** The map for today's raid: the first raids are small, with only tier 1 POIs. */
export function raidParams(run: XRun, cfg: XConfig = X(), players = 1): RaidMapParams {
  const small = run.raids < cfg.raid.smallRaids;
  return {
    seed: `${run.runSeed}|raid-${run.day}`,
    grid: small ? cfg.raid.smallGrid : cfg.raid.grid,
    pool: unlockedPois(traderLevelOf(run, cfg)),
    tier1Only: small,
    players,
  };
}

// ---------------------------------------------------------------- the kit

/** Every item you own outside the stash. */
export function loadoutItems(l: Loadout): Item[] {
  return [l.primary, l.secondary, ...Object.values(l.armor), ...l.pack].filter((x): x is Item => !!x);
}

export type Slot = WeaponSlot | 'armor' | 'pack';

/** Move an item from the stash into the kit. */
export function equip(run: XRun, uid: string, cfg: XConfig = X()): { ok: true } | { ok: false; reason: string } {
  const i = run.stash.findIndex((it) => it.uid === uid);
  if (i < 0) return { ok: false, reason: 'Not in the stash' };
  const it = run.stash[i];
  const l = run.loadout;
  let back: Item | null = null;
  if (it.kind === 'weapon') {
    // An empty slot first; with both full, the secondary goes back to the stash.
    const slot: WeaponSlot = !l.primary ? 'primary' : 'secondary';
    back = l[slot];
    l[slot] = it;
  } else if (it.kind === 'armor') {
    const zone = ARMOR_BY_ID[it.id].zone as ArmorZone;
    back = l.armor[zone] ?? null;
    l.armor[zone] = it;
  } else {
    if (slotsUsed(l.pack) + itemSlots(it) > backpackCapacity(run, cfg)) return { ok: false, reason: 'Backpack full' };
    l.pack.push(it);
  }
  run.stash.splice(i, 1);
  if (back) run.stash.push(back);
  return { ok: true };
}

/** Put an item from the kit back in the stash. */
export function unequip(run: XRun, uid: string): { ok: true } | { ok: false; reason: string } {
  const l = run.loadout;
  for (const slot of WEAPON_SLOTS) {
    if (l[slot]?.uid === uid) {
      run.stash.push(l[slot]!);
      l[slot] = null;
      return { ok: true };
    }
  }
  for (const z of Object.keys(l.armor) as ArmorZone[]) {
    if (l.armor[z]?.uid === uid) {
      run.stash.push(l.armor[z]!);
      delete l.armor[z];
      return { ok: true };
    }
  }
  const i = l.pack.findIndex((it) => it.uid === uid);
  if (i < 0) return { ok: false, reason: 'Not in your kit' };
  run.stash.push(...l.pack.splice(i, 1));
  return { ok: true };
}

/** The clinic's loaner: a basic 9mm pistol and two magazines. Free, and never really lost. */
export function loanerKit(run: XRun, cfg: XConfig = X()): { pistol: Item; ammo: Item } {
  const pistol = weaponItem(run, starterBuild('secondary'), 'Loaner 9mm');
  pistol.loaner = true;
  const ammo = ammoItem(run, ammoFor(pistol.build!), cfg.loanerRounds);
  ammo.loaner = true;
  return { pistol, ammo };
}

export function canRaid(run: XRun, cfg: XConfig = X()): { ok: true } | { ok: false; reason: string } {
  if (run.raidedToday) return { ok: false, reason: 'One raid a day. Rest until tomorrow.' };
  if (stashUsed(run) > stashCapacity(run, cfg)) return { ok: false, reason: 'Your stash is over capacity: sell or drop something first' };
  if (slotsUsed(run.loadout.pack) > backpackCapacity(run, cfg)) return { ok: false, reason: 'Your backpack is over capacity' };
  return { ok: true };
}

/**
 * Head out. Insured items (at most two weapons or armor pieces, trader level 3+) are paid for up
 * front. With no gun at all, the clinic lends you its pistol. Returns the kit to take in.
 */
export function beginRaid(run: XRun, insure: string[] = [], cfg: XConfig = X()): { ok: true; loadout: Loadout } | { ok: false; reason: string } {
  const can = canRaid(run, cfg);
  if (!can.ok) return can;
  const kitItems = loadoutItems(run.loadout);
  const toInsure = kitItems.filter((it) => insure.includes(it.uid));
  if (toInsure.length) {
    if (!insuranceAvailable(traderLevelOf(run, cfg), cfg)) return { ok: false, reason: `Insurance opens at trader level ${cfg.insurance.level}` };
    if (toInsure.length > cfg.insurance.maxItems) return { ok: false, reason: `Insure at most ${cfg.insurance.maxItems} items` };
    if (toInsure.some((it) => it.kind !== 'weapon' && it.kind !== 'armor')) return { ok: false, reason: 'Only weapons and armor can be insured' };
    const premium = insurancePremium(toInsure, cfg);
    if (run.cash < premium) return { ok: false, reason: `Insurance costs $${premium}` };
    run.cash -= premium;
    log(run, `Day ${run.day}: insured ${toInsure.map(itemName).join(', ')} for $${premium}.`);
  }
  run.insured = toInsure.map((it) => it.uid);
  if (!run.loadout.primary && !run.loadout.secondary) {
    const { pistol, ammo } = loanerKit(run, cfg);
    run.loadout.secondary = pistol;
    run.loadout.pack.push(ammo);
  }
  run.raidActive = true;
  run.raidedToday = true;
  run.raids += 1;
  return { ok: true, loadout: structuredClone(run.loadout) };
}

// ---------------------------------------------------------------- after a raid

export interface RaidResult {
  extracted: boolean;
  cause?: string; // how you died, if you did
  loadout: Loadout; // the kit as it came out (worn armor, rounds left, what you found)
  wounds: XWounds;
  conduct?: Conduct;
  banked: number; // cash from the smugglers' stall: banked on the spot, safe even if you die
  kills: number;
  poisCleared: number;
  seconds: number;
}

/** Strip the loaner kit: it goes back to the clinic. */
function dropLoaner(l: Loadout): Loadout {
  return {
    primary: l.primary?.loaner ? null : l.primary,
    secondary: l.secondary?.loaner ? null : l.secondary,
    armor: l.armor,
    pack: l.pack.filter((it) => !it.loaner),
  };
}

/**
 * Back from a raid. Extracted: the evening in the hub follows (sell, treat, restock) until you
 * sleep (sleep()). Dead: the day ends at once and you wake at the clinic.
 */
export function finishRaid(run: XRun, r: RaidResult, cfg: XConfig = X()): void {
  run.raidActive = false;
  run.cash += r.banked;
  if (r.banked) log(run, `Day ${run.day}: the smugglers paid $${r.banked} on the spot.`);
  if (r.conduct) run.morality = applyShift(run.morality, scaleShift(r.conduct, r.extracted, CONFIG.morality), CONFIG.morality);
  // Found = anything in the pack that was not in the kit you took in.
  const brought = new Set(loadoutItems(run.loadout).map((it) => it.uid));
  const found = r.loadout.pack.filter((it) => !brought.has(it.uid) && !it.loaner);
  const lootValue = found.reduce((s, it) => s + itemValue(it), 0);
  run.lastRaid = { day: run.day, extracted: r.extracted, lootValue, poisCleared: r.poisCleared, kills: r.kills, morality: run.morality, seconds: r.seconds, banked: r.banked };
  if (r.extracted) {
    const kit = dropLoaner(r.loadout);
    // Found loot goes to the stash; gear, ammo and supplies stay in the kit.
    const keep = kit.pack.filter((it) => !found.includes(it));
    run.loadout = { ...kit, pack: keep };
    run.stash.push(...found);
    run.wounds = { ...r.wounds };
    run.insured = [];
    if (lootValue > (run.best?.lootValue ?? 0)) run.best = { lootValue };
    log(run, `Day ${run.day}: extracted with $${lootValue} of loot.`);
  } else {
    applyDeath(run, r, cfg);
    endXDay(run, cfg);
  }
}

/** The evening is over: sleep. */
export function sleep(run: XRun, cfg: XConfig = X()): void {
  endXDay(run, cfg);
}

/** Has today's raid already happened (extracted, now in the evening)? */
export const isEvening = (run: XRun) => run.raidedToday && !run.raidActive;

/**
 * Death: everything you took in or picked up is gone (insured items come back tomorrow, the loaner
 * goes back to the clinic). The bill comes from cash, the rest becomes debt. With almost no cash
 * the charity ward waives it and you limp for a couple of days instead. Death never ends the run.
 */
export function applyDeath(run: XRun, r: Pick<RaidResult, 'loadout' | 'wounds' | 'cause'>, cfg: XConfig = X()): Bill {
  const all = loadoutItems(r.loadout).filter((it) => !it.loaner);
  const insured = all.filter((it) => run.insured.includes(it.uid));
  const lost = all.filter((it) => !run.insured.includes(it.uid));
  const lostValue = lost.reduce((s, it) => s + itemValue(it), 0);
  const zones = woundedZoneCount(r.wounds);
  const res = resolveBill({ cash: run.cash, debt: run.debt, morality: run.morality }, zones, lostValue, cfg);
  run.cash = res.cash;
  run.debt = res.debt;
  run.deaths += 1;
  run.loadout = emptyLoadout();
  run.returning.push(...insured.map((it) => ({ ...it })));
  run.insured = [];
  run.wounds = { arm: 0, leg: 0, torso: 0, stomach: 0 }; // the clinic treats them as part of the bill
  if (res.charity) {
    const zone = new Rng(parseSeed(`${run.runSeed}|charity-${run.day}`)).next() < 0.5 ? 'leg' : 'arm';
    run.wounds[zone] += 1;
    run.lingering.push({ zone, points: 1, days: cfg.charityWoundDays });
  }
  const bill: Bill = {
    day: run.day,
    cause: r.cause ?? 'Killed in the wasteland',
    woundedZones: zones,
    lost: lost.map((it) => ({ name: itemName(it), value: itemValue(it) })),
    lostValue,
    bill: res.bill,
    paid: res.paid,
    toDebt: res.toDebt,
    charity: res.charity,
    cashAfter: run.cash,
  };
  run.lastBill = bill;
  log(run, res.charity ? `Day ${run.day}: died. The charity ward waived the bill.` : `Day ${run.day}: died. Clinic bill $${res.bill}${res.toDebt ? ` ($${res.toDebt} to debt)` : ''}.`);
  return bill;
}

/** The bill, as a pure function of cash, debt and reputation. */
export function resolveBill(
  s: { cash: number; debt: number; morality: number },
  woundedZones: number,
  lostValue: number,
  cfg: XConfig = X(),
): { bill: number; paid: number; toDebt: number; cash: number; debt: number; charity: boolean } {
  if (s.cash < cfg.charityCashBelow) return { bill: 0, paid: 0, toDebt: 0, cash: s.cash, debt: s.debt, charity: true };
  const bill = medicalBill(woundedZones, lostValue, cfg, s.morality);
  const paid = Math.min(bill, Math.max(0, s.cash));
  return { bill, paid, toDebt: bill - paid, cash: s.cash - paid, debt: s.debt + bill - paid, charity: false };
}

// ---------------------------------------------------------------- the evening

/** End the day: healing, insurance returns, tomorrow. There is no rent: the run never ends. */
export function endXDay(run: XRun, cfg: XConfig = X()): void {
  void cfg;
  // Lingering wounds from the charity ward fade.
  run.lingering = run.lingering
    .map((l) => ({ ...l, days: l.days - 1 }))
    .filter((l) => {
      if (l.days > 0) return true;
      run.wounds[l.zone] = Math.max(0, run.wounds[l.zone] - l.points);
      return false;
    });
  if (run.returning.length) {
    run.stash.push(...run.returning);
    log(run, `Day ${run.day + 1}: insurance returned ${run.returning.map(itemName).join(', ')}.`);
    run.returning = [];
  }
  run.day += 1;
  run.raidedToday = false;
  run.rumors = [];
}

/** Skip the raid today and rest. */
export function restDay(run: XRun, cfg: XConfig = X()): void {
  run.raidedToday = true;
  endXDay(run, cfg);
}

export interface MorningReport {
  day: number;
  debt: number;
  forecast: Forecast;
  fence: boolean;
}

export function morningReport(run: XRun, cfg: XConfig = X()): MorningReport {
  return {
    day: run.day,
    debt: run.debt,
    forecast: forecastFor(run.runSeed, run.day, cfg),
    fence: fenceOpen(run.runSeed, run.day, cfg),
  };
}

// ---------------------------------------------------------------- the hub

type Res = { ok: true; amount?: number } | { ok: false; reason: string };

export function sell(run: XRun, uid: string, where: 'trader' | 'fence', cfg: XConfig = X()): Res {
  const i = run.stash.findIndex((it) => it.uid === uid);
  if (i < 0) return { ok: false, reason: 'Not in the stash' };
  if (where === 'fence' && !fenceOpen(run.runSeed, run.day, cfg)) return { ok: false, reason: 'The fence is not in town today' };
  const price = sellQuote(run.stash[i], where, tradeContext(run, cfg), cfg);
  if (price <= 0) return { ok: false, reason: where === 'fence' ? 'The fence only buys contraband' : 'Worthless' };
  run.stash.splice(i, 1);
  // A clinic debt takes its share of every sale until it is paid off.
  const toDebt = Math.min(run.debt, Math.round(price * cfg.debtGarnish));
  run.debt -= toDebt;
  run.cash += price - toDebt;
  run.soldTotal += price;
  return { ok: true, amount: price };
}

export function buy(run: XRun, entry: ShopEntry, cfg: XConfig = X()): Res {
  if (!shopStock(traderLevelOf(run, cfg), cfg).some((e) => JSON.stringify(e) === JSON.stringify(entry))) return { ok: false, reason: 'Not for sale' };
  if (run.cash < entry.price) return { ok: false, reason: 'Not enough cash' };
  if (stashUsed(run) + 1 > stashCapacity(run, cfg)) return { ok: false, reason: 'Stash full' };
  run.cash -= entry.price;
  const it =
    entry.kind === 'part' ? partItem(run, entry.id) : entry.kind === 'armor' ? armorItem(run, entry.id) : entry.kind === 'ammo' ? ammoItem(run, entry.key, entry.rounds) : lootItem(run, entry.id);
  if (it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen') it.sips = canteenCapacity(run, cfg);
  run.stash.push(it);
  return { ok: true, amount: entry.price };
}

/** Throw something away (frees a stash slot). */
export function discard(run: XRun, uid: string): Res {
  const i = run.stash.findIndex((it) => it.uid === uid);
  if (i < 0) return { ok: false, reason: 'Not in the stash' };
  run.stash.splice(i, 1);
  return { ok: true };
}

/** A bare weapon to build on (the trader sells receivers). */
/** The trader's gun: the plain base gun, to build into whatever you like at the gunsmith. */
export const GUN_PRICE = 150;

export function buyWeapon(run: XRun, cfg: XConfig = X()): Res {
  const price = Math.round(GUN_PRICE * cfg.traderSellMarkup);
  if (run.cash < price) return { ok: false, reason: 'Not enough cash' };
  if (stashUsed(run) + 1 > stashCapacity(run, cfg)) return { ok: false, reason: 'Stash full' };
  run.cash -= price;
  run.stash.push(weaponItem(run, baseBuild()));
  return { ok: true, amount: price };
}

export function payDebt(run: XRun, amount: number): Res {
  const pay = Math.min(amount, run.debt, Math.floor(run.cash));
  if (pay <= 0) return { ok: false, reason: run.debt <= 0 ? 'No debt' : 'No cash' };
  run.cash -= pay;
  run.debt -= pay;
  return { ok: true, amount: pay };
}

export function treat(run: XRun, zone: keyof XWounds, cfg: XConfig = X()): Res {
  const points = run.wounds[zone];
  if (points <= 0) return { ok: false, reason: 'Nothing to treat' };
  const price = points * (cfg.woundPrices[zone] ?? 100);
  if (run.cash < price) return { ok: false, reason: `Treatment costs $${price}` };
  run.cash -= price;
  run.wounds[zone] = 0;
  run.lingering = run.lingering.filter((l) => l.zone !== zone);
  return { ok: true, amount: price };
}

export function buyUpgrade(run: XRun, which: 'stash' | 'backpack' | 'canteen', cfg: XConfig = X()): Res {
  const steps = which === 'stash' ? cfg.stashUpgrades : which === 'backpack' ? cfg.backpackUpgrades : cfg.canteenUpgrades;
  const next = nextUpgrade(steps, run.upgrades[which]);
  if (!next) return { ok: false, reason: 'Fully upgraded' };
  if (run.cash < next.price) return { ok: false, reason: `Costs $${next.price}` };
  run.cash -= next.price;
  run.upgrades[which] += 1;
  if (which === 'canteen') for (const it of [...run.stash, ...run.loadout.pack]) if (it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen') it.sips = canteenCapacity(run, cfg);
  return { ok: true, amount: next.price };
}

export function buyRumor(run: XRun, id: string, cfg: XConfig = X()): Res {
  const price = cfg.rumors[id];
  if (price === undefined) return { ok: false, reason: 'No such rumor' };
  if (run.rumors.includes(id)) return { ok: false, reason: 'Already bought' };
  if (run.cash < price) return { ok: false, reason: `Costs $${price}` };
  run.cash -= price;
  run.rumors.push(id);
  return { ok: true, amount: price };
}

/** Refill canteens at the town pump (free). */
export function refillCanteens(run: XRun, cfg: XConfig = X()): void {
  for (const it of [...run.stash, ...run.loadout.pack]) if (it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen') it.sips = canteenCapacity(run, cfg);
}

// ---------------------------------------------------------------- the gunsmith

/** Fit a part from the stash to a weapon (in the stash or the kit). The old part goes to the stash. */
export function fitPart(run: XRun, weaponUid: string, partUid: string): Res {
  const weapon = [...run.stash, run.loadout.primary, run.loadout.secondary].find((it) => it?.uid === weaponUid);
  const pi = run.stash.findIndex((it) => it.uid === partUid && it.kind === 'part');
  if (!weapon?.build || pi < 0) return { ok: false, reason: 'Pick a weapon and a part from the stash' };
  const part = PART[run.stash[pi].id];
  // Parts on hand for automatic swaps: the new part, and the free starter parts.
  const onHand = new Set([part.id, ...Object.values(PART).filter((p) => p.starter).map((p) => p.id)]);
  const check = tryInstall(weapon.build, part.id, onHand);
  if (!check.ok || !check.build) return { ok: false, reason: check.reason ?? 'Does not fit' };
  // Every part that came off (the one replaced, and any swapped to keep the build valid) goes back.
  const before = Object.values(weapon.build.parts);
  const after = Object.values(check.build.parts);
  weapon.build = check.build;
  run.stash.splice(pi, 1);
  for (const old of before) if (!after.includes(old) && !PART[old]?.starter) run.stash.push(partItem(run, old));
  return { ok: true };
}

/** Load the right ammo for a weapon from what is in the kit. */
export function roundsInKit(l: Loadout, weapon: Item | null): number {
  if (!weapon?.build) return 0;
  const key = ammoFor(weapon.build);
  return l.pack.filter((it) => it.kind === 'ammo' && it.id === key).reduce((s, it) => s + (it.rounds ?? 0), 0);
}

/** Uid helper re-exported for the scenes (the run is the uid source). */
export const nextItemUid = (run: XRun) => newUid(run);

/** The run so far, for the hub and the menu. */
export function xRunSummary(run: XRun) {
  return {
    days: run.day - 1,
    deaths: run.deaths,
    soldTotal: run.soldTotal,
    richestRaid: run.best?.lootValue ?? 0,
  };
}
