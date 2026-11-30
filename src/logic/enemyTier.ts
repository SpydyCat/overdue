// Turning an enemy tier plus the difficulty's kit into a guard: perception, tactics, nerve,
// toughness and gear. No Phaser here.
import type { EnemyTypeData } from '../data/enemies';
import type { EnemyKit } from '../data/enemyLoadouts';
import { ENEMY_ARMOR_MAX, ENEMY_TIERS, TIER_ORDER, type EnemyTierData, type EnemyTierId } from '../data/enemyTiers';
import type { Rng } from './rng';

export const isTier = (id: string | undefined): id is EnemyTierId => !!id && id in ENEMY_TIERS;

/** The base guard with the tier's perception, tactics and nerve on top. */
export function tierType(base: EnemyTypeData, tier: EnemyTierData): EnemyTypeData {
  return {
    ...base,
    ...tier.perception,
    id: `${base.id}:${tier.id}`,
    tactics: tier.tactics,
    nerve: { breakMul: tier.nerve.breakMul, scaleMul: tier.nerve.scaleMul },
    tier: tier.id,
    tierName: tier.name,
  };
}

/**
 * Armor for a tier: the difficulty's pieces shifted by the tier's armorShift (a piece shifted to
 * tier 0 or below is not worn), raised to the tier's minimum, and capped at ENEMY_ARMOR_MAX.
 */
export function tierArmor(kit: EnemyKit, tier: EnemyTierData): string[] {
  const byZone = new Map<string, number>();
  for (const id of kit.armor) {
    const [zone, t] = id.split('_');
    byZone.set(zone, Number(t) + tier.gear.armorShift);
  }
  for (const id of tier.gear.armorMin ?? []) {
    const [zone, t] = id.split('_');
    byZone.set(zone, Math.max(byZone.get(zone) ?? 0, Number(t)));
  }
  return [...byZone]
    .map(([zone, t]) => [zone, Math.min(ENEMY_ARMOR_MAX, t)] as const)
    .filter(([, t]) => t >= 1)
    .map(([zone, t]) => `${zone}_${t}`);
}

/** Weapon presets (with weights) a tier picks from. */
export function tierWeapons(kit: EnemyKit, tier: EnemyTierData, isPistol: (preset: string) => boolean): [string, number][] {
  const w = tier.gear.weapons;
  if (w === 'kit') return kit.weapons;
  if (w === 'kit-no-pistols') {
    const long = kit.weapons.filter(([id]) => !isPistol(id));
    return long.length ? long : [['carbine', 1]];
  }
  return w;
}

/** Starting morale for a tier. */
export function tierMorale(tier: EnemyTierData, rng: Rng): number {
  return Math.max(0, Math.min(100, tier.nerve.base + rng.range(-tier.nerve.spread, tier.nerve.spread)));
}

/** Pick a tier from a difficulty's weights. */
export function pickTier(weights: Partial<Record<EnemyTierId, number>>, rng: Rng): EnemyTierId {
  const options = TIER_ORDER.filter((t) => (weights[t] ?? 0) > 0);
  if (options.length === 0) return 'wage';
  return rng.weighted(options, (t) => weights[t] ?? 0);
}

/** "3 tweak, 2 wage" for the recon card, toughest last. */
export function tierSummary(tiers: readonly (string | undefined)[]): string {
  const counts = TIER_ORDER.map((t) => [t, tiers.filter((x) => x === t).length] as const).filter(([, n]) => n > 0);
  return counts.map(([t, n]) => `${n} ${ENEMY_TIERS[t].short}`).join(', ');
}
