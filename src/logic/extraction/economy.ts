// Desert extraction economy as pure functions: rent, the medical bill, trader and fence rates,
// trader levels, the shop, upgrades and insurance. Numbers come from config (extraction).
// No Phaser here.
import { ARMOR } from '../../data/armor';
import { AMMO_AVAILABLE, BOX_SIZE, ammoKey } from '../../data/calibers';
import { LOOT } from '../../data/extraction/loot';
import { PARTS } from '../../data/weaponParts';
import { itemTier, itemValue, type Item } from './items';

/** The economy numbers this file needs (config.extraction). */
export interface EconomyConfig {
  rentBase: number;
  rentGrowthPerCycle: number;
  rentCap: number;
  billBase: number;
  billPerWoundedZone: number;
  billKitPercent: number;
  billKitCap: number;
  billMax: number;
  traderBuyRate: number;
  traderBuyPerLevel: number;
  traderSellMarkup: number;
  debtBuyPenalty: number;
  fenceBuyRate: number;
  smugglerBuyRate: number;
  reputationAt: number;
  profTraderBonus: number;
  fearFenceBonus: number;
  fearClinicMul: number;
  traderLevels: readonly number[];
  insurance: { level: number; maxItems: number; premium: number };
}

// ---------------------------------------------------------------- rent

/** Rent for payment number `cycle + 1`: grows each cycle, never past the cap. */
export function rentFor(cycle: number, cfg: Pick<EconomyConfig, 'rentBase' | 'rentGrowthPerCycle' | 'rentCap'>): number {
  return Math.min(cfg.rentCap, Math.round(cfg.rentBase * (1 + cfg.rentGrowthPerCycle) ** cycle));
}

/** The first payment number (1-based) that hits the cap. */
export function ceilingPayment(cfg: Pick<EconomyConfig, 'rentBase' | 'rentGrowthPerCycle' | 'rentCap'>): number {
  let c = 0;
  while (rentFor(c, cfg) < cfg.rentCap) c++;
  return c + 1;
}

// ---------------------------------------------------------------- the medical bill

/**
 * bill = base + perZone x W + min(kitPercent x K, kitCap), capped at billMax.
 * W: wounded body zones at death (0..4), K: value of the kit and loot lost. A Fear reputation at or
 * past the threshold makes it dearer (townsfolk avoid you).
 */
export function medicalBill(woundedZones: number, lostValue: number, cfg: EconomyConfig, morality = 0): number {
  const raw = cfg.billBase + cfg.billPerWoundedZone * Math.min(4, Math.max(0, woundedZones)) + Math.min(cfg.billKitPercent * lostValue, cfg.billKitCap);
  const fear = morality <= -cfg.reputationAt ? cfg.fearClinicMul : 1;
  return Math.round(Math.min(cfg.billMax, raw * fear));
}

/** Body zones counted for the bill: arms and legs count once each, plus torso and stomach. */
export function woundedZoneCount(w: { arm: number; leg: number; torso: number; stomach: number }): number {
  return (w.arm > 0 ? 1 : 0) + (w.leg > 0 ? 1 : 0) + (w.torso > 0 ? 1 : 0) + (w.stomach > 0 ? 1 : 0);
}

// ---------------------------------------------------------------- trading

/** Trader level 1..5 from the total sold this run. */
export function traderLevel(soldTotal: number, cfg: Pick<EconomyConfig, 'traderLevels'>): number {
  let level = 0;
  cfg.traderLevels.forEach((at, i) => {
    if (soldTotal >= at) level = i + 1;
  });
  return Math.max(1, level);
}

export interface TradeContext {
  level: number;
  inDebt: boolean;
  morality: number;
}

/** Share of an item's value the trader pays. */
export function traderRate(ctx: TradeContext, cfg: EconomyConfig): number {
  let r = cfg.traderBuyRate + cfg.traderBuyPerLevel * (ctx.level - 1);
  if (ctx.morality >= cfg.reputationAt) r += cfg.profTraderBonus;
  if (ctx.inDebt) r *= 1 - cfg.debtBuyPenalty;
  return r;
}

/** Share of a contraband item's value the fence pays. */
export function fenceRate(ctx: TradeContext, cfg: EconomyConfig): number {
  return cfg.fenceBuyRate + (ctx.morality <= -cfg.reputationAt ? cfg.fearFenceBonus : 0);
}

export function sellQuote(it: Item, where: 'trader' | 'fence' | 'stall', ctx: TradeContext, cfg: EconomyConfig): number {
  if (it.loaner) return 0;
  const v = itemValue(it);
  if (where === 'fence') return itemTier(it) === 'contraband' ? Math.round(v * fenceRate(ctx, cfg)) : 0;
  if (where === 'stall') return Math.round(v * cfg.smugglerBuyRate);
  return Math.round(v * traderRate(ctx, cfg));
}

/** Can the fence take it? */
export const fenceBuys = (it: Item) => itemTier(it) === 'contraband';

// ---------------------------------------------------------------- the shop

export type ShopEntry =
  | { kind: 'part'; id: string; price: number }
  | { kind: 'armor'; id: string; price: number }
  | { kind: 'ammo'; key: string; rounds: number; price: number }
  | { kind: 'loot'; id: string; price: number };

/** Highest part price the trader stocks at a level. */
const PART_CAP = [0, 300, 600, 1000, 1000, Infinity];
/** Highest armor tier the trader stocks at a level. */
const ARMOR_TIER = [0, 1, 2, 2, 3, 4];

/** What the trader sells at a level, at the markup. */
export function shopStock(level: number, cfg: Pick<EconomyConfig, 'traderSellMarkup'>): ShopEntry[] {
  const m = cfg.traderSellMarkup;
  const out: ShopEntry[] = [];
  for (const id of ['bandage', 'medkit', 'canteen', 'water']) {
    const l = LOOT.find((x) => x.id === id)!;
    out.push({ kind: 'loot', id, price: Math.round(l.value * m) });
  }
  for (const [cal, variants] of Object.entries(AMMO_AVAILABLE)) {
    for (const v of variants) {
      if (v === 'tranq' || v === 'll') continue;
      const weapon = ['9mm', '45', '57', '10mm', '44mag'].includes(cal) ? 'pistol' : 'rifle';
      const rounds = BOX_SIZE[weapon];
      const it: Item = { uid: '', kind: 'ammo', id: ammoKey(cal, v), rounds };
      out.push({ kind: 'ammo', key: ammoKey(cal, v), rounds, price: Math.round(itemValue(it) * m) });
    }
  }
  for (const p of PARTS) if (p.cost !== null && !p.starter && p.cost <= PART_CAP[level]) out.push({ kind: 'part', id: p.id, price: Math.round(p.cost * m) });
  for (const a of ARMOR) if (a.tier <= ARMOR_TIER[level]) out.push({ kind: 'armor', id: a.id, price: Math.round(a.cost * m) });
  return out;
}

// ---------------------------------------------------------------- upgrades and insurance

export interface UpgradeStep {
  add: number;
  price: number;
}

/** The next upgrade step after `bought` steps, or null when maxed. */
export const nextUpgrade = (steps: readonly UpgradeStep[], bought: number): UpgradeStep | null => steps[bought] ?? null;

/** Capacity after `bought` steps. */
export const upgradedTo = (base: number, steps: readonly UpgradeStep[], bought: number): number =>
  base + steps.slice(0, bought).reduce((s, u) => s + u.add, 0);

export function insuranceAvailable(level: number, cfg: Pick<EconomyConfig, 'insurance'>): boolean {
  return level >= cfg.insurance.level;
}

export function insurancePremium(items: readonly Item[], cfg: Pick<EconomyConfig, 'insurance'>): number {
  return Math.round(items.reduce((s, it) => s + itemValue(it), 0) * cfg.insurance.premium);
}
