import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { PART } from '../src/data/weaponParts';
import { newGun, startReload, totalRounds, updateGun, type GunState } from '../src/logic/firearm';
import {
  applyUsage,
  buyAmmo,
  buyArmor,
  buyCosmetic,
  buyPart,
  installPart,
  newKit,
  repackSuppressor,
  repairArmor,
  repairPrice,
  roundsFor,
  sellArmor,
  sellPart,
  setAmmo,
  setBarrel,
  setLayout,
  wornArmor,
  type Wallet,
} from '../src/logic/kit';
import { computeStats, starterBuild, type Build } from '../src/logic/weapons';

const S = CONFIG.shop;
const wallet = (cash = 10000, day = 1): Wallet => ({ cash, day });

describe('workbench', () => {
  it('a new kit owns the starter parts, two starter weapons and starting ammo', () => {
    const k = newKit(S);
    expect(k.builds.rifle).toEqual(starterBuild('rifle'));
    expect(roundsFor(k, 'rifle')).toBe(S.startingAmmo['556:fmj']);
    expect(roundsFor(k, 'pistol')).toBe(S.startingAmmo['9mm:fmj']);
    expect(wornArmor(k)).toEqual([]);
  });

  it('buying a part costs its price and fits it when it can', () => {
    const k = newKit(S);
    const w = wallet(1000);
    expect(buyPart(k, w, 'r_op_dot').ok).toBe(true);
    expect(w.cash).toBe(910);
    expect(k.builds.rifle.parts.optic).toBe('r_op_dot');
    expect(buyPart(k, w, 'r_op_dot').ok).toBe(false); // already owned
    expect(buyPart(k, wallet(10), 'r_op_4x').ok).toBe(false); // too poor
  });

  it('a part that does not fit is still bought but not fitted', () => {
    const k = newKit(S);
    const w = wallet();
    const r = buyPart(k, w, 'r_ch_762x51');
    expect(r.ok).toBe(true);
    expect(k.owned).toContain('r_ch_762x51');
    expect(k.builds.rifle.parts.chambering).toBe('r_ch_556');
    // Fitting a bolt action afterwards works, and then the kit can be fitted.
    buyPart(k, w, 'r_act_bolt');
    expect(installPart(k, 'rifle', 'r_ch_762x51').ok).toBe(true);
  });

  it('the pawn shop buys parts back at 40%, but not fitted or starter-only parts', () => {
    const k = newKit(S);
    const w = wallet(1000);
    buyPart(k, w, 'r_op_dot');
    expect(sellPart(k, w, 'r_op_dot', S).ok).toBe(false); // fitted
    installPart(k, 'rifle', 'r_op_iron');
    expect(sellPart(k, w, 'r_op_dot', S).ok).toBe(true);
    expect(w.cash).toBe(910 + 36);
    expect(sellPart(k, w, 'r_act_semi', S).ok).toBe(false); // no price
    expect(sellPart(k, w, 'r_bar_std', S).ok).toBe(false); // the starter barrel cannot be sold
  });

  it('barrel length is free to change within the profile and the 42 in limit', () => {
    const k = newKit(S);
    const w = wallet(2000);
    expect(setBarrel(k, 'rifle', 26).ok).toBe(false); // the standard profile stops at 20 in
    expect(setBarrel(k, 'rifle', 12).ok).toBe(true);
    expect(k.builds.rifle.barrelIn).toBe(12);
    buyPart(k, w, 'r_bar_long'); // 14 to 26 in: the 12 in barrel is lengthened to fit
    expect(k.builds.rifle).toMatchObject({ parts: { barrel: 'r_bar_long' }, barrelIn: 14 });
    expect(setBarrel(k, 'rifle', 26).ok).toBe(true); // conventional: 13 + 26 = 39 in
    buyPart(k, w, 'r_mz_sup'); // 5 in more would be 44 in: the barrel is cut to 24 in
    expect(k.builds.rifle.barrelIn).toBe(24);
    expect(setLayout(k, 'bullpup').ok).toBe(true);
    expect(setBarrel(k, 'rifle', 26).ok).toBe(true); // 5 + 26 + 5 = 36 in as a bullpup
    expect(setLayout(k, 'conventional').ok).toBe(true);
    expect(k.builds.rifle.barrelIn).toBe(24);
    expect(w.cash).toBe(2000 - 520 - 450); // only the parts cost money
  });

  it('ammo: boxes of 30 (rifle) and 50 (pistol), only variants sold for the caliber', () => {
    const k = newKit(S);
    const w = wallet(200);
    expect(buyAmmo(k, w, 'rifle', '556', 'fmj').ok).toBe(true);
    expect(w.cash).toBeCloseTo(164);
    expect(k.ammo['556:fmj']).toBe(S.startingAmmo['556:fmj'] + 30);
    expect(buyAmmo(k, w, 'pistol', '9mm', 'll').ok).toBe(true);
    expect(k.ammo['9mm:ll']).toBe(50);
    expect(buyAmmo(k, w, 'rifle', '762x51', 'tranq').ok).toBe(false);
    expect(setAmmo(k, 'pistol', 'll').ok).toBe(true);
    expect(roundsFor(k, 'pistol')).toBe(50);
    expect(setAmmo(k, 'rifle', 'll').ok).toBe(true); // rubber is made for every caliber
  });

  it('armor: buy, wear, repair at 35%, sell at 40%', () => {
    const k = newKit(S);
    const w = wallet(2000);
    expect(buyArmor(k, w, 'chest_2').ok).toBe(true);
    expect(w.cash).toBe(1480);
    expect(wornArmor(k)).toEqual([{ id: 'chest_2', durability: 2 }]);
    applyUsage(k, { roundsLeft: {}, armor: { chest_2: 0 }, suppressorShots: {} });
    expect(repairPrice('chest_2')).toBe(182);
    expect(repairArmor(k, w, 'chest_2').ok).toBe(true);
    expect(k.armor.owned.chest_2).toBe(2);
    expect(sellArmor(k, w, 'chest_2', S).ok).toBe(true);
    expect(w.cash).toBe(1480 - 182 + 208);
    expect(wornArmor(k)).toEqual([]);
  });

  it('suppressors wear with use and repack for 30% of the price', () => {
    const k = newKit(S);
    const w = wallet(1000);
    buyPart(k, w, 'r_mz_sup');
    applyUsage(k, { roundsLeft: {}, armor: {}, suppressorShots: { r_mz_sup: 500 } });
    expect(k.suppressorShots.r_mz_sup).toBe(500);
    const before = w.cash;
    expect(repackSuppressor(k, w, 'r_mz_sup', S).ok).toBe(true);
    expect(before - w.cash).toBe(135);
    expect(k.suppressorShots.r_mz_sup).toBe(0);
  });

  it('cosmetics only change looks, and gold is locked until day 50', () => {
    const k = newKit(S);
    const before = computeStats(k.builds.rifle);
    expect(buyCosmetic(k, wallet(1000, 10), 'r_finish_gold').ok).toBe(false);
    expect(buyCosmetic(k, wallet(1000, 50), 'r_finish_gold').ok).toBe(true);
    expect(buyCosmetic(k, wallet(1000), 'r_engraving_custom', { text: 'RENT IS DUE' }).ok).toBe(true);
    expect(k.builds.rifle.cosmetics.engraving.text).toBe('RENT IS DUE');
    expect(computeStats(k.builds.rifle)).toEqual(before);
  });

  it('after a mission the rounds left are what you carry', () => {
    const k = newKit(S);
    applyUsage(k, { roundsLeft: { rifle: 61 }, armor: {}, suppressorShots: {} });
    expect(roundsFor(k, 'rifle')).toBe(61);
  });
});

describe('firearm', () => {
  const stats = (parts: Record<string, string> = {}, weapon: 'rifle' | 'pistol' = 'rifle') => {
    const b: Build = { ...starterBuild(weapon), parts: { ...starterBuild(weapon).parts, ...parts } };
    return computeStats(b);
  };
  const ready = (g: GunState) => ((g.readyLeft = 0), g);
  const hold = (g: GunState, s: ReturnType<typeof stats>, seconds: number) => {
    let shots = 0;
    for (let t = 0; t < seconds; t += 1 / 120) shots += updateGun(g, s, { down: true, pressed: false }, 1 / 120, 8).shots;
    return shots;
  };

  it('loads a magazine from the rounds carried and cannot fire until raised', () => {
    const s = stats();
    const g = newGun(s, 45);
    expect([g.mag, g.reserve]).toEqual([30, 15]);
    expect(updateGun(g, s, { down: true, pressed: true }, 0.01, 8).shots).toBe(0); // still raising
    ready(g);
    expect(updateGun(g, s, { down: true, pressed: true }, 0.01, 8).shots).toBe(1);
  });

  it('semi-auto: one shot per press, limited by the rate', () => {
    const s = stats();
    const g = ready(newGun(s, 90));
    expect(hold(g, s, 1)).toBe(0); // holding does not refire
    updateGun(g, s, { down: true, pressed: true }, 0.01, 8);
    expect(updateGun(g, s, { down: true, pressed: true }, 0.01, 8).shots).toBe(0); // 240 RPM = 0.25 s
  });

  it('full-auto empties a magazine at its rate; recoil builds while holding', () => {
    const s = stats({ action: 'r_act_auto' });
    const g = ready(newGun(s, 90));
    expect(hold(g, s, 1)).toBe(10); // 600 RPM
    const r = updateGun(g, s, { down: true, pressed: false }, 0.001, 8);
    expect(r.recoilMul).toBeCloseTo(1.35);
    expect(r.holdSpread).toBeCloseTo(0.2);
  });

  it('burst fires three quick rounds per press', () => {
    const s = stats({ action: 'r_act_burst' });
    const g = ready(newGun(s, 90));
    let shots = updateGun(g, s, { down: true, pressed: true }, 1 / 120, 8).shots;
    shots += hold(g, s, 0.3);
    expect(shots).toBe(3);
  });

  it('reloading takes the reload time and refills from the reserve', () => {
    const s = stats();
    const g = ready(newGun(s, 40));
    hold(g, s, 0); // nothing
    g.mag = 5;
    expect(startReload(g, s)).toBe(true);
    updateGun(g, s, { down: false, pressed: false }, s.reload - 0.01, 8);
    expect(g.mag).toBe(5);
    updateGun(g, s, { down: false, pressed: false }, 0.02, 8);
    expect(g.mag).toBe(15); // 5 + the 10 in reserve
    expect(totalRounds(g)).toBe(15);
  });

  it('dual clamp: a quick swap to the second magazine, then a full reload', () => {
    const s = stats({ magazine: 'r_mag_dual' });
    const g = ready(newGun(s, 90));
    expect([g.mag, g.spare, g.reserve]).toEqual([30, 30, 30]);
    g.mag = 0;
    startReload(g, s);
    expect(g.reloading).toBeCloseTo(1.0);
    updateGun(g, s, { down: false, pressed: false }, 1.01, 8);
    expect([g.mag, g.spare]).toEqual([30, 0]);
    g.mag = 0;
    startReload(g, s);
    expect(g.reloading).toBeCloseTo(2.2);
  });

  it('revolvers load by hand: 0.6 s a round, at most the full 2.8 s', () => {
    const s = stats({ action: 'p_act_revolver' }, 'pistol');
    const g = ready(newGun(s, 30));
    g.reserve += g.mag - 4;
    g.mag = 4;
    startReload(g, s);
    expect(g.reloading).toBeCloseTo(1.2);
    g.reloading = 0;
    g.mag = 0;
    startReload(g, s);
    expect(g.reloading).toBeCloseTo(2.8);
  });

  it('an empty magazine reports empty instead of firing', () => {
    const s = stats();
    const g = ready(newGun(s, 0));
    const r = updateGun(g, s, { down: true, pressed: true }, 0.01, 8);
    expect(r).toMatchObject({ shots: 0, empty: true });
    expect(startReload(g, s)).toBe(false);
  });

  it('every part in the data has a slot its weapon uses', () => {
    for (const p of Object.values(PART)) expect(['rifle', 'pistol']).toContain(p.weapon);
  });
});
