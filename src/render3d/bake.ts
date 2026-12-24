// Models (art3d/toon.ts: meshes, each with a tone and a part id) baked into one geometry each, with
// the tone, glow, keep and part on every vertex, so a whole prop, a body part or a chunk of the
// building is one draw. Rendering only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Model, type Tone } from '../art3d/toon';
import { keepsColor } from '../art3d/tone';
import { CONFIG } from '../config';

/** A tone's colour, whether it glows, and whether it keeps its colour in a level drawn in grey. */
const toneRgb = (t: Tone): [number, number, number, number, number] => {
  if (typeof t === 'number') return [t, t, t, 0, 0];
  const c = new THREE.Color(t.color);
  return [c.r, c.g, c.b, t.glow ? 1 : 0, keepsColor(t) ? 1 : 0];
};

/** A body zone per vertex: one for the whole thing, or picked by where the vertex is (three axes). */
export type ZoneOf = number | ((p: THREE.Vector3) => number);

/** The meshes of a built model as geometries with tone, glow, keep and part attributes, placed by `matrix`. */
function pieces(m: Model, matrix: THREE.Matrix4 | undefined, partBase: number, zoneOf?: ZoneOf): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  m.group.updateMatrixWorld(true);
  m.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.geometry as THREE.BufferGeometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    src.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(o.matrixWorld);
    if (matrix) g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const [r, gr, b, glow, keep] = toneRgb(o.userData.tone as Tone);
    const tone = new Float32Array(n * 3);
    const glowA = new Float32Array(n).fill(glow);
    const keepA = new Float32Array(n).fill(keep);
    const part = new Float32Array(n).fill((o.userData.part as number) + partBase);
    for (let i = 0; i < n; i++) {
      tone[i * 3] = r;
      tone[i * 3 + 1] = gr;
      tone[i * 3 + 2] = b;
    }
    g.setAttribute('tone', new THREE.BufferAttribute(tone, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(glowA, 1));
    g.setAttribute('keep', new THREE.BufferAttribute(keepA, 1));
    g.setAttribute('part', new THREE.BufferAttribute(part, 1));
    if (zoneOf !== undefined) {
      const zone = new Float32Array(n);
      const p = new THREE.Vector3();
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) zone[i] = typeof zoneOf === 'number' ? zoneOf : zoneOf(p.fromBufferAttribute(pos, i));
      g.setAttribute('zone', new THREE.BufferAttribute(zone, 1));
    }
    out.push(g);
  });
  return out;
}

/** One geometry for everything `build` makes (null if it makes nothing). */
export function bake(build: (m: Model) => void, o: { matrix?: THREE.Matrix4; partBase?: number; zone?: ZoneOf; detail?: number } = {}): THREE.BufferGeometry | null {
  const m = new Model();
  const detail = Model.detail;
  Model.detail = o.detail ?? CONFIG.look.toon.liveDetail; // drawn every frame: rounds cut more coarsely
  try {
    build(m);
  } finally {
    Model.detail = detail;
  }
  const parts = pieces(m, o.matrix, o.partBase ?? 0, o.zone);
  if (!parts.length) return null;
  const g = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  for (const p of parts) if (p !== g) p.dispose();
  return g;
}

/** Many baked geometries as one (a chunk of the building). */
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null;
  return list.length === 1 ? list[0] : mergeGeometries(list, false);
}

/** A geometry moved by a matrix (a copy). */
export function placed(g: THREE.BufferGeometry, matrix: THREE.Matrix4, partBase = 0): THREE.BufferGeometry {
  const c = g.clone().applyMatrix4(matrix);
  if (partBase) {
    const part = c.attributes.part as THREE.BufferAttribute;
    for (let i = 0; i < part.count; i++) part.setX(i, part.getX(i) + partBase);
  }
  return c;
}

/** Game coordinates (x right, y down, z up) to three's (y up the screen). */
export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, -y, z);

/** A matrix placing a model at game (x, y, z), turned by `rot` (game radians, clockwise on screen). */
export function at(x: number, y: number, z = 0, rot = 0): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationZ(-rot).setPosition(x, -y, z);
}
