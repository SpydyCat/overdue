import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { AMMO_AVAILABLE } from '../src/data/calibers';
import { ENEMY_WEAPONS } from '../src/data/enemyLoadouts';
import { PARTS, RIFLE_LAYOUTS, SLOTS, type RifleLayout, type Slot } from '../src/data/weaponParts';
import { Rng } from '../src/logic/rng';
import { barrelRange, buildCaliber, buildProblems, layoutProblems, recipeBuild, starterBuild, type Build } from '../src/logic/weapons';
import { SANTA_GUNS } from '../src/logic/santaRun';
import * as THREE from 'three';
import { gunGrowth, gunLean } from '../src/render3d/gunHold';
import { heldGun, lyingGun } from '../src/render3d/heldGun';

/** A spread of guns the workbench allows, the same every time. */
function manyBuilds(n: number): Build[] {
  const rng = new Rng(90210);
  const out: Build[] = [];
  for (let tries = 0; out.length < n && tries < n * 200; tries++) {
    const parts = Object.fromEntries(SLOTS.map((s) => [s, rng.pick(PARTS.filter((p) => p.slot === s)).id])) as Record<Slot, string>;
    const b: Build = { ...starterBuild('rifle'), parts, layout: rng.pick(Object.keys(RIFLE_LAYOUTS) as RifleLayout[]) };
    const { min, max } = barrelRange(b);
    if (min > max) continue;
    b.barrelIn = Math.round((min + rng.next() * (max - min)) * 2) / 2;
    b.ammo = rng.pick(AMMO_AVAILABLE[buildCaliber(b).id]);
    if (buildProblems(b).length || layoutProblems(b.layout, b).length) continue;
    out.push(b);
  }
  return out;
}

const name = (b: Build) => `${b.layout} ${Object.values(b.parts).join(' ')}`;
/** The guns people start with, are given and drop. */
const COMMON = [starterBuild('pistol'), starterBuild('rifle'), ...Object.values(ENEMY_WEAPONS).map((r) => recipeBuild(r)), ...Object.values(SANTA_GUNS).map((r) => recipeBuild(r))];
const BUILDS = [...COMMON, ...manyBuilds(150)];

/**
 * A held gun as the game draws it, straight from above, turned by `a`, with `perPx` samples to a game px:
 * how far what shows at each of the N x N samples faces up (1: its top, 0: its side), -1 where nothing does.
 */
function fromAbove(b: Build, aim: number, a: number, perPx: number, grow: number): { up: Float32Array; N: number } {
  const N = Math.ceil(100 * perPx);
  const up = new Float32Array(N * N).fill(-1);
  const height = new Float32Array(N * N).fill(-Infinity);
  const { body, mag, magAt } = heldGun(b);
  const { lean, dip } = gunLean(aim, false, 0, 0);
  const turn = new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-lean, dip, 0, 'YXZ')));
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  const n = new THREE.Vector3();
  const e = new THREE.Vector3();
  for (const [g, at] of [[body, new THREE.Vector3()], [mag, magAt]] as const) {
    const { position, normal, swell } = g.attributes;
    for (let i = 0; i < position.count; i += 3) {
      v.forEach((p, k) => {
        n.fromBufferAttribute(normal, i + k).add(e.fromBufferAttribute(swell, i + k));
        p.fromBufferAttribute(position, i + k).addScaledVector(n, grow).add(at).applyMatrix4(turn).multiplyScalar(perPx).addScalar(N / 2);
      });
      const [p, q, r] = v;
      n.subVectors(q, p).cross(e.subVectors(r, p));
      if (!n.z) continue;
      const faces = Math.abs(n.z) / n.length();
      /** How much of the corner opposite `s` to `t` there is at a sample: below 0 outside the triangle. */
      const share = (s: THREE.Vector3, t: THREE.Vector3, x: number, y: number) => ((t.x - s.x) * (y - s.y) - (t.y - s.y) * (x - s.x)) / n.z;
      for (let y = Math.ceil(Math.min(p.y, q.y, r.y) - 0.5); y + 0.5 <= Math.max(p.y, q.y, r.y); y++) {
        for (let x = Math.ceil(Math.min(p.x, q.x, r.x) - 0.5); x + 0.5 <= Math.max(p.x, q.x, r.x); x++) {
          const ofP = share(q, r, x + 0.5, y + 0.5);
          const ofQ = share(r, p, x + 0.5, y + 0.5);
          const ofR = share(p, q, x + 0.5, y + 0.5);
          if (ofP < 0 || ofQ < 0 || ofR < 0) continue;
          const h = ofP * p.z + ofQ * q.z + ofR * r.z;
          const j = y * N + x;
          if (h <= height[j]) continue;
          height[j] = h;
          up[j] = faces;
        }
      }
    }
  }
  return { up, N };
}

/** How many samples of it, drawn like that, are not joined to the biggest piece. */
function loose({ up, N }: { up: Float32Array; N: number }): number {
  const left = up.map((u) => (u < 0 ? 0 : 1));
  const todo: number[] = [];
  let all = 0;
  let biggest = 0;
  for (let i = 0; i < left.length; i++) {
    if (!left[i]) continue;
    let size = 0;
    left[i] = 0;
    todo.push(i);
    while (todo.length) {
      const j = todo.pop()!;
      size++;
      for (const d of [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1]) {
        if (!left[j + d]) continue;
        left[j + d] = 0;
        todo.push(j + d);
      }
    }
    all += size;
    biggest = Math.max(biggest, size);
  }
  return all - biggest;
}

describe('a gun in the hand', () => {
  it('is the build they carry, small enough to draw for a crowd', () => {
    for (const b of BUILDS) {
      const g = heldGun(b);
      let triangles = 0;
      for (const part of [g.body, g.mag]) {
        const n = part.attributes.position.count;
        triangles += n / 3;
        for (const [attr, size] of [['position', 3], ['normal', 3], ['swell', 3], ['tone', 3], ['glow', 1], ['keep', 1], ['part', 1]] as const) {
          const a = part.attributes[attr];
          expect(a?.count, `${name(b)}: ${attr}`).toBe(n);
          expect(a.itemSize).toBe(size);
          expect(a.array.every(Number.isFinite), `${name(b)}: ${attr}`).toBe(true);
        }
        expect(part.boundingBox).toBeTruthy(); // its outline is drawn on a rectangle worked out from it (Stage3D.thin)
      }
      expect(triangles, name(b)).toBeGreaterThan(60);
      expect(triangles, name(b)).toBeLessThan(2000);
    }
  });

  it('is held by its own grip, handguard, bolt and muzzle', () => {
    for (const b of BUILDS) {
      const { body, mag, magAt, magOut, points } = heldGun(b);
      const { min, max } = body.boundingBox!;
      /** How far a point is outside the gun, px. */
      const off = ([x, y, z]: readonly [number, number, number]) => Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.y - y, 0, y - max.y), Math.max(min.z - z, 0, z - max.z));
      expect(off([0, 0, 0]), `${name(b)}: the right hand`).toBeLessThan(1);
      for (const p of ['support', 'rack', 'cylinder', 'muzzle'] as const) expect(off(points[p]), `${name(b)}: ${p}`).toBeLessThan(3);
      if (points.laser) expect(off(points.laser), `${name(b)}: laser`).toBeLessThan(1);
      expect(points.support[0], `${name(b)}: the left hand is not behind the right`).toBeGreaterThan(-0.5);
      expect(points.rackBack[0]).toBeLessThan(points.rack[0]);
      expect(points.muzzle[0], `${name(b)}: no hand near the muzzle`).toBeGreaterThan(points.support[0] + 1.7);
      expect(points.behind).toBeGreaterThanOrEqual(0);
      // The magazine meets the gun, and is clear of it when it is out.
      const box = mag.boundingBox!.clone().translate(magAt);
      expect(box.clone().expandByScalar(0.8).intersectsBox(body.boundingBox!), `${name(b)}: the magazine is in the gun`).toBe(true);
      expect(magOut.length()).toBeGreaterThan(1.5);
    }
  });

  it('stays in one piece where there are few samples to draw it with', () => {
    // 4 a px: a graphics card at 1080p. 1: none. 0.6: none, and the camera zoomed out for two players.
    expect(gunGrowth(4)).toBe(0);
    expect(gunGrowth(0.6)).toBeGreaterThan(gunGrowth(1));
    const few = 2; // the foot of a bipod may peep out on its own
    const broken: string[] = [];
    let otherwise = 0;
    for (const perPx of [1, 0.6]) {
      for (const b of BUILDS.slice(0, 90)) {
        for (const aim of [0, 1]) {
          for (let k = 0; k < 6; k++) {
            const a = 0.05 + (k * Math.PI) / 12; // the samples are square: the other three quarters are the same
            if (loose(fromAbove(b, aim, a, perPx, gunGrowth(perPx))) > few) broken.push(`${name(b)} at ${perPx}`);
            if (loose(fromAbove(b, aim, a, perPx, 0)) > few) otherwise++;
          }
        }
      }
    }
    expect(broken).toEqual([]);
    expect(otherwise).toBeGreaterThan(40); // what making them stouter is for
  });

  it('is modelled once for everybody who has it, whatever is in it', () => {
    const a = recipeBuild(ENEMY_WEAPONS.carbine);
    const b = { ...recipeBuild(ENEMY_WEAPONS.carbine), ammo: 'ap' };
    expect(heldGun(b)).toBe(heldGun(a));
    expect(lyingGun(b)).toBe(lyingGun(a));
    const tan: Build = { ...a, cosmetics: { finish: { id: 'c_finish_tan' } } };
    expect(heldGun(tan)).not.toBe(heldGun(a));
    // The same build changed on the bench (the firing range) is another gun.
    const before = heldGun(b);
    b.parts = { ...b.parts, muzzle: 'mz_sup' };
    expect(heldGun(b)).not.toBe(before);
  });

  it('is held upright: from above you look down on the top of it, not at its side', () => {
    for (const b of COMMON) {
      for (const aim of [0, 1]) {
        const seen = fromAbove(b, aim, 0, 4, 0).up.filter((u) => u >= 0);
        expect(seen.filter((u) => u > 0.5).length / seen.length, `${name(b)}, ${aim ? 'aiming' : 'ready'}`).toBeGreaterThan(0.7);
      }
    }
  });

  it('is never quite level: a little of its side always shows, aiming too', () => {
    const { habit, sway } = CONFIG.look.held;
    for (const sprint of [false, true]) {
      for (let aim = 0; aim <= 1; aim += 0.25) {
        for (const who of [-1, -0.4, 0, 0.7, 1]) {
          for (let t = 0; t < 30; t += 0.37) {
            const { lean, dip } = gunLean(aim, sprint, who, t);
            expect(lean).toBeGreaterThan(0.04);
            expect(lean).toBeLessThan(0.3); // more, and it looks held flat
            expect(dip).toBeGreaterThan(0);
            expect(dip).toBeLessThan(0.6);
          }
        }
      }
    }
    // Two people do not hold it alike, and nobody holds it still.
    expect(gunLean(0, false, 1, 0).lean - gunLean(0, false, -1, 0).lean).toBeGreaterThan(2 * habit - 2 * sway - 1e-9);
    expect(gunLean(1, false, 0, 0).lean).not.toBe(gunLean(1, false, 0, 1).lean);
  });
});

describe('a gun on the floor', () => {
  it('lies on its side, its middle where it was dropped', () => {
    for (const b of BUILDS.slice(0, 60)) {
      const { min, max } = lyingGun(b).boundingBox!;
      expect(min.z, name(b)).toBeGreaterThan(0);
      expect(min.z).toBeLessThan(1);
      expect(min.x + max.x).toBeCloseTo(0, 3);
      expect(min.y + max.y).toBeCloseTo(0, 3);
      const held = heldGun(b).body.boundingBox!;
      expect(max.x - min.x).toBeGreaterThanOrEqual(held.max.x - held.min.x - 1e-3);
    }
  });
});
