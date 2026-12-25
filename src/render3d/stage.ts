// The live 3D world: a three.js scene drawn every frame through an orthographic camera looking
// straight down (true top down, no perspective), matched to the Phaser camera. Each layer (props,
// people, walls) is drawn, inked on the GPU (materials.ts) and handed to Phaser as one image at its
// own depth, so Phaser's fog, light and blood still stack between them as before. The game's 2D
// bodies and hit zones are untouched: they are the invisible layer this one is drawn under.
// On a split screen the one world is drawn once for each view's camera, into that view's images.
// Rendering only.
import Phaser from 'phaser';
import * as THREE from 'three';
import { GunPen } from '../art3d/gun/pen';
import { CONFIG } from '../config';
import { inkMaterial, setGrey, setSampling } from './materials';
import { hideFromCameras, SOFTWARE_GL } from '../ui/resolution';

/** Screen px drawn past each edge of the view: the Phaser camera moves a little after we draw. */
const PAD = 32;
/** The camera's height and depth range (game px). Nothing in the world stands near 300 px tall. */
const CAM_Z = 300;
const NEAR = 1;
const FAR = 700;

/** Thin things in a view at most (Stage3D.thin): the rest have their outline inside, like other things. */
const MAX_THIN = 96;

interface Shared {
  r: THREE.WebGLRenderer;
  ink: THREE.ShaderMaterial;
  quad: THREE.Scene;
  quadCam: THREE.Camera;
  /** The ink of thin things: the same settings, on a rectangle over each of them. */
  thin: THREE.Scene;
  rects: THREE.BufferGeometry;
}
let shared: Shared | null = null;
let failed = false;

/** The page's one three.js renderer, made on first use; null where WebGL2 is missing. */
export function sharedRenderer(): Shared | null {
  if (shared || failed) return shared;
  try {
    THREE.ColorManagement.enabled = false;
    GunPen.coarse = SOFTWARE_GL;
    const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: true });
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    const ink = inkMaterial();
    const quad = new THREE.Scene();
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink);
    tri.frustumCulled = false;
    quad.add(tri);
    const thinInk = inkMaterial(true);
    thinInk.uniforms = ink.uniforms;
    const rects = new THREE.BufferGeometry();
    rects.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_THIN * 18), 3).setUsage(THREE.DynamicDrawUsage));
    const thin = new THREE.Scene();
    const boxes = new THREE.Mesh(rects, thinInk);
    boxes.frustumCulled = false;
    thin.add(boxes);
    shared = { r, ink, quad, quadCam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), thin, rects };
  } catch (e) {
    console.warn('3D view unavailable, falling back to flat shapes', e);
    failed = true;
  }
  return shared;
}

/** True if the live 3D view can run here (WebGL2). */
export function stageAvailable(): boolean {
  return sharedRenderer() !== null;
}

export interface StageLayer {
  /** Phaser depth of the layer's picture. */
  depth: number;
  /** Only draw it where this mask lets through (the parts of the map you can see). */
  mask?: Phaser.Display.Masks.GeometryMask;
}

/**
 * A turned camera instead of the game's straight-down one (the model viewer, ModelScene): it circles a
 * point and looks at it from the side, from above or anywhere between. Still orthographic, so the ink
 * works as in the game.
 */
export interface Orbit {
  /** The point looked at, game axes (x, y, z up), game px. */
  target: { x: number; y: number; z: number };
  /** Which side it looks from, game radians: 0 from +x (east), π/2 from +y (south, the game's view). */
  turn: number;
  /** How high it looks from, radians: π/2 straight down (the game's view), 0 level with the ground. */
  tilt: number;
  /** View px per game px (the game draws at 1). */
  zoom: number;
  /** Where on the screen the target is drawn, view px. */
  at: { x: number; y: number };
  /** Outlines grow with the zoom (true), or stay as thick on screen as in the game (false). */
  lineToScale: boolean;
}

/** How far the turned camera stands from its target, game px (it sees this far either side). */
const ORBIT_D = 900;

/** Drawn at all: neither it nor anything it is in is hidden. */
function shownInScene(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}

let serial = 0;

/** One camera's picture of the world: a texture over the shared canvas and an image per layer. */
interface View {
  cam: Phaser.Cameras.Scene2D.Camera;
  key: string;
  texture: Phaser.Textures.Texture;
  images: Phaser.GameObjects.Image[];
}

export class Stage3D {
  /** Everything in the 3D world. Add objects with add(), which puts them on a layer. */
  readonly world = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);
  private readonly views: View[];
  private readonly rt: THREE.WebGLRenderTarget;
  private readonly w: number;
  private readonly h: number;
  private readonly ss: number;
  private readonly owned: { dispose(): void }[] = [];
  private dead = false;

  /**
   * The id of the Phaser camera being drawn for right now. A model that follows a Phaser object
   * hides while that object is kept out of this camera (its cameraFilter), as on a split screen.
   */
  viewBit = 0;

  /**
   * @param cams the Phaser cameras to draw the world for, all the same size: the main camera, or
   *   each view of a split screen. Each gets its own image per layer, drawn by that camera only.
   */
  constructor(
    readonly scene: Phaser.Scene,
    readonly layers: readonly StageLayer[],
    cams: readonly Phaser.Cameras.Scene2D.Camera[] = [scene.cameras.main],
  ) {
    const s = sharedRenderer();
    if (!s) throw new Error('no WebGL2 for the 3D view');
    this.w = Math.ceil(cams[0].width) + PAD * 2;
    this.h = Math.ceil(cams[0].height) + PAD * 2;
    const canvas = s.r.domElement;
    if (canvas.width !== this.w || canvas.height !== this.h * layers.length) s.r.setSize(this.w, this.h * layers.length, false);
    const all = cams.reduce((m, c) => m | c.id, 0);
    this.views = cams.map((cam) => {
      if (Math.ceil(cam.width) + PAD * 2 !== this.w || Math.ceil(cam.height) + PAD * 2 !== this.h) throw new Error('3D view cameras differ in size');
      const key = `stage3d-${serial++}`;
      // A plain texture over the canvas (addCanvas would want a 2D one): each draw uploads it again.
      // Every view's texture is over the same canvas: each takes its copy just after its own draw.
      const texture = scene.textures.create(key, canvas, canvas.width, canvas.height)!;
      layers.forEach((_, i) => texture.add(i, 0, 0, i * this.h, this.w, this.h));
      const images = layers.map((l, i) => {
        const img = scene.add.image(0, 0, key, i).setOrigin(0).setDepth(l.depth);
        if (l.mask) img.setMask(l.mask);
        // Only its own camera draws a view's picture.
        if (cams.length > 1) hideFromCameras(img, all & ~cam.id);
        return img;
      });
      return { cam, key, texture, images };
    });
    // Samples per screen pixel: fewer on a very big screen, so a layer stays within the budget.
    const T = CONFIG.look.toon;
    let ss = Math.max(1, Math.min(4, Math.round(SOFTWARE_GL ? T.softwareSS : T.liveSS)));
    while (ss > 1 && this.w * this.h * ss * ss > T.liveSamples) ss--;
    this.ss = ss;
    const depth = new THREE.DepthTexture(this.w * this.ss, this.h * this.ss);
    this.rt = new THREE.WebGLRenderTarget(this.w * this.ss, this.h * this.ss, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      depthTexture: depth,
    });
    this.cam.position.set(0, 0, CAM_Z);
    this.cam.lookAt(0, 0, 0);
    // Draw each view once its camera has moved for this frame: when it follows something that is in
    // its follow update (just before that camera draws), otherwise as the scene starts to draw.
    const unhooks = this.views.map((v) => {
      const following = () => !!(v.cam as unknown as { _follow: unknown })._follow;
      let pending = false;
      const pre = () => {
        if (pending || !following()) this.render(v); // no follow update came last frame (a pan): draw now
        pending = following();
      };
      const follow = () => {
        if (!pending) return;
        pending = false;
        this.render(v);
      };
      scene.events.on(Phaser.Scenes.Events.PRE_RENDER, pre);
      v.cam.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, follow);
      return () => {
        scene.events.off(Phaser.Scenes.Events.PRE_RENDER, pre);
        v.cam.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, follow);
      };
    });
    this.unhook = () => unhooks.forEach((u) => u());
    this.glowDepth = Math.max(...layers.map((l) => l.depth)) + 0.01;
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    scene.events.once(Phaser.Scenes.Events.DESTROY, () => this.destroy());
  }

  private unhook: () => void = () => {};

  /** Put an object (and everything in it) into the world on layer `layer` (an index into layers). */
  add(obj: THREE.Object3D, layer: number): THREE.Object3D {
    Stage3D.setLayer(obj, layer);
    this.world.add(obj);
    return obj;
  }

  /** Move an object to another layer (a body that falls goes under the people). */
  static setLayer(obj: THREE.Object3D, layer: number): void {
    obj.traverse((o) => o.layers.set(layer + 1));
  }

  /**
   * The thin things in the world (guns, blades: meshes with a `thin` toonMaterial). The ink that puts
   * their outline round the outside is drawn only on a rectangle about each, so they must all be in
   * here. Take one out again when it is gone.
   */
  readonly thin = new Set<THREE.Mesh>();

  /** Called just before each draw (things that follow Phaser objects take their place then). */
  readonly beforeRender = new Set<() => void>();
  /** Called just after each draw, when toScene() knows where things were drawn (the eyes' glow). */
  readonly afterRender = new Set<() => void>();

  /**
   * The Phaser depth for light drawn over the 3D view (the players' eyes, render3d/eyes.ts): just
   * over the top layer unless the scene says otherwise (a mission puts it over the room lighting).
   */
  glowDepth: number;

  /** Where this frame's picture was put in the Phaser world: its top left and size. */
  private readonly drawn = { x: 0, y: 0, w: 1, h: 1 };
  private readonly _p = new THREE.Vector3();

  /** Phaser world px to a game px of the 3D world as drawn (more than 1 in the model viewer, zoomed in). */
  get unit(): number {
    return this.orbit ? this.orbit.zoom : 1;
  }

  /** Where a point of the 3D world (three's axes) was drawn this frame, in Phaser world px. */
  toScene(p: THREE.Vector3, out: { x: number; y: number }): { x: number; y: number } {
    const v = this._p.copy(p).project(this.cam);
    const d = this.drawn;
    out.x = d.x + ((v.x + 1) / 2) * d.w;
    out.y = d.y + ((1 - v.y) / 2) * d.h;
    return out;
  }

  /** Draw in grey, as a level is: only glowing and accent tones and blood keep their colour (materials.ts). */
  grey = false;

  /** Set to look through a turned camera (the model viewer); null is the game's view, straight down. */
  orbit: Orbit | null = null;
  private turned = false;

  /** Point the camera for this frame. Returns screen px per game px for the outline width. */
  private aim(x0: number, y0: number, ww: number, wh: number, zoom: number): number {
    const cam = this.cam;
    const o = this.orbit;
    if (!o) {
      if (this.turned) {
        // Back to straight down.
        this.turned = false;
        cam.near = NEAR;
        cam.far = FAR;
        cam.up.set(0, 1, 0);
        cam.position.set(0, 0, CAM_Z);
        cam.lookAt(0, 0, 0);
      }
      cam.left = x0;
      cam.right = x0 + ww;
      cam.top = -y0;
      cam.bottom = -(y0 + wh);
      cam.updateProjectionMatrix();
      return zoom;
    }
    this.turned = true;
    // Camera-plane px: the target at o.at on screen, o.zoom view px to a game px.
    const k = 1 / o.zoom;
    cam.left = (x0 - o.at.x) * k;
    cam.right = (x0 + ww - o.at.x) * k;
    cam.top = (o.at.y - y0) * k;
    cam.bottom = (o.at.y - y0 - wh) * k;
    cam.near = 1;
    cam.far = ORBIT_D * 2;
    // Three's axes (y up the screen is game -y). h: the level direction toward the camera.
    const c = Math.cos(o.tilt);
    const s = Math.sin(o.tilt);
    const hx = Math.cos(o.turn);
    const hy = -Math.sin(o.turn);
    const tx = o.target.x;
    const ty = -o.target.y;
    const tz = o.target.z;
    cam.position.set(tx + ORBIT_D * c * hx, ty + ORBIT_D * c * hy, tz + ORBIT_D * s);
    // Up on screen: straight up when level, away from the camera's side when looking down.
    cam.up.set(-s * hx, -s * hy, c);
    cam.lookAt(tx, ty, tz);
    cam.updateProjectionMatrix();
    return zoom * (o.lineToScale ? o.zoom : 1);
  }

  /** Dispose of this along with the stage (geometry and materials made for this scene only). */
  own<T extends { dispose(): void }>(thing: T): T {
    this.owned.push(thing);
    return thing;
  }

  /** Draw the world as a view's Phaser camera sees it now, and hand each layer to that view's images. */
  private render(v: View = this.views[0]): void {
    const s = shared;
    if (this.dead || !s) return;
    this.viewBit = v.cam.id;
    for (const f of this.beforeRender) f();
    const r = s.r;
    const view = v.cam;
    const zoom = view.zoom;
    const wv = view.worldView;
    // The view's top left is a whole screen pixel, so the picture lands on screen pixel for pixel
    // (no resampling), and the world inside it is drawn where it is, to a fraction of a pixel.
    const x0 = wv.x - PAD / zoom;
    const y0 = wv.y - PAD / zoom;
    const ww = this.w / zoom;
    const wh = this.h / zoom;
    const cam = this.cam;
    const scale = this.aim(x0, y0, ww, wh, zoom);
    setGrey(this.grey);
    setSampling(zoom * this.unit * this.ss);

    const n = this.layers.length;
    r.setRenderTarget(null);
    r.setScissorTest(false);
    r.setViewport(0, 0, this.w, this.h * n);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    const ink = s.ink.uniforms;
    ink.tColor.value = this.rt.texture;
    ink.tDepth.value = this.rt.depthTexture;
    ink.uSS.value = this.ss;
    ink.uStep.value = CONFIG.look.toon.step / (cam.far - cam.near);
    ink.uLine.value = Math.max(CONFIG.look.toon.lineMin, CONFIG.look.toon.line * scale) * this.ss;
    for (let i = 0; i < n; i++) {
      r.setRenderTarget(this.rt);
      r.clear(true, true, false);
      cam.layers.set(i + 1);
      r.render(this.world, cam);
      // Ink into this layer's strip of the canvas (GL counts rows from the bottom).
      r.setRenderTarget(null);
      const y = (n - 1 - i) * this.h;
      r.setViewport(0, y, this.w, this.h);
      r.setScissor(0, y, this.w, this.h);
      r.setScissorTest(true);
      ink.uOrigin.value.set(0, y);
      r.render(s.quad, s.quadCam);
      if (this.thinRects(i, s.rects, ink.uLine.value / this.ss + 2)) r.render(s.thin, s.quadCam);
      r.setScissorTest(false);
      v.images[i].setPosition(x0, y0).setDisplaySize(ww, wh);
    }
    v.texture.source[0].update();
    Object.assign(this.drawn, { x: x0, y: y0, w: ww, h: wh });
    for (const f of this.afterRender) f();
  }

  /** Rectangles over the thin things drawn on layer `i`, `pad` screen px wider all round. False if there are none. */
  private thinRects(i: number, rects: THREE.BufferGeometry, pad: number): boolean {
    let n = 0;
    const pos = rects.attributes.position as THREE.BufferAttribute;
    const px = (pad * 2) / this.w;
    const py = (pad * 2) / this.h;
    const p = this._p;
    for (const m of this.thin) {
      if (!m.layers.isEnabled(i + 1) || !shownInScene(m)) continue;
      const box = m.geometry.boundingBox;
      if (!box) continue;
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let k = 0; k < 8; k++) {
        p.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).applyMatrix4(m.matrixWorld).project(this.cam);
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
      if (x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) continue;
      [x0, y0, x1, y1] = [x0 - px, y0 - py, x1 + px, y1 + py];
      pos.array.set([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0], n * 18);
      if (++n === MAX_THIN) break;
    }
    if (!n) return false;
    pos.needsUpdate = true;
    rects.setDrawRange(0, n * 6);
    return true;
  }

  destroy(): void {
    if (this.dead) return;
    this.dead = true;
    this.unhook();
    this.thin.clear();
    this.beforeRender.clear();
    this.afterRender.clear();
    for (const t of this.owned) t.dispose();
    this.owned.length = 0;
    this.rt.depthTexture?.dispose();
    this.rt.dispose();
    this.world.clear();
    for (const v of this.views) if (this.scene.textures.exists(v.key)) this.scene.textures.remove(v.key);
  }
}
