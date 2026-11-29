// The player's kit in a run: owned parts, the two weapon builds, ammo, armor and cosmetics,
// and every workbench action (buy, install, sell, repair, ...). No Phaser here.
import type { ZoneKind } from '../config';
import { ARMOR, ARMOR_BY_ID, ARMOR_RULES } from '../data/armor';
import { AMMO_AVAILABLE, AMMO_VARIANTS, BOX_SIZE, ammoKey, pricePerRound, type WeaponKind } from '../data/calibers';
import { GADGET } from '../data/gadgets';
import { COSMETIC, COSMETICS, PART, PARTS } from '../data/weaponParts';
import { buildCaliber, computeStats, starterBuild, tryInstall, trySetBarrel, trySetLayout, type Build, type CosmeticChoice } from './weapons';
import type { RifleLayout } from '../data/weaponParts';

export interface Kit {
  owned: string[]; // part ids
  builds: Record<WeaponKind, Build>;
  ammo: Record<string, number>; // "caliber:variant" -> rounds
  armor: {
    owned: Record<string, number>; // armor id -> durability left
    equipped: Partial<Record<ZoneKind, string>>;
  };
  cosmetics: string[]; // owned cosmetic ids
  suppressorShots: Record<string, number>; // part id -> shots fired through it
  gadgets: Record<string, number>; // gadget id -> how many you own (the taser: 1 if owned)
  gadget: string | null; // the one in your gadget slot
}

export interface ShopConfig {
  sellShare: number;
  repackShare: number;
  startingAmmo: Record<string, number>;
}

/** What a shop action needs from the run. */
export interface Wallet {
  cash: number;
  day: number;
}

export type Result = { ok: true; note?: string } | { ok: false; reason: string };
const ok = (note?: string): Result => ({ ok: true, note });
const no = (reason: string): Result => ({ ok: false, reason });

export function newKit(cfg: ShopConfig): Kit {
  return {
    owned: PARTS.filter((p) => p.starter).map((p) => p.id),
    builds: { rifle: starterBuild('rifle'), pistol: starterBuild('pistol') },
    ammo: { ...cfg.startingAmmo },
    armor: { owned: {}, equipped: {} },
    cosmetics: COSMETICS.filter((c) => c.default).map((c) => c.id),
    suppressorShots: {},
    gadgets: {},
    gadget: null,
  };
}

const installed = (kit: Kit, id: string) => Object.values(kit.builds).some((b) => Object.values(b.parts).includes(id));

export function sellPrice(cost: number, cfg: ShopConfig): number {
  return Math.round(cost * cfg.sellShare);
}

// ---------------------------------------------------------------- parts

/** Buy a part. If it fits the current build it is installed straight away. */
export function buyPart(kit: Kit, w: Wallet, id: string): Result {
  const p = PART[id];
  if (!p) return no('Unknown part');
  if (kit.owned.includes(id)) return no('Already owned');
  if (p.cost === null) return no('Not sold');
  if (w.cash < p.cost) return no(`Not enough cash ($${p.cost})`);
  w.cash -= p.cost;
  kit.owned.push(id);
  const r = installPart(kit, p.weapon, id);
  return r.ok ? ok(`Bought and fitted ${p.name}`) : ok(`Bought ${p.name} (not fitted: ${r.reason})`);
}

export function installPart(kit: Kit, weapon: WeaponKind, id: string): Result {
  if (!kit.owned.includes(id)) return no('Not owned');
  const check = tryInstall(kit.builds[weapon], id, new Set(kit.owned));
  if (!check.ok) return no(check.reason!);
  kit.builds[weapon] = check.build;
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

/** Cut a weapon's barrel to a length (free: the barrel profile is what you pay for). */
export function setBarrel(kit: Kit, weapon: WeaponKind, barrelIn: number): Result {
  const check = trySetBarrel(kit.builds[weapon], barrelIn);
  if (!check.ok) return no(check.reason!);
  kit.builds[weapon] = check.build;
  return ok();
}

/** Put the rifle's magazine in front of the trigger (conventional) or behind it (bullpup). */
export function setLayout(kit: Kit, layout: RifleLayout): Result {
  const check = trySetLayout(kit.builds.rifle, layout);
  if (!check.ok) return no(check.reason!);
  kit.builds.rifle = check.build;
  return ok(check.swaps.length ? `Also: ${check.swaps.join(', ')}` : undefined);
}

/** Choose which ammo variant a weapon loads. */
export function setAmmo(kit: Kit, weapon: WeaponKind, variant: string): Result {
  const cal = buildCaliber(kit.builds[weapon]);
  if (!AMMO_AVAILABLE[cal.id].includes(variant)) return no(`${AMMO_VARIANTS[variant].name} is not made for ${cal.name}`);
  kit.builds[weapon] = { ...kit.builds[weapon], ammo: variant };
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

export function ammoBoxPrice(weapon: WeaponKind, caliber: string, variant: string): number {
  return Math.round(pricePerRound(caliber, variant) * BOX_SIZE[weapon] * 100) / 100;
}

export function buyAmmo(kit: Kit, w: Wallet, weapon: WeaponKind, caliber: string, variant: string, boxes = 1): Result {
  if (!AMMO_AVAILABLE[caliber]?.includes(variant)) return no('Not sold for this caliber');
  const price = Math.round(ammoBoxPrice(weapon, caliber, variant) * boxes * 100) / 100;
  if (w.cash < price) return no(`Not enough cash ($${price.toFixed(2)})`);
  w.cash = Math.round((w.cash - price) * 100) / 100;
  const key = ammoKey(caliber, variant);
  kit.ammo[key] = (kit.ammo[key] ?? 0) + BOX_SIZE[weapon] * boxes;
  return ok();
}

/** Rounds you carry for a weapon's loaded caliber and variant. */
export function roundsFor(kit: Kit, weapon: WeaponKind): number {
  const b = kit.builds[weapon];
  return kit.ammo[ammoKey(buildCaliber(b).id, b.ammo)] ?? 0;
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

export function buyCosmetic(kit: Kit, w: Wallet, id: string, choice: Omit<CosmeticChoice, 'id'> = {}): Result {
  const c = COSMETIC[id];
  if (!c) return no('Unknown cosmetic');
  if (c.unlockDay && w.day < c.unlockDay) return no(`Unlocks at day ${c.unlockDay}`);
  if (!kit.cosmetics.includes(id)) {
    if (w.cash < c.cost) return no(`Not enough cash ($${c.cost})`);
    w.cash -= c.cost;
    kit.cosmetics.push(id);
  }
  return equipCosmetic(kit, id, choice);
}

export function equipCosmetic(kit: Kit, id: string, choice: Omit<CosmeticChoice, 'id'> = {}): Result {
  const c = COSMETIC[id];
  if (!kit.cosmetics.includes(id)) return no('Not owned');
  const b = kit.builds[c.weapon];
  kit.builds[c.weapon] = { ...b, cosmetics: { ...b.cosmetics, [c.slot]: { id, ...choice } } };
  return ok();
}

/** The cosmetic worn in a slot (the default if none chosen). */
export function cosmeticIn(b: Build, slot: string): CosmeticChoice {
  return b.cosmetics[slot] ?? { id: COSMETICS.find((c) => c.weapon === b.weapon && c.slot === slot && c.default)!.id };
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

// ---------------------------------------------------------------- after a mission

export interface KitUsage {
  roundsLeft: Partial<Record<WeaponKind, number>>; // rounds carried home for each weapon's loaded ammo
  armor: Record<string, number>; // armor id -> durability left
  suppressorShots: Record<string, number>; // part id -> shots fired this mission
  gadgetsUsed?: Record<string, number>; // consumable gadget id -> how many used
}

export function applyUsage(kit: Kit, u: KitUsage): void {
  for (const w of Object.keys(u.roundsLeft) as WeaponKind[]) {
    const b = kit.builds[w];
    kit.ammo[ammoKey(buildCaliber(b).id, b.ammo)] = u.roundsLeft[w]!;
  }
  for (const [id, d] of Object.entries(u.armor)) if (id in kit.armor.owned) kit.armor.owned[id] = d;
  for (const [id, n] of Object.entries(u.suppressorShots)) kit.suppressorShots[id] = (kit.suppressorShots[id] ?? 0) + n;
  kit.gadgets ??= {};
  for (const [id, n] of Object.entries(u.gadgetsUsed ?? {})) {
    if (!GADGET[id]?.consumable) continue;
    kit.gadgets[id] = Math.max(0, (kit.gadgets[id] ?? 0) - n);
  }
}

/** Stats of a build with the kit's suppressor wear. */
export function kitStats(kit: Kit, weapon: WeaponKind) {
  return computeStats(kit.builds[weapon], kit.suppressorShots);
}

/** The pawn shop buys ammo back by the box. */
export function sellAmmo(kit: Kit, w: Wallet, weapon: WeaponKind, caliber: string, variant: string, cfg: ShopConfig): Result {
  const key = ammoKey(caliber, variant);
  const box = BOX_SIZE[weapon];
  if ((kit.ammo[key] ?? 0) < box) return no(`You need a full box (${box} rounds) to sell`);
  kit.ammo[key] -= box;
  w.cash = Math.round((w.cash + ammoBoxPrice(weapon, caliber, variant) * cfg.sellShare) * 100) / 100;
  return ok();
}
