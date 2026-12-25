// Things people hold or leave lying about, as baked cel-shaded geometry (bake.ts): melee weapons, the
// riot shield (held up, and lying flat), the rope on a prisoner's wrists, the keycard badge, and doors.
// (Guns are heldGun.ts.) Built in game axes (x forward, y to the right, z up) with the hand, hinge or
// middle at the origin. Rendering only.
import * as THREE from 'three';
import type { Model, Tone } from '../art3d/toon';
import { bake } from './bake';

const cache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, build: (m: Model) => void): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) {
    g = bake(build, { zone: 0 }) ?? new THREE.BufferGeometry();
    g.computeBoundingBox();
    cache.set(key, g);
  }
  return g;
}

/** A knife in the fist, blade forward. */
export function knifeGeom(): THREE.BufferGeometry {
  return cached('knife', (m) => {
    m.box(0.3, 0, -0.6, 4, 1.6, 1.6, 0.16, { r: 0.5 });
    m.part();
    m.prism([[2.3, -0.4], [9.5, 0], [2.3, 0.4]], -1.2, 2.4, 0.86);
  });
}

/** A baton or a cosh: a short club held at one end. */
export function bluntGeom(): THREE.BufferGeometry {
  return cached('blunt', (m) => {
    m.limb([-1.5, 0, 0], [12, 0, 0], 1.1, 0.14);
  });
}

/**
 * The riot shield held up: a curved slab `arc` radians across in front of the body, its inner face
 * `r0` px from the middle, from knee to eye height. The top edge is what you see from above.
 */
export function shieldGeom(arc: number): THREE.BufferGeometry {
  return cached(`shield-${arc.toFixed(3)}`, (m) => {
    const r0 = 13.5;
    m.prism(arcPts(arc, r0, r0 + 3.2), 10, 42, 0.84);
    m.part();
    m.prism(arcPts(arc, r0 + 3.2, r0 + 4.6), 10, 42.6, 0.22); // the rim
    m.part();
    m.prism(arcPts(arc * 0.32, r0 + 0.6, r0 + 2.6), 10, 42.4, 0.55); // the window
  });
}

/** The shield lying flat on the floor, its middle at the origin. */
export function shieldFlatGeom(): THREE.BufferGeometry {
  return cached('shield-flat', (m) => {
    m.box(0, 0, 0, 26, 10, 1.6, 0.22, { r: 0.6 });
    m.part();
    m.box(0, 0, 1.2, 24, 8, 1, 0.84, { r: 0.4 });
  });
}

function arcPts(arc: number, r0: number, r1: number): [number, number][] {
  const pts: [number, number][] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = -arc / 2 + (arc * i) / n;
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
  }
  for (let i = n; i >= 0; i--) {
    const a = -arc / 2 + (arc * i) / n;
    pts.push([Math.cos(a) * r0, Math.sin(a) * r0]);
  }
  return pts;
}

/** Rope round a prisoner's wrists (between the hands, behind the back). */
export function ropeGeom(): THREE.BufferGeometry {
  return cached('rope', (m) => {
    m.limb([0, -3.4, 0], [0, 3.4, 0], 1.3, 0.88);
  });
}

/** A keycard clipped to a vest: a small coloured card. */
export function badgeGeom(color: number): THREE.BufferGeometry {
  return cached(`badge-${color}`, (m) => {
    m.box(0, 0, 0, 3.4, 4.6, 0.8, { color, accent: true }, { r: 0.3 });
  });
}

/** A door panel standing upright, `len` long (along x) and `w` thick, its middle at the origin. */
export function doorGeom(len: number, w: number, tone: Tone): THREE.BufferGeometry {
  const key = `door-${len}-${w}-${typeof tone === 'number' ? tone : tone.color}`;
  return cached(key, (m) => {
    m.box(0, 0, 0, len, w, 58, tone);
    m.part();
    m.slab(0, 0, 58.05, len - 4, Math.max(0.8, w - 3), 0.5);
  });
}
