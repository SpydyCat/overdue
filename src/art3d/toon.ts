// The cel-shaded art pipeline: models built from simple 3D shapes (three.js), lit from above in three
// flat tones of their colour (muted, tone.ts), seen from straight above through an orthographic camera (true top down: the
// top of a head, the top of a desk), then inked (ink.ts) and shrunk to game pixels. Done once when
// the game starts; the sheets it makes are ordinary Phaser textures. Rendering only.
//
// Model space is the game's: x right, y down the screen, z up out of the floor, 1 unit = 1 game px.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';
import { ink } from './ink';
import { greyOf, keepsColor, type Tone } from './tone';

export { tint, HUE, type Tone } from './tone';

// Colours go through as given (0.5 grey renders as 128).
THREE.ColorManagement.enabled = false;

/** Where the light comes from: straight above (things that turn, like people), or above and to the top left. */
export type Light = 'top' | 'tilt';

type P3 = readonly [number, number, number];
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, -y, z);
/** Segments for a round shape at the current detail (never fewer than 6). */
const seg = (n: number) => Math.max(6, Math.round(n * Model.detail));

/**
 * Narrow (or widen) a box geometry h tall, centred on its origin, toward its top: x and y scaled
 * from 1 at the bottom to top[0] and top[1] at the top, the top slid `lean` along x. Normals are
 * carried through the same stretch (its inverse transpose), so the toon light still bands right.
 */
function taper(g: THREE.BufferGeometry, h: number, top: readonly [number, number], lean: number): void {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute | undefined;
  const bx = (top[0] - 1) / h;
  const by = (top[1] - 1) / h;
  const kx = lean / h;
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = z + h / 2;
    const sx = 1 + bx * t;
    const sy = 1 + by * t;
    pos.setXYZ(i, x * sx + kx * t, y * sy, z);
    if (nor) {
      n.fromBufferAttribute(nor, i);
      const nx = n.x / sx;
      const ny = n.y / sy;
      n.set(nx, ny, n.z - (x * bx + kx) * nx - y * by * ny).normalize();
      nor.setXYZ(i, n.x, n.y, n.z);
    }
  }
  pos.needsUpdate = true;
  if (nor) nor.needsUpdate = true;
}

/**
 * A rod `len` long along y, centred on its origin, radius r1 at the bottom and r2 at the top, with
 * round ends: a ball swept from one end to the other (a forearm thick at the elbow, thin at the wrist).
 */
function taperedRod(r1: number, r2: number, len: number): THREE.BufferGeometry {
  // The straight side touches both end balls where it leans in by a, sin(a) = (r1 - r2) / len.
  const a = Math.asin(Math.max(-0.95, Math.min(0.95, (r1 - r2) / len)));
  const n = Math.max(3, seg(5));
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const p = -Math.PI / 2 + ((a + Math.PI / 2) * i) / n;
    pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(p)), r1 * Math.sin(p) - len / 2));
  }
  for (let i = 0; i <= n; i++) {
    const p = a + ((Math.PI / 2 - a) * i) / n;
    pts.push(new THREE.Vector2(Math.max(1e-4, r2 * Math.cos(p)), len / 2 + r2 * Math.sin(p)));
  }
  return new THREE.LatheGeometry(pts, seg(12));
}

/**
 * One model being built. Meshes join the current part until part() starts a new one: the ink pass
 * draws a seam where two parts meet at the same height, and a line wherever one stands above another.
 */
export class Model {
  /**
   * How finely round shapes are cut: 1 for the art sheets; less for what is drawn every frame,
   * where a few thousand props have to stay cheap.
   */
  static detail = 1;
  readonly group = new THREE.Group();
  private partId = 1;

  /** Later meshes belong to a new part. */
  part(): this {
    this.partId++;
    return this;
  }

  add(geom: THREE.BufferGeometry, tone: Tone, at: P3, opts: { rot?: number; quat?: THREE.Quaternion; scale?: P3 } = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(geom);
    mesh.position.copy(v3(at[0], at[1], at[2]));
    if (opts.quat) mesh.quaternion.copy(opts.quat);
    else if (opts.rot) mesh.rotation.z = -opts.rot;
    if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    mesh.userData = { tone, part: this.partId };
    this.group.add(mesh);
    return mesh;
  }

  /**
   * A box: centre (x, y), from z0 up h; w across x, d across y; `r` rounds its edges, `rot` turns it.
   * `top` makes it narrower (or wider) at the top: its top face is top[0] of w by top[1] of d (a
   * chest broad at the shoulders and narrow at the waist), and `lean` slides the top face along x.
   */
  box(x: number, y: number, z0: number, w: number, d: number, h: number, tone: Tone, o: { r?: number; rot?: number; top?: readonly [number, number]; lean?: number } = {}): THREE.Mesh {
    const r = Math.min(o.r ?? 0, w / 2 - 0.01, d / 2 - 0.01, h / 2 - 0.01);
    const geom = r > 0 ? new RoundedBoxGeometry(w, d, h, Model.detail < 1 ? 1 : 2, r) : new THREE.BoxGeometry(w, d, h);
    if (o.top || o.lean) taper(geom, h, o.top ?? [1, 1], o.lean ?? 0);
    return this.add(geom, tone, [x, y, z0 + h / 2], { rot: o.rot });
  }

  /** An ellipsoid centred at (x, y, z). */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, tone: Tone, rot = 0): THREE.Mesh {
    return this.add(new THREE.SphereGeometry(1, seg(20), seg(14)), tone, [x, y, z], { scale: [rx, ry, rz], rot });
  }

  /** A faceted lump (a rock): an icosahedron squashed to rx, ry, rz, centred at (x, y, z). */
  gem(x: number, y: number, z: number, rx: number, ry: number, rz: number, tone: Tone, rot = 0): THREE.Mesh {
    return this.add(new THREE.IcosahedronGeometry(1, 0), tone, [x, y, z], { scale: [rx, ry, rz], rot });
  }

  /** An upright cylinder (or cone, with r2 the top radius), from z0 up h. */
  cyl(x: number, y: number, z0: number, r: number, h: number, tone: Tone, o: { r2?: number; seg?: number; sx?: number; sy?: number } = {}): THREE.Mesh {
    const geom = new THREE.CylinderGeometry(o.r2 ?? r, r, h, seg(o.seg ?? 20)).rotateX(Math.PI / 2);
    return this.add(geom, tone, [x, y, z0 + h / 2], { scale: [o.sx ?? 1, o.sy ?? 1, 1] });
  }

  /** A rounded rod from a to b (an arm, a leg, a barrel), radius r at a and r2 (default r) at b. */
  limb(a: P3, b: P3, r: number, tone: Tone, r2 = r): THREE.Mesh {
    const pa = v3(a[0], a[1], a[2]);
    const pb = v3(b[0], b[1], b[2]);
    const dir = pb.clone().sub(pa);
    const len = Math.max(0.01, dir.length());
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const mid = pa.add(pb).multiplyScalar(0.5);
    const geom = Math.abs(r2 - r) < 1e-3 ? new THREE.CapsuleGeometry(r, len, Math.max(2, seg(4)), seg(12)) : taperedRod(r, r2, len);
    return this.add(geom, tone, [mid.x, -mid.y, mid.z], { quat });
  }

  /** A flat rectangle lying at height z (paint, paper, a rug). */
  slab(x: number, y: number, z: number, w: number, d: number, tone: Tone, rot = 0): THREE.Mesh {
    return this.add(new THREE.PlaneGeometry(w, d), tone, [x, y, z], { rot });
  }

  /** A flat disc lying at height z. */
  disc(x: number, y: number, z: number, r: number, tone: Tone, n = 24): THREE.Mesh {
    return this.add(new THREE.CircleGeometry(r, seg(n)), tone, [x, y, z]);
  }

  /** A prism: the outline `pts` (game x, y) raised from z0 up h. */
  prism(pts: readonly (readonly [number, number])[], z0: number, h: number, tone: Tone): THREE.Mesh {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), tone, [0, 0, z0]);
  }
}

/** One picture in a sheet: what to build, and the light it is drawn under. */
export interface Cell {
  build: (m: Model) => void;
  light?: Light;
}

const VERT = `
varying vec3 vN;
varying float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vZ = w.z;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const TOON_FRAG = `
uniform vec3 uColor;
uniform vec3 uLight;
uniform vec2 uBands;
uniform vec3 uTones;
uniform float uFlat;
varying vec3 vN;
void main() {
  float d = dot(normalize(vN), uLight);
  float t = d > uBands.x ? uTones.x : d > uBands.y ? uTones.y : uTones.z;
  gl_FragColor = vec4(uColor * mix(t, 1.0, uFlat), 1.0);
}`;

const DATA_FRAG = `
uniform float uId;
uniform float uZRange;
varying float vZ;
void main() {
  gl_FragColor = vec4(clamp(vZ / uZRange, 0.0, 1.0), mod(uId, 256.0) / 255.0, floor(uId / 256.0) / 255.0, 1.0);
}`;

const LIGHTS: Record<Light, THREE.Vector3> = {
  top: new THREE.Vector3(0, 0, 1),
  tilt: v3(-0.3, -0.3, 0.9).normalize(), // flat tops still take the bright tone
};

/** The renderer: makes sheets of cells. Dispose of it once the sheets are made. */
export class ToonRenderer {
  private readonly r: THREE.WebGLRenderer;
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1000);
  private readonly toon = new Map<string, THREE.ShaderMaterial>();
  private readonly data = new Map<number, THREE.ShaderMaterial>();

  constructor() {
    this.r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: true });
    this.r.setPixelRatio(1);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.r.autoClear = false;
    this.cam.position.set(0, 0, 500);
    this.cam.lookAt(0, 0, 0);
  }

  /**
   * Render `cells` (each cellW x cellH game px, the model's (0, 0) in the middle) into one canvas,
   * `cols` cells across, row after row, `res` canvas pixels per game px.
   */
  sheet(cells: Cell[], gameW: number, gameH: number, cols: number, res = 1): HTMLCanvasElement {
    const T = CONFIG.look.toon;
    // Cells in canvas pixels; about T.ss samples per game px each way, at least one per pixel.
    const cellW = Math.round(gameW * res);
    const cellH = Math.round(gameH * res);
    const ss = Math.max(1, Math.round(T.ss / res));
    const rows = Math.ceil(cells.length / cols);
    const out = document.createElement('canvas');
    out.width = cols * cellW;
    out.height = rows * cellH;
    const ctx = out.getContext('2d')!;
    const max = Math.min(this.r.capabilities.maxTextureSize, 4096);
    const bc = Math.max(1, Math.floor(max / (cellW * ss)));
    const br = Math.max(1, Math.floor(max / (cellH * ss)));
    this.cam.left = -gameW / 2;
    this.cam.right = gameW / 2;
    this.cam.top = gameH / 2;
    this.cam.bottom = -gameH / 2;
    this.cam.updateProjectionMatrix();
    for (let start = 0; start < cells.length; start += bc * br) {
      const batch = cells.slice(start, start + bc * br);
      const ncols = Math.min(bc, batch.length);
      const nrows = Math.ceil(batch.length / ncols);
      const W = ncols * cellW * ss;
      const H = nrows * cellH * ss;
      const rtColor = new THREE.WebGLRenderTarget(W, H);
      const rtData = new THREE.WebGLRenderTarget(W, H);
      for (const rt of [rtColor, rtData]) {
        rt.scissorTest = false;
        this.r.setRenderTarget(rt);
        this.r.setClearColor(0x000000, 0);
        this.r.clear();
        rt.scissorTest = true;
      }
      batch.forEach((cell, k) => {
        const m = new Model();
        cell.build(m);
        const scene = new THREE.Scene();
        scene.add(m.group);
        const x = (k % ncols) * cellW * ss;
        const y = H - (Math.floor(k / ncols) + 1) * cellH * ss; // GL counts rows from the bottom
        const meshes: THREE.Mesh[] = [];
        m.group.traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
        for (const [rt, pick] of [
          [rtColor, (mesh: THREE.Mesh) => this.toonFor(mesh.userData.tone as Tone, cell.light ?? 'top')],
          [rtData, (mesh: THREE.Mesh) => this.dataFor(mesh.userData.part as number)],
        ] as const) {
          for (const mesh of meshes) mesh.material = pick(mesh);
          rt.viewport.set(x, y, cellW * ss, cellH * ss);
          rt.scissor.set(x, y, cellW * ss, cellH * ss);
          this.r.setRenderTarget(rt);
          this.r.render(scene, this.cam);
        }
        for (const mesh of meshes) mesh.geometry.dispose();
      });
      const color = new Uint8Array(W * H * 4);
      const data = new Uint8Array(W * H * 4);
      this.r.readRenderTargetPixels(rtColor, 0, 0, W, H, color);
      this.r.readRenderTargetPixels(rtData, 0, 0, W, H, data);
      rtColor.dispose();
      rtData.dispose();
      const px = ink({ w: W, h: H, ss, cellW, cellH, color, data }, { ink: T.ink, seam: T.seam, step: (T.step / T.zRange) * 255, line: T.line * res * ss });
      const img = new ImageData(px, W / ss, H / ss);
      batch.forEach((_, k) => {
        const i = start + k;
        const sx = (k % ncols) * cellW;
        const sy = Math.floor(k / ncols) * cellH;
        ctx.putImageData(img, (i % cols) * cellW - sx, Math.floor(i / cols) * cellH - sy, sx, sy, cellW, cellH);
      });
    }
    this.r.setRenderTarget(null);
    return out;
  }

  dispose(): void {
    for (const m of [...this.toon.values(), ...this.data.values()]) m.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
  }

  private toonFor(tone: Tone, light: Light): THREE.ShaderMaterial {
    const key = `${typeof tone === 'number' ? tone : `${tone.color}:${tone.glow ? 1 : 0}:${tone.accent ? 1 : 0}`}/${light}`;
    let m = this.toon.get(key);
    if (!m) {
      const T = CONFIG.look.toon;
      // The sheets are level art: in grey (CONFIG.look.levelGrey) but for the accents, as in the live view.
      const grey = CONFIG.look.levelGrey && !keepsColor(tone);
      const c = typeof tone === 'number' ? new THREE.Color(tone, tone, tone) : new THREE.Color(grey ? greyOf(tone.color) : tone.color);
      m = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: TOON_FRAG,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: c },
          uLight: { value: LIGHTS[light] },
          uBands: { value: new THREE.Vector2(T.bands[0], T.bands[1]) },
          uTones: { value: new THREE.Vector3(T.tones[0], T.tones[1], T.tones[2]) },
          uFlat: { value: typeof tone !== 'number' && tone.glow ? 1 : 0 },
        },
      });
      this.toon.set(key, m);
    }
    return m;
  }

  private dataFor(part: number): THREE.ShaderMaterial {
    let m = this.data.get(part);
    if (!m) {
      m = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: DATA_FRAG,
        side: THREE.DoubleSide,
        uniforms: { uId: { value: part }, uZRange: { value: CONFIG.look.toon.zRange } },
      });
      this.data.set(part, m);
    }
    return m;
  }
}
