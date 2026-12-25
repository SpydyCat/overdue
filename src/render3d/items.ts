// Things people hold or leave lying about, as baked cel-shaded geometry (bake.ts): guns (held, and
// dropped on the floor), melee weapons, the riot shield (held up, and lying flat), the rope on a
// prisoner's wrists, the keycard badge, and doors. Built in game axes (x forward, y to the right, z
// up) with the hand, hinge or middle at the origin. Rendering only.
import * as THREE from 'three';
import type { Model, Tone } from '../art3d/toon';
import { bake } from './bake';

const cache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, build: (m: Model) => void): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) {
    g = bake(build, { zone: 0 }) ?? new THREE.BufferGeometry();
    cache.set(key, g);
  }
  return g;
}

/**
 * Where on a held gun the other hand goes, gun axes (three's: y is to the left): supporting it, on
 * the bottom of its magazine, on its bolt handle or slide, and at an open cylinder.
 */
export interface GunPoints {
  support: THREE.Vector3;
  mag: THREE.Vector3;
  rack: THREE.Vector3;
  cylinder: THREE.Vector3;
}

const DARK = 0.2;

/**
 * A pistol in the hand: the grip at the origin, the slide along +x. `length` is the whole gun's
 * length in game px.
 */
export function pistolGeom(length = 9): THREE.BufferGeometry {
  const L = Math.round(Math.max(7, Math.min(14, length)));
  return cached(`pistol-${L}`, (m) => {
    m.box(L / 2 - 1.8, 0, 0.6, L, 2.2, 2.6, 0.26, { r: 0.4 }); // slide
    m.part();
    m.box(-0.4, 0, -3.6, 2.6, 2, 4.4, DARK, { r: 0.4 }); // grip
    m.part();
    m.box(L - 1.9, 0, 3.15, 0.8, 0.8, 0.5, 0.7); // front sight
  });
}

export const PISTOL_POINTS: GunPoints = { support: new THREE.Vector3(-0.4, 1.6, -1.4), mag: new THREE.Vector3(-0.4, 0, -5.5), rack: new THREE.Vector3(-0.5, 0.6, 3.6), cylinder: new THREE.Vector3(2.4, 2.4, 0.6) };

/** A long gun: the grip at the origin, stock behind, barrel ahead; `length` overall in game px. */
export function rifleGeom(length = 26, magazine = true): THREE.BufferGeometry {
  const L = Math.round(Math.max(18, Math.min(40, length)) / 2) * 2;
  return cached(`rifle-${L}${magazine ? '' : '-empty'}`, (m) => {
    const barrelEnd = L - 9; // the stock reaches 9 px behind the grip
    m.box(-5.5, 0, -0.6, 7.5, 2.4, 3.2, 0.3, { r: 0.8 }); // stock
    m.part();
    m.box(3, 0, -0.4, 9.5, 2.6, 3.4, DARK, { r: 0.4 }); // receiver
    m.part();
    m.box(1.8, 0, 3, 5, 1.8, 1.8, 0.12, { r: 0.4 }); // optic
    m.part();
    if (magazine) m.box(2.6, 0, -5.2, 2.6, 2, 5, DARK, { r: 0.4 });
    m.part();
    m.box(0, 0, -3.4, 1.8, 1.8, 3.4, 0.16, { r: 0.4 }); // grip
    m.part();
    const hg = Math.min(9, barrelEnd - 8);
    m.box(7.8 + hg / 2, 0, -0.3, hg, 2.8, 2.8, 0.26, { r: 0.6 }); // handguard
    m.part();
    m.limb([7.8, 0, 1.2], [barrelEnd, 0, 1.2], 0.8, 0.14); // barrel
  });
}

export function riflePoints(length = 26): GunPoints {
  const L = Math.max(18, Math.min(40, length));
  return { support: new THREE.Vector3(Math.min(13, L - 13), 0, -1.6), mag: new THREE.Vector3(2.6, 0, -6.5), rack: new THREE.Vector3(-0.5, 1.8, 2), cylinder: new THREE.Vector3(3, 2.6, 0.6) };
}

/** A magazine on its own, held by its bottom end (the origin): in the hand, or fallen on the floor. */
export function magazineGeom(gun: 'pistol' | 'rifle'): THREE.BufferGeometry {
  return cached(`magazine-${gun}`, (m) => {
    if (gun === 'pistol') m.box(0, 0, 0.4, 2.3, 1.6, 5.6, 0.42, { r: 0.3 });
    else m.box(0, 0, 0.6, 3.2, 2.1, 7, 0.42, { r: 0.4 });
    m.part();
    m.box(0, 0, 0, gun === 'pistol' ? 2.7 : 3.6, 2.3, 0.8, 0.2, { r: 0.2 }); // the base plate
  });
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

/** A gun lying on the floor on its side, its middle at the origin (the shape of the one in hand). */
export function droppedGunGeom(shape: 'pistol' | 'rifle'): THREE.BufferGeometry {
  return cached(`dropped-${shape}`, (m) =>
    shape === 'pistol'
      ? (() => {
          m.prism([[-7, -3], [7, -3], [7, 0], [-1, 0], [-2, 6], [-6, 6], [-5, 0], [-7, 0]], 0, 2.5, DARK);
          m.part();
          m.prism([[-6.5, -2.6], [6.5, -2.6], [6.5, -1.6], [-6.5, -1.6]], 2.5, 0.5, 0.36);
        })()
      : (() => {
          m.prism([[-15, -2], [-6, -3], [4, -3], [4, -2], [14, -2], [14, -0.6], [4, -0.6], [4, 1], [0, 1], [-1, 6], [-4, 6], [-4, 1], [-7, 1], [-15, 3]], 0, 2.5, DARK);
          m.part();
          m.prism([[-3, 1], [1, 1], [2.5, 7], [-0.5, 7]], 0, 2.6, 0.28);
        })(),
  );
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
