// Rolling loot. Everything is drawn from a seeded Rng, so the same raid always holds the same
// loot. No Phaser here.
import { ARMOR } from '../../data/armor';
import { GEAR_BANDS, GEAR_SHARE, LOOT, LOOT_TIERS, type LootTier } from '../../data/extraction/loot';
import { PARTS } from '../../data/weaponParts';
import type { Rng } from '../rng';
import { armorItem, lootItem, partItem, type Item, type UidSource } from './items';

export type TierWeights = Partial<Record<LootTier, number>>;

/** A rough "what is in it" for a crate: one rolled tier and item. */
export function rollTier(weights: TierWeights, rng: Rng): LootTier {
  const options = LOOT_TIERS.filter((t) => (weights[t] ?? 0) > 0);
  return options.length ? rng.weighted(options, (t) => weights[t] ?? 0) : 'common';
}

const sellable = LOOT.filter((l) => l.value > 0 && l.use !== 'mapFragment' && l.use !== 'key');

/** One item of a tier: a listed loot item, or (for uncommon to epic) a real part or armor piece. */
export function rollItem(tier: LootTier, rng: Rng, src: UidSource): Item {
  const band = GEAR_BANDS[tier];
  if (band && rng.next() < GEAR_SHARE * (tier === 'uncommon' ? 0.5 : 1)) {
    const parts = PARTS.filter((p) => p.cost !== null && p.cost >= band[0] && p.cost <= band[1] && !p.starter);
    const armor = ARMOR.filter((a) => a.cost >= band[0] && a.cost <= band[1]);
    const pool: ({ kind: 'part'; id: string } | { kind: 'armor'; id: string })[] = [
      ...parts.map((p) => ({ kind: 'part' as const, id: p.id })),
      ...armor.map((a) => ({ kind: 'armor' as const, id: a.id })),
    ];
    if (pool.length) {
      const pick = rng.pick(pool);
      if (pick.kind === 'part') return partItem(src, pick.id);
      const max = armor.find((a) => a.id === pick.id)!.durability;
      return armorItem(src, pick.id, rng.int(1, max)); // found gear is worn
    }
  }
  const items = sellable.filter((l) => l.tier === tier);
  return lootItem(src, rng.pick(items.length ? items : sellable.filter((l) => l.tier === 'common')).id);
}

/** A container's contents: `rolls` items from the weights. */
export function rollContainer(weights: TierWeights, rolls: number, rng: Rng, src: UidSource): Item[] {
  return Array.from({ length: rolls }, () => rollItem(rollTier(weights, rng), rng, src));
}
