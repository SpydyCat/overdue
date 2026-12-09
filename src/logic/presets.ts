// Weapon presets: a saved build (parts, barrel length, layout, loaded ammo) the player keeps across
// runs. In a run, a preset is bought and fitted to either gun in one go: a gun costs the sum of
// every part on it, and you pay for the parts you do not own yet. No Phaser here.
import { AMMO_VARIANTS, ammoKey } from '../data/calibers';
import { PART, SECONDARY_SLOT_PARTS, SLOTS, type RifleLayout, type Slot } from '../data/weaponParts';
import type { Kit, Result, Wallet } from './kit';
import { buildCaliber, buildProblems, migrateBuild, type Build, type CosmeticChoice, type WeaponSlot } from './weapons';

export interface WeaponPreset {
  id: string;
  name: string;
  parts: Record<Slot, string>; // slot -> part id
  barrelIn: number;
  layout: RifleLayout;
  ammo: string; // the ammo variant it loads
}

export const PRESET_NAME_MAX = 32;

export function cleanPresetName(name: string, fallback: string): string {
  const n = name.replace(/\s+/g, ' ').trim().slice(0, PRESET_NAME_MAX);
  return n || fallback;
}

/** A preset from a build (cosmetics are not part of a preset: they stay with your gun). */
export function presetFromBuild(id: string, name: string, b: Build): WeaponPreset {
  return { id, name, parts: { ...b.parts }, barrelIn: b.barrelIn, layout: b.layout, ammo: b.ammo };
}

/** The build a preset makes, wearing the given cosmetics. */
export function presetBuild(p: WeaponPreset, cosmetics: Record<string, CosmeticChoice> = {}): Build {
  return { parts: { ...p.parts }, barrelIn: p.barrelIn, layout: p.layout, ammo: p.ammo, cosmetics };
}

/** Everything that stops a preset being used (parts removed from the game, rule changes, ...). */
export function presetProblems(p: WeaponPreset): string[] {
  const out: string[] = [];
  for (const slot of SLOTS) {
    const part = PART[p.parts[slot]];
    if (!part) out.push(`Unknown part in ${slot}: ${p.parts[slot] ?? 'none'}`);
    else if (part.slot !== slot) out.push(`${part.name} does not go in the ${slot}`);
  }
  if (!AMMO_VARIANTS[p.ammo]) out.push(`Unknown ammo: ${p.ammo}`);
  return out.length ? out : buildProblems(presetBuild(p));
}

/** The gun's price: the sum of every part on it (starter parts that are never sold count as 0). */
export function presetPrice(p: WeaponPreset): number {
  return SLOTS.reduce((sum, slot) => sum + (PART[p.parts[slot]]?.cost ?? 0), 0);
}

/** Parts on the preset you do not own yet. */
export function presetMissing(p: WeaponPreset, owned: readonly string[]): string[] {
  const have = new Set(owned);
  return [...new Set(SLOTS.map((slot) => p.parts[slot]))].filter((id) => !have.has(id));
}

/** What equipping it costs you now: the parts you are missing. */
export function presetCost(p: WeaponPreset, owned: readonly string[]): number {
  return presetMissing(p, owned).reduce((sum, id) => sum + (PART[id]?.cost ?? 0), 0);
}

/** True when the build is exactly the preset (ignoring cosmetics). */
export function matchesPreset(p: WeaponPreset, b: Build): boolean {
  return p.barrelIn === b.barrelIn && p.ammo === b.ammo && p.layout === b.layout && SLOTS.every((slot) => p.parts[slot] === b.parts[slot]);
}

/**
 * One button: buy every part you are missing and fit the preset to a gun. Nothing is bought unless
 * the whole preset can be fitted. Ammo is not included: the note says if you have none for it.
 */
export function equipPreset(kit: Kit, w: Wallet, p: WeaponPreset, slot: WeaponSlot): Result {
  if (slot === 'secondary' && !kit.secondarySlot) return { ok: false, reason: 'The secondary slot is locked: buy it first' };
  const problems = presetProblems(p);
  if (problems.length) return { ok: false, reason: `${p.name}: ${problems[0]}` };
  const missing = presetMissing(p, kit.owned);
  const unsold = missing.find((id) => PART[id].cost === null);
  if (unsold) {
    const how = SECONDARY_SLOT_PARTS.includes(unsold) ? 'comes with the secondary slot' : 'is not sold';
    return { ok: false, reason: `${PART[unsold].name} ${how}` };
  }
  const cost = presetCost(p, kit.owned);
  if (w.cash < cost) return { ok: false, reason: `Not enough cash: ${p.name} needs $${cost} of parts` };
  w.cash -= cost;
  kit.owned.push(...missing);
  kit.builds[slot] = presetBuild(p, kit.builds[slot].cosmetics);
  const b = kit.builds[slot];
  const cal = buildCaliber(b);
  const rounds = kit.ammo[ammoKey(cal.id, b.ammo)] ?? 0;
  const bought = missing.length ? `Bought ${missing.length} part${missing.length > 1 ? 's' : ''} for $${cost} and fitted` : 'Fitted';
  const ammo = rounds > 0 ? '' : ` No ${cal.name} ${AMMO_VARIANTS[b.ammo].short} rounds: buy some in Ammo.`;
  return { ok: true, note: `${bought} ${p.name}.${ammo}` };
}

/**
 * Saved data as a preset, or null (storage can hold anything). Presets saved before the rifle and
 * pistol became one gun come back with today's parts.
 */
export function readPreset(x: unknown): WeaponPreset | null {
  const p = x as Partial<WeaponPreset> & { weapon?: string };
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || typeof p.name !== 'string' || !p.parts || typeof p.parts !== 'object') return null;
  if (typeof p.barrelIn !== 'number' || typeof p.ammo !== 'string') return null;
  const b = migrateBuild(p, p.weapon === 'pistol' ? 'pistol' : 'rifle');
  return presetFromBuild(p.id, p.name, b);
}
