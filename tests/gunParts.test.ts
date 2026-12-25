import { describe, expect, it } from 'vitest';
import { gunFrame } from '../src/art3d/gun/frame';
import { gunPieces } from '../src/art3d/gun/index';
import { arrive, piecePath, pieceProgress, runClock } from '../src/art3d/gun/motion';
import { GunPen } from '../src/art3d/gun/pen';
import type { Piece } from '../src/art3d/gun/piece';
import { CONFIG } from '../src/config';
import { AMMO_AVAILABLE } from '../src/data/calibers';
import { FINISH_LOOKS, FURNITURE_LOOKS } from '../src/data/gunLooks';
import { COSMETICS, PART, PARTS, RIFLE_LAYOUTS, SLOTS, type GunRecipe, type RifleLayout, type Slot } from '../src/data/weaponParts';
import { Rng } from '../src/logic/rng';
import { barrelRange, buildCaliber, buildProblems, layoutProblems, recipeBuild, type Build } from '../src/logic/weapons';

/** One build with a part swapped in, whatever the rules say of the mix: only its model is looked at. */
function withPart(slot: Slot, id: string, base: GunRecipe): Build {
  const b = recipeBuild(base);
  const build: Build = { ...b, parts: { ...b.parts, [slot]: id } };
  const { min, max } = barrelRange(build);
  build.barrelIn = Math.max(min, Math.min(max, build.barrelIn));
  build.ammo = AMMO_AVAILABLE[buildCaliber(build).id][0];
  return build;
}

/** The shape and surfaces of a piece, as text: two that are the same look the same. */
function print(p: Piece): string {
  const pen = new GunPen();
  p.draw(pen);
  const g = pen.bake();
  const pos = g.attributes.position;
  expect(pos, `${p.id} (${p.key}) has a model`).toBeTruthy();
  let h = pos.count;
  for (const name of Object.keys(g.attributes)) {
    const { array } = g.attributes[name];
    for (let i = 0; i < array.length; i++) {
      if (!Number.isFinite(array[i])) throw new Error(`${p.id} (${p.key}): ${name} is not a number`);
      h = (Math.imul(h, 31) + Math.round(array[i] * 1000)) | 0;
    }
  }
  g.dispose();
  return `${pos.count}:${h}`;
}

const RIFLE: GunRecipe = { parts: { chambering: 'ch_556', stock: 'stk_fixed', magazine: 'mag_30' }, barrelIn: 14 };
const PISTOL: GunRecipe = { parts: {}, barrelIn: 4.5 };

/** A spread of guns the workbench allows, the same every time. */
function manyBuilds(n: number): Build[] {
  const rng = new Rng(4171);
  const out: Build[] = [];
  for (let tries = 0; out.length < n && tries < n * 200; tries++) {
    const parts = Object.fromEntries(SLOTS.map((s) => [s, rng.pick(PARTS.filter((p) => p.slot === s)).id])) as Record<Slot, string>;
    const b: Build = { ...recipeBuild(RIFLE), parts, layout: rng.pick(Object.keys(RIFLE_LAYOUTS) as RifleLayout[]) };
    const { min, max } = barrelRange(b);
    if (min > max) continue;
    b.barrelIn = Math.round((min + rng.next() * (max - min)) * 2) / 2;
    b.ammo = rng.pick(AMMO_AVAILABLE[buildCaliber(b).id]);
    if (buildProblems(b).length || layoutProblems(b.layout, b).length) continue;
    out.push(b);
  }
  return out;
}

describe('gun models', () => {
  for (const [name, base] of [['rifle', RIFLE], ['pistol', PISTOL]] as const) {
    it.each(SLOTS)(`every ${name} %s has a model of its own`, (slot) => {
      const seen = new Map<string, string>();
      for (const part of PARTS.filter((p) => p.slot === slot)) {
        const mine = gunPieces(withPart(slot, part.id, base)).filter((p) => p.slot === slot);
        expect(mine.length, part.id).toBeGreaterThan(0);
        expect(mine.every((p) => p.part.startsWith(part.id)), `${part.id}: its pieces are its own`).toBe(true);
        expect(mine.filter((p) => p.main).length, `${part.id}: one piece its label points at`).toBe(1);
        const look = mine.map((p) => `${p.id}=${print(p)}@${p.at.join()}`).join('|');
        expect(seen.get(look), `${part.id} looks like ${seen.get(look)}`).toBeUndefined();
        seen.set(look, part.id);
      }
    });
  }

  it('every load of every caliber has a round of its own', () => {
    for (const part of PARTS.filter((p) => p.slot === 'chambering')) {
      const b = withPart('chambering', part.id, RIFLE);
      const looks = AMMO_AVAILABLE[buildCaliber(b).id].map((ammo) => print(gunPieces({ ...b, ammo }).find((p) => p.id === 'chambering.round')!));
      expect(new Set(looks).size, part.id).toBe(looks.length);
    }
  });

  it('any gun the bench allows comes apart into pieces that make sense', () => {
    const builds = manyBuilds(150);
    expect(builds.length).toBe(150);
    const shapes = new Map<string, string>();
    for (const b of builds) {
      const name = JSON.stringify(b.parts) + b.layout + b.barrelIn;
      const f = gunFrame(b);
      expect(f.r1, name).toBeGreaterThan(f.r0);
      expect(f.muzzleX, name).toBeGreaterThan(f.r1);
      const pieces = gunPieces(b);
      expect(new Set(pieces.map((p) => p.id)).size, name).toBe(pieces.length);
      expect(new Set(pieces.map((p) => p.slot)).size, name).toBe(SLOTS.length);
      for (const p of pieces) {
        for (const v of [p.at, p.via, p.out, p.rot ?? [0], p.spin ?? [0], p.rest ?? [0]]) expect(v.every(Number.isFinite), `${name} ${p.id}`).toBe(true);
        expect(p.order, p.id).toBeGreaterThanOrEqual(0);
        expect(p.order, p.id).toBeLessThanOrEqual(1);
        // A spin ends where it began, or the piece would jump as it goes back on.
        for (const s of p.spin ?? []) expect(Math.abs(Math.sin(s / 2)), `${p.id} turns all the way round`).toBeLessThan(1e-6);
      }
      // The geometry is kept by key: the same key must be the same model.
      for (const p of pieces.slice(0, 6)) {
        const look = print(p);
        expect(shapes.get(p.key) ?? look, `${p.key}: one key, one model`).toBe(look);
        shapes.set(p.key, look);
      }
    }
  });

  it('every finish and furniture on sale has its colours', () => {
    for (const c of COSMETICS) {
      const id = c.id.split('_').pop()!;
      if (c.slot === 'finish') expect(FINISH_LOOKS[id], c.id).toBeTruthy();
      if (c.slot === 'furniture') expect(FURNITURE_LOOKS[id], c.id).toBeTruthy();
    }
    expect(PART.act_semi).toBeTruthy();
  });
});

describe('coming apart', () => {
  const B = CONFIG.look.bench;

  it('starts on the gun, ends in place, and is one smooth way there', () => {
    expect(piecePath(0)).toEqual({ via: 0, out: 0, spin: 0 });
    expect(piecePath(1)).toEqual({ via: 0, out: 1, spin: 1 });
    let was = piecePath(0);
    for (let e = 0.01; e <= 1.0001; e += 0.01) {
      const now = piecePath(e);
      for (const k of ['via', 'out', 'spin'] as const) expect(Math.abs(now[k] - was[k]), `${k} at ${e.toFixed(2)}`).toBeLessThan(0.09);
      was = now;
    }
    expect(arrive(0)).toBeCloseTo(0, 5);
    expect(arrive(1)).toBe(1);
  });

  it('pieces leave in order, all are out at the end, and turning back half way is no jump', () => {
    for (const order of [0, 0.3, 1]) {
      expect(pieceProgress(0, order, B.pieceShare)).toBe(0);
      expect(pieceProgress(1, order, B.pieceShare)).toBe(1);
    }
    expect(pieceProgress(0.4, 0, B.pieceShare)).toBeGreaterThan(pieceProgress(0.4, 0.5, B.pieceShare));
    const run = (clock: number, apart: boolean, t: number) => {
      for (let s = 0; s < t; s += 1 / 60) clock = runClock(clock, apart, 1 / 60, B);
      return clock;
    };
    const half = run(0, true, B.apartTime / 2);
    expect(half).toBeGreaterThan(0.4);
    expect(Math.abs(runClock(half, false, 1 / 60, B) - half)).toBeLessThan(0.05);
    expect(run(half, false, B.togetherTime)).toBe(0);
    expect(run(half, true, B.apartTime)).toBe(1);
  });
});
