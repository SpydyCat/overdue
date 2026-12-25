// The barrel profiles and what goes round them (the handguard, a pistol's recoil spring, a
// revolver's under-lug), the bolt and the cartridge of every chambering, and the muzzle devices.
// Rendering only.
import type { GunFrame } from './frame';
import { BLACK, BRASS, BRIGHT, COPPER, DARK, GunPen, RUBBER, STEEL, WRAP, finish, furniture, grey, paint, strut, type Surf } from './pen';
import type { Piece } from './piece';

const BLUED = grey(0.39, 0.9);

// ---------------------------------------------------------------- barrel

/** Radius of a barrel profile along its length, as a share of the round's own barrel. */
const PROFILE: Record<string, { back: number; front: number }> = {
  bar_match: { back: 1.06, front: 1.06 },
  bar_std: { back: 1.05, front: 0.86 },
  bar_heavy: { back: 1.32, front: 1.3 },
  bar_long: { back: 1.16, front: 0.98 },
};

function bore(p: GunPen, x: number, r: number, inner: number): void {
  p.part().tube([[x, r], [x, inner]], BRIGHT);
  p.part().tube([[x, inner], [x - 0.25, inner], [x - 0.25, 0]], BLACK);
}

function barrelTube(p: GunPen, id: string, f: GunFrame): void {
  const { barrel, bore: hole } = f.s;
  const k = PROFILE[id] ?? PROFILE.bar_std;
  const L = f.L;
  const slide = f.style === 'slide';
  const r0 = barrel * (slide ? Math.min(1.08, k.back) : k.back);
  const r1 = barrel * (slide ? Math.min(1.05, k.front) : k.front);
  const lit = GunPen.small ? 0.14 : 0; // in the game it is what shows you where the gun points
  const surf: Surf = id === 'bar_match' ? grey(0.56 + lit, 1) : id === 'bar_heavy' ? grey(0.33 + lit, 0.6) : id === 'bar_long' ? grey(0.5 + lit, 1) : grey(0.39 + lit, 0.9);
  const x0 = slide ? -0.95 : -0.5;
  const end = slide ? L + 0.1 : L;
  // The profile: a shoulder at the chamber, then straight, stepped or tapering to the crown.
  const step = Math.min(L * 0.45, 4);
  const prof: [number, number][] = [[x0, hole], [x0, r0 * 0.96], [0.1, r0]];
  if (id === 'bar_std' && !slide && L > 3) prof.push([step, r0], [step + 0.15, r1], [end - 0.03, r1]);
  else if (id === 'bar_heavy' && !slide) prof.push([end - 0.12, r1]);
  else prof.push([end - 0.05, r1]);
  prof.push([end, r1 - 0.04]);
  p.part().tube(prof, surf, { n: 26 });
  bore(p, end, r1 - 0.04, hole);
  // What marks each profile.
  p.part();
  if (id === 'bar_long' || (id === 'bar_match' && L > 3.6)) {
    // Flutes: long and straight on the precision barrel, short and slanted on the match one.
    const n = 8;
    const a0 = slide ? 1.2 : id === 'bar_long' ? Math.min(3.2, L * 0.3) : 1;
    const a1 = end - (id === 'bar_long' ? 1.2 : 0.6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = (x: number) => r0 + ((r1 - r0) * x) / L + 0.012;
      if (id === 'bar_long') p.rod([a0, Math.cos(a) * (r(a0) - 0.035), Math.sin(a) * (r(a0) - 0.035)], [a1, Math.cos(a) * (r(a1) - 0.035), Math.sin(a) * (r(a1) - 0.035)], 0.045, BLACK, { n: 6 });
      else if (a1 > a0) for (let x = a0; x < a1 - 0.3; x += 0.7) p.rod([x, Math.cos(a) * (r(x) - 0.03), Math.sin(a) * (r(x) - 0.03)], [x + 0.45, Math.cos(a + 0.3) * (r(x) - 0.03), Math.sin(a + 0.3) * (r(x) - 0.03)], 0.04, BLACK, { n: 6 });
    }
  }
  if (id === 'bar_match') p.part().tube([[end - 0.4, r1], [end - 0.4, r1 + 0.05], [end - 0.12, r1 + 0.05], [end - 0.12, r1]], BRIGHT);
  if (id === 'bar_heavy' && !slide) for (const x of [Math.min(1.2, L * 0.3), end - 0.5]) p.part().tube([[x, r0 + 0.005], [x + 0.04, r0 - 0.05], [x + 0.14, r0 - 0.05], [x + 0.18, r0 + 0.005]], BLACK);
  if (f.size === 'present') for (let i = 0; i < 3; i++) p.part().tube([[end - 1.1 + i * 0.36, r1], [end - 1.1 + i * 0.36, r1 + 0.03], [end - 0.92 + i * 0.36, r1 + 0.03], [end - 0.92 + i * 0.36, r1]], i % 2 ? grey(0.85, 0.3) : paint(0xc0282a, 0.5));
  if (slide) {
    // The squared chamber that locks into the slide, and the cam under it.
    p.part().box(-0.98, 0.1, -0.24, 0.42, 0.62, BRIGHT, { b: 0.04 });
    p.part().side([[-0.8, -0.2], [0.05, -0.2], [-0.02, -0.52], [-0.4, -0.62], [-0.55, -0.4]], 0.34, STEEL, { b: 0.03 });
    return;
  }
  if (f.style === 'revolver') {
    p.part().tube([[-0.02, r0 + 0.12], [0.14, r0 + 0.12], [0.2, r0]], BLUED);
    if (!f.guard && !f.pump) {
      // A lug under the barrel shrouding the ejector rod, a rib on top.
      const e = Math.max(1.2, Math.min(L - 0.1, 5.5));
      p.part().side([[0.16, -r0 * 0.7], [e, -r0 * 0.6], [e - 0.25, -r0 - 0.36], [0.16, -r0 - 0.42]], 0.36, finish(0.95), { b: 0.07 });
      p.part().rodX(0.2, e - 0.32, 0.09, BRIGHT, { y: -r0 - 0.2, z: 0.13 });
      p.part().box(0.16, L - 0.05, r0 * 0.8, r0 + 0.16, 0.2, finish(0.95), { b: 0.02 });
    }
    return;
  }
  // The nut that holds it on, and on a long gun the gas block and tube.
  p.part().tube([[-0.02, r0 + 0.02], [-0.02, r0 + 0.14], [0.42, r0 + 0.14], [0.42, r0]], STEEL, { n: 14, flat: true });
  if (L >= 8 && f.size !== 'present' && !f.pump) {
    const gx = Math.min(f.guard - 0.9, L - 2.2);
    p.part().box(gx, gx + 0.75, -r1 - 0.12, r0 + 0.26, r0 * 2 + 0.16, DARK, { b: 0.05 });
    p.part().rodX(-0.45, gx + 0.1, 0.075, BRIGHT, { y: r0 + 0.17 });
  }
}

function guard(p: GunPen, id: string, f: GunFrame): void {
  const R = f.guardR;
  const x0 = 0.34;
  const x1 = Math.max(x0 + 1, f.guard + 0.3);
  const L = x1 - x0;
  const phase = Math.PI / 8;
  const flat = R * Math.cos(phase);
  p.tube([[x0, f.s.barrel + 0.08], [x0, R - 0.05], [x0 + 0.08, R], [x1 - 0.12, R], [x1, R - 0.09], [x1, f.s.barrel + 0.08]], furniture(1, 0.2, WRAP.handguard), { n: 8, flat: true, phase });
  // Slots down the sides and the lower corners.
  p.part();
  const long = id === 'bar_long' ? 1.9 : id === 'bar_heavy' ? 0.55 : id === 'bar_match' ? 0.7 : 1.1;
  const gap = id === 'bar_heavy' ? 0.4 : 0.38;
  const n = Math.floor((L - 0.5 + gap) / (long + gap));
  const pad = (L - n * long - (n - 1) * gap) / 2;
  for (const turn of [2, 3, 5, 6]) {
    // Both sides, and the lower corners; the top stays clean.
    const a = (turn * Math.PI) / 4;
    for (let i = 0; i < n; i++) {
      const a0 = x0 + pad + i * (long + gap);
      const y = Math.cos(a) * flat;
      const z = Math.sin(a) * flat;
      if (id === 'bar_heavy') p.rod([a0 + long / 2, y * 0.96, z * 0.96], [a0 + long / 2, y * 1.008, z * 1.008], 0.17, BLACK, { n: 14 });
      else p.slot(a0, a0 + long, 0.19, flat + 0.006, a, BLACK);
    }
  }
  // The rail along its top, level with the receiver's.
  if (f.layout !== 'top') {
    const y = f.s.top;
    p.part().box(x0 + 0.02, x1 - 0.08, flat - 0.08, y, 0.46, furniture(0.9), { b: 0.02 });
    p.part().teeth(x0 + 0.02, x1 - 0.08, y - 0.01, 0.8, finish(0.82));
  }
  if (id === 'bar_match') for (const x of [x0 + 0.06, x1 - 0.3]) p.part().tube([[x, R], [x, R + 0.04], [x + 0.18, R + 0.04], [x + 0.18, R]], STEEL, { n: 8, flat: true, phase });
}

function recoilSpring(p: GunPen, f: GunFrame): void {
  const L = f.muzzleX - f.r1 - 0.02;
  p.rodX(-0.2, L, 0.075, BRIGHT);
  p.part().rodX(-0.28, -0.1, 0.17, STEEL);
  p.part().spring(-0.08, L - 0.12, 0.14, 0.032, Math.max(7, L * 3.4), grey(0.6, 1));
}

export function barrelPieces(id: string, f: GunFrame): Piece[] {
  const base = { slot: 'barrel' as const, part: id };
  const slide = f.style === 'slide';
  const at = [f.r1, 0, 0] as const;
  const out: Piece[] = [
    {
      ...base,
      id: 'barrel.tube',
      key: `${id}/${f.size}/${f.style}/${f.L}/${f.guard ? 'g' : ''}${f.pump ? 'p' : ''}`,
      draw: (p) => barrelTube(p, id, f),
      at,
      via: slide ? [1.2, 0, 0] : [3.2, 0, 0],
      out: slide ? [3.6, 0.3, 0] : f.style === 'revolver' ? [4.4, 0.1, 0] : [8.4, 0.5, 0],
      spin: slide ? undefined : [Math.PI * 2, 0, 0],
      order: slide ? 0.68 : 0.42,
      main: true,
    },
  ];
  if (slide) out.push({ ...base, id: 'barrel.spring', key: `spring/${f.L}`, draw: (p) => recoilSpring(p, f), at: [f.r1, -0.56, 0], via: [1.6, 0, 0], out: [3.8, -0.2, 0], order: 0.8 });
  if (f.guard) out.push({ ...base, id: 'barrel.guard', key: `guard/${id}/${f.size}/${f.guard.toFixed(2)}/${f.layout === 'top' ? 't' : ''}`, draw: (p) => guard(p, id, f), at, via: [1.6, 0, 0], out: [7.8, -1.75, 0], order: 0.34 });
  return out;
}

// ---------------------------------------------------------------- chambering: the bolt, and a round

function bolt(p: GunPen, id: string, f: GunFrame): void {
  const r = f.s.bolt * (f.style === 'slide' ? 0.9 : 1);
  if (f.style !== 'receiver') {
    // A breech block: a firing pin through it, the extractor on its side.
    p.box(-0.75, 0, -r * 0.85, r * 0.85, r * 1.7, STEEL, { b: 0.06 });
    p.part().rodX(-0.02, 0.06, r * 0.72, BRIGHT);
    p.part().rodX(-1.15, 0.12, 0.05, BRIGHT);
    p.part().spring(-1.12, -0.78, 0.1, 0.022, 4, grey(0.6, 1));
    p.part().box(-0.6, 0.14, -0.06, 0.08, 0.1, DARK, { z: r * 0.85, b: 0.02 });
    return;
  }
  const L = f.size === 'pistol' ? 2 : f.size === 'rifle' ? 2.5 : 2.7;
  // The carrier, its gas key, the cam pin's slot, and the head with its lugs.
  p.tube([[-L, 0], [-L, r * 0.7], [-L + 0.08, r * 0.86], [-L + 0.5, r * 0.86], [-L + 0.55, r], [-0.5, r], [-0.42, r * 0.8], [-0.42, 0]], STEEL, { n: 24 });
  p.part().box(-L + 0.75, -0.75, r * 0.72, r + 0.17, 0.24, BRIGHT, { b: 0.03 });
  p.part().rodX(-0.85, -0.4, 0.09, BRIGHT, { y: r + 0.09 });
  p.part().side([[-L + 0.9, -0.1], [-0.9, -0.1], [-0.75, 0.1], [-L + 0.9, 0.1]], r * 2 + 0.01, BLACK, { b: 0 });
  p.part().rodX(-0.42, 0.02, r * 0.52, BRIGHT);
  const lugs = f.size === 'shell' || f.size === 'present' ? 3 : id === 'ch_762x39' ? 2 : 7;
  p.part();
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2 + 0.2;
    p.rod([-0.17, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], [0, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], r * (lugs < 4 ? 0.3 : 0.19), BRIGHT, { n: 6 });
  }
  p.part().tube([[0.021, r * 0.4], [0.021, 0]], BLACK);
  p.part().rodX(-L - 0.2, -L, r * 0.24, BRIGHT);
}

/** The cartridges, in inches: rim and body radius, neck radius (bottlenecks), case length, bullet radius and overall length. */
interface RoundData { rim: number; body: number; neck?: number; case: number; bullet: number; oal: number; pointed: boolean }
const ROUNDS: Record<string, RoundData> = {
  '556': { rim: 0.188, body: 0.185, neck: 0.125, case: 1.76, bullet: 0.112, oal: 2.26, pointed: true },
  '762x39': { rim: 0.223, body: 0.215, neck: 0.168, case: 1.52, bullet: 0.156, oal: 2.2, pointed: true },
  '300blk': { rim: 0.188, body: 0.185, neck: 0.167, case: 1.37, bullet: 0.154, oal: 2.26, pointed: true },
  '762x51': { rim: 0.236, body: 0.233, neck: 0.17, case: 2.01, bullet: 0.154, oal: 2.8, pointed: true },
  '9mm': { rim: 0.195, body: 0.193, case: 0.754, bullet: 0.177, oal: 1.169, pointed: false },
  '45acp': { rim: 0.24, body: 0.237, case: 0.898, bullet: 0.226, oal: 1.275, pointed: false },
  '57': { rim: 0.155, body: 0.155, neck: 0.122, case: 1.14, bullet: 0.112, oal: 1.59, pointed: true },
  '10mm': { rim: 0.212, body: 0.212, case: 0.99, bullet: 0.2, oal: 1.26, pointed: false },
  '44mag': { rim: 0.257, body: 0.228, case: 1.285, bullet: 0.215, oal: 1.61, pointed: false },
};
const HULLS: Record<string, number> = { buck: 0xa52a26, bird: 0x9a7d32, slug: 0x33363c, flechette: 0x5c6a86, rubberbuck: 0x4c5a48, breach: 0xb8b2a4 };

/** One cartridge along x, its base at the origin, by caliber and by what is loaded. */
export function drawRound(p: GunPen, cal: string, ammo: string): void {
  if (cal === 'present') {
    // A 40 mm present: wrapped, tied, and a bow on the nose.
    const wrap = ammo === 'coal' ? grey(0.25, 0.1) : ammo === 'jingle' ? paint(0xc9a64a, 0.9) : paint(0xb3262a, 0.3);
    const tie = ammo === 'coal' ? paint(0xb3262a, 0.3) : grey(0.86, 0.3);
    p.tube([[0, 0], [0, 0.7], [0.1, 0.74], [0.42, 0.74], [0.42, 0.68]], BRASS);
    if (ammo === 'jingle') p.part().ball(1.15, 0, 0, 0.74, wrap);
    else p.part().tube([[0.42, 0.66], [1.75, 0.66], [1.82, 0.6], [1.82, 0]], wrap, { n: 26 });
    for (const a of [0, Math.PI / 2]) p.part().rod([1.0, Math.cos(a) * -0.69, Math.sin(a) * -0.69], [1.0, Math.cos(a) * 0.69, Math.sin(a) * 0.69], 0.075, tie, { n: 6 });
    p.part().tube([[0.95, 0.69], [1.15, 0.69]], tie);
    for (const s of [-1, 1]) p.part().wire([[1.84, 0, 0], [2.1, 0.26 * s, 0.16], [2.2, 0.36 * s, 0], [2.08, 0.24 * s, -0.16]], 0.055, tie, { closed: true, seg: 14 });
    return;
  }
  const d = ROUNDS[cal];
  if (!d) {
    // A shell: a brass head, a crimped plastic hull with its load printed as a colour.
    const hull = paint(HULLS[ammo] ?? HULLS.buck, 0.25);
    p.tube([[0, 0], [0, 0.44], [0.07, 0.44], [0.07, 0.4], [0.62, 0.4]], BRASS, { n: 24 });
    p.part().tube([[-0.005, 0.1], [-0.005, 0]], COPPER);
    p.part().tube([[0.62, 0.395], [2.42, 0.395], [2.5, 0.33], [2.5, 0]], hull, { n: 24 });
    p.part();
    if (ammo === 'slug' || ammo === 'breach') p.tube([[2.5, 0.3], [2.62, 0.26], [2.68, 0]], grey(0.5, 0.6));
    else for (let i = 0; i < 6; i++) p.rod([2.51, 0, 0], [2.51, Math.cos((i / 6) * Math.PI * 2) * 0.3, Math.sin((i / 6) * Math.PI * 2) * 0.3], 0.02, BLACK, { n: 5 });
    p.part().tube([[1.1, 0.4], [1.1, 0.405], [1.3, 0.405], [1.3, 0.4]], grey(0.85, 0.2));
    return;
  }
  const brass = ammo === 'plusp' ? grey(0.7, 1) : ammo === 'll' ? grey(0.55, 0.8) : BRASS;
  const shoulder = d.neck ? d.case - 0.38 * (d.case > 1.5 ? 1 : 0.8) : d.case;
  const prof: [number, number][] = [[0, 0], [0, d.rim], [0.05, d.rim], [0.06, d.rim * 0.84], [0.1, d.rim * 0.84], [0.13, d.body], [shoulder, d.body * (d.neck ? 0.95 : 0.985)]];
  if (d.neck) prof.push([shoulder + 0.13, d.neck], [d.case, d.neck]);
  prof.push([d.case, d.bullet]);
  p.tube(prof, brass, { n: 22 });
  p.part().tube([[-0.004, d.rim * 0.42], [-0.004, 0]], COPPER);
  const x0 = d.case;
  const x1 = d.oal + (ammo === 'subsonic' && d.pointed ? 0.12 : 0);
  const B = d.bullet;
  p.part();
  if (ammo === 'tranq') {
    p.tube([[x0, B], [x0 + (x1 - x0) * 0.6, B], [x0 + (x1 - x0) * 0.7, B * 0.4], [x0 + (x1 - x0) * 0.7, 0]], grey(0.82, 0.8));
    p.part().rodX(x0 + (x1 - x0) * 0.7, x1 + 0.2, 0.022, BRIGHT);
    p.part().tube([[x0 + 0.03, B + 0.006], [x0 + 0.14, B + 0.006]], paint(0xe06a8c, 0.2));
    return;
  }
  const jacket = ammo === 'll' ? RUBBER : ammo === 'ap' ? grey(0.39, 0.9) : COPPER;
  const nose: [number, number][] = [[x0, B]];
  const run = x1 - x0;
  if (d.pointed && ammo !== 'll') for (const [t, r] of [[0.15, 1], [0.45, 0.86], [0.7, 0.6], [0.88, 0.34], [1, 0.1]] as const) nose.push([x0 + run * t, B * r]);
  else for (const [t, r] of [[0.2, 1], [0.5, 0.9], [0.75, 0.7], [0.92, 0.42], [1, 0.2]] as const) nose.push([x0 + run * t, B * r]);
  if (ammo === 'hp') {
    nose.length = nose.length - 1;
    nose.push([x0 + run * 0.9, B * 0.44]);
    p.tube(nose, jacket);
    p.part().tube([[x0 + run * 0.9, B * 0.44], [x0 + run * 0.9, B * 0.32], [x0 + run * 0.6, 0]], BLACK);
    return;
  }
  p.tube([...nose, [x1, 0]], jacket);
  // A painted tip says what it is.
  const tip = ammo === 'ap' ? grey(0.08, 0.3) : ammo === 'subsonic' ? paint(0x4f7fae, 0.3) : ammo === 'plusp' ? paint(0xb3402c, 0.3) : null;
  if (tip) p.part().tube([...nose.slice(-3).map(([x, r]) => [x, r + 0.006] as const), [x1 + 0.006, 0]], tip);
}

export function chamberPieces(id: string, cal: string, ammo: string, f: GunFrame): Piece[] {
  const base = { slot: 'chambering' as const, part: id };
  const receiver = f.style === 'receiver';
  const slide = f.style === 'slide';
  const back = slide ? f.r1 - 1.0 : receiver ? f.r1 - 0.45 : f.r0 + 1.4;
  const long = cal === 'present' ? 1.9 : cal === '12ga' ? 2.5 : ROUNDS[cal]?.oal ?? 2;
  return [
    {
      ...base,
      id: 'chambering.bolt',
      key: `bolt/${receiver ? id : f.size}/${f.size}/${f.style}`,
      draw: (p) => bolt(p, id, f),
      at: [back, receiver ? 0.1 : 0, 0],
      via: slide ? [-1.6, 0.1, 0] : [-2.2, 0, 0],
      out: slide ? [-3.1, 0.3, 0] : receiver ? [-0.2, 0.32, 0] : f.layout === 'bullpup' ? [-0.8, 2.1, 0] : [-4.2, 0.2, 0],
      spin: [Math.PI * 2, 0, 0],
      order: 0.5,
    },
    {
      ...base,
      id: 'chambering.round',
      key: `round/${cal}/${ammo}`,
      draw: (p) => drawRound(p, cal, ammo),
      at: [f.r1 - (slide ? 0.85 : 0.3), 0, 0],
      via: [slide ? -0.4 : 0.6, 0, 0],
      out: slide ? [-0.6 - long * 0.3, 0.3, 0] : receiver ? [2.1, 0.42, 0] : f.layout === 'top' ? [3.6, 1.6, 0] : [0.9, 1.9, 0],
      spin: [Math.PI * 2, 0, 0],
      grow: f.size === 'pistol' ? 1.5 : f.size === 'present' ? 1 : 1.35,
      order: 0.62,
      main: true,
    },
  ];
}

// ---------------------------------------------------------------- muzzle

function can(p: GunPen, L: number, r: number, kind: 'c' | 's' | 'h'): void {
  const T = kind === 'c' ? grey(0.36, 0.5) : kind === 's' ? grey(0.29, 0.45) : grey(0.24, 0.3);
  p.tube([[-0.28, 0], [-0.28, r * 0.62], [0, r * 0.66], [0.06, r * 0.94], [0.12, r], [L - 0.12, r], [L, r * 0.88], [L, 0.2]], T, { n: 28 });
  p.part().tube([[L, 0.2], [L - 0.3, 0.16], [L - 0.3, 0]], BLACK);
  p.part();
  if (kind === 'c') for (let x = 0.35; x < L - 0.4; x += 0.42) p.tube([[x, r + 0.004], [x + 0.06, r - 0.04], [x + 0.16, r - 0.04], [x + 0.22, r + 0.004]], BLACK);
  if (kind === 's') {
    // Knurled at the back to turn it by, two bands ahead.
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      p.rod([0.18, Math.cos(a) * r, Math.sin(a) * r], [1.0, Math.cos(a) * r, Math.sin(a) * r], 0.03, DARK, { n: 5 });
    }
    for (const x of [1.35, L - 0.7]) p.part().tube([[x, r], [x, r + 0.03], [x + 0.2, r + 0.03], [x + 0.2, r]], STEEL, { n: 28 });
  }
  if (kind === 'h') {
    // A heat shield: a slotted sleeve standing off the tube.
    p.tube([[0.5, r], [0.5, r + 0.09], [L - 0.9, r + 0.09], [L - 0.9, r]], furniture(0.95), { n: 10, flat: true });
    p.part();
    for (let k = 0; k < 10; k++) {
      const a = ((k + 0.5) / 10) * Math.PI * 2;
      const q = (r + 0.09) * Math.cos(Math.PI / 10) + 0.004;
      for (let x = 0.8; x < L - 1.6; x += 1.05) p.slot(x, x + 0.75, 0.13, q, a, BLACK);
    }
  }
  p.part().tube([[L + 0.004, 0.36], [L + 0.004, 0.2]], STEEL);
}

function muzzle(p: GunPen, id: string, f: GunFrame, mz: number): void {
  const b = f.s.barrel;
  const r = Math.max(0.42, b + 0.1);
  const slide = f.style === 'slide';
  const end = (x: number, rr: number) => p.part().tube([[x, rr], [x, f.s.bore + 0.03], [x - 0.2, f.s.bore + 0.03], [x - 0.2, 0]], BLACK);
  switch (id) {
    case 'mz_flash':
      // A birdcage: a collar, then prongs round an open middle.
      p.tube([[-0.25, b], [-0.25, r], [0.75, r], [0.75, r * 0.6]], DARK, { n: 20 });
      p.part().rodX(0.7, mz - 0.1, r * 0.55, BLACK);
      p.part();
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6) * Math.PI * 2;
        p.rod([0.7, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], [mz, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86], r * 0.24, STEEL, { n: 8 });
      }
      p.part().tube([[mz - 0.28, r * 0.75], [mz - 0.28, r * 1.02], [mz, r * 1.02], [mz, r * 0.6]], DARK, { n: 20 });
      break;
    case 'mz_comp':
      p.bar([[-r, -r * 0.8], [-r * 0.7, -r], [r * 0.7, -r], [r, -r * 0.8], [r, r * 0.5], [r * 0.5, r], [-r * 0.5, r], [-r, r * 0.5]], -0.2, mz, finish(0.95), { b: 0.05 });
      for (let i = 0; i < 4; i++) p.part().box(0.4 + i * 0.36, 0.58 + i * 0.36, r * 0.5, r + 0.012, r * 1.1, BLACK, { b: 0 }); // vents in the top
      p.part().cuts(0.42, 0.36, 4, -r * 0.1, r * 0.38, r, 0.16, { lean: 0.1 });
      end(mz + 0.005, r * 0.62);
      break;
    case 'mz_brake':
      // Three deep chambers open to the sides.
      p.rodX(-0.25, 0.5, r, STEEL);
      p.part().rodX(0.4, mz - 0.1, r * 0.66, BLACK);
      for (let i = 0; i < 4; i++) p.part().bar([[-r * 1.25, -r * 0.75], [r * 1.25, -r * 0.75], [r * 1.45, 0], [r * 1.25, r * 0.75], [-r * 1.25, r * 0.75], [-r * 1.45, 0]], 0.42 + i * ((mz - 0.62) / 3), 0.62 + i * ((mz - 0.62) / 3), STEEL, { b: 0.04 });
      for (const y of [-1, 1]) p.part().box(0.4, mz, y * r * 0.72 - 0.07, y * r * 0.72 + 0.07, r * 1.7, STEEL, { b: 0.03 });
      end(mz + 0.005, r * 0.6);
      break;
    case 'mz_weight':
      p.bar([[-0.46, -0.9], [0.46, -0.9], [0.46, 0.34], [0.34, 0.5], [-0.34, 0.5], [-0.46, 0.34]].map(([z, y]) => [z * Math.max(1, b / 0.36), y * Math.max(1, b / 0.36)] as const), slide ? 0.1 : -0.1, mz, grey(0.5, 0.9), { b: 0.06 });
      for (const y of [-0.7, -0.45]) p.part().pin(mz * 0.5, y, 0.09, 0.47 * Math.max(1, b / 0.36), BLACK, { n: 6 });
      end(mz + 0.005, r * 0.7);
      break;
    case 'mz_choke':
      // Knurled at the back, tapering in.
      p.tube([[-0.25, b], [-0.25, r], [0.45, r], [0.5, r - 0.04], [mz - 0.05, r * 0.82], [mz, r * 0.78]], BRIGHT, { n: 24 });
      p.part();
      for (let i = 0; i < 16; i++) p.rod([-0.18, Math.cos((i / 16) * Math.PI * 2) * r, Math.sin((i / 16) * Math.PI * 2) * r], [0.4, Math.cos((i / 16) * Math.PI * 2) * r, Math.sin((i / 16) * Math.PI * 2) * r], 0.032, DARK, { n: 5 });
      end(mz + 0.004, r * 0.78);
      break;
    case 'mz_spreader':
      // A duckbill: flaring wide and flat.
      p.tube([[-0.25, b], [-0.25, r], [0.4, r], [0.5, r * 0.9]], STEEL, { n: 20 });
      for (const y of [-1, 1]) p.part().rod([0.4, y * r * 0.4, 0], [mz + 0.1, y * r * 0.95, 0], r * 0.3, STEEL, { n: 8 });
      for (const y of [-1, 1]) p.part().side([[0.35, y * r * 0.3], [mz + 0.12, y * r * 0.82], [mz + 0.12, y * r * 1.08], [0.35, y * r * 0.72]], r * 2.5, finish(0.9), { b: 0.04 });
      p.part().rodX(0.4, mz * 0.6, r * 0.5, BLACK);
      break;
    case 'mz_supc':
      can(p, mz, Math.max(0.62, b + 0.18), 'c');
      break;
    case 'mz_sup':
      can(p, mz, Math.max(0.72, b + 0.22), 's');
      break;
    case 'mz_suph':
      can(p, mz, Math.max(0.86, b + 0.3), 'h');
      break;
    case 'mz_bayonet': {
      // A ring over the muzzle, a lug on the barrel, a long blade below.
      const y = slide ? -0.95 : -b - 0.45;
      p.tube([[-0.42, b], [-0.42, b + 0.12], [-0.18, b + 0.12], [-0.18, b]], STEEL, { n: 20 });
      p.part().box(-0.45, -0.15, y - 0.1, -b * 0.8, 0.2, STEEL, { b: 0.03 });
      p.part().side([[-2.6, y - 0.2], [-0.45, y - 0.2], [-0.45, y + 0.2], [-2.6, y + 0.16], [-2.75, y]], 0.34, furniture(1), { b: 0.07, round: true });
      p.part().box(-0.5, -0.36, y - 0.42, y + 0.34, 0.4, STEEL, { b: 0.03 });
      const w = 2 * strut(0.06);
      p.part().side([[-0.36, y - 0.2], [5.3, y - 0.18], [6.3, y + 0.14], [4.6, y + 0.2], [-0.36, y + 0.2]], w, BRIGHT, { b: 0.05 });
      p.part().side([[0, y + 0.02], [4.4, y + 0.04], [4.4, y + 0.1], [0, y + 0.1]], w + 0.02, DARK, { b: 0 });
      break;
    }
    default:
      // Nothing fitted: the cap that keeps the threads clean.
      if (slide) p.tube([[0.05, 0.3], [0.05, 0.36], [0.15, 0.36], [0.15, 0.24], [0.02, 0.2]], BRIGHT, { n: 20 });
      else {
        p.tube([[-0.42, b * 0.9], [-0.42, b + 0.07], [0.02, b + 0.07], [0.02, f.s.bore + 0.03]], STEEL, { n: 22 });
        p.part();
        for (let i = 0; i < 14; i++) p.rod([-0.36, Math.cos((i / 14) * Math.PI * 2) * (b + 0.07), Math.sin((i / 14) * Math.PI * 2) * (b + 0.07)], [-0.06, Math.cos((i / 14) * Math.PI * 2) * (b + 0.07), Math.sin((i / 14) * Math.PI * 2) * (b + 0.07)], 0.028, DARK, { n: 5 });
        p.part().tube([[0.024, f.s.bore + 0.03], [-0.1, f.s.bore + 0.03], [-0.1, 0]], BLACK);
      }
  }
}

export function muzzlePieces(id: string, mz: number, f: GunFrame): Piece[] {
  const slide = f.style === 'slide';
  const screw = id !== 'mz_bayonet' && id !== 'mz_weight';
  return [
    {
      id: 'muzzle.device',
      slot: 'muzzle',
      part: id,
      key: `${id}/${f.size}/${slide ? 's' : ''}`,
      draw: (p) => muzzle(p, id, f, mz),
      at: [f.muzzleX, 0, 0],
      via: slide ? [0.7, 0, 0] : [1.3, 0, 0],
      out: slide ? [5.6, 0.3, 0] : f.style === 'revolver' ? [6.8, 0.1, 0] : [11.6, 0.5, 0],
      spin: screw ? [Math.PI * 6, 0, 0] : undefined,
      order: 0.05,
      main: true,
    },
  ];
}
