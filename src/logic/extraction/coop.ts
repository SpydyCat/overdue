// Co-op rules for desert extraction (EXTRACTION.md, Co-op). These are the server-side rules as
// pure functions: squad rent, the downed state, the gear bag and an item ledger that makes loot
// impossible to duplicate. The network layer (MULTIPLAYER.md, MP3) is not built yet; when it is,
// the server runs these. No Phaser here.
import type { Item } from './items';
import { itemSlots, slotsUsed } from './items';
import { rentFor, type EconomyConfig } from './economy';

export interface CoopConfig {
  rentMul: readonly number[]; // index = players - 1
  enemiesPerPlayer: number;
  lootPerPlayer: number;
  bagSeconds: number;
  downedSeconds: number;
}

/** Total rent for a squad: the solo rent (after the ceiling) times 1.5 / 2.0 / 2.5. */
export function squadRent(cycle: number, players: number, eco: Pick<EconomyConfig, 'rentBase' | 'rentGrowthPerCycle' | 'rentCap'>, cfg: CoopConfig): number {
  const mul = cfg.rentMul[Math.max(0, Math.min(cfg.rentMul.length - 1, players - 1))];
  return Math.round(rentFor(cycle, eco) * mul);
}

export const enemyScale = (players: number, cfg: CoopConfig) => 1 + cfg.enemiesPerPlayer * Math.max(0, players - 1);
export const lootScale = (players: number, cfg: CoopConfig) => 1 + cfg.lootPerPlayer * Math.max(0, players - 1);

// ---------------------------------------------------------------- downed and revived

export interface Downed {
  player: string;
  left: number; // s until they bleed out
  revive: number; // s of a teammate holding interact
}

export function stepDowned(d: Downed, dt: number, reviving: boolean, reviveSeconds: number): 'down' | 'revived' | 'dead' {
  if (reviving) {
    d.revive += dt;
    if (d.revive >= reviveSeconds) return 'revived';
  } else d.revive = 0;
  d.left -= dt;
  return d.left <= 0 ? 'dead' : 'down';
}

// ---------------------------------------------------------------- the item ledger

/**
 * Who holds each item. Every move goes through here and is checked: an item can only leave the
 * holder that has it, and only one holder can have it, so no client can copy loot.
 */
export class ItemLedger {
  private owner = new Map<string, string>();
  private items = new Map<string, Item>();

  add(holder: string, it: Item): void {
    if (this.owner.has(it.uid)) throw new Error(`duplicate item ${it.uid}`);
    this.owner.set(it.uid, holder);
    this.items.set(it.uid, it);
  }

  holderOf(uid: string): string | undefined {
    return this.owner.get(uid);
  }

  /** Move an item. Refused unless `from` holds it. */
  move(uid: string, from: string, to: string): boolean {
    if (this.owner.get(uid) !== from) return false;
    this.owner.set(uid, to);
    return true;
  }

  remove(uid: string, from: string): Item | null {
    if (this.owner.get(uid) !== from) return null;
    this.owner.delete(uid);
    const it = this.items.get(uid) ?? null;
    this.items.delete(uid);
    return it;
  }

  held(holder: string): Item[] {
    return [...this.owner].filter(([, h]) => h === holder).map(([uid]) => this.items.get(uid)!);
  }

  get size(): number {
    return this.owner.size;
  }
}

// ---------------------------------------------------------------- the gear bag

export interface GearBag {
  id: string; // ledger holder id
  owner: string; // the player who died
  left: number; // s before it is gone
  carriedBy: string | null;
}

/** A dead player's kit and loot drop as one bag. */
export function dropBag(ledger: ItemLedger, player: string, t: number, cfg: CoopConfig): GearBag {
  const bag: GearBag = { id: `bag:${player}:${t}`, owner: player, left: cfg.bagSeconds, carriedBy: null };
  for (const it of ledger.held(player)) ledger.move(it.uid, player, bag.id);
  return bag;
}

export const bagSlots = (ledger: ItemLedger, bag: GearBag) => slotsUsed(ledger.held(bag.id));

/** A teammate picks the bag up: it takes backpack slots. */
export function pickUpBag(ledger: ItemLedger, bag: GearBag, carrier: string, capacity: number): boolean {
  if (bag.left <= 0 || bag.carriedBy) return false;
  const used = slotsUsed(ledger.held(carrier)) + bagSlots(ledger, bag);
  if (used > capacity) return false;
  bag.carriedBy = carrier;
  return true;
}

/** Tick a bag on the ground; once its time runs out, everything in it is gone. */
export function stepBag(ledger: ItemLedger, bag: GearBag, dt: number): void {
  if (bag.carriedBy) return;
  bag.left -= dt;
  if (bag.left <= 0) for (const it of ledger.held(bag.id)) ledger.remove(it.uid, bag.id);
}

/** The bag leaves on the pickup: its contents go back to the shared stash, nothing lost. */
export function recoverBag(ledger: ItemLedger, bag: GearBag, stash: string): Item[] {
  if (!bag.carriedBy) return [];
  const items = ledger.held(bag.id);
  for (const it of items) ledger.move(it.uid, bag.id, stash);
  return items;
}

export { itemSlots };
