import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { NOT_STARTING_PARTS, PART, SLOTS } from '../src/data/weaponParts';
import { newGun, startReload, totalRounds, updateGun, type GunState } from '../src/logic/firearm';
import {
  applyUsage,
  buyAmmo,
  buyArmor,
  buyCosmetic,
  buyPart,
  buySecondarySlot,
  carriedSlots,
  equipCosmetic,
  installPart,
  loadoutRounds,
  migrateKit,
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
  stripGun,
  stripValue,
  strippable,
  wornArmor,
  type Kit,
  type Wallet,
} from '../src/logic/kit';
import { computeStats, starterBuild, type Build } from '../src/logic/weapons';
import { twoGunKit } from './helpers';

const S = CONFIG.shop;
const wallet = (cash = 10000, day = 1): Wallet => ({ cash, day });

describe('workbench', () => {
  it('a new kit is one 9mm pistol in the primary slot, with only 9mm ammo and no rifle parts', () => {
    const k = newKit(S);
    expect(k.builds.primary).toEqual(starterBuild('pistol'));
    expect(computeStats(k.builds.primary).shape).toBe('pistol');
    expect(k.secondarySlot).toBe(false);
    expect(carriedSlots(k)).toEqual(['primary']);
    for (const id of NOT_STARTING_PARTS) expect(k.owned).not.toContain(id);
    for (const id of Object.values(k.builds.primary.parts)) expect(k.owned).toContain(id);
    expect(k.ammo).toEqual({ '9mm:fmj': 100 });
    expect(roundsFor(k, 'primary')).toBe(100);
    expect(loadoutRounds(k)).toEqual({ primary: 100, secondary: 0 }); // the pistol takes all of it
    expect(wornArmor(k)).toEqual([]);
  });

  it('the secondary slot is locked until bought: nothing can be done to it', () => {
    const k = newKit(S);
    const w = wallet(5000);
    const before = JSON.stringify(k.builds.secondary);
    expect(installPart(k, 'secondary', 'act_semi').ok).toBe(false);
    expect(setBarrel(k, 'secondary', 10).ok).toBe(false);
    expect(setLayout(k, 'secondary', 'front').ok).toBe(false);
    expect(setAmmo(k, 'secondary', 'hp').ok).toBe(false);
    const cos = k.cosmetics[0];
    expect(equipCosmetic(k, 'secondary', cos).ok).toBe(false);
    expect(JSON.stringify(k.builds.secondary)).toBe(before);
    expect(w.cash).toBe(5000);
    // The primary works as usual.
    expect(setBarrel(k, 'primary', 6).ok).toBe(true);
  });

  it('buying the secondary slot: $500 for a second 9mm pistol, and nothing else', () => {
    const k = newKit(S);
    const poor = wallet(S.secondarySlot.price - 1);
    expect(buySecondarySlot(k, poor, S).ok).toBe(false);
    expect(poor.cash).toBe(S.secondarySlot.price - 1);
    expect(k.secondarySlot).toBe(false);

    const w = wallet(1000);
    const r = buySecondarySlot(k, w, S);
    expect(r.ok).toBe(true);
    expect(S.secondarySlot.price).toBe(500);
    expect(w.cash).toBe(500);
    expect(k.secondarySlot).toBe(true);
    expect(carriedSlots(k)).toEqual(['primary', 'secondary']);
    expect(k.builds.secondary).toEqual(starterBuild('pistol'));
    for (const id of NOT_STARTING_PARTS) expect(k.owned).not.toContain(id);
    expect(k.ammo).toEqual({ '9mm:fmj': 100 });
    // Two pistols on the same 9mm split it.
    expect(loadoutRounds(k)).toEqual({ primary: 50, secondary: 50 });
    // Bought once.
    expect(buySecondarySlot(k, w, S).ok).toBe(false);
    expect(w.cash).toBe(500);
  });

  it('the rifle parts are sold, slot or not: $340 turns the pistol into the starter rifle', () => {
    const k = newKit(S);
    const w = wallet(340);
    expect(installPart(k, 'primary', 'ch_556').ok).toBe(false); // not owned yet
    expect(NOT_STARTING_PARTS.map((id) => PART[id].cost)).toEqual([200, 100, 40]);
    for (const id of NOT_STARTING_PARTS) expect(buyPart(k, w, id, 'primary').ok).toBe(true);
    expect(w.cash).toBe(0);
    expect(setBarrel(k, 'primary', 16).ok).toBe(true);
    expect(k.builds.primary).toEqual(starterBuild('rifle'));
    expect(k.secondarySlot).toBe(false);
    expect(roundsFor(k, 'primary')).toBe(0); // 5.56 is bought separately
    // Like any part, they sell back once off the gun.
    installPart(k, 'primary', 'ch_9mm');
    expect(sellPart(k, wallet(0), 'ch_556', S).ok).toBe(true);
  });

  it('saved kits: a locked slot stays locked, and old saves keep both guns', () => {
    const fresh = migrateKit(JSON.parse(JSON.stringify(newKit(S))) as Kit);
    expect(fresh.secondarySlot).toBe(false);
    for (const id of NOT_STARTING_PARTS) expect(fresh.owned).not.toContain(id);
    expect(fresh.builds.primary).toEqual(starterBuild('pistol'));

    const bought = newKit(S);
    buySecondarySlot(bought, wallet(500), S);
    const again = migrateKit(JSON.parse(JSON.stringify(bought)) as Kit);
    expect(again.secondarySlot).toBe(true);
    for (const id of NOT_STARTING_PARTS) expect(again.owned).not.toContain(id); // the slot never came with them
    const rifle = newKit(S);
    buyPart(rifle, wallet(), 'ch_556');
    expect(migrateKit(JSON.parse(JSON.stringify(rifle)) as Kit).owned).toContain('ch_556');

    // A kit saved before the slot existed had no flag: it carried two guns and still does.
    const old = JSON.parse(JSON.stringify(twoGunKit()));
    delete old.secondarySlot;
    const kept = migrateKit(old as Kit);
    expect(kept.secondarySlot).toBe(true);
    expect(kept.builds.primary).toEqual(starterBuild('rifle'));
    expect(kept.builds.secondary).toEqual(starterBuild('pistol'));
    expect(carriedSlots(kept)).toEqual(['primary', 'secondary']);
  });

  it('buying a part costs its price and fits it to the gun on the bench', () => {
    const k = twoGunKit();
    const w = wallet(1000);
    expect(buyPart(k, w, 'op_dot', 'secondary').ok).toBe(true);
    expect(w.cash).toBe(900);
    expect(k.builds.secondary.parts.optic).toBe('op_dot');
    expect(k.builds.primary.parts.optic).toBe('op_iron');
    expect(buyPart(k, w, 'op_dot').ok).toBe(false); // already owned
    expect(buyPart(k, wallet(10), 'op_4x').ok).toBe(false); // too poor
  });

  it('a part you own fits both guns', () => {
    const k = twoGunKit();
    buyPart(k, wallet(), 'mz_sup', 'primary');
    expect(installPart(k, 'secondary', 'mz_sup').ok).toBe(true);
    expect(k.builds.primary.parts.muzzle).toBe('mz_sup');
    expect(k.builds.secondary.parts.muzzle).toBe('mz_sup');
  });

  it('any chambering fits any gun: the sidearm can take rifle rounds, the carbine shells', () => {
    const k = twoGunKit();
    const w = wallet();
    expect(installPart(k, 'secondary', 'ch_556').ok).toBe(true); // a starter part, owned
    const r = buyPart(k, w, 'ch_12ga', 'primary');
    expect(r.ok && r.note).toMatch(/fitted/i);
    expect(k.builds.primary.ammo).toBe('buck');
  });

  it('either slot takes any build: an SMG as the primary, a marksman rifle as the secondary', () => {
    const k = twoGunKit();
    const w = wallet();
    // Primary: the rifle becomes a 9mm SMG with a short barrel and a brace.
    for (const id of ['act_rapid', 'stk_brace']) buyPart(k, w, id, 'primary');
    expect(installPart(k, 'primary', 'ch_9mm').ok).toBe(true);
    expect(setBarrel(k, 'primary', 6).ok).toBe(true);
    // Secondary: the pistol becomes a 7.62x51 marksman rifle with a 20 in barrel and a scope.
    for (const id of ['act_heavy', 'ch_762x51', 'op_4x']) buyPart(k, w, id, 'secondary');
    expect(installPart(k, 'secondary', 'stk_fixed').ok).toBe(true);
    expect(installPart(k, 'secondary', 'mag_30').ok).toBe(true);
    expect(setBarrel(k, 'secondary', 20).ok).toBe(true);
    const smg = computeStats(k.builds.primary);
    const dmr = computeStats(k.builds.secondary);
    expect([smg.mode, smg.caliber.id, smg.barrelIn]).toEqual(['auto', '9mm', 6]);
    expect([dmr.caliber.id, dmr.barrelIn, dmr.capacity, dmr.shape]).toEqual(['762x51', 20, 20, 'rifle']);
    expect(dmr.range).toBeGreaterThan(smg.range * 2);
  });

  it('both guns cut their barrel anywhere from 2.5 to 20 in on the starter profile', () => {
    const k = twoGunKit();
    for (const slot of ['primary', 'secondary'] as const) {
      expect(setBarrel(k, slot, 2.5).ok).toBe(true);
      expect(setBarrel(k, slot, 20).ok).toBe(true);
      expect(setBarrel(k, slot, 20.5).ok).toBe(false);
    }
  });

  it('a part that does not fit is still bought but not fitted', () => {
    const k = twoGunKit();
    const r = buyPart(k, wallet(), 'mag_belt'); // the semi-auto carbine cannot feed a belt
    expect(r.ok).toBe(true);
    expect(k.owned).toContain('mag_belt');
    expect(k.builds.primary.parts.magazine).toBe('mag_30');
    buyPart(k, wallet(), 'act_auto');
    expect(installPart(k, 'primary', 'mag_belt').ok).toBe(true);
  });

  it('the pawn shop buys parts back at 40%, but not fitted or starter parts', () => {
    const k = newKit(S);
    const w = wallet(1000);
    buyPart(k, w, 'op_dot');
    expect(sellPart(k, w, 'op_dot', S).ok).toBe(false); // fitted
    installPart(k, 'primary', 'op_iron');
    expect(sellPart(k, w, 'op_dot', S).ok).toBe(true);
    expect(w.cash).toBe(900 + 40);
    expect(sellPart(k, w, 'act_semi', S).ok).toBe(false);
    expect(sellPart(k, w, 'bar_std', S).ok).toBe(false);
  });

  it('on rent night a whole gun can be pawned: its fitted parts go, the base pistol comes back', () => {
    const k = newKit(S);
    const w = wallet(5000);
    buyPart(k, w, 'op_dot');
    buyPart(k, w, 'mz_comp');
    buySecondarySlot(k, w, S);
    installPart(k, 'secondary', 'op_dot'); // shared with the other gun: kept
    const parts = strippable(k, 'primary');
    expect(parts).toContain('mz_comp');
    expect(parts).not.toContain('op_dot');
    const value = stripValue(k, 'primary', S);
    expect(value).toBe(Math.round(PART.mz_comp.cost! * S.sellShare));
    const before = w.cash;
    expect(stripGun(k, w, 'primary', S).ok).toBe(true);
    expect(w.cash).toBe(before + value);
    expect(k.builds.primary.parts).toEqual(starterBuild('pistol').parts);
    expect(k.owned).not.toContain('mz_comp');
    expect(k.owned).toContain('op_dot');
    expect(stripGun(k, w, 'primary', S).ok).toBe(false); // nothing left worth selling
  });

  it('barrel length is free to change within the profile and the 42 in limit', () => {
    const k = twoGunKit();
    const w = wallet(2000);
    expect(setBarrel(k, 'primary', 26).ok).toBe(false); // the standard profile stops at 20 in
    expect(setBarrel(k, 'primary', 12).ok).toBe(true);
    expect(k.builds.primary.barrelIn).toBe(12);
    buyPart(k, w, 'bar_long'); // 14 to 26 in: the 12 in barrel is lengthened to fit
    expect(k.builds.primary).toMatchObject({ parts: { barrel: 'bar_long' }, barrelIn: 14 });
    expect(setBarrel(k, 'primary', 26).ok).toBe(true); // 6 + 26 + 7 = 39 in
    buyPart(k, w, 'mz_sup'); // 5 in more would be 44 in: cut to 24 in
    expect(k.builds.primary.barrelIn).toBe(24);
    expect(setLayout(k, 'primary', 'bullpup').ok).toBe(true);
    expect(setBarrel(k, 'primary', 26).ok).toBe(true); // 0 + 26 + 5 + 7 = 38 in as a bullpup
    expect(setLayout(k, 'primary', 'front').ok).toBe(true);
    expect(k.builds.primary.barrelIn).toBe(24);
    expect(setLayout(k, 'secondary', 'bullpup').ok).toBe(false); // no stock to sit in
    expect(w.cash).toBe(2000 - 520 - 500);
  });

  it('ammo: boxes by family, only variants sold for the caliber', () => {
    const k = twoGunKit();
    const w = wallet(200);
    expect(buyAmmo(k, w, '556', 'fmj').ok).toBe(true);
    expect(w.cash).toBeCloseTo(164);
    expect(k.ammo['556:fmj']).toBe(90 + 30);
    expect(buyAmmo(k, w, '9mm', 'll').ok).toBe(true);
    expect(k.ammo['9mm:ll']).toBe(50);
    expect(buyAmmo(k, wallet(), '12ga', 'slug').ok).toBe(true);
    expect(k.ammo['12ga:slug']).toBe(25);
    expect(buyAmmo(k, w, '762x51', 'tranq').ok).toBe(false);
    expect(buyAmmo(k, w, '556', 'buck').ok).toBe(false);
    expect(setAmmo(k, 'secondary', 'll').ok).toBe(true);
    expect(roundsFor(k, 'secondary')).toBe(50);
  });

  it('two guns on the same ammo split it, and bring the rest home together', () => {
    const k = twoGunKit();
    installPart(k, 'primary', 'ch_9mm');
    k.ammo['9mm:fmj'] = 101;
    expect(loadoutRounds(k)).toEqual({ primary: 51, secondary: 50 });
    applyUsage(k, { roundsLeft: { primary: 20, secondary: 30 }, armor: {}, suppressorShots: {} });
    expect(k.ammo['9mm:fmj']).toBe(50);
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
    buyPart(k, w, 'mz_sup');
    applyUsage(k, { roundsLeft: {}, armor: {}, suppressorShots: { mz_sup: 500 } });
    expect(k.suppressorShots.mz_sup).toBe(500);
    const before = w.cash;
    expect(repackSuppressor(k, w, 'mz_sup', S).ok).toBe(true);
    expect(before - w.cash).toBe(150);
    expect(k.suppressorShots.mz_sup).toBe(0);
  });

  it('cosmetics only change looks, gold is locked until day 50, and one purchase dresses both guns', () => {
    const k = twoGunKit();
    const before = computeStats(k.builds.primary);
    expect(buyCosmetic(k, wallet(1000, 10), 'primary', 'c_finish_gold').ok).toBe(false);
    expect(buyCosmetic(k, wallet(1000, 50), 'primary', 'c_finish_gold').ok).toBe(true);
    expect(equipCosmetic(k, 'secondary', 'c_finish_gold').ok).toBe(true);
    expect(buyCosmetic(k, wallet(1000), 'primary', 'c_engraving_custom', { text: 'RENT IS DUE' }).ok).toBe(true);
    expect(k.builds.primary.cosmetics.engraving.text).toBe('RENT IS DUE');
    expect(computeStats(k.builds.primary)).toEqual(before);
  });

  it('after a mission the rounds left are what you carry', () => {
    const k = newKit(S);
    applyUsage(k, { roundsLeft: { primary: 61 }, armor: {}, suppressorShots: {} });
    expect(roundsFor(k, 'primary')).toBe(61);
  });

  it('old kits: the rifle becomes the primary and the pistol the secondary', () => {
    const old = {
      owned: ['r_act_semi', 'r_ch_556', 'r_mz_sup', 'p_mz_sup', 'p_ch_9mm'],
      builds: {
        rifle: { weapon: 'rifle', parts: { action: 'r_act_semi', chambering: 'r_ch_556', barrel: 'r_bar_std', stock: 'r_stk_fixed', magazine: 'r_mag_30', muzzle: 'r_mz_sup', optic: 'r_op_iron', underbarrel: 'r_ub_none' }, barrelIn: 16, layout: 'conventional', ammo: 'fmj', cosmetics: {} },
        pistol: { weapon: 'pistol', parts: { action: 'p_act_semi', chambering: 'p_ch_9mm', barrel: 'p_bar_std', grip: 'p_grip_std', magazine: 'p_mag_15', muzzle: 'p_mz_none', sight: 'p_sg_iron', rail: 'p_rail_none', brace: 'p_br_none' }, barrelIn: 4.5, layout: 'conventional', ammo: 'fmj', cosmetics: {} },
      },
      ammo: { '556:fmj': 40 },
      armor: { owned: {}, equipped: {} },
      cosmetics: ['r_finish_black', 'r_finish_tan'],
      suppressorShots: { r_mz_sup: 120, p_mz_sup: 300 },
      gadgets: {},
      gadget: null,
    } as unknown as Kit;
    const k = migrateKit(old);
    expect(k.builds.primary.parts.muzzle).toBe('mz_sup');
    expect(k.builds.secondary).toEqual(starterBuild('pistol'));
    expect(k.owned).toEqual(expect.arrayContaining(['mz_sup', 'act_semi', 'ch_556', 'ch_9mm', 'stk_none']));
    expect(k.suppressorShots).toEqual({ mz_sup: 300 });
    expect(k.cosmetics).toContain('c_finish_tan');
    expect(roundsFor(k, 'primary')).toBe(40);
  });
});

describe('firearm', () => {
  const stats = (parts: Partial<Build['parts']> = {}, base: 'rifle' | 'pistol' = 'rifle') => {
    const b = starterBuild(base);
    return computeStats({ ...b, parts: { ...b.parts, ...parts } });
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
    expect(updateGun(g, s, { down: true, pressed: true }, 0.01, 8).shots).toBe(0); // 280 RPM = 0.21 s
  });

  it('pump-action: one shot per press at 75 RPM', () => {
    const s = stats({ action: 'act_pump', chambering: 'ch_12ga' });
    const g = ready(newGun(s, 20));
    expect(updateGun(g, s, { down: true, pressed: true }, 0.01, 8).shots).toBe(1);
    expect(g.cooldown).toBeCloseTo(0.8);
    expect(hold(g, s, 1)).toBe(0);
  });

  it('full-auto empties a magazine at its rate; recoil builds while holding', () => {
    const s = stats({ action: 'act_auto' });
    const g = ready(newGun(s, 90));
    expect(hold(g, s, 1)).toBe(11); // 650 RPM
    const r = updateGun(g, s, { down: true, pressed: false }, 0.001, 8);
    expect(r.recoilMul).toBeCloseTo(1.35);
    expect(r.holdSpread).toBeCloseTo(0.2);
  });

  it('burst fires three quick rounds per press', () => {
    const s = stats({ action: 'act_burst' });
    const g = ready(newGun(s, 90));
    let shots = updateGun(g, s, { down: true, pressed: true }, 1 / 120, 8).shots;
    shots += hold(g, s, 0.3);
    expect(shots).toBe(3);
  });

  it('reloading takes the reload time and refills from the reserve', () => {
    const s = stats();
    const g = ready(newGun(s, 40));
    g.mag = 5;
    expect(startReload(g, s)).toBe(true);
    updateGun(g, s, { down: false, pressed: false }, s.reload - 0.01, 8);
    expect(g.mag).toBe(5);
    updateGun(g, s, { down: false, pressed: false }, 0.02, 8);
    expect(g.mag).toBe(15); // 5 + the 10 in reserve
    expect(totalRounds(g)).toBe(15);
  });

  it('dual clamp: a quick swap to the second magazine, then a full reload', () => {
    const s = stats({ magazine: 'mag_dual' });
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

  it('revolver cylinders load by hand: 0.6 s a round, at most the full 2.8 s', () => {
    const b = starterBuild('pistol');
    const s = computeStats({ ...b, parts: { ...b.parts, magazine: 'mag_cyl' }, layout: 'front' });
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

  it('every part in the data goes in a slot the gun has', () => {
    for (const p of Object.values(PART)) expect(SLOTS).toContain(p.slot);
  });
});
