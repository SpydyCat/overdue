import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { PART, PARTS, SLOTS } from '../src/data/weaponParts';
import { newKit, type Wallet } from '../src/logic/kit';
import {
  cleanPresetName,
  equipPreset,
  isPreset,
  matchesPreset,
  presetBuild,
  presetCost,
  presetFromBuild,
  presetMissing,
  presetPrice,
  presetProblems,
  type WeaponPreset,
} from '../src/logic/presets';
import { starterBuild, tryInstall, type Build } from '../src/logic/weapons';

const S = CONFIG.shop;
const wallet = (cash = 100000): Wallet => ({ cash, day: 1 });

/** A rifle with every bought part that will fit, one slot at a time (as if everything were owned). */
function loadedRifle(): Build {
  const all = new Set(PARTS.map((p) => p.id));
  let b = starterBuild('rifle');
  for (const p of PARTS) {
    if (p.weapon !== 'rifle' || !p.cost || p.slot === 'chambering' || p.slot === 'action') continue;
    if (b.parts[p.slot] !== starterBuild('rifle').parts[p.slot]) continue; // one bought part per slot
    const check = tryInstall(b, p.id, all);
    if (check.ok) b = check.build;
  }
  return b;
}

const sumParts = (b: Build) => SLOTS[b.weapon].reduce((s, slot) => s + (PART[b.parts[slot]].cost ?? 0), 0);

describe('weapon presets', () => {
  it('a preset round-trips its build, without cosmetics', () => {
    const b = { ...loadedRifle(), layout: 'conventional' as const, cosmetics: { finish: { id: 'r_fin_tan' } } };
    const p = presetFromBuild('a', 'Mine', b);
    expect(presetBuild(p, b.cosmetics)).toEqual(b);
    expect(matchesPreset(p, b)).toBe(true);
    expect(matchesPreset(p, { ...b, barrelIn: b.barrelIn + 1 })).toBe(false);
    expect(presetProblems(p)).toEqual([]);
  });

  it("a weapon's price is the sum of every part on it", () => {
    const b = loadedRifle();
    const p = presetFromBuild('a', 'Mine', b);
    expect(presetPrice(p)).toBe(sumParts(b));
    expect(presetPrice(p)).toBeGreaterThan(0);
    expect(presetPrice(presetFromBuild('s', 'Starter', starterBuild('rifle')))).toBe(sumParts(starterBuild('rifle')));
  });

  it('equipping buys only the parts you are missing, then fits the whole build', () => {
    const kit = newKit(S);
    const b = loadedRifle();
    const p = presetFromBuild('a', 'Mine', b);
    const missing = presetMissing(p, kit.owned);
    expect(missing.length).toBeGreaterThan(0);
    // Own one of them already: it is not charged again.
    const ownedOne = missing[0];
    kit.owned.push(ownedOne);
    const cost = presetCost(p, kit.owned);
    const ownedValue = SLOTS.rifle.filter((slot) => kit.owned.includes(p.parts[slot])).reduce((sum, slot) => sum + (PART[p.parts[slot]].cost ?? 0), 0);
    expect(cost).toBe(presetPrice(p) - ownedValue);
    expect(cost).toBeLessThan(presetPrice(p));
    const w = wallet(cost + 5);
    const r = equipPreset(kit, w, p);
    expect(r.ok).toBe(true);
    expect(w.cash).toBe(5);
    expect(matchesPreset(p, kit.builds.rifle)).toBe(true);
    expect(presetMissing(p, kit.owned)).toEqual([]);
    expect(kit.owned.filter((id) => id === ownedOne)).toHaveLength(1);
  });

  it('equipping again costs nothing', () => {
    const kit = newKit(S);
    const p = presetFromBuild('a', 'Mine', loadedRifle());
    equipPreset(kit, wallet(), p);
    kit.builds.rifle = starterBuild('rifle');
    const w = wallet(0);
    expect(equipPreset(kit, w, p).ok).toBe(true);
    expect(w.cash).toBe(0);
    expect(matchesPreset(p, kit.builds.rifle)).toBe(true);
  });

  it('without the cash for every missing part nothing is bought', () => {
    const kit = newKit(S);
    const p = presetFromBuild('a', 'Mine', loadedRifle());
    const before = structuredClone(kit);
    const w = wallet(presetCost(p, kit.owned) - 1);
    const r = equipPreset(kit, w, p);
    expect(r.ok).toBe(false);
    expect(kit).toEqual(before);
    expect(w.cash).toBe(presetCost(p, kit.owned) - 1);
  });

  it('keeps the cosmetics already on your weapon', () => {
    const kit = newKit(S);
    kit.builds.rifle = { ...kit.builds.rifle, cosmetics: { finish: { id: 'r_fin_tan' } } };
    equipPreset(kit, wallet(), presetFromBuild('a', 'Mine', loadedRifle()));
    expect(kit.builds.rifle.cosmetics).toEqual({ finish: { id: 'r_fin_tan' } });
  });

  it('says when you have no rounds for the ammo it loads', () => {
    const kit = newKit(S);
    kit.ammo = {};
    const r = equipPreset(kit, wallet(), presetFromBuild('a', 'Mine', starterBuild('pistol')));
    expect(r.ok && r.note).toMatch(/No .* rounds/);
  });

  it('refuses presets whose parts no longer exist or are in the wrong slot', () => {
    const p = presetFromBuild('a', 'Mine', starterBuild('rifle'));
    const gone: WeaponPreset = { ...p, parts: { ...p.parts, optic: 'r_opt_removed' } };
    expect(presetProblems(gone)[0]).toMatch(/Unknown part/);
    const wrong: WeaponPreset = { ...p, parts: { ...p.parts, optic: p.parts.stock } };
    expect(presetProblems(wrong)[0]).toMatch(/does not go/);
    const kit = newKit(S);
    const w = wallet();
    expect(equipPreset(kit, w, gone).ok).toBe(false);
    expect(w.cash).toBe(100000);
  });

  it('names are tidied, and saved data is checked before use', () => {
    expect(cleanPresetName('  my   gun  ', 'Rifle 1')).toBe('my gun');
    expect(cleanPresetName('   ', 'Rifle 1')).toBe('Rifle 1');
    expect(cleanPresetName('x'.repeat(80), 'R')).toHaveLength(32);
    expect(isPreset(presetFromBuild('a', 'Mine', starterBuild('pistol')))).toBe(true);
    expect(isPreset({ id: 'a', name: 'b', weapon: 'shotgun' })).toBe(false);
    expect(isPreset(null)).toBe(false);
  });
});

