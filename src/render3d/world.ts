// The building in the live 3D view: walls, furniture, cover, cars and pumps stood up from the same
// models as the art sheets (art3d/world.ts), baked into a few large meshes per patch of the map so
// that drawing them stays cheap and patches off screen are skipped. Floors, roads, water and oil
// stay flat tiles under them. Rendering only.
import type Phaser from 'phaser';
import * as THREE from 'three';
import type { Model } from '../art3d/toon';
import { carPiece, wallPiece, worldPiece } from '../art3d/world';
import { CONFIG } from '../config';
import { at, bake, placed } from './bake';
import { toonMaterial } from './materials';
import { SOFTWARE_GL } from '../ui/resolution';
import { castShadows } from './shadow';
import type { Stage3D } from './stage';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Map patches baked together, game px a side. */
const CHUNK = 8 * 32;

const cache = new Map<string, THREE.BufferGeometry | null>();
function piece(key: string, build: (m: Model) => void): THREE.BufferGeometry | null {
  if (!cache.has(key)) cache.set(key, bake(build, { detail: SOFTWARE_GL ? CONFIG.look.toon.softwareDetail : CONFIG.look.toon.liveDetail }));
  return cache.get(key)!;
}

/** A model that can be shown dimmer (1 as made, less is darker). */
export interface Dimmable {
  mesh: THREE.Mesh;
  dim(k: number): void;
}

export interface WorldLayers {
  props: number;
  walls: number;
}

let serial = 0;

/** Collects the static world, then stands it on the stage with finish(). */
export class World3D {
  private readonly chunks = new Map<string, { kind: keyof WorldLayers; list: THREE.BufferGeometry[] }>();
  private serial = 0;

  constructor(
    private readonly stage: Stage3D,
    private readonly layers: WorldLayers,
  ) {}

  private put(kind: keyof WorldLayers, g: THREE.BufferGeometry | null, x: number, y: number, rot: number, partBase: number): void {
    if (!g) return;
    const key = `${kind}:${Math.floor(x / CHUNK)}:${Math.floor(y / CHUNK)}`;
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, (c = { kind, list: [] }));
    c.list.push(placed(g, at(x, y, 0, rot), partBase));
  }

  /** The next piece's part ids: two pieces side by side get a seam between them. */
  private nextPart(): number {
    return (this.serial++ * 7) % 200;
  }

  /** The piece a world tile belongs to, laid from tile (tx, ty) and turned `rot` (as the tile would be). */
  tile(name: string, tx: number, ty: number, rot = 0): void {
    const p = worldPiece(name);
    if (!p) return;
    const ts = CONFIG.tileSize;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const x = (tx + 0.5) * ts + p.dx * c - p.dy * s;
    const y = (ty + 0.5) * ts + p.dx * s + p.dy * c;
    this.put('props', piece(name, p.build), x, y, rot, this.nextPart());
  }

  /**
   * A building wall tile, joined on the sides in `mask` (1 north, 2 east, 4 south, 8 west), with an
   * inside corner at each diagonal in `corners` (1 north east, 2 south east, 4 south west, 8 north west).
   */
  wall(tx: number, ty: number, mask: number, corners = 0): void {
    const ts = CONFIG.tileSize;
    this.put('walls', piece(`wall-${mask}-${corners}`, wallPiece(mask, corners)), (tx + 0.5) * ts, (ty + 0.5) * ts, 0, 0);
  }

  /** A parked car (CAR_SPRITES index) centred at (x, y), its nose pointing `heading`. */
  car(index: number, x: number, y: number, heading: number): void {
    this.put('props', piece(`car-${index}`, carPiece(index)), x, y, heading, this.nextPart());
  }

  /** Any model (a station's prop), centred at (x, y). `key` names it for the cache. */
  model(key: string, build: (m: Model) => void, x: number, y: number, rot = 0): void {
    this.put('props', piece(key, build), x, y, rot, this.nextPart());
  }

  /**
   * A model on its own (not baked into a patch), with its own material so it can be dimmed: a
   * station in your flat.
   */
  single(key: string, build: (m: Model) => void, x: number, y: number): Dimmable | null {
    const g = piece(key, build);
    if (!g) return null;
    const mat = this.stage.own(toonMaterial('tilt', { id: this.nextPart() }));
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, -y, 0);
    this.stage.add(mesh, this.layers.props);
    this.standing.push(this.stage.own(placed(g, at(x, y))));
    const tones = (mat.uniforms.uTones.value as THREE.Vector3).clone();
    return { mesh, dim: (k) => (mat.uniforms.uTones.value as THREE.Vector3).copy(tones).multiplyScalar(k) };
  }

  private readonly standing: THREE.BufferGeometry[] = [];

  /**
   * The shadow of everything stood up so far (after finish()), a map w x h game px across: an image
   * at depth `depth`, or null if it could not be drawn.
   */
  shadows(w: number, h: number, depth: number, alpha: number): Phaser.GameObjects.Image | null {
    const canvas = castShadows(this.standing, w, h);
    if (!canvas) return null;
    const scene = this.stage.scene;
    const key = `cast-shadows-${serial++}`;
    scene.textures.addCanvas(key, canvas);
    // Made for this map only: gone with the scene (once its images are).
    const drop = () => scene.textures.exists(key) && scene.textures.remove(key);
    scene.events.once('shutdown', drop);
    scene.events.once('destroy', drop);
    return scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(w, h).setDepth(depth).setAlpha(alpha);
  }

  /** Bake each patch into one mesh and put them on the stage. */
  finish(): void {
    // Walls hatched across the top; each kind with its own part ids (a seam where they meet).
    const mats = {
      walls: this.stage.own(toonMaterial('tilt', { hatch: true, id: 120 })),
      props: this.stage.own(toonMaterial('tilt', { id: 3 })),
    };
    for (const c of this.chunks.values()) {
      const g = c.list.length === 1 ? c.list[0] : mergeGeometries(c.list, false);
      if (g !== c.list[0]) for (const p of c.list) p.dispose();
      if (!g) continue;
      g.computeBoundingSphere();
      this.stage.own(g);
      this.standing.push(g);
      this.stage.add(new THREE.Mesh(g, mats[c.kind]), this.layers[c.kind]);
    }
    this.chunks.clear();
  }
}
