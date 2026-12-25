// The guns people hold in the game, and the ones lying on the floor: the same part models as on the
// workbench (art3d/gun), so everyone carries the gun they were given, made stouter and simpler to be
// read at a few dozen pixels, their colours baked in, as one mesh and its magazine as another (it
// comes out in a reload). Each build is made once and shared by everybody who has it. Rendering only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gunPieces } from '../art3d/gun';
import { gunFrame, type GunFrame } from '../art3d/gun/frame';
import { GunPen } from '../art3d/gun/pen';
import type { Piece } from '../art3d/gun/piece';
import { CONFIG } from '../config';
import { PART, SLOTS } from '../data/weaponParts';
import type { Build } from '../logic/weapons';
import { holdPoints, inHand, stoutness, type HoldPoints, type V3 } from './gunHold';
import { lookOf } from './gunLook';
import type { GunLook } from './gunMaterials';

/** A gun to hold. Three's axes, game px, the right hand on its grip at the origin, the muzzle along x. */
export interface HeldGun {
  /** All of it but its magazine. */
  readonly body: THREE.BufferGeometry;
  /** What feeds it (a magazine, a clamped pair, a belt box, a cylinder), the end you hold it by at the origin. */
  readonly mag: THREE.BufferGeometry;
  /** Where `mag` sits in the gun, and how far to move it to be clear of it (a cylinder: swung open). */
  readonly magAt: THREE.Vector3;
  readonly magOut: THREE.Vector3;
  readonly points: HoldPoints;
}

/** Inside a closed gun, where nobody sees them. */
const INSIDE = new Set(['chambering.bolt', 'chambering.round', 'barrel.spring']);
/** What covers the place of a part that is not there. */
const BARE = new Set(['mz_none', 'ub_none', 'rail_none']);

/** What the look of a gun depends on: two builds with the same key are drawn the same. */
export function gunKey(b: Build): string {
  let k = `${b.layout}/${b.barrelIn}`;
  for (const s of SLOTS) k += `/${b.parts[s]}`;
  for (const s in b.cosmetics) k += `/${b.cosmetics[s].id}:${b.cosmetics[s].color ?? ''}`;
  return k;
}

const held = new Map<string, HeldGun>();
/** The gun `b` as it is held. */
export function heldGun(b: Build): HeldGun {
  const key = gunKey(b);
  let g = held.get(key);
  if (!g) held.set(key, (g = make(b)));
  return g;
}

const lying = new Map<string, THREE.BufferGeometry>();
/** The gun `b` lying on its left side on the floor, its middle at the origin, its muzzle along x. */
export function lyingGun(b: Build): THREE.BufferGeometry {
  const key = gunKey(b);
  let g = lying.get(key);
  if (!g) {
    const { body, mag, magAt } = heldGun(b);
    const onItsSide = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    g = mergeGeometries([body, mag.clone().translate(magAt.x, magAt.y, magAt.z)], false).applyMatrix4(onItsSide);
    g.attributes.swell.applyMatrix4(onItsSide); // three.js turns only the attributes it knows
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, 0.2 - min.z);
    g.computeBoundingBox();
    lying.set(key, g);
  }
  return g;
}

function make(b: Build): HeldGun {
  const f = gunFrame(b);
  const { look } = lookOf(b);
  const body: THREE.BufferGeometry[] = [];
  const mag: THREE.BufferGeometry[] = [];
  let laser: V3 | null = null;
  const was = GunPen.small;
  GunPen.small = true;
  try {
    let part = 0;
    for (const p of gunPieces(b)) {
      const beam = p.beam?.find((x) => x.kind === 'laser');
      if (beam) laser = [p.at[0] + beam.from[0], p.at[1] + beam.from[1], p.at[2] + beam.from[2]];
      if (INSIDE.has(p.id) || BARE.has(p.part)) continue;
      if (f.style === 'slide' && p.id === 'barrel.tube') continue; // inside the slide
      const g = piece(p, f, look, part++);
      if (g) (p.slot === 'magazine' ? mag : body).push(g);
    }
  } finally {
    GunPen.small = was;
  }
  const points = holdPoints(f, b, PART[b.parts.muzzle].muzzleIn ?? 0, laser);
  return { body: joined(body), ...magazine(joined(mag), f), points };
}

function joined(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
  for (const x of list) if (x !== g) x.dispose();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();

/** One piece, put in its place on the gun and in the hand, with the attributes the toon material reads (bake.ts). */
function piece(p: Piece, f: GunFrame, look: GunLook, part: number): THREE.BufferGeometry | null {
  const pen = new GunPen();
  p.draw(pen);
  const g = pen.bake();
  const pos = g.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos) return null; // all of it too small to see
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const tone = g.attributes.tone as THREE.BufferAttribute;
  const surf = g.attributes.surf as THREE.BufferAttribute;
  const n = pos.count;
  const [rx, ry, rz] = p.rot ?? [0, 0, 0];
  _q.setFromEuler(new THREE.Euler(rx, ry, rz));
  _m.compose(new THREE.Vector3(...p.at), _q, new THREE.Vector3(1, 1, 1));
  const glow = new Float32Array(n);
  const mid: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    // Each triangle is all one colour, picked by where its middle is (camouflage).
    if (i % 3 === 0) {
      mid.fill(0);
      for (let j = i; j < i + 3; j++) {
        mid[0] += pos.getX(j) / 3;
        mid[1] += pos.getY(j) / 3;
        mid[2] += pos.getZ(j) / 3;
      }
    }
    const kind = surf.getX(i);
    const color = colorOf(kind, tone.getX(i), tone.getY(i), tone.getZ(i), look, mid);
    glow[i] = surf.getY(i);
    tone.setXYZ(i, ...(glow[i] ? color : lighter(color, kind === 1 ? LIGHTER.metal : kind === 2 ? LIGHTER.furniture : LIGHTER.other)));
    _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
    _n.fromBufferAttribute(nor, i).applyQuaternion(_q);
    const [sy, sz] = stoutness(_v.y, _v.z);
    _n.set(_n.x, -_n.z * sz, _n.y * sy).normalize();
    nor.setXYZ(i, _n.x, _n.y, _n.z);
    pos.setXYZ(i, ...inHand(f, [_v.x, _v.y, _v.z]));
  }
  g.deleteAttribute('surf');
  g.setAttribute('swell', swell(pos, nor));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  g.setAttribute('keep', new THREE.BufferAttribute(glow.slice(), 1)); // what glows keeps its colour in a grey level
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  return g;
}

/**
 * What to add to each corner's normal for the way it goes when the gun is drawn bigger (gunGrowth), so
 * that all the faces that meet there move out alike. Each along its own normal, they would part, and
 * the top of a box, which is what you see of it from above, would be no wider.
 */
function swell(pos: THREE.BufferAttribute, nor: THREE.BufferAttribute): THREE.BufferAttribute {
  const cell = (v: number) => Math.round(v * 500) + 2 ** 15; // 0 to 2^16, so that three of them make one exact number
  const corners = new Map<number, { faces: THREE.Vector3[]; at: number[] }>();
  for (let i = 0; i < pos.count; i++) {
    const k = cell(pos.getX(i)) * 2 ** 32 + cell(pos.getY(i)) * 2 ** 16 + cell(pos.getZ(i));
    let c = corners.get(k);
    if (!c) corners.set(k, (c = { faces: [], at: [] }));
    c.at.push(i);
    _n.fromBufferAttribute(nor, i);
    if (c.faces.every((f) => f.dot(_n) < 0.98)) c.faces.push(_n.clone());
  }
  const out = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (const { faces, at } of corners.values()) {
    _v.set(0, 0, 0);
    for (let pass = 0; pass < 6; pass++) for (const f of faces) _v.addScaledVector(f, 1 - _v.dot(f));
    _v.clampLength(0, 2); // a sharp edge would shoot out
    for (const i of at) out.setXYZ(i, _v.x - nor.getX(i), _v.y - nor.getY(i), _v.z - nor.getZ(i));
  }
  return out;
}

/** The magazine moved so that the end you hold it by is at the origin, and where that end was. */
function magazine(g: THREE.BufferGeometry, f: GunFrame): Pick<HeldGun, 'mag' | 'magAt' | 'magOut'> {
  const { min, max } = g.boundingBox!;
  const magAt = new THREE.Vector3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
  let magOut: THREE.Vector3;
  if (f.style === 'revolver') magOut = new THREE.Vector3(0, (max.y - min.y) * 0.95, -1); // out to the left
  else if (f.layout === 'top') {
    magAt.z = max.z;
    magOut = new THREE.Vector3(0, 0, 5);
  } else {
    // By its lower end (a curved one reaches forward there).
    const pos = g.attributes.position as THREE.BufferAttribute;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getZ(i) > min.z + 1) continue;
      sum += pos.getX(i);
      n++;
    }
    magAt.set(sum / n, magAt.y, min.z + 0.6);
    const down = Math.min(7.5, max.z - min.z + 1);
    magOut = new THREE.Vector3(f.layout === 'grip' ? -0.27 * down : 0, 0, -down);
  }
  g.translate(-magAt.x, -magAt.y, -magAt.z);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { mag: g, magAt, magOut };
}

// ---------------------------------------------------------------- colours

const rgb = (hex: number): [number, number, number] => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const times = ([r, g, b]: readonly [number, number, number], k: number): [number, number, number] => [Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k)];

const LIGHTER = CONFIG.look.held.lighter;
/** A colour made lighter, dark ones most, its hue kept. */
function lighter(c: readonly [number, number, number], by: number): [number, number, number] {
  const l = Math.max(0.02, 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
  return times(c, (1 - (1 - Math.min(1, l)) ** by) / l);
}

/** The colour of a surface of a gun that looks like `look` (the kinds of surface are art3d/gun/pen.ts Surf). */
function colorOf(kind: number, x: number, y: number, z: number, look: GunLook, at: readonly [number, number, number]): [number, number, number] {
  if (kind === 0) return [x, y, z];
  if (kind === 1) return times(rgb(camo(y > 0.5 ? look.finishLow : look.finish, look, at)), x);
  if (kind === 2) return times(rgb(look.wrapZone > 0 && Math.abs(y - look.wrapZone) < 0.5 ? look.wrap : look.furniture), x);
  return times(rgb(look.wrap), x);
}

/** The patch of camouflage a point falls in (the same patterns as gunMaterials.ts). */
function camo(base: number, look: GunLook, [x, y, z]: readonly [number, number, number]): number {
  const { kind, a, b } = look.camo;
  if (!kind) return base;
  if (noise(x * 0.75 + 3, y * 1.1 + 3, z * 1.1 + 3) > 0.58) return a;
  if (noise(x * 0.8 + 41, y * 1.2 + 41, z * 1.2 + 41) > 0.6) return b;
  return base;
}

function noise(x: number, y: number, z: number): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [fx, fy, fz] = [ease(x - ix), ease(y - iy), ease(z - iz)];
  const h = (dx: number, dy: number, dz: number) => {
    const s = Math.sin((ix + dx) * 127.1 + (iy + dy) * 311.7 + (iz + dz) * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const mix = (p: number, q: number, t: number) => p + (q - p) * t;
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), fx), mix(h(0, 1, 0), h(1, 1, 0), fx), fy), mix(mix(h(0, 0, 1), h(1, 0, 1), fx), mix(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
}
