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
const BUILDS = [
  starterBuild('pistol'),
  starterBuild('rifle'),
  ...Object.values(ENEMY_WEAPONS).map((r) => recipeBuild(r)),
  ...Object.values(SANTA_GUNS).map((r) => recipeBuild(r)),
  ...manyBuilds(150),
];

/**
 * Draws a held gun as the game does, straight from above, turned by `a`, with `perPx` samples to a game
 * px, and gives the sizes (in samples) of the separate pieces it falls into, the biggest first.
 */
function drawnPieces(b: Build, aim: number, a: number, perPx: number, grow: number): number[] {
  const N = Math.ceil(80 * perPx);
  const hit = new Uint8Array(N * N);
  const { body, mag, magAt } = heldGun(b);
  const { lean, dip } = gunLean(aim, false, 0, 0);
  const turn = new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-lean, dip, 0, 'YXZ')));
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  const n = new THREE.Vector3();
  for (const [g, at] of [[body, new THREE.Vector3()], [mag, magAt]] as const) {
    const { position, normal } = g.attributes;
    for (let i = 0; i < position.count; i += 3) {
      v.forEach((p, k) => {
        n.fromBufferAttribute(normal, i + k);
        p.fromBufferAttribute(position, i + k).addScaledVector(n, grow).add(at).applyMatrix4(turn).multiplyScalar(perPx).addScalar(N / 2);
      });
      const [p, q, r] = v;
      const area = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
      if (!area) continue;
      const side = (s: THREE.Vector3, t: THREE.Vector3, x: number, y: number) => ((t.x - s.x) * (y - s.y) - (t.y - s.y) * (x - s.x)) * Math.sign(area) >= 0;
      for (let y = Math.ceil(Math.min(p.y, q.y, r.y) - 0.5); y + 0.5 <= Math.max(p.y, q.y, r.y); y++) {
        for (let x = Math.ceil(Math.min(p.x, q.x, r.x) - 0.5); x + 0.5 <= Math.max(p.x, q.x, r.x); x++) {
          if (side(p, q, x + 0.5, y + 0.5) && side(q, r, x + 0.5, y + 0.5) && side(r, p, x + 0.5, y + 0.5)) hit[y * N + x] = 1;
        }
      }
    }
  }
  const sizes: number[] = [];
  const todo: number[] = [];
  for (let i = 0; i < hit.length; i++) {
    if (!hit[i]) continue;
    let size = 0;
    hit[i] = 0;
    todo.push(i);
    while (todo.length) {
      const j = todo.pop()!;
      size++;
      for (const d of [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1]) {
        if (!hit[j + d]) continue;
        hit[j + d] = 0;
        todo.push(j + d);
      }
    }
    sizes.push(size);
  }
  return sizes.sort((x, y) => y - x);
}

describe('a gun in the hand', () => {
  it('is the build they carry, small enough to draw for a crowd', () => {
    for (const b of BUILDS) {
      const g = heldGun(b);
      let triangles = 0;
      for (const part of [g.body, g.mag]) {
        const n = part.attributes.position.count;
        triangles += n / 3;
        for (const [attr, size] of [['position', 3], ['normal', 3], ['tone', 3], ['glow', 1], ['keep', 1], ['part', 1]] as const) {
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
    const guns = BUILDS.slice(0, 2 + Object.keys(ENEMY_WEAPONS).length + Object.keys(SANTA_GUNS).length);
    for (const perPx of [1, 0.6]) {
      let broken = 0;
      let asModelled = 0;
      let poses = 0;
      for (const b of guns) {
        for (const aim of [0, 1]) {
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2 + 0.05;
            poses++;
            if (drawnPieces(b, aim, a, perPx, gunGrowth(perPx)).length > 1) broken++;
            if (drawnPieces(b, aim, a, perPx, 0).length > 1) asModelled++;
          }
        }
      }
      expect(asModelled / poses, `at ${perPx}`).toBeGreaterThan(0.05); // what it is for
      expect(broken / poses, `at ${perPx}`).toBeLessThan(0.015);
    }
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

  it('is never level: its side always shows from above, aiming too', () => {
    const { habit, sway } = CONFIG.look.held;
    for (const sprint of [false, true]) {
      for (let aim = 0; aim <= 1; aim += 0.25) {
        for (const who of [-1, -0.4, 0, 0.7, 1]) {
          for (let t = 0; t < 30; t += 0.37) {
            const { lean, dip } = gunLean(aim, sprint, who, t);
            expect(lean).toBeGreaterThan(0.2);
            expect(lean).toBeLessThan(0.9); // but not on its side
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
