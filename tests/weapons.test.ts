import { describe, expect, it } from 'vitest';
import { AMMO_AVAILABLE, BOX_SIZE, pricePerRound } from '../src/data/calibers';
import { PART, PARTS, SLOTS } from '../src/data/weaponParts';
import {
  barrelRange,
  buildProblems,
  computeStats,
  lengthHandling,
  migrateBuild,
  migrateOwnedParts,
  muzzleVelocity,
  overallLength,
  starterBuild,
  tryInstall,
  trySetBarrel,
  trySetLayout,
  weightSpeedMul,
  type Build,
} from '../src/logic/weapons';
import { CALIBERS as CAL } from '../src/data/calibers';

const ALL = new Set(PARTS.map((p) => p.id));
const build = (weapon: 'rifle' | 'pistol', parts: Record<string, string>, extra: Partial<Build> = {}): Build => {
  const b = starterBuild(weapon);
  return { ...b, ...extra, parts: { ...b.parts, ...parts } };
};
const cost = (ids: string[]) => ids.reduce((s, id) => s + PART[id].cost!, 0);

describe('starter weapons match the reference table', () => {
  it('rifle', () => {
    const s = computeStats(starterBuild('rifle'));
    expect(s.rate).toBe(240);
    expect(s.spread).toBeCloseTo(4.0);
    expect(s.recoil).toBeCloseTo(2.0);
    expect(s.sway).toBeCloseTo(1.5);
    expect(s.ready).toBeCloseTo(0.5);
    expect(s.reload).toBeCloseTo(2.2);
    expect(s.weight).toBeCloseTo(3.6);
    expect(s.capacity).toBe(30);
    expect(s.caliber.id).toBe('556');
    expect(s.oal).toBe(29);
    expect(buildProblems(starterBuild('rifle'))).toEqual([]);
  });
  it('pistol', () => {
    const s = computeStats(starterBuild('pistol'));
    expect([s.rate, s.spread, s.recoil, s.sway, s.ready, s.reload, s.weight, s.capacity]).toEqual([300, 5, 2.4, 1.8, 0.25, 1.6, 1.0, 15]);
  });
});

describe('modifier rules', () => {
  it('percentages on the same stat add, then apply once', () => {
    // Heavy precision stock (sway -25%) and drum (sway +10%) => -15%, at the conventional position.
    const s = computeStats(build('rifle', { stock: 'r_stk_precision', magazine: 'r_mag_drum' }));
    expect(s.sway).toBeCloseTo(1.5 * 0.85);
  });

  it('noise reductions multiply and never go below 10% of the caliber', () => {
    // 20 in barrel (-5%) and a suppressor (-65%): 16 * 0.95 * 0.35
    expect(computeStats(build('rifle', { muzzle: 'r_mz_sup' }, { barrelIn: 20 })).noise).toBeCloseTo(16 * 0.95 * 0.35);
    // Heavy suppressor with subsonic (-95%) and subsonic ammo (-35%) would be 16 * .65 * .05 = 0.52 < 1.6 floor
    const quiet = computeStats(build('rifle', { muzzle: 'r_mz_suph' }, { ammo: 'subsonic', layout: 'bullpup' }));
    expect(quiet.noise).toBeCloseTo(1.6);
  });

  it('noise increases add before reductions', () => {
    // Compensator +10% on the starter rifle.
    expect(computeStats(build('rifle', { muzzle: 'r_mz_comp' })).noise).toBeCloseTo(16 * 1.1);
  });

  it('full-power and heavy magazines hold two thirds, rounded down', () => {
    const r = computeStats(build('rifle', { action: 'r_act_bolt', chambering: 'r_ch_762x51' }));
    expect(r.capacity).toBe(20);
    const p = computeStats(build('pistol', { action: 'p_act_heavy', chambering: 'p_ch_10mm', magazine: 'p_mag_33' }));
    expect(p.capacity).toBe(22);
  });

  it('ammo variants change power, velocity and how hard armor slows them', () => {
    const fmj = computeStats(starterBuild('rifle'));
    expect([fmj.power, fmj.velocity, fmj.damage, fmj.armorMul]).toEqual([40, 900, 360, 1]);
    const ap = computeStats(build('rifle', {}, { ammo: 'ap' }));
    expect([ap.power, ap.armorMul]).toEqual([32, 0.6]);
    const hp = computeStats(build('pistol', {}, { ammo: 'hp' }));
    expect([hp.power, hp.armorMul, hp.bleed]).toEqual([60, 1.5, 1.5]);
    const plusp = computeStats(build('rifle', {}, { ammo: 'plusp' }));
    expect(plusp.velocity).toBeCloseTo(1008);
    expect(plusp.speed).toBeCloseTo(95 * 1.12); // bullets on screen fly faster too
    const sub556 = computeStats(build('rifle', {}, { ammo: 'subsonic' }));
    expect(sub556.velocity).toBe(320);
    const blk = computeStats(build('rifle', { chambering: 'r_ch_300blk' }, { ammo: 'subsonic' }));
    expect([blk.velocity, blk.power]).toEqual([320, 90]); // a heavier bullet makes up for the speed
    const ll = computeStats(build('pistol', {}, { ammo: 'll' }));
    expect([ll.lessLethal, ll.bleed]).toEqual([true, 0]);
  });

  it('ammo prices match the reference example', () => {
    expect(pricePerRound('556', 'fmj') * BOX_SIZE.rifle).toBeCloseTo(36);
    expect(pricePerRound('556', 'ap') * BOX_SIZE.rifle).toBeCloseTo(79.2);
    expect(pricePerRound('556', 'ap') * 45).toBeCloseTo(118.8);
    expect(AMMO_AVAILABLE['45acp']).not.toContain('subsonic');
  });

  it('weight slows you 1.5% per kg above 3 kg', () => {
    expect(weightSpeedMul(3.6)).toBeCloseTo(0.991);
    expect(weightSpeedMul(1.0)).toBe(1);
  });
});

describe('rifle layout and barrel length', () => {
  it('overall length is chamber offset (layout) + barrel + muzzle', () => {
    expect(overallLength('bullpup', 16, 0)).toBe(21);
    expect(overallLength('conventional', 16, 0)).toBe(29);
    expect(overallLength('conventional', 26, 8)).toBe(47);
  });

  it('the barrel range is the profile, cut short where the rifle would pass 42 in', () => {
    expect(barrelRange(starterBuild('rifle'))).toEqual({ min: 8, max: 20 });
    expect(barrelRange(build('rifle', { barrel: 'r_bar_long' }, { barrelIn: 20 }))).toEqual({ min: 14, max: 26 });
    expect(barrelRange(build('rifle', { barrel: 'r_bar_long', muzzle: 'r_mz_suph' }, { barrelIn: 20 }))).toEqual({ min: 14, max: 21 });
    expect(barrelRange(build('rifle', { barrel: 'r_bar_long', muzzle: 'r_mz_suph' }, { barrelIn: 20, layout: 'bullpup' }))).toEqual({ min: 14, max: 26 });
    expect(barrelRange(starterBuild('pistol'))).toEqual({ min: 2.5, max: 5.5 });
  });

  it('handling from length: -1.5% per inch over 28, +1% per inch under (max +15%)', () => {
    expect(lengthHandling(33)).toBeCloseTo(-0.075);
    expect(lengthHandling(25)).toBeCloseTo(0.03);
    expect(lengthHandling(10)).toBeCloseTo(0.15);
  });

  it('lengths outside the range are refused; parts and layouts that would not fit cut the barrel', () => {
    const long = build('rifle', { barrel: 'r_bar_long' }, { barrelIn: 26 });
    expect(trySetBarrel(starterBuild('rifle'), 22).ok).toBe(false);
    expect(trySetBarrel(long, 26.4).build.barrelIn).toBe(26); // snapped to whole inches
    const sup = tryInstall(long, 'r_mz_suph', ALL);
    expect(sup.ok).toBe(true);
    expect(sup.build.barrelIn).toBe(21);
    expect(sup.swaps).toContain('barrel cut to 21 in');
    expect(trySetBarrel(sup.build, 26).reason).toMatch(/42 in/);
    const bull = trySetLayout({ ...long, layout: 'bullpup', parts: { ...long.parts, muzzle: 'r_mz_suph' } }, 'conventional');
    expect(bull.build.barrelIn).toBe(21);
  });

  it('muzzle velocity rises with barrel length, quickly at first', () => {
    expect(muzzleVelocity(CAL['556'], 16)).toBeCloseTo(900);
    expect(muzzleVelocity(CAL['556'], 8)).toBeLessThan(750);
    expect(muzzleVelocity(CAL['556'], 26)).toBeGreaterThan(940);
    expect(muzzleVelocity(CAL['556'], 26) - muzzleVelocity(CAL['556'], 20)).toBeLessThan(muzzleVelocity(CAL['556'], 14) - muzzleVelocity(CAL['556'], 8));
    expect(muzzleVelocity(CAL['9mm'], 4.5)).toBeCloseTo(360);
    const short = computeStats(build('rifle', {}, { barrelIn: 10 }));
    const std = computeStats(starterBuild('rifle'));
    expect(short.damage).toBeLessThan(std.damage);
    expect(short.range).toBeLessThan(std.range);
    expect(short.weight).toBeLessThan(std.weight);
  });

  it('worked example: a 20 in barrel as a bullpup and in the conventional layout', () => {
    const bull = computeStats(build('rifle', {}, { barrelIn: 20, layout: 'bullpup' }));
    const conv = computeStats(build('rifle', {}, { barrelIn: 20, layout: 'conventional' }));
    expect(bull.oal).toBe(25);
    expect(bull.handling).toBeCloseTo(1.03);
    expect(conv.oal).toBe(33);
    expect(conv.handling).toBeCloseTo(0.925);
    expect(bull.range).toBeCloseTo(conv.range);
    expect(bull.reload).toBeGreaterThan(conv.reload);
    expect(bull.sway).toBeLessThan(conv.sway);
    expect(bull.velocity).toBeCloseTo(conv.velocity); // ballistics come from the barrel alone
  });

  it('old saves: fixed barrels become a profile and a length, the slider a layout', () => {
    const old = { ...starterBuild('rifle'), parts: { ...starterBuild('rifle').parts, barrel: 'r_bar_26' }, magPos: 0.1 } as Build & { magPos?: number };
    delete (old as Partial<Build>).barrelIn;
    delete (old as Partial<Build>).layout;
    const b = migrateBuild(old);
    expect(b).toMatchObject({ parts: { barrel: 'r_bar_long' }, barrelIn: 26, layout: 'bullpup' });
    expect('magPos' in b).toBe(false);
    expect(buildProblems(b)).toEqual([]);
    expect(migrateOwnedParts(['r_bar_16', 'r_bar_20', 'r_bar_16h', 'p_bar_7'])).toEqual(['r_bar_std', 'r_bar_heavy', 'p_bar_match']);
  });
});

describe('compatibility', () => {
  it('7.62x51 needs a bolt or marksman action', () => {
    const r = tryInstall(starterBuild('rifle'), 'r_ch_762x51', ALL);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/bolt-action/i);
  });

  it('a new action swaps in an owned chambering kit it accepts', () => {
    const withBolt = build('rifle', { action: 'r_act_bolt', chambering: 'r_ch_762x51' });
    const r = tryInstall(withBolt, 'r_act_marksman', ALL);
    expect(r.ok).toBe(true);
    const fromStarter = tryInstall(starterBuild('rifle'), 'r_act_marksman', ALL);
    expect(fromStarter.ok).toBe(true);
    expect(fromStarter.build.parts.chambering).toBe('r_ch_762x51');
    const notOwned = tryInstall(starterBuild('rifle'), 'r_act_marksman', new Set(['r_ch_556']));
    expect(notOwned.ok).toBe(false);
  });

  it('the belt box needs an automatic action', () => {
    expect(tryInstall(starterBuild('rifle'), 'r_mag_belt', ALL).ok).toBe(false);
    const auto = build('rifle', { action: 'r_act_auto' });
    expect(tryInstall(auto, 'r_mag_belt', ALL).ok).toBe(true);
  });

  it('the compact grip only fits small magazines', () => {
    expect(tryInstall(starterBuild('pistol'), 'p_grip_compact', ALL).ok).toBe(false);
    expect(tryInstall(build('pistol', { magazine: 'p_mag_10' }), 'p_grip_compact', ALL).ok).toBe(true);
  });

  it('a caliber change drops ammo that is not made for it back to FMJ', () => {
    const r = tryInstall(build('pistol', {}, { ammo: 'tranq' }), 'p_ch_57', ALL);
    expect(r.ok).toBe(true);
    expect(r.build.ammo).toBe('fmj');
  });

  it('every slot has exactly one starter part', () => {
    for (const w of ['rifle', 'pistol'] as const) {
      for (const slot of SLOTS[w]) expect(PARTS.filter((p) => p.weapon === w && p.slot === slot && p.starter)).toHaveLength(1);
    }
  });
});

describe('the reference example builds', () => {
  it('sniper rifle', () => {
    const ids = ['r_act_bolt', 'r_ch_762x51', 'r_bar_long', 'r_stk_precision', 'r_op_8x', 'r_ub_bipod', 'r_mz_suph'];
    expect(cost(ids)).toBe(3600);
    const parts = { action: ids[0], chambering: ids[1], barrel: ids[2], stock: ids[3], optic: ids[4], underbarrel: ids[5], muzzle: ids[6] };
    const b = build('rifle', parts, { barrelIn: 26, layout: 'bullpup' });
    expect(buildProblems(b)).toEqual([]);
    expect(buildProblems({ ...b, layout: 'conventional' })).not.toEqual([]); // 26 in + heavy suppressor only fits as a bullpup
    const s = computeStats(b);
    expect(s.range).toBeGreaterThan(48);
    expect(s.range).toBeLessThan(56);
    expect(s.noise).toBeCloseTo(3.68, 1);
    expect(60 / s.rate).toBeCloseTo(1.2);
    expect(s.handling).toBeGreaterThan(0.4);
    expect(s.handling).toBeLessThan(0.6);
    expect(s.oal).toBeGreaterThanOrEqual(39);
    expect(s.oal).toBeLessThanOrEqual(42);
  });

  it('quiet bullpup carbine', () => {
    const ids = ['r_ch_300blk', 'r_mag_30q', 'r_op_holo', 'r_ub_angled', 'r_mz_sup'];
    expect(cost(ids)).toBe(1010);
    const b = build('rifle', { chambering: ids[0], magazine: ids[1], optic: ids[2], underbarrel: ids[3], muzzle: ids[4] }, { layout: 'bullpup', ammo: 'subsonic' });
    const s = computeStats(b);
    expect(s.oal).toBe(26);
    expect(s.handling).toBeGreaterThan(1);
    expect(s.noise).toBeCloseTo(1.4, 1);
    expect(s.pricePerRound).toBeCloseTo(2.52);
  });

  it('Kalashnikov-style rifle', () => {
    const ids = ['r_act_auto', 'r_ch_762x39'];
    expect(cost(ids)).toBe(1100);
    const s = computeStats(build('rifle', { action: ids[0], chambering: ids[1] }));
    expect(s.autoRate).toBe(600);
    expect(s.mode).toBe('auto');
  });

  it('handcannon', () => {
    const ids = ['p_act_heavy', 'p_ch_44', 'p_bar_match', 'p_grip_comp', 'p_sg_reflex', 'p_mz_comp'];
    expect(cost(ids)).toBe(1660);
    const s = computeStats(build('pistol', { action: ids[0], chambering: ids[1], barrel: ids[2], grip: ids[3], sight: ids[4], muzzle: ids[5] }, { barrelIn: 7 }));
    expect([s.rate, s.capacity, s.pricePerRound]).toEqual([140, 10, 2.5]);
    expect(s.damage).toBeGreaterThan(400); // a limb hit is a severity 3 wound
    expect(s.range).toBeCloseTo(24.5, 0);
  });

  it('machine pistol', () => {
    const ids = ['p_act_auto', 'p_mag_33', 'p_br_stock', 'p_mz_comp'];
    expect(cost(ids)).toBe(1180);
    const s = computeStats(build('pistol', { action: ids[0], magazine: ids[1], brace: ids[2], muzzle: ids[3] }, { barrelIn: 3.5 }));
    expect((s.capacity / s.autoRate) * 60).toBeCloseTo(2.2);
    expect(s.range).toBeCloseTo(12.6);
    expect(s.noise).toBeCloseTo(10.35);
    expect(s.capacity * s.pricePerRound).toBeCloseTo(26.4);
  });

  it('revolver uses a 6-round cylinder and loads by hand', () => {
    const s = computeStats(build('pistol', { action: 'p_act_revolver', chambering: 'p_ch_44' }));
    expect(s.capacity).toBe(6);
    expect(s.perRoundReload).toBeCloseTo(0.6);
    expect(s.reload).toBeCloseTo(2.8);
  });
});

describe('suppressor wear', () => {
  it('loses 10 points of reduction per 100 shots past its limit', () => {
    const b = build('rifle', { muzzle: 'r_mz_sup' });
    const fresh = computeStats(b, { r_mz_sup: 0 }).noise;
    const worn = computeStats(b, { r_mz_sup: 600 }).noise; // 200 past the 400 limit: 65% -> 45%
    expect(fresh).toBeCloseTo(16 * 0.35);
    expect(worn).toBeCloseTo(16 * 0.55);
  });
});
