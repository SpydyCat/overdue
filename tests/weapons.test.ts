import { describe, expect, it } from 'vitest';
import { AMMO_AVAILABLE, BOX_SIZE, CALIBERS as CAL, pricePerRound } from '../src/data/calibers';
import { BASE_GUN, PART, PARTS, SLOTS, STARTER_RECIPES } from '../src/data/weaponParts';
import { ENEMY_WEAPONS } from '../src/data/enemyLoadouts';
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
  baseBuild,
  recipeBuild,
  tryInstall,
  trySetBarrel,
  trySetLayout,
  weightSpeedMul,
  type Build,
} from '../src/logic/weapons';

const ALL = new Set(PARTS.map((p) => p.id));
const carbine = (parts: Partial<Build['parts']> = {}, extra: Partial<Build> = {}): Build => {
  const b = starterBuild('rifle');
  return { ...b, ...extra, parts: { ...b.parts, ...parts } };
};
const sidearm = (parts: Partial<Build['parts']> = {}, extra: Partial<Build> = {}): Build => {
  const b = starterBuild('pistol');
  return { ...b, ...extra, parts: { ...b.parts, ...parts } };
};
const cost = (ids: string[]) => ids.reduce((s, id) => s + PART[id].cost!, 0);

describe('one gun: the starting builds', () => {
  it('the carbine (primary)', () => {
    const s = computeStats(starterBuild('rifle'));
    expect(s.rate).toBe(280);
    expect(s.spread).toBeCloseTo(4.0); // 5.0 bare, -20% from the 16 in barrel
    expect(s.recoil).toBeCloseTo(2.0);
    expect(s.sway).toBeCloseTo(1.5);
    expect(s.reload).toBeCloseTo(2.2);
    expect(s.weight).toBeCloseTo(0.6 + 16 * 0.06 + 0.9 + 0.8 + 0.3); // receiver, barrel, 5.56 kit, fixed stock, 30 mag
    expect(s.ready).toBeCloseTo(0.1 + 0.11 * s.weight);
    expect(s.capacity).toBe(30);
    expect(s.caliber.id).toBe('556');
    expect(s.oal).toBe(29);
    expect(s.shape).toBe('rifle');
    expect(buildProblems(starterBuild('rifle'))).toEqual([]);
  });
  it('the 9mm sidearm (secondary): no stock makes it a pistol, magazine in the grip', () => {
    expect(starterBuild('pistol').layout).toBe('grip');
    const s = computeStats(starterBuild('pistol'));
    expect([s.rate, s.capacity]).toEqual([280, 15]);
    expect(s.spread).toBeCloseTo(5);
    expect(s.recoil).toBeCloseTo(2.4); // no stock: +20%
    expect(s.sway).toBeCloseTo(1.8);
    expect(s.reload).toBeCloseTo(1.6 * 0.9); // magazine in the grip: reload -10%
    expect(s.weight).toBeCloseTo(1.02);
    expect(s.ready).toBeLessThan(0.25);
    expect(s.oal).toBe(7.5);
    expect(s.handling).toBeCloseTo(1.18); // +15% short, +3% grip magazine
    expect(s.shape).toBe('pistol');
  });
  it('one base gun: the starting guns are recipes on it, made only of starter parts', () => {
    for (const id of Object.values(BASE_GUN.parts)) expect(PART[id].starter).toBe(true);
    for (const r of Object.values(STARTER_RECIPES)) for (const id of Object.values(r.parts)) expect(PART[id!].starter).toBe(true);
    for (const slot of SLOTS) expect(PARTS.some((p) => p.slot === slot && p.starter)).toBe(true);
    expect(starterBuild('pistol')).toEqual(baseBuild()); // the pistol build is the base gun as it comes
  });

  it('every enemy gun is a valid recipe on the same base gun', () => {
    for (const [id, p] of Object.entries(ENEMY_WEAPONS)) {
      const b = recipeBuild(p);
      expect(buildProblems(b), id).toEqual([]);
      for (const [slot, part] of Object.entries(p.parts)) expect(b.parts[slot as keyof typeof b.parts], `${id} ${slot}`).toBe(part);
      expect(b.ammo, id).toBe(p.ammo);
    }
  });
});

describe('modifier rules', () => {
  it('percentages on the same stat add, then apply once', () => {
    // Heavy precision stock (sway -25%) and a 75 drum (sway +10%) => -15%.
    expect(computeStats(carbine({ stock: 'stk_precision', magazine: 'mag_75' })).sway).toBeCloseTo(1.5 * 0.85);
  });

  it('noise reductions multiply and never go below 10% of the caliber', () => {
    // 20 in barrel (quieter than the 16 in reference) and a suppressor (-68%).
    const barrel = 1 + 0.3 * Math.log(16 / 20);
    expect(computeStats(carbine({ muzzle: 'mz_sup' }, { barrelIn: 20 })).noise).toBeCloseTo(16 * barrel * 0.32);
    // Heavy suppressor with subsonic (-95%) and subsonic ammo (-35%) would be 0.52 < 1.6 floor.
    expect(computeStats(carbine({ muzzle: 'mz_suph' }, { ammo: 'subsonic' })).noise).toBeCloseTo(1.6);
  });

  it('noise increases add before reductions', () => {
    expect(computeStats(carbine({ muzzle: 'mz_comp' })).noise).toBeCloseTo(16 * 1.1);
  });

  it('magazines hold fewer big rounds: full-power and heavy two thirds, shells a quarter', () => {
    expect(computeStats(carbine({ chambering: 'ch_762x51' })).capacity).toBe(20);
    expect(computeStats(carbine({ chambering: 'ch_10mm' })).capacity).toBe(20);
    expect(computeStats(carbine({ chambering: 'ch_12ga' })).capacity).toBe(7);
    expect(computeStats(carbine({ action: 'act_auto', chambering: 'ch_12ga', magazine: 'mag_belt' })).capacity).toBe(25);
    expect(computeStats(sidearm({ chambering: 'ch_12ga', magazine: 'mag_10' })).capacity).toBe(2);
  });

  it('ammo variants change power, velocity and how hard armor slows them', () => {
    const fmj = computeStats(starterBuild('rifle'));
    expect([fmj.power, fmj.velocity, fmj.damage, fmj.armorMul]).toEqual([40, 900, 360, 1]);
    const ap = computeStats(carbine({}, { ammo: 'ap' }));
    expect([ap.power, ap.armorMul]).toEqual([32, 0.6]);
    const hp = computeStats(sidearm({}, { ammo: 'hp' }));
    expect([hp.power, hp.armorMul, hp.bleed]).toEqual([60, 1.5, 1.5]);
    const plusp = computeStats(carbine({}, { ammo: 'plusp' }));
    expect(plusp.velocity).toBeCloseTo(1008);
    expect(plusp.speed).toBeCloseTo(95 * 1.12);
    expect(computeStats(carbine({}, { ammo: 'subsonic' })).velocity).toBe(320);
    const blk = computeStats(carbine({ chambering: 'ch_300blk' }, { ammo: 'subsonic' }));
    expect([blk.velocity, blk.power]).toEqual([320, 90]);
    const ll = computeStats(sidearm({}, { ammo: 'll' }));
    expect([ll.lessLethal, ll.bleed]).toEqual([true, 0]);
  });

  it('ammo prices match the reference example', () => {
    expect(pricePerRound('556', 'fmj') * BOX_SIZE.rifle).toBeCloseTo(36);
    expect(pricePerRound('556', 'ap') * BOX_SIZE.rifle).toBeCloseTo(79.2);
    expect(AMMO_AVAILABLE['45acp']).not.toContain('subsonic');
  });

  it('both guns you carry weigh on you: 2% per kg above 4.5 kg', () => {
    const w = (gun: 'rifle' | 'pistol') => computeStats(starterBuild(gun)).weight;
    expect(weightSpeedMul(w('rifle') + w('pistol'))).toBeGreaterThan(0.99); // a rifle and a pistol: about free
    expect(weightSpeedMul(w('rifle') * 2)).toBeCloseTo(1 - (w('rifle') * 2 - 4.5) * 0.02); // two rifles: about -5%
    const mg = computeStats(starterBuild('rifle')).weight + computeStats({ ...starterBuild('rifle'), parts: { ...starterBuild('rifle').parts, action: 'act_auto', chambering: 'ch_12ga', magazine: 'mag_belt' } }).weight;
    expect(weightSpeedMul(mg)).toBeLessThan(0.92); // a belt-fed shotgun and a rifle: much slower
    expect(weightSpeedMul(100)).toBe(0.5); // never slower than half speed
  });
});

describe('anything goes: the physics punishes bad ideas', () => {
  it('a 9mm carbine is legal: a little faster than from a pistol, quiet, soft against armor', () => {
    const b = carbine({ chambering: 'ch_9mm' });
    expect(buildProblems(b)).toEqual([]);
    const s = computeStats(b);
    expect(s.velocity).toBeGreaterThan(360);
    expect(s.velocity).toBeLessThan(420);
    expect(s.noise).toBeLessThan(9); // longer than the 4.5 in reference barrel
    expect(s.damage).toBeLessThan(computeStats(starterBuild('rifle')).damage);
  });

  it('a 5.56 pistol is legal but slow, loud and short-ranged', () => {
    const s = computeStats(sidearm({ chambering: 'ch_556' }));
    expect(s.velocity).toBeLessThan(600);
    expect(s.noise).toBeGreaterThan(16);
    expect(s.range).toBeLessThan(12);
  });

  it('a buckshot machine gun works and eats cash', () => {
    const b = carbine({ action: 'act_auto', chambering: 'ch_12ga', magazine: 'mag_belt' }, { ammo: 'buck', barrelIn: 18 });
    expect(buildProblems(b)).toEqual([]);
    const s = computeStats(b);
    expect([s.mode, s.capacity, s.pellets]).toEqual(['auto', 25, 8]);
    expect(s.capacity * s.pricePerRound).toBeCloseTo(37.5);
    expect(s.weight).toBeGreaterThan(5.5);
  });

  it('only what cannot physically work is refused', () => {
    expect(tryInstall(starterBuild('rifle'), 'mag_cyl', ALL).reason).toMatch(/cylinder cannot take 5\.56x45mm: pistol rounds and shells only/);
    expect(tryInstall(starterBuild('rifle'), 'mag_belt', ALL).ok).toBe(false); // a belt needs an automatic action
    expect(tryInstall(carbine({ action: 'act_auto' }), 'mag_belt', ALL).ok).toBe(true);
    expect(tryInstall(starterBuild('pistol'), 'grip_compact', ALL).build.parts.magazine).toBe('mag_10'); // swapped to a mag it fits
    expect(tryInstall(starterBuild('pistol'), 'grip_compact', new Set(['grip_compact', 'mag_15'])).ok).toBe(false);
  });

  it('a revolver cylinder is a magazine: 6 pistol rounds, 5 big ones or shells, loaded by hand', () => {
    const rev = (parts: Partial<Build['parts']>, extra: Partial<Build> = {}) => sidearm({ magazine: 'mag_cyl', ...parts }, { layout: 'front', ...extra });
    expect(computeStats(rev({})).capacity).toBe(6);
    const mag = computeStats(rev({ chambering: 'ch_44' }));
    expect([mag.capacity, mag.perRoundReload, mag.reload]).toEqual([5, 0.6, 2.8]);
    expect(computeStats(rev({ chambering: 'ch_12ga' }, { ammo: 'buck' })).capacity).toBe(5);
    // Any action works it, at the action's own rate.
    expect(computeStats(rev({})).rate).toBe(280);
    expect(computeStats(rev({ action: 'act_auto' })).rate).toBe(650);
    expect(computeStats(rev({ action: 'act_pump' })).rate).toBe(75);
    // Fitting a cylinder to the pistol moves it out of the grip: a cylinder never fits a hand.
    const r = tryInstall(starterBuild('pistol'), 'mag_cyl', ALL);
    expect([r.ok, r.build.layout]).toEqual([true, 'front']);
    expect(r.swaps).toContain('magazine in front of the trigger');
    expect(trySetLayout(r.build, 'grip').reason).toMatch(/cylinder does not fit inside a grip/);
    // On top, like a revolver with the cylinder above the gun: slower to reload, as any top magazine.
    const top = trySetLayout(r.build, 'top');
    expect(top.ok).toBe(true);
    expect(computeStats(top.build).reload).toBeCloseTo(2.8 * 1.3);
    expect(computeStats(top.build).perRoundReload).toBeCloseTo(0.6 * 1.3);
    // A bullpup revolver shotgun: a stock, 12 gauge, the cylinder behind the trigger.
    const bull = rev({ chambering: 'ch_12ga', stock: 'stk_fixed', action: 'act_pump' }, { ammo: 'buck', layout: 'bullpup', barrelIn: 14 });
    expect(buildProblems(bull)).toEqual([]);
    expect([computeStats(bull).capacity, computeStats(bull).pellets]).toEqual([5, 8]);
    // Changing to a rifle round swaps the cylinder for an owned magazine that takes it.
    const rifle = tryInstall(r.build, 'ch_556', ALL);
    expect(rifle.ok).toBe(true);
    expect(rifle.build.parts.magazine).not.toBe('mag_cyl');
    expect(tryInstall(r.build, 'ch_556', new Set(['ch_556', 'mag_cyl'])).ok).toBe(false);
  });

  it('a bullpup needs a stock; taking the stock off moves the magazine in front', () => {
    expect(trySetLayout(starterBuild('pistol'), 'bullpup').ok).toBe(false);
    const bull = trySetLayout(starterBuild('rifle'), 'bullpup').build;
    expect(bull.layout).toBe('bullpup');
    const r = tryInstall(bull, 'stk_none', ALL);
    expect(r.ok).toBe(true);
    expect(r.build.layout).toBe('front');
    expect(r.swaps).toContain('magazine in front of the trigger');
  });

  it('a magazine in the grip needs a pistol round; a top magazine fits anything with a magazine', () => {
    expect(trySetLayout(starterBuild('rifle'), 'grip').reason).toMatch(/pistol-sized round/);
    expect(trySetLayout(carbine({ chambering: 'ch_9mm' }), 'grip').ok).toBe(true); // a 9mm carbine
    expect(trySetLayout(starterBuild('rifle'), 'top').ok).toBe(true);
    expect(trySetLayout(starterBuild('pistol'), 'top').ok).toBe(true);
    // Rechambering the pistol for a rifle round takes the magazine out of the grip.
    const r = tryInstall(starterBuild('pistol'), 'ch_556', ALL);
    expect([r.ok, r.build.layout]).toEqual([true, 'front']);
    expect(r.swaps).toContain('magazine in front of the trigger');
  });

  it('a compact grip only limits the magazine when the magazine is in the grip', () => {
    expect(buildProblems(carbine({ grip: 'grip_compact' }))).toEqual([]); // 30 rounds in front of the trigger
    expect(buildProblems(sidearm({ grip: 'grip_compact', magazine: 'mag_30' }))).not.toEqual([]);
  });
});

describe('shotgun shells', () => {
  const shotgun = (ammo: string, parts: Partial<Build['parts']> = {}) => computeStats(carbine({ action: 'act_pump', chambering: 'ch_12ga', ...parts }, { ammo, barrelIn: 18 }));

  it('a new chambering loads its default: buckshot for 12 gauge', () => {
    const r = tryInstall(starterBuild('rifle'), 'ch_12ga', ALL);
    expect(r.ok).toBe(true);
    expect(r.build.ammo).toBe('buck');
    expect(AMMO_AVAILABLE['12ga']).toEqual(['buck', 'bird', 'slug', 'flechette', 'rubberbuck', 'breach']);
  });

  it('each shell throws its own pellets', () => {
    const buck = shotgun('buck');
    expect([buck.pellets, buck.cone, buck.power, buck.mode]).toEqual([8, 9, 30, 'pump']);
    expect(buck.damage).toBeGreaterThanOrEqual(100); // each pellet can kill on bare skin
    const bird = shotgun('bird');
    expect(bird.pellets).toBe(20);
    expect(bird.damage).toBeLessThan(100); // a pellet wounds but never kills outright
    const slug = shotgun('slug');
    expect(slug.pellets).toBe(1);
    expect(slug.damage).toBeGreaterThan(400);
    expect(slug.range).toBeGreaterThan(buck.range);
    expect(shotgun('flechette').armorMul).toBe(0.5);
    expect(shotgun('rubberbuck').lessLethal).toBe(true);
    const breach = shotgun('breach');
    expect(breach.breach).toBe(true);
    expect(breach.range).toBeLessThan(2);
  });

  it('chokes tighten or widen the pellet cone', () => {
    expect(shotgun('buck', { muzzle: 'mz_choke' }).cone).toBeCloseTo(9 * 0.6);
    expect(shotgun('buck', { muzzle: 'mz_spreader' }).cone).toBeCloseTo(9 * 1.5);
  });

  it('even a sawn-off keeps lethal buckshot', () => {
    expect(computeStats(sidearm({ chambering: 'ch_12ga' }, { ammo: 'buck', barrelIn: 6 })).damage).toBeGreaterThanOrEqual(100);
  });
});

describe('layout, length and barrels', () => {
  it('overall length is receiver (layout) + barrel + muzzle + stock', () => {
    expect(overallLength(starterBuild('rifle'))).toBe(29);
    expect(overallLength(carbine({}, { layout: 'bullpup' }))).toBe(23);
    expect(overallLength(starterBuild('pistol'))).toBe(7.5); // magazine in the grip: 3 in receiver
    expect(overallLength(carbine({}, { layout: 'top' }))).toBe(26);
    expect(overallLength(sidearm({}, { layout: 'front' }))).toBe(10.5);
    expect(overallLength(carbine({ barrel: 'bar_long', muzzle: 'mz_suph' }, { barrelIn: 20 }))).toBe(41);
  });

  it('the barrel range is the profile, cut short where the gun would pass 42 in', () => {
    expect(barrelRange(starterBuild('rifle'))).toEqual({ min: 2.5, max: 20 });
    expect(barrelRange(carbine({ barrel: 'bar_long' }, { barrelIn: 20 }))).toEqual({ min: 14, max: 26 });
    expect(barrelRange(carbine({ barrel: 'bar_long', muzzle: 'mz_suph' }, { barrelIn: 20 }))).toEqual({ min: 14, max: 21 });
    expect(barrelRange(carbine({ barrel: 'bar_long', muzzle: 'mz_suph' }, { barrelIn: 20, layout: 'bullpup' }))).toEqual({ min: 14, max: 26 });
    expect(barrelRange(starterBuild('pistol'))).toEqual({ min: 2.5, max: 20 }); // both guns: 2.5 to 20 in
  });

  it('handling from length: -1.5% per inch over 28, +1% per inch under (max +15%)', () => {
    expect(lengthHandling(33)).toBeCloseTo(-0.075);
    expect(lengthHandling(25)).toBeCloseTo(0.03);
    expect(lengthHandling(10)).toBeCloseTo(0.15);
  });

  it('lengths outside the range are refused; parts that would not fit cut the barrel', () => {
    const long = carbine({ barrel: 'bar_long' }, { barrelIn: 26 });
    expect(trySetBarrel(starterBuild('rifle'), 22).ok).toBe(false);
    expect(trySetBarrel(long, 25.8).build.barrelIn).toBe(26); // snapped to half inches
    const sup = tryInstall(long, 'mz_suph', ALL);
    expect(sup.ok).toBe(true);
    expect(sup.build.barrelIn).toBe(21);
    expect(sup.swaps).toContain('barrel cut to 21 in');
    expect(trySetBarrel(sup.build, 26).reason).toMatch(/42 in/);
    const bull = trySetLayout({ ...long, layout: 'bullpup', parts: { ...long.parts, muzzle: 'mz_suph' } }, 'front');
    expect(bull.build.barrelIn).toBe(21);
  });

  it('muzzle velocity rises with barrel length against the caliber reference', () => {
    expect(muzzleVelocity(CAL['556'], 16)).toBeCloseTo(900);
    expect(muzzleVelocity(CAL['556'], 8)).toBeLessThan(750);
    expect(muzzleVelocity(CAL['556'], 26)).toBeGreaterThan(940);
    expect(muzzleVelocity(CAL['556'], 26) - muzzleVelocity(CAL['556'], 20)).toBeLessThan(muzzleVelocity(CAL['556'], 14) - muzzleVelocity(CAL['556'], 8));
    expect(muzzleVelocity(CAL['9mm'], 4.5)).toBeCloseTo(360);
    expect(muzzleVelocity(CAL['12ga'], 18)).toBeCloseTo(400);
    const short = computeStats(carbine({}, { barrelIn: 10 }));
    const std = computeStats(starterBuild('rifle'));
    expect(short.damage).toBeLessThan(std.damage);
    expect(short.range).toBeLessThan(std.range);
    expect(short.weight).toBeLessThan(std.weight);
  });

  it('a 20 in barrel as a bullpup, on top and in front', () => {
    const bull = computeStats(carbine({}, { barrelIn: 20, layout: 'bullpup' }));
    const conv = computeStats(carbine({}, { barrelIn: 20, layout: 'front' }));
    const top = computeStats(carbine({}, { barrelIn: 20, layout: 'top' }));
    expect(top.oal).toBe(30);
    expect(top.reload).toBeGreaterThan(bull.reload);
    expect(top.sway).toBeLessThan(conv.sway);
    expect(top.sway).toBeGreaterThan(bull.sway);
    expect(bull.oal).toBe(27);
    expect(bull.handling).toBeCloseTo(1.01);
    expect(conv.oal).toBe(33);
    expect(conv.handling).toBeCloseTo(0.925);
    expect(bull.range).toBeCloseTo(conv.range);
    expect(bull.reload).toBeGreaterThan(conv.reload);
    expect(bull.sway).toBeLessThan(conv.sway);
    expect(bull.velocity).toBeCloseTo(conv.velocity);
  });
});

describe('old saves (separate rifle and pistol parts)', () => {
  it('an old rifle: fixed barrels become a profile and a length, the slider a layout, the laser moves to the rail', () => {
    const old = { weapon: 'rifle', parts: { action: 'r_act_marksman', chambering: 'r_ch_762x51', barrel: 'r_bar_26', stock: 'r_stk_fixed', magazine: 'r_mag_drum', muzzle: 'r_mz_none', optic: 'r_op_4x', underbarrel: 'r_ub_laser' }, magPos: 0.1, ammo: 'ap', cosmetics: { finish: { id: 'r_finish_tan' } } };
    const b = migrateBuild(old);
    expect(b).toMatchObject({ barrelIn: 26, layout: 'bullpup', ammo: 'ap' });
    expect(b.parts).toMatchObject({ action: 'act_heavy', chambering: 'ch_762x51', barrel: 'bar_long', magazine: 'mag_75', optic: 'op_4x', underbarrel: 'ub_none', rail: 'rail_laser', grip: 'grip_std' });
    expect(b.cosmetics.finish.id).toBe('c_finish_tan');
    expect(buildProblems(b)).toEqual([]);
  });

  it('an old pistol: brace becomes a stock, sight an optic, grips the furniture', () => {
    const old = { weapon: 'pistol', parts: { action: 'p_act_auto', chambering: 'p_ch_9mm', barrel: 'p_bar_std', grip: 'p_grip_std', magazine: 'p_mag_33', muzzle: 'p_mz_none', sight: 'p_sg_night', rail: 'p_rail_combo', brace: 'p_br_brace' }, barrelIn: 3.5, layout: 'conventional', ammo: 'fmj', cosmetics: { grips: { id: 'p_grips_wood' } } };
    const b = migrateBuild(old, 'pistol');
    expect(b.parts).toMatchObject({ action: 'act_rapid', barrel: 'bar_std', magazine: 'mag_30', optic: 'op_night', rail: 'rail_combo', stock: 'stk_brace', underbarrel: 'ub_none' });
    expect(b.barrelIn).toBe(3.5);
    expect(b.cosmetics.furniture.id).toBe('c_furniture_walnut');
  });

  it('owned parts map to today\'s, and every starter part is owned', () => {
    const owned = migrateOwnedParts(['r_bar_16', 'r_bar_20', 'r_bar_16h', 'p_bar_7', 'r_mz_sup', 'p_mz_sup', 'gone_part']);
    expect(owned).toEqual(expect.arrayContaining(['bar_std', 'bar_heavy', 'bar_match', 'mz_sup', 'ch_9mm', 'stk_none', 'mag_15']));
    expect(owned).not.toContain('gone_part');
    expect(new Set(owned).size).toBe(owned.length);
  });

  it('garbage becomes the template', () => {
    expect(migrateBuild(null, 'pistol')).toEqual(starterBuild('pistol'));
    expect(migrateBuild({ parts: { action: 'act_revolver', chambering: 'ch_556' } })).toEqual(starterBuild('rifle'));
  });

  it('a revolver saved when the cylinder was an action becomes a semi-auto with a cylinder magazine', () => {
    const b = migrateBuild({ parts: { action: 'act_revolver', chambering: 'ch_44', magazine: 'mag_15', stock: 'stk_none' }, barrelIn: 6, layout: 'front', ammo: 'fmj' }, 'pistol');
    expect([b.parts.action, b.parts.magazine, b.parts.chambering, b.layout]).toEqual(['act_semi', 'mag_cyl', 'ch_44', 'front']);
    expect(buildProblems(b)).toEqual([]);
    expect(migrateBuild({ weapon: 'pistol', parts: { action: 'p_act_revolver' } }).parts.magazine).toBe('mag_cyl');
    expect(migrateOwnedParts(['act_revolver'])).toContain('mag_cyl');
    expect(PART.act_revolver).toBeUndefined();
  });
});

describe('example builds', () => {
  it('sniper rifle', () => {
    const ids = ['act_bolt', 'ch_762x51', 'bar_long', 'stk_precision', 'op_8x', 'ub_bipod', 'mz_suph'];
    expect(cost(ids)).toBe(3600);
    const b = carbine({ action: 'act_bolt', chambering: 'ch_762x51', barrel: 'bar_long', stock: 'stk_precision', optic: 'op_8x', underbarrel: 'ub_bipod', muzzle: 'mz_suph' }, { barrelIn: 25, layout: 'bullpup' });
    expect(buildProblems(b)).toEqual([]);
    expect(buildProblems({ ...b, layout: 'front' })).not.toEqual([]); // only fits under 42 in as a bullpup
    const s = computeStats(b);
    expect(s.range).toBeGreaterThan(46);
    expect(s.range).toBeLessThan(56);
    expect(s.noise).toBeLessThan(4);
    expect(60 / s.rate).toBeCloseTo(1.2);
    expect(s.handling).toBeGreaterThan(0.4);
    expect(s.handling).toBeLessThan(0.6);
  });

  it('handcannon', () => {
    const s = computeStats(sidearm({ action: 'act_heavy', chambering: 'ch_44', barrel: 'bar_match', grip: 'grip_comp', optic: 'op_reflex', muzzle: 'mz_comp' }, { barrelIn: 7 }));
    expect([s.rate, s.capacity, s.pricePerRound]).toEqual([150, 10, 2.5]);
    expect(s.damage).toBeGreaterThan(400);
    expect(s.shape).toBe('pistol');
  });

  it('machine pistol', () => {
    const s = computeStats(sidearm({ action: 'act_rapid', magazine: 'mag_30', stock: 'stk_brace' }, { barrelIn: 6 }));
    expect([s.mode, s.autoRate, s.capacity]).toEqual(['auto', 950, 30]);
    expect(s.shape).toBe('rifle'); // a brace makes it a shoulder gun
  });
});

describe('suppressor wear', () => {
  it('loses 10 points of reduction per 100 shots past its limit', () => {
    const b = carbine({ muzzle: 'mz_sup' });
    expect(computeStats(b, { mz_sup: 0 }).noise).toBeCloseTo(16 * 0.32);
    expect(computeStats(b, { mz_sup: 650 }).noise).toBeCloseTo(16 * 0.52); // 200 past the 450 limit: 68% -> 48%
  });
});

describe('concealable guns', () => {
  const hides = (b: Build) => computeStats(b).concealable;
  it('the pistol hides; the 16 in rifle does not', () => {
    expect(hides(starterBuild('pistol'))).toBe(true);
    expect(hides(starterBuild('rifle'))).toBe(false);
  });
  it('any shape hides with a barrel under 8 in and no stock or a folding one', () => {
    expect(hides(carbine({ stock: 'stk_none' }, { barrelIn: 7.5 }))).toBe(true);
    expect(hides(carbine({ stock: 'stk_folding' }, { barrelIn: 7.5 }))).toBe(true);
    expect(computeStats(carbine({ stock: 'stk_folding' }, { barrelIn: 7.5 })).shape).toBe('rifle'); // still a rifle shape
  });
  it('a fixed stock, or a barrel of 8 in or more, gives it away', () => {
    expect(hides(carbine({ stock: 'stk_fixed' }, { barrelIn: 7.5 }))).toBe(false);
    expect(hides(carbine({ stock: 'stk_brace' }, { barrelIn: 7.5 }))).toBe(false);
    expect(hides(carbine({ stock: 'stk_none' }, { barrelIn: 8 }))).toBe(false);
    expect(hides(sidearm({}, { barrelIn: 8 }))).toBe(false);
  });
});
