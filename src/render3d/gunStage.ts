// The gun on the workbench in 3D: its pieces (art3d/gun), a camera you can turn round it, and the
// way it comes apart when you go to change a part and closes up again once the part is on. Draws to
// a canvas of its own, only when something moves. Rendering only: it is told which build to show.
import * as THREE from 'three';
import { gunPieces } from '../art3d/gun';
import { arrive, piecePath, pieceProgress, runClock } from '../art3d/gun/motion';
import { GunPen } from '../art3d/gun/pen';
import type { Piece } from '../art3d/gun/piece';
import { CONFIG } from '../config';
import type { Slot } from '../data/weaponParts';
import type { Build } from '../logic/weapons';
import { SOFTWARE_GL } from '../ui/resolution';
import { beamMaterial, gunInk, gunMaterial, matMaterial, setLook, setSweep, shadowMaterial, type GunLook } from './gunMaterials';

const B = CONFIG.look.bench;

/** What is loose: nothing, the whole gun, or only what feeds it (choosing ammo). */
export type Apart = 'whole' | 'apart' | 'fed';

interface Shape {
  geometry: THREE.BufferGeometry;
  /** Middle of the model, which it turns about. */
  mid: THREE.Vector3;
  size: THREE.Vector3;
}

interface Item {
  piece: Piece;
  shape: Shape;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  beams: THREE.Mesh[];
  /** Where it belongs on the gun now (follows piece.at, so a longer barrel pushes the rest along). */
  home: THREE.Vector3;
  /** 0 to 1 as it comes in; then 1. Going: 1 to 0 as it flies off. */
  born: number;
  going: boolean;
  /** How much it takes part in coming apart, and how far it is lifted toward you. */
  loose: number;
  lift: number;
  hover: number;
  flash: number;
  e: number;
  seed: number;
}

interface Gl {
  r: THREE.WebGLRenderer;
  ink: THREE.ShaderMaterial;
  quad: THREE.Scene;
  tiles: THREE.BufferGeometry;
  quadCam: THREE.Camera;
}

/** The picture is inked in tiles, and only those a piece is in: inking is most of the work without a graphics card. */
const COLS = 48;
const ROWS = 20;
function tileGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const at: number[] = [];
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) at.push((x / COLS) * 2 - 1, (y / ROWS) * 2 - 1, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(COLS * ROWS * 6), 1).setUsage(THREE.DynamicDrawUsage));
  return g;
}
let gl: Gl | null = null;
let glFailed = false;

/** The bench's renderer, made the first time and kept: browsers allow only so many. Null without WebGL2. */
function benchGl(): Gl | null {
  if (gl || glFailed) return gl;
  try {
    THREE.ColorManagement.enabled = false;
    const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: !SOFTWARE_GL, alpha: true, stencil: true });
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    const ink = gunInk();
    const quad = new THREE.Scene();
    const tiles = tileGeometry();
    const plane = new THREE.Mesh(tiles, ink);
    plane.frustumCulled = false;
    quad.add(plane);
    gl = { r, ink, quad, tiles, quadCam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  } catch (e) {
    console.warn('No 3D on the workbench, falling back to the flat drawing', e);
    glFailed = true;
  }
  return gl;
}

export const gunStageAvailable = (): boolean => benchGl() !== null;

const shapes = new Map<string, Shape>();
function shapeOf(p: Piece): Shape {
  let s = shapes.get(p.key);
  if (!s) {
    GunPen.coarse = SOFTWARE_GL;
    const pen = new GunPen();
    p.draw(pen);
    const geometry = pen.bake();
    const box = geometry.boundingBox ?? new THREE.Box3(new THREE.Vector3(), new THREE.Vector3());
    const mid = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    geometry.translate(-mid.x, -mid.y, -mid.z);
    s = { geometry, mid, size };
    shapes.set(p.key, s);
  }
  return s;
}

const v = (a: readonly [number, number, number]) => new THREE.Vector3(a[0], a[1], a[2]);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class GunStage {
  readonly canvas: HTMLCanvasElement;
  /** A piece clicked into place, or came off: `last` when the gun is whole again (or fully apart). */
  onClick: ((kind: 'off' | 'on', last: boolean) => void) | null = null;

  private readonly g: Gl;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(B.fov, 2, 1, 200);
  private readonly ray = new THREE.Raycaster();
  private readonly mat: THREE.Mesh;
  private readonly matMat = matMaterial();
  private readonly shadow = shadowMaterial();
  private readonly rodGeom = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  private readonly coneGeom = new THREE.CylinderGeometry(1, 0.12, 1, 24, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
  private rt: THREE.WebGLRenderTarget | null = null;
  private items = new Map<string, Item>();
  private leaving: Item[] = [];
  private w = 1;
  private h = 1;
  private dpr = 1;
  private ss = 1;
  private margin = 56;
  private build: Build | null = null;

  private clock = 0;
  private mode: Apart = 'whole';
  private selected: string | null = null;
  private pointed: string | null = null;
  private turn: number = B.view.turn;
  private tilt: number = B.view.tilt;
  private readonly drag = { turn: 0, tilt: 0, zoom: 1 };
  private zoom = 1;
  private readonly aim = new THREE.Vector3();
  private dist = 60;
  private floor = -8;
  private snapView = true;
  private sweep = 1e3;
  private span = { from: 0, to: 10 };
  private time = 0;
  private dirty = true;
  private kick = 0;
  private serial = 0;

  constructor() {
    this.g = benchGl()!;
    this.canvas = this.g.r.domElement;
    this.mat = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), this.matMat);
    this.mat.layers.set(1);
    this.scene.add(this.mat);
    this.ray.layers.set(0);
  }

  /** The canvas's size in CSS px, and how much of its top and bottom the labels take. */
  resize(w: number, h: number, margin: number): void {
    const want = Math.min(2, window.devicePixelRatio || 1);
    const most = SOFTWARE_GL ? B.softwarePixels : Infinity;
    const dpr = Math.min(want, Math.sqrt(most / Math.max(1, w * h)));
    if (w === this.w && h === this.h && dpr === this.dpr && margin === this.margin) return;
    Object.assign(this, { w, h, dpr, margin });
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    this.g.r.setSize(pw, ph, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ss = SOFTWARE_GL ? 1 : 2;
    while (this.ss > 1 && pw * ph * this.ss * this.ss > B.samples) this.ss--;
    this.rt?.depthTexture?.dispose();
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(pw * this.ss, ph * this.ss, {
      count: 2,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthTexture: new THREE.DepthTexture(pw * this.ss, ph * this.ss, THREE.UnsignedIntType),
    });
    this.cam.aspect = w / h;
    this.snapView = true;
    this.dirty = true;
  }

  look(l: GunLook, worn: boolean): void {
    setLook(l);
    this.g.ink.uniforms.uWorn.value = worn ? 1 : 0;
    this.dirty = true;
  }

  /**
   * Show a build. A part that changed flies off and the new one comes in; everything else moves to
   * where it now belongs. `fresh` lays out a different gun: all of it comes in at once.
   */
  show(b: Build, fresh = false): void {
    this.build = b;
    const next = gunPieces(b);
    const ids = new Set(next.map((p) => p.id));
    for (const [id, it] of this.items) if (fresh || !ids.has(id)) this.send(id, it);
    for (const p of next) {
      const old = this.items.get(p.id);
      const shape = shapeOf(p);
      if (old && old.piece.part === p.part) {
        old.piece = p;
        if (old.shape !== shape) {
          old.shape = shape;
          old.mesh.geometry = shape.geometry;
        }
        this.setBeams(old);
        continue;
      }
      if (old) this.send(p.id, old);
      this.items.set(p.id, this.make(p, shape, !old && !fresh ? 1 : fresh ? 0.35 : 0));
    }
    const xs = next.map((p) => p.at[0]);
    this.span = { from: Math.min(...xs) - 4, to: Math.max(...xs) + 8 };
    this.prune();
    this.dirty = true;
  }

  private make(piece: Piece, shape: Shape, born: number): Item {
    const seed = this.serial++;
    const material = gunMaterial((seed * 23) % 251);
    const mesh = new THREE.Mesh(shape.geometry, material);
    mesh.userData.slot = piece.slot;
    this.scene.add(mesh);
    const it: Item = { piece, shape, mesh, material, beams: [], home: v(piece.at), born, going: false, loose: this.looseOf(piece), lift: this.isPicked(piece) ? 1 : 0, hover: 0, flash: 0, e: 0, seed };
    it.e = pieceProgress(this.clock, piece.order, B.pieceShare);
    this.setBeams(it);
    return it;
  }

  private setBeams(it: Item): void {
    for (const b of it.beams) {
      b.removeFromParent();
      (b.material as THREE.Material).dispose();
    }
    it.beams = (it.piece.beam ?? []).map(({ kind, from }) => {
      const laser = kind === 'laser';
      const m = new THREE.Mesh(laser ? this.rodGeom : this.coneGeom, laser ? beamMaterial(0xff3a30, 0.9) : beamMaterial(0xfff0c0, 0.09));
      m.position.set(from[0] - it.shape.mid.x, from[1] - it.shape.mid.y, from[2] - it.shape.mid.z);
      m.scale.set(laser ? 16 : 9, laser ? 0.025 : 2.4, laser ? 0.025 : 2.4);
      m.layers.set(2);
      it.mesh.add(m);
      return m;
    });
  }

  /** Send a piece away: it is no longer part of the gun, and is gone once it has flown off. */
  private send(id: string, it: Item): void {
    this.items.delete(id);
    it.going = true;
    this.leaving.push(it);
  }

  private drop(it: Item): void {
    it.mesh.removeFromParent();
    it.material.dispose();
    for (const b of it.beams) (b.material as THREE.Material).dispose();
  }

  /** Forget models nothing uses once there are a lot of them (every barrel length is one). */
  private prune(): void {
    if (shapes.size < 260) return;
    const used = new Set([...this.items.values(), ...this.leaving].map((i) => i.shape));
    for (const [k, s] of shapes) if (!used.has(s)) {
      s.geometry.dispose();
      shapes.delete(k);
    }
  }

  /** Which part is being changed, and whether the gun is in pieces for it. */
  setMode(mode: Apart, selected: string | null): void {
    if (mode !== this.mode || selected !== this.selected) this.dirty = true;
    this.mode = mode;
    this.selected = selected;
  }

  get apart(): boolean {
    return this.mode !== 'whole';
  }

  point(slot: string | null): void {
    if (slot !== this.pointed) this.dirty = true;
    this.pointed = slot;
  }

  /** Is this the part being changed (choosing ammo: the round)? It comes forward, outlined. */
  private isPicked(p: Piece): boolean {
    return this.mode === 'fed' ? p.id === 'chambering.round' : this.mode === 'apart' && this.selected === p.slot;
  }

  private looseOf(p: Piece): number {
    return this.mode === 'fed' ? (p.slot === 'magazine' || p.id === 'chambering.round' ? 1 : 0) : 1;
  }

  // ---------------------------------------------------------------- the camera

  orbit(dx: number, dy: number): void {
    this.drag.turn -= dx;
    this.drag.tilt = Math.max(B.tiltRange[0] - this.baseView().tilt, Math.min(B.tiltRange[1] - this.baseView().tilt, this.drag.tilt + dy));
    this.dirty = true;
  }

  zoomBy(k: number): void {
    this.drag.zoom = Math.max(B.zoomRange[0], Math.min(B.zoomRange[1], this.drag.zoom * k));
    this.dirty = true;
  }

  resetView(): void {
    // The short way round.
    this.drag.turn %= Math.PI * 2;
    this.turn = this.baseView().turn + ((((this.turn - this.baseView().turn) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.drag.turn = this.drag.tilt = 0;
    this.drag.zoom = 1;
    this.dirty = true;
  }

  private baseView(): { turn: number; tilt: number } {
    return this.mode === 'apart' ? B.apartView : B.view;
  }

  /** Frame everything that is out, wherever it is heading, and move the camera toward that. */
  private frame(dt: number): void {
    const base = this.baseView();
    const k = this.snapView ? 1 : 1 - Math.exp(-B.follow * 0.62 * dt);
    this.turn = mix(this.turn, base.turn + this.drag.turn, this.snapView ? 1 : 1 - Math.exp(-14 * dt));
    this.tilt = mix(this.tilt, base.tilt + this.drag.tilt, this.snapView ? 1 : 1 - Math.exp(-14 * dt));
    this.zoom = mix(this.zoom, this.drag.zoom, this.snapView ? 1 : 1 - Math.exp(-12 * dt));
    const ct = Math.cos(this.tilt);
    const to = new THREE.Vector3(Math.sin(this.turn) * ct, Math.sin(this.tilt), Math.cos(this.turn) * ct);
    const right = new THREE.Vector3(Math.cos(this.turn), 0, -Math.sin(this.turn));
    const up = to.clone().cross(right);
    // The corners of every piece at rest, across the picture and toward you.
    const pts: [number, number, number][] = [];
    let low = 1e9;
    const p = new THREE.Vector3();
    for (const it of this.items.values()) {
      const s = it.piece;
      const on = this.mode === 'whole' ? 0 : this.looseOf(s);
      const c = v(s.at).add(this.midOf(it)).addScaledVector(v(s.out), on);
      // The picked part is held out toward you, and a little bigger.
      const held = on && this.isPicked(s) ? 1 : 0;
      c.addScaledVector(to, B.lift * held);
      const { x, y, z } = it.shape.size.clone().multiplyScalar(mix(1, s.grow ?? 1, on) * mix(1, B.grow, held));
      for (let i = 0; i < 8; i++) {
        p.set(((i & 1) - 0.5) * x, (((i >> 1) & 1) - 0.5) * y, (((i >> 2) & 1) - 0.5) * z).add(c);
        low = Math.min(low, p.y);
        pts.push([p.dot(right), p.dot(up), p.dot(to)]);
      }
    }
    if (!pts.length) return;
    const lo = (i: 0 | 1 | 2) => Math.min(...pts.map((q) => q[i]));
    const hi = (i: 0 | 1 | 2) => Math.max(...pts.map((q) => q[i]));
    const mid = [(lo(0) + hi(0)) / 2, (lo(1) + hi(1)) / 2, (lo(2) + hi(2)) / 2];
    const ty = Math.tan((B.fov * Math.PI) / 360) * Math.max(0.3, 1 - (this.margin * 2) / this.h);
    const tx = Math.tan((B.fov * Math.PI) / 360) * this.cam.aspect * 0.93;
    let dist = 24;
    for (const [a, b, c] of pts) dist = Math.max(dist, Math.abs(a - mid[0]) / tx + c - mid[2], Math.abs(b - mid[1]) / ty + c - mid[2]);
    const aim = new THREE.Vector3().addScaledVector(right, mid[0]).addScaledVector(up, mid[1]).addScaledVector(to, mid[2]);
    this.aim.lerp(aim, k);
    this.dist = mix(this.dist, dist, k);
    this.floor = mix(this.floor, low - 1.1, k);
    this.snapView = false;
    const d = (this.dist / this.zoom) * (1 - this.kick * 0.03);
    this.cam.position.copy(this.aim).addScaledVector(to, d);
    this.cam.up.copy(up);
    this.cam.lookAt(this.aim);
    this.cam.near = Math.max(1, d - 45);
    this.cam.far = d + 60;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.toCam.copy(to);
    this.moving ||= Math.abs(this.dist - dist) > 0.02 || this.aim.distanceTo(aim) > 0.02 || Math.abs(this.turn - base.turn - this.drag.turn) > 0.001 || Math.abs(this.tilt - base.tilt - this.drag.tilt) > 0.001 || Math.abs(this.zoom - this.drag.zoom) > 0.002;
  }
  private readonly toCam = new THREE.Vector3(0, 0, 1);
  private moving = false;

  /** The middle of a piece's model from where it goes on, turned as it is on the gun. */
  private midOf(it: Item): THREE.Vector3 {
    const m = it.shape.mid.clone();
    const r = it.piece.rot;
    return r ? m.applyEuler(new THREE.Euler(r[0], r[1], r[2])) : m;
  }

  // ---------------------------------------------------------------- a frame

  /** Move everything on by dt seconds and draw, if anything changed. */
  tick(dt: number): void {
    if (!this.build || !this.rt) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.moving = false;
    const before = this.clock;
    this.clock = runClock(this.clock, this.mode !== 'whole', dt, B);
    this.kick = Math.max(0, this.kick - dt * 5);
    if (before > 0 && this.clock === 0) {
      this.kick = 1;
      this.sweep = this.span.from;
      this.onClick?.('on', true);
    }
    if (this.clock !== before || this.kick > 0) this.moving = true;
    if (this.sweep < this.span.to) {
      this.sweep += (this.span.to - this.span.from) * dt * 2.1;
      this.moving = true;
    }
    this.frame(dt);
    for (const it of this.items.values()) this.place(it, dt);
    this.leaving = this.leaving.filter((it) => {
      it.born = Math.max(0, it.born - dt / (B.swapTime * 0.8));
      if (it.born > 0) this.place(it, dt);
      else this.drop(it);
      this.moving = true;
      return it.born > 0;
    });
    // Loose pieces drift a little, where that costs nothing.
    if (this.clock > 0 && !SOFTWARE_GL) this.moving = true;
    if (this.moving || this.dirty) this.draw();
  }

  private place(it: Item, dt: number): void {
    const s = it.piece;
    const k = 1 - Math.exp(-B.follow * dt);
    const at = v(s.at);
    if (it.home.distanceToSquared(at) > 1e-5) {
      it.home.lerp(at, k);
      this.moving = true;
    } else it.home.copy(at);
    if (it.born < 1 && !it.going) {
      it.born = Math.min(1, it.born + dt / B.swapTime);
      if (it.born === 1) it.flash = 0.6;
      this.moving = true;
    }
    const picked = !it.going && this.isPicked(s);
    const want = { loose: this.looseOf(s), lift: picked ? 1 : 0, hover: this.pointed === s.slot ? 1 : 0 };
    for (const f of ['loose', 'lift', 'hover'] as const) {
      if (Math.abs(it[f] - want[f]) > 0.003) {
        it[f] = mix(it[f], want[f], k);
        this.moving = true;
      } else it[f] = want[f];
    }
    // Along its way off the gun.
    const e0 = it.e;
    it.e = pieceProgress(this.clock, s.order, B.pieceShare);
    if (!it.going && it.loose > 0.5) {
      if (e0 > 0 && it.e === 0) {
        it.flash = 1;
        this.onClick?.('on', false);
      } else if (e0 === 0 && it.e > 0) this.onClick?.('off', false);
    }
    if (it.flash > 0) {
      it.flash = Math.max(0, it.flash - dt * 5);
      this.moving = true;
    }
    const path = piecePath(it.e);
    const via = path.via * it.loose;
    const out = path.out * it.loose;
    const turnShare = Math.min(1, out);
    const m = it.mesh;
    const rest = s.rest ?? [0, 0, 0];
    const rot = s.rot ?? [0, 0, 0];
    const spin = s.spin ?? [0, 0, 0];
    const sway = SOFTWARE_GL ? 0 : it.lift * turnShare * Math.sin(this.time * 0.9) * 0.22;
    m.rotation.set(
      mix(rot[0], rest[0], turnShare) + spin[0] * path.spin * it.loose,
      mix(rot[1], rest[1], turnShare) + spin[1] * path.spin * it.loose + sway,
      mix(rot[2], rest[2], turnShare) + spin[2] * path.spin * it.loose,
    );
    m.position.copy(it.home).add(this.midOf(it));
    m.position.x += s.via[0] * via + s.out[0] * out;
    m.position.y += s.via[1] * via + s.out[1] * out;
    m.position.z += s.via[2] * via + s.out[2] * out;
    if (!SOFTWARE_GL) m.position.y += Math.sin(this.time * 1.4 + it.seed * 1.7) * B.bob * turnShare;
    m.position.addScaledVector(this.toCam, it.lift * B.lift * turnShare);
    let size = 1 + ((s.grow ?? 1) - 1) * turnShare;
    size *= 1 + (B.grow - 1) * it.lift * turnShare;
    if (it.going) {
      // Off over the back of the bench, tumbling.
      const g = 1 - it.born;
      m.position.addScaledVector(this.toCam, -7 * g * g).y += 5 * g * g;
      m.rotation.z += g * g * 1.8;
      size *= Math.max(0.001, 1 - g * g);
    } else if (it.born < 1) {
      // In from in front of you.
      const g = 1 - arrive(it.born);
      m.position.addScaledVector(this.toCam, 9 * g).x += 3.5 * g;
      m.position.y -= 2.4 * g;
      m.rotation.y -= g * 1.5;
      size *= Math.max(0.001, 0.35 + 0.65 * Math.min(1, it.born * 1.6));
    }
    m.scale.setScalar(size);
    const u = it.material.uniforms;
    u.uHome.value.set(s.at[0] + it.shape.mid.x, s.at[1] + it.shape.mid.y, s.at[2] + it.shape.mid.z);
    u.uFlag.value = it.going ? 0 : picked ? 1 : it.hover > 0.4 ? 0.5 : 0;
    // The rest of the gun steps back while one part is being changed.
    u.uDim.value = this.selected && !picked && !(this.mode === 'fed' && want.loose) ? Math.min(1, this.clock * 1.5) * (1 - it.hover) : 0;
    u.uFlash.value = it.flash;
    for (const b of it.beams) b.visible = !it.going && it.born === 1;
  }

  private draw(): void {
    const { r, ink, quad, quadCam } = this.g;
    const rt = this.rt!;
    this.dirty = false;
    setSweep(this.sweep < this.span.to ? this.sweep : 1e3);
    this.scene.updateMatrixWorld();
    // The parts, into colour, facing and depth.
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(rt);
    r.clear(true, true, false);
    this.cam.layers.set(0);
    r.render(this.scene, this.cam);
    // The bench and the shadow on it, then the parts inked over them, then light over everything.
    r.setRenderTarget(null);
    r.clear(true, true, true);
    this.mat.position.set(this.aim.x, this.floor, this.aim.z);
    this.matMat.uniforms.uMid.value.set(this.aim.x, this.aim.z);
    this.matMat.uniforms.uReach.value = this.dist * 0.62;
    this.cam.layers.set(1);
    const over = this.cam.position.y > this.floor;
    this.mat.visible = over;
    r.render(this.scene, this.cam);
    if (over) {
      this.shadow.uniforms.uFloor.value = this.floor;
      this.cam.layers.set(0);
      this.scene.overrideMaterial = this.shadow;
      r.render(this.scene, this.cam);
      this.scene.overrideMaterial = null;
    }
    this.layTiles();
    const u = ink.uniforms;
    u.tColor.value = rt.textures[0];
    u.tNormal.value = rt.textures[1];
    u.tDepth.value = rt.depthTexture;
    u.uSS.value = this.ss;
    u.uLine.value = B.line * this.dpr * this.ss;
    u.uNearFar.value.set(this.cam.near, this.cam.far);
    r.render(quad, quadCam);
    this.cam.layers.set(2);
    r.render(this.scene, this.cam);
  }

  private readonly inTile = new Uint8Array(COLS * ROWS);
  /** Ink only the tiles some piece's box reaches, with room for its outline. */
  private layTiles(): void {
    const { inTile, cam, _p: p } = this;
    inTile.fill(0);
    const room = B.line * this.dpr * 2.1 + 2;
    const px = room / (this.w * this.dpr);
    const py = room / (this.h * this.dpr);
    for (const it of [...this.items.values(), ...this.leaving]) {
      const { x, y, z } = it.shape.size;
      let [x0, x1, y0, y1] = [1, 0, 1, 0];
      for (let i = 0; i < 8; i++) {
        p.set(((i & 1) - 0.5) * x, (((i >> 1) & 1) - 0.5) * y, (((i >> 2) & 1) - 0.5) * z).applyMatrix4(it.mesh.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
        if (p.z > -cam.near) [x0, x1, y0, y1] = [0, 1, 0, 1]; // up against the camera: anywhere
        else {
          p.applyMatrix4(cam.projectionMatrix);
          const sx = (p.x + 1) / 2;
          const sy = (p.y + 1) / 2;
          x0 = Math.min(x0, sx);
          x1 = Math.max(x1, sx);
          y0 = Math.min(y0, sy);
          y1 = Math.max(y1, sy);
        }
      }
      const c1 = Math.min(COLS - 1, Math.floor((x1 + px) * COLS));
      const r1 = Math.min(ROWS - 1, Math.floor((y1 + py) * ROWS));
      for (let r = Math.max(0, Math.floor((y0 - py) * ROWS)); r <= r1; r++) for (let c = Math.max(0, Math.floor((x0 - px) * COLS)); c <= c1; c++) inTile[r * COLS + c] = 1;
    }
    const index = this.g.tiles.index!;
    let n = 0;
    for (let t = 0; t < inTile.length; t++) {
      if (!inTile[t]) continue;
      const a = Math.floor(t / COLS) * (COLS + 1) + (t % COLS);
      const b = a + COLS + 1;
      for (const v of [a, a + 1, b + 1, a, b + 1, b]) index.setX(n++, v);
    }
    index.needsUpdate = true;
    this.g.tiles.setDrawRange(0, n);
  }

  // ---------------------------------------------------------------- where things are

  /** Which part is under a point of the canvas (CSS px), or null. */
  pick(x: number, y: number): Slot | null {
    this.ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam);
    const hit = this.ray.intersectObjects([...this.items.values()].map((i) => i.mesh), false)[0];
    return (hit?.object.userData.slot as Slot | undefined) ?? null;
  }

  private readonly _p = new THREE.Vector3();
  /** Where a part's label should point (CSS px): the middle of its main piece. `piece` names one exactly. */
  anchor(slot: string, out: { x: number; y: number }, piece?: string): boolean {
    for (const it of this.items.values()) {
      if (piece ? it.piece.id !== piece : it.piece.slot !== slot || !it.piece.main) continue;
      this._p.copy(it.mesh.position).project(this.cam);
      out.x = ((this._p.x + 1) / 2) * this.w;
      out.y = ((1 - this._p.y) / 2) * this.h;
      return true;
    }
    return false;
  }

  /** Draw again on the next tick (the canvas was moved in the page). */
  touch(): void {
    this.dirty = true;
  }

  dispose(): void {
    for (const it of [...this.items.values(), ...this.leaving]) this.drop(it);
    this.items.clear();
    this.leaving = [];
    this.rt?.depthTexture?.dispose();
    this.rt?.dispose();
    this.rt = null;
    this.mat.geometry.dispose();
    this.matMat.dispose();
    this.shadow.dispose();
    this.rodGeom.dispose();
    this.coneGeom.dispose();
    this.canvas.remove();
  }
}
