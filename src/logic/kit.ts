// The player's kit in a run: owned parts, the two guns you carry, ammo, armor and cosmetics,
// and every workbench action (buy, install, sell, repair, ...). No Phaser here.
import type { ZoneKind } from '../config';
import { ARMOR, ARMOR_BY_ID, ARMOR_RULES } from '../data/armor';
import { AMMO_AVAILABLE, AMMO_VARIANTS, ammoKey, boxSize, pricePerRound } from '../data/calibers';
import { GADGET } from '../data/gadgets';
import { MELEE_BY_ID, STARTING_MELEE } from '../data/melee';
import { COSMETIC, COSMETICS, PART, PARTS, NOT_STARTING_PARTS, migrateCosmeticId, type RifleLayout } from '../data/weaponParts';
import {
  WEAPON_SLOTS,
  buildCaliber,
  computeStats,
  migrateBuild,
  migrateOwnedParts,
  migratePartId,
  starterBuild,
  tryInstall,
  trySetBarrel,
  trySetLayout,
  type Build,
  type CosmeticChoice,
  type WeaponSlot,
} from './weapons';

export interface Kit {
  owned: string[]; // part ids: owning one lets both guns use it
  builds: Record<WeaponSlot, Build>; // the guns in your two slots (the secondary only counts once bought)
  /** Bought the secondary weapon slot. A new run carries only the primary (a 9mm pistol). */
  secondarySlot: boolean;
  ammo: Record<string, number>; // "caliber:variant" -> rounds
  armor: {
    owned: Record<string, number>; // armor id -> durability left
    equipped: Partial<Record<ZoneKind, string>>;
  };
  cosmetics: string[]; // owned cosmetic ids, wearable on both guns
  suppressorShots: Record<string, number>; // part id -> shots fired through it
  gadgets: Record<string, number>; // gadget id -> how many you own (the taser: 1 if owned)
  gadget: string | null; // the one in your gadget slot
  meleeOwned: string[]; // melee weapon ids you own (data/melee.ts)
  melee: string | null; // the one in your melee slot
}

export interface ShopConfig {
  sellShare: number;
  repackShare: number;
  startingAmmo: Record<string, number>;
  /** The secondary weapon slot: its price, and the ammo that comes with it. */
  secondarySlot: { price: number };
}

/** What a shop action needs from the run. */
export interface Wallet {
  cash: number;
  day: number;
}

export type Result = { ok: true; note?: string } | { ok: false; reason: string };
const ok = (note?: string): Result => ({ ok: true, note });
const no = (reason: string): Result => ({ ok: false, reason });

/**
 * A new run's kit: a 9mm pistol in the primary slot, the starter parts it uses (the rifle parts
 * are bought at the workbench), and starting ammo. The secondary slot is locked until bought; the
 * pistol kept in it until then is never carried.
 */
export function newKit(cfg: ShopConfig): Kit {
  return {
    owned: PARTS.filter((p) => p.starter && !NOT_STARTING_PARTS.includes(p.id)).map((p) => p.id),
    builds: { primary: starterBuild('pistol'), secondary: starterBuild('pistol') },
    secondarySlot: false,
    ammo: { ...cfg.startingAmmo },
    armor: { owned: {}, equipped: {} },
    cosmetics: COSMETICS.filter((c) => c.default).map((c) => c.id),
    suppressorShots: {},
    gadgets: {},
    gadget: null,
    meleeOwned: [STARTING_MELEE],
    melee: STARTING_MELEE,
  };
}

// ---------------------------------------------------------------- weapon slots

/** The slots you carry a gun in: the primary, and the secondary once bought. */
export function carriedSlots(kit: Kit): WeaponSlot[] {
  return kit.secondarySlot ? [...WEAPON_SLOTS] : ['primary'];
}

const LOCKED = 'The secondary slot is locked: buy it first';
const locked = (kit: Kit, slot: WeaponSlot) => slot === 'secondary' && !kit.secondarySlot;

/** Buy the secondary weapon slot: a second gun to carry. It comes with a 9mm pistol in it. */
export function buySecondarySlot(kit: Kit, w: Wallet, cfg: ShopConfig): Result {
  if (kit.secondarySlot) return no('Already owned');
  const { price } = cfg.secondarySlot;
  if (w.cash < price) return no(`Not enough cash ($${price})`);
  w.cash -= price;
  kit.secondarySlot = true;
  kit.builds.secondary = { ...starterBuild('pistol'), cosmetics: kit.builds.secondary.cosmetics };
  return ok('Secondary slot bought: a 9mm pistol is in it.');
}

const installed = (kit: Kit, id: string) => Object.values(kit.builds).some((b) => Object.values(b.parts).includes(id));

export function sellPrice(cost: number, cfg: ShopConfig): number {
  return Math.round(cost * cfg.sellShare);
}

// ---------------------------------------------------------------- parts

/** Buy a part. If it fits the gun on the bench it is installed straight away. */
export function buyPart(kit: Kit, w: Wallet, id: string, slot: WeaponSlot = 'primary'): Result {
  const p = PART[id];
  if (!p) return no('Unknown part');
  if (kit.owned.includes(id)) return no('Already owned');
  if (p.cost === null) return no('Not sold');
  if (w.cash < p.cost) return no(`Not enough cash ($${p.cost})`);
  w.cash -= p.cost;
  kit.owned.push(id);
  const r = installPart(kit, slot, id);
  return r.ok ? ok(`Bought and fitted ${p.name}`) : ok(`Bought ${p.name} (not fitted: ${r.reason})`);
}

export function installPart(kit: Kit, slot: WeaponSlot, id: string): Result {
  if (locked(kit, slot)) return no(LOCKED);
  if (!kit.owned.includes(id)) return no('Not owned');
  const check = tryInstall(kit.builds[slot], id, new Set(kit.owned));
  if (!check.ok) return no(check.reason!);
  kit.builds[slot] = check.build;
  return ok(check.swaps.length ? `Also swapped: ${check.swaps.join(', ')}` : undefined);
}

/** The pawn shop buys parts back. Fitted parts must be swapped out first. */
export function sellPart(kit: Kit, w: Wallet, id: string, cfg: ShopConfig): Result {
  const p = PART[id];
  if (!kit.owned.includes(id)) return no('Not owned');
  if (p.cost === null) return no('Cannot be sold');
  if (installed(kit, id)) return no('Fitted: swap it out first');
  kit.owned = kit.owned.filter((x) => x !== id);
  w.cash += sellPrice(p.cost, cfg);
  delete kit.suppressorShots[id];
  return ok();
}

/**
 * The parts the pawn shop would buy if you stripped a gun back to the base pistol: its fitted parts
 * that have a price and are not also fitted on the other gun.
 */
export function strippable(kit: Kit, slot: WeaponSlot): string[] {
  const other = WEAPON_SLOTS.filter((s) => s !== slot).flatMap((s) => (locked(kit, s) ? [] : Object.values(kit.builds[s].parts)));
  return [...new Set(Object.values(kit.builds[slot].parts))].filter((id) => PART[id]?.cost != null && kit.owned.includes(id) && !other.includes(id));
}

/** What stripping a gun would pay. */
export function stripValue(kit: Kit, slot: WeaponSlot, cfg: ShopConfig): number {
  return strippable(kit, slot).reduce((s, id) => s + sellPrice(PART[id].cost!, cfg), 0);
}

/** Pawn a whole gun: sell its parts and put the base 9mm pistol back in the slot (its finish stays). */
export function stripGun(kit: Kit, w: Wallet, slot: WeaponSlot, cfg: ShopConfig): Result {
  if (locked(kit, slot)) return no(LOCKED);
  const ids = strippable(kit, slot);
  if (!ids.length) return no('Nothing on it the pawn shop wants');
  const value = stripValue(kit, slot, cfg);
  kit.builds[slot] = { ...starterBuild('pistol'), cosmetics: kit.builds[slot].cosmetics };
  kit.owned = kit.owned.filter((id) => !ids.includes(id));
  for (const id of ids) delete kit.suppressorShots[id];
  w.cash += value;
  return ok(`Sold ${ids.length} part${ids.length === 1 ? '' : 's'} for $${value}; the base pistol is back in the slot`);
}

/** Cut a gun's barrel to a length (free: the barrel profile is what you pay for). */
export function setBarrel(kit: Kit, slot: WeaponSlot, barrelIn: number): Result {
  if (locked(kit, slot)) return no(LOCKED);
  const check = trySetBarrel(kit.builds[slot], barrelIn);
  if (!check.ok) return no(check.reason!);
  kit.builds[slot] = check.build;
  return ok();
}

/** Move a gun's magazine: in front of the trigger, behind it (bullpup), on top, or in the grip. */
export function setLayout(kit: Kit, slot: WeaponSlot, layout: RifleLayout): Result {
  if (locked(kit, slot)) return no(LOCKED);
  const check = trySetLayout(kit.builds[slot], layout);
  if (!check.ok) return no(check.reason!);
  kit.builds[slot] = check.build;
  return ok(check.swaps.length ? `Also: ${check.swaps.join(', ')}` : undefined);
}

/** Choose which ammo variant a gun loads. */
export function setAmmo(kit: Kit, slot: WeaponSlot, variant: string): Result {
  if (locked(kit, slot)) return no(LOCKED);
  const cal = buildCaliber(kit.builds[slot]);
  if (!AMMO_AVAILABLE[cal.id].includes(variant)) return no(`${AMMO_VARIANTS[variant].name} is not made for ${cal.name}`);
  kit.builds[slot] = { ...kit.builds[slot], ammo: variant };
  return ok();
}

/** Repack a worn suppressor: back to full noise reduction. */
export function repackSuppressor(kit: Kit, w: Wallet, id: string, cfg: ShopConfig): Result {
  const p = PART[id];
  if (!p?.suppressor || !kit.owned.includes(id)) return no('Not an owned suppressor');
  if ((kit.suppressorShots[id] ?? 0) === 0) return no('Already fresh');
  const price = Math.round(p.cost! * cfg.repackShare);
  if (w.cash < price) return no(`Not enough cash ($${price})`);
  w.cash -= price;
  kit.suppressorShots[id] = 0;
  return ok();
}

// ---------------------------------------------------------------- ammo

export function ammoBoxPrice(caliber: string, variant: string): number {
  return Math.round(pricePerRound(caliber, variant) * boxSize(caliber) * 100) / 100;
}

export function buyAmmo(kit: Kit, w: Wallet, caliber: string, variant: string, boxes = 1): Result {
  if (!AMMO_AVAILABLE[caliber]?.includes(variant)) return no('Not sold for this caliber');
  const price = Math.round(ammoBoxPrice(caliber, variant) * boxes * 100) / 100;
  if (w.cash < price) return no(`Not enough cash ($${price.toFixed(2)})`);
  w.cash = Math.round((w.cash - price) * 100) / 100;
  const key = ammoKey(caliber, variant);
  kit.ammo[key] = (kit.ammo[key] ?? 0) + boxSize(caliber) * boxes;
  return ok();
}

/** The ammo key a gun loads. */
export const loadedKey = (b: Build): string => ammoKey(buildCaliber(b).id, b.ammo);

/** Rounds you own of what a gun loads (both guns see the whole pool if they share it). */
export function roundsFor(kit: Kit, slot: WeaponSlot): number {
  return kit.ammo[loadedKey(kit.builds[slot])] ?? 0;
}

/**
 * The rounds each gun takes into a mission. Two guns loading the same ammo split it, the primary
 * taking the odd round; each carries its share separately. Without the secondary slot the primary
 * takes all of its ammo and the secondary none.
 */
export function loadoutRounds(kit: Kit): Record<WeaponSlot, number> {
  const p = loadedKey(kit.builds.primary);
  const s = loadedKey(kit.builds.secondary);
  const pool = (k: string) => kit.ammo[k] ?? 0;
  if (!kit.secondarySlot) return { primary: pool(p), secondary: 0 };
  if (p !== s) return { primary: pool(p), secondary: pool(s) };
  const half = Math.floor(pool(p) / 2);
  return { primary: pool(p) - half, secondary: half };
}

/**
 * Supplied ammo (the campaign): top up what each carried gun loads to `boxes` boxes, so every job
 * starts with it. Two guns loading the same rounds get a share each. Never takes rounds away.
 */
export function supplyAmmo(kit: Kit, boxes: number): void {
  const need: Record<string, number> = {};
  for (const slot of carriedSlots(kit)) {
    const b = kit.builds[slot];
    const k = loadedKey(b);
    need[k] = (need[k] ?? 0) + boxes * boxSize(buildCaliber(b).id);
  }
  for (const [k, n] of Object.entries(need)) kit.ammo[k] = Math.max(kit.ammo[k] ?? 0, n);
}

// ---------------------------------------------------------------- armor

export function buyArmor(kit: Kit, w: Wallet, id: string): Result {
  const a = ARMOR_BY_ID[id];
  if (!a) return no('Unknown armor');
  if (id in kit.armor.owned) return no('Already owned');
  if (w.cash < a.cost) return no(`Not enough cash ($${a.cost})`);
  w.cash -= a.cost;
  kit.armor.owned[id] = a.durability;
  kit.armor.equipped[a.zone] = id;
  return ok(`Bought and wearing ${a.name}`);
}

export function equipArmor(kit: Kit, zone: ZoneKind, id: string | null): Result {
  if (id === null) {
    delete kit.armor.equipped[zone];
    return ok();
  }
  if (!(id in kit.armor.owned)) return no('Not owned');
  if (ARMOR_BY_ID[id].zone !== zone) return no('Wrong zone');
  kit.armor.equipped[zone] = id;
  return ok();
}

export function repairPrice(id: string): number {
  return Math.round(ARMOR_BY_ID[id].cost * ARMOR_RULES.repairShare);
}

export function repairArmor(kit: Kit, w: Wallet, id: string): Result {
  const a = ARMOR_BY_ID[id];
  if (!(id in kit.armor.owned)) return no('Not owned');
  if (kit.armor.owned[id] >= a.durability) return no('Not damaged');
  const price = repairPrice(id);
  if (w.cash < price) return no(`Not enough cash ($${price})`);
  w.cash -= price;
  kit.armor.owned[id] = a.durability;
  return ok();
}

export function sellArmor(kit: Kit, w: Wallet, id: string, cfg: ShopConfig): Result {
  const a = ARMOR_BY_ID[id];
  if (!(id in kit.armor.owned)) return no('Not owned');
  delete kit.armor.owned[id];
  if (kit.armor.equipped[a.zone] === id) delete kit.armor.equipped[a.zone];
  w.cash += sellPrice(a.cost, cfg);
  return ok();
}

/** Armor worn into a mission, with current durability. */
export function wornArmor(kit: Kit): { id: string; durability: number }[] {
  return Object.values(kit.armor.equipped)
    .filter((id): id is string => !!id)
    .map((id) => ({ id, durability: kit.armor.owned[id] }));
}

export const ARMOR_IDS = ARMOR.map((a) => a.id);

// ---------------------------------------------------------------- cosmetics (appearance only)

export function buyCosmetic(kit: Kit, w: Wallet, slot: WeaponSlot, id: string, choice: Omit<CosmeticChoice, 'id'> = {}): Result {
  const c = COSMETIC[id];
  if (!c) return no('Unknown cosmetic');
  if (c.unlockDay && w.day < c.unlockDay) return no(`Unlocks at day ${c.unlockDay}`);
  if (locked(kit, slot)) return no(LOCKED);
  if (!kit.cosmetics.includes(id)) {
    if (w.cash < c.cost) return no(`Not enough cash ($${c.cost})`);
    w.cash -= c.cost;
    kit.cosmetics.push(id);
  }
  return equipCosmetic(kit, slot, id, choice);
}

/** Owned cosmetics can be worn on both guns. */
export function equipCosmetic(kit: Kit, slot: WeaponSlot, id: string, choice: Omit<CosmeticChoice, 'id'> = {}): Result {
  const c = COSMETIC[id];
  if (!kit.cosmetics.includes(id)) return no('Not owned');
  if (locked(kit, slot)) return no(LOCKED);
  const b = kit.builds[slot];
  kit.builds[slot] = { ...b, cosmetics: { ...b.cosmetics, [c.slot]: { id, ...choice } } };
  return ok();
}

/** The cosmetic worn in a cosmetic slot (the default if none chosen). */
export function cosmeticIn(b: Build, cosmeticSlot: string): CosmeticChoice {
  return b.cosmetics[cosmeticSlot] ?? { id: COSMETICS.find((c) => c.slot === cosmeticSlot && c.default)!.id };
}

// ---------------------------------------------------------------- gadgets

export function buyGadget(kit: Kit, w: Wallet, id: string): Result {
  const g = GADGET[id];
  if (!g) return no('Unknown gadget');
  if (!g.consumable && (kit.gadgets[id] ?? 0) > 0) return no('Already owned');
  if (w.cash < g.price) return no(`Not enough cash ($${g.price})`);
  w.cash -= g.price;
  kit.gadgets[id] = (kit.gadgets[id] ?? 0) + 1;
  kit.gadget ??= id;
  return ok(kit.gadget === id ? `Bought ${g.name} (in your gadget slot)` : `Bought ${g.name}`);
}

/** Put a gadget you own in the slot, or empty it (null). */
export function equipGadget(kit: Kit, id: string | null): Result {
  if (id !== null && !(kit.gadgets[id] > 0)) return no('Not owned');
  kit.gadget = id;
  return ok();
}

/** How many uses of the slotted gadget you take into a mission. */
export function gadgetUses(kit: Kit, reusableCharges: number): number {
  const g = kit.gadget ? GADGET[kit.gadget] : undefined;
  const have = g ? (kit.gadgets[g.id] ?? 0) : 0;
  if (!g || have <= 0) return 0;
  return g.consumable ? Math.min(g.carry, have) : reusableCharges;
}

/** The pawn shop buys gadgets back. */
export function sellGadget(kit: Kit, w: Wallet, id: string, cfg: ShopConfig): Result {
  const g = GADGET[id];
  if (!g || !(kit.gadgets[id] > 0)) return no('Not owned');
  kit.gadgets[id]--;
  if (kit.gadgets[id] === 0 && kit.gadget === id) kit.gadget = null;
  w.cash += sellPrice(g.price, cfg);
  return ok();
}

// ---------------------------------------------------------------- melee slot

/** Buy a melee weapon. It goes in the melee slot straight away. */
export function buyMelee(kit: Kit, w: Wallet, id: string): Result {
  const m = MELEE_BY_ID[id];
  if (!m) return no('Unknown weapon');
  if (kit.meleeOwned.includes(id)) return no('Already owned');
  if (w.cash < m.price) return no(`Not enough cash ($${m.price})`);
  w.cash -= m.price;
  kit.meleeOwned.push(id);
  kit.melee = id;
  return ok(`Bought ${m.name} (in your melee slot)`);
}

/** Carry a melee weapon you own, or none (null). */
export function equipMelee(kit: Kit, id: string | null): Result {
  if (id !== null && !kit.meleeOwned.includes(id)) return no('Not owned');
  kit.melee = id;
  return ok();
}

/** The pawn shop buys melee weapons back. */
export function sellMelee(kit: Kit, w: Wallet, id: string, cfg: ShopConfig): Result {
  const m = MELEE_BY_ID[id];
  if (!m || !kit.meleeOwned.includes(id)) return no('Not owned');
  kit.meleeOwned = kit.meleeOwned.filter((x) => x !== id);
  if (kit.melee === id) kit.melee = kit.meleeOwned[0] ?? null;
  w.cash += sellPrice(m.price, cfg);
  return ok();
}

// ---------------------------------------------------------------- after a mission

export interface KitUsage {
  roundsLeft: Partial<Record<WeaponSlot, number>>; // rounds carried home by each gun (guns sharing ammo add up)
  armor: Record<string, number>; // armor id -> durability left
  suppressorShots: Record<string, number>; // part id -> shots fired this mission
  gadgetsUsed?: Record<string, number>; // consumable gadget id -> how many used
}

export function applyUsage(kit: Kit, u: KitUsage): void {
  const left: Record<string, number> = {};
  for (const slot of Object.keys(u.roundsLeft) as WeaponSlot[]) {
    const k = loadedKey(kit.builds[slot]);
    left[k] = (left[k] ?? 0) + u.roundsLeft[slot]!;
  }
  Object.assign(kit.ammo, left);
  for (const [id, d] of Object.entries(u.armor)) if (id in kit.armor.owned) kit.armor.owned[id] = d;
  for (const [id, n] of Object.entries(u.suppressorShots)) kit.suppressorShots[id] = (kit.suppressorShots[id] ?? 0) + n;
  kit.gadgets ??= {};
  for (const [id, n] of Object.entries(u.gadgetsUsed ?? {})) {
    if (!GADGET[id]?.consumable) continue;
    kit.gadgets[id] = Math.max(0, (kit.gadgets[id] ?? 0) - n);
  }
}

/** Stats of a build with the kit's suppressor wear. */
export function kitStats(kit: Kit, slot: WeaponSlot) {
  return computeStats(kit.builds[slot], kit.suppressorShots);
}

/** The pawn shop buys ammo back by the box. */
export function sellAmmo(kit: Kit, w: Wallet, caliber: string, variant: string, cfg: ShopConfig): Result {
  const key = ammoKey(caliber, variant);
  const box = boxSize(caliber);
  if ((kit.ammo[key] ?? 0) < box) return no(`You need a full box (${box} rounds) to sell`);
  kit.ammo[key] -= box;
  w.cash = Math.round((w.cash + ammoBoxPrice(caliber, variant) * cfg.sellShare) * 100) / 100;
  return ok();
}

// ---------------------------------------------------------------- old saves

/**
 * A kit from before the rifle and pistol became one gun: the rifle becomes the primary and the
 * pistol the secondary; old part and cosmetic ids become today's. Mutates and returns the kit.
 */
export function migrateKit(kit: Kit): Kit {
  const old = (kit.builds ?? {}) as unknown as Record<string, unknown>;
  // Kits saved before the secondary slot had to be bought always carried two guns (and owned the
  // rifle parts): they keep both. Later kits own the rifle parts only if they bought them.
  const beforeSlot = typeof kit.secondarySlot !== 'boolean';
  if (beforeSlot) kit.secondarySlot = true;
  kit.builds =
    'primary' in old
      ? { primary: migrateBuild(old.primary, 'rifle'), secondary: migrateBuild(old.secondary, 'pistol') }
      : { primary: migrateBuild(old.rifle, 'rifle'), secondary: migrateBuild(old.pistol, 'pistol') };
  // Still locked: the slot holds the plain pistol it will come with.
  if (!kit.secondarySlot) kit.builds.secondary = { ...starterBuild('pistol'), cosmetics: kit.builds.secondary.cosmetics };
  kit.owned = migrateOwnedParts(kit.owned ?? [], beforeSlot ? [] : NOT_STARTING_PARTS);
  for (const slot of carriedSlots(kit)) for (const id of Object.values(kit.builds[slot].parts)) if (!kit.owned.includes(id)) kit.owned.push(id);
  const shots: Record<string, number> = {};
  for (const [id, n] of Object.entries(kit.suppressorShots ?? {})) {
    const now = migratePartId(id);
    if (now) shots[now] = Math.max(shots[now] ?? 0, n);
  }
  kit.suppressorShots = shots;
  const cos = new Set((kit.cosmetics ?? []).map(migrateCosmeticId).filter((id): id is string => !!id));
  for (const c of COSMETICS) if (c.default) cos.add(c.id);
  for (const slot of WEAPON_SLOTS) for (const c of Object.values(kit.builds[slot].cosmetics)) cos.add(c.id);
  kit.cosmetics = [...cos];
  // Kits from before the melee slot get the knife every run now starts with.
  if (!Array.isArray(kit.meleeOwned)) kit.meleeOwned = [STARTING_MELEE];
  kit.meleeOwned = kit.meleeOwned.filter((id) => MELEE_BY_ID[id]);
  if (kit.melee === undefined) kit.melee = kit.meleeOwned[0] ?? null;
  if (kit.melee !== null && !kit.meleeOwned.includes(kit.melee)) kit.melee = kit.meleeOwned[0] ?? null;
  return kit;
}
