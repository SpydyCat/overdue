import { describe, expect, it } from 'vitest';
import { AMMO_AVAILABLE, BOX_SIZE, pricePerRound } from '../src/data/calibers';
import { PART, PARTS, SLOTS } from '../src/data/weaponParts';
import {
  buildProblems,
  computeStats,
  lengthHandling,
  longestBarrel,
  overallLength,
  placementBalance,
  starterBuild,
  tryInstall,
  weightSpeedMul,
  type Build,
} from '../src/logic/weapons';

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
    expect(computeStats(build('rifle', { barrel: 'r_bar_20', muzzle: 'r_mz_sup' })).noise).toBeCloseTo(16 * 0.95 * 0.35);
    // Heavy suppressor with subsonic (-95%) and subsonic ammo (-35%) would be 16 * .65 * .05 = 0.52 < 1.6 floor
    const quiet = computeStats(build('rifle', { muzzle: 'r_mz_suph' }, { ammo: 'subsonic', magPos: 0 }));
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

  it('ammo variants change penetration and wounds within their limits', () => {
    const ap = computeStats(build('rifle', {}, { ammo: 'ap' }));
    expect([ap.pv, ap.wound]).toEqual([4, 1]);
    const hp = computeStats(build('pistol', {}, { ammo: 'hp' }));
    expect([hp.pv, hp.bleed]).toEqual([0, 1.5]);
    const blk = computeStats(build('rifle', { chambering: 'r_ch_300blk' }, { ammo: 'subsonic' }));
    expect(blk.pv).toBe(2); // .300 Blackout keeps its penetration when subsonic
    const sub556 = computeStats(build('rifle', {}, { ammo: 'subsonic' }));
    expect(sub556.pv).toBe(2);
    const ll = computeStats(build('pistol', {}, { ammo: 'll' }));
    expect([ll.pv, ll.lessLethal, ll.bleed]).toEqual([0, true, 0]);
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

describe('rifle magazine placement', () => {
  it('overall length and the longest barrel that fits follow the table', () => {
    expect(overallLength(0, 16, 0)).toBe(21);
    expect(overallLength(0.5, 16, 0)).toBe(29);
    expect(overallLength(1, 16, 0)).toBe(37);
    expect([longestBarrel(0, 0), longestBarrel(0, 5), longestBarrel(0, 8)]).toEqual([37, 32, 29]);
    expect([longestBarrel(0.5, 0), longestBarrel(0.5, 5), longestBarrel(0.5, 8)]).toEqual([29, 24, 21]);
    expect([longestBarrel(1, 0), longestBarrel(1, 5), longestBarrel(1, 8)]).toEqual([21, 16, 13]);
  });

  it('handling from length: -1.5% per inch over 28, +1% per inch under (max +15%)', () => {
    expect(lengthHandling(33)).toBeCloseTo(-0.075);
    expect(lengthHandling(25)).toBeCloseTo(0.03);
    expect(lengthHandling(10)).toBeCloseTo(0.15);
  });

  it('balance is interpolated between the anchors', () => {
    expect(placementBalance(0)).toMatchObject({ reload: 0.2, sway: -0.2, recoil: -0.1 });
    const mid = placementBalance(0.125);
    expect(mid.reload).toBeCloseTo(0.15);
    expect(mid.sway).toBeCloseTo(-0.15);
  });

  it('parts that make the rifle too long are refused with a reason', () => {
    const front = build('rifle', {}, { magPos: 1 });
    const r = tryInstall(front, 'r_bar_26', ALL);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/42 in/);
    // Heavy suppressor at the front limits you to the 12 in barrel.
    const heavy = tryInstall(build('rifle', { barrel: 'r_bar_12' }, { magPos: 1 }), 'r_mz_suph', ALL);
    expect(heavy.ok).toBe(true);
  });

  it('worked example: a 20 in barrel as a bullpup and in the conventional position', () => {
    const bull = computeStats(build('rifle', { barrel: 'r_bar_20' }, { magPos: 0 }));
    const conv = computeStats(build('rifle', { barrel: 'r_bar_20' }, { magPos: 0.5 }));
    expect(bull.oal).toBe(25);
    expect(bull.handling).toBeCloseTo(1.03);
    expect(conv.oal).toBe(33);
    expect(conv.handling).toBeCloseTo(0.925);
    expect(bull.range).toBeCloseTo(conv.range);
    expect(bull.reload).toBeGreaterThan(conv.reload);
    expect(bull.sway).toBeLessThan(conv.sway);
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
    const ids = ['r_act_bolt', 'r_ch_762x51', 'r_bar_26', 'r_stk_precision', 'r_op_8x', 'r_ub_bipod', 'r_mz_suph'];
    expect(cost(ids)).toBe(3600);
    const b = build('rifle', { action: ids[0], chambering: ids[1], barrel: ids[2], stock: ids[3], optic: ids[4], underbarrel: ids[5], muzzle: ids[6] }, { magPos: 0.18 });
    expect(buildProblems(b)).toEqual([]);
    expect(buildProblems({ ...b, magPos: 0.2 })).not.toEqual([]); // only fits with p up to ~0.19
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
    const b = build('rifle', { chambering: ids[0], magazine: ids[1], optic: ids[2], underbarrel: ids[3], muzzle: ids[4] }, { magPos: 0, ammo: 'subsonic' });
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
    const ids = ['p_act_heavy', 'p_ch_44', 'p_bar_7', 'p_grip_comp', 'p_sg_reflex', 'p_mz_comp'];
    expect(cost(ids)).toBe(1660);
    const s = computeStats(build('pistol', { action: ids[0], chambering: ids[1], barrel: ids[2], grip: ids[3], sight: ids[4], muzzle: ids[5] }));
    expect([s.rate, s.capacity, s.pv, s.wound, s.pricePerRound]).toEqual([140, 10, 3, 3, 2.5]);
    expect(s.range).toBeCloseTo(24.5, 0);
  });

  it('machine pistol', () => {
    const ids = ['p_act_auto', 'p_bar_35', 'p_mag_33', 'p_br_stock', 'p_mz_comp'];
    expect(cost(ids)).toBe(1270);
    const s = computeStats(build('pistol', { action: ids[0], barrel: ids[1], magazine: ids[2], brace: ids[3], muzzle: ids[4] }));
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
