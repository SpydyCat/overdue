// The live 3D world: a three.js scene drawn every frame through an orthographic camera looking
// straight down (true top down, no perspective), matched to the Phaser camera. Each layer (props,
// people, walls) is drawn, inked on the GPU (materials.ts) and handed to Phaser as one image at its
// own depth, so Phaser's fog, light and blood still stack between them as before. The game's 2D
// bodies and hit zones are untouched: they are the invisible layer this one is drawn under.
// Rendering only.
import Phaser from 'phaser';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { inkMaterial } from './materials';
import { SOFTWARE_GL } from '../ui/resolution';

/** Screen px drawn past each edge of the view: the Phaser camera moves a little after we draw. */
const PAD = 32;
/** The camera's height and depth range (game px). Nothing in the world stands near 300 px tall. */
const CAM_Z = 300;
const NEAR = 1;
const FAR = 700;

interface Shared {
  r: THREE.WebGLRenderer;
  ink: THREE.ShaderMaterial;
  quad: THREE.Scene;
  quadCam: THREE.Camera;
}
let shared: Shared | null = null;
let failed = false;

/** The page's one three.js renderer, made on first use; null where WebGL2 is missing. */
function sharedRenderer(): Shared | null {
  if (shared || failed) return shared;
  try {
    THREE.ColorManagement.enabled = false;
    const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: true });
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    const ink = inkMaterial();
    const quad = new THREE.Scene();
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink);
    tri.frustumCulled = false;
    quad.add(tri);
    shared = { r, ink, quad, quadCam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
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

let serial = 0;

export class Stage3D {
  /** Everything in the 3D world. Add objects with add(), which puts them on a layer. */
  readonly world = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);
  private readonly images: Phaser.GameObjects.Image[];
  private readonly texture: Phaser.Textures.Texture;
  private readonly key: string;
  private readonly rt: THREE.WebGLRenderTarget;
  private readonly w: number;
  private readonly h: number;
  private readonly ss: number;
  private readonly owned: { dispose(): void }[] = [];
  private dead = false;

  constructor(
    readonly scene: Phaser.Scene,
    readonly layers: readonly StageLayer[],
  ) {
    const s = sharedRenderer();
    if (!s) throw new Error('no WebGL2 for the 3D view');
    const view = scene.cameras.main;
    this.w = Math.ceil(view.width) + PAD * 2;
    this.h = Math.ceil(view.height) + PAD * 2;
    const canvas = s.r.domElement;
    if (canvas.width !== this.w || canvas.height !== this.h * layers.length) s.r.setSize(this.w, this.h * layers.length, false);
    this.key = `stage3d-${serial++}`;
    // A plain texture over the canvas (addCanvas would want a 2D one): update() uploads it again.
    this.texture = scene.textures.create(this.key, canvas, canvas.width, canvas.height)!;
    layers.forEach((_, i) => this.texture.add(i, 0, 0, i * this.h, this.w, this.h));
    this.images = layers.map((l, i) => {
      const img = scene.add.image(0, 0, this.key, i).setOrigin(0).setDepth(l.depth);
      if (l.mask) img.setMask(l.mask);
      return img;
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
    // Draw once the camera has moved for this frame: when it follows something that is in its
    // follow update (just before it draws), otherwise as the scene starts to draw.
    const following = () => !!(view as unknown as { _follow: unknown })._follow;
    let pending = false;
    const pre = () => {
      if (pending || !following()) this.render(); // no follow update came last frame (a pan): draw now
      pending = following();
    };
    const follow = () => {
      if (!pending) return;
      pending = false;
      this.render();
    };
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, pre);
    view.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, follow);
    this.unhook = () => {
      scene.events.off(Phaser.Scenes.Events.PRE_RENDER, pre);
      view.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, follow);
    };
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

  /** Called just before each draw (things that follow Phaser objects take their place then). */
  readonly beforeRender = new Set<() => void>();

  /** Dispose of this along with the stage (geometry and materials made for this scene only). */
  own<T extends { dispose(): void }>(thing: T): T {
    this.owned.push(thing);
    return thing;
  }

  /** Draw the world as the Phaser camera sees it now, and hand each layer to Phaser. */
  render(): void {
    const s = shared;
    if (this.dead || !s) return;
    for (const f of this.beforeRender) f();
    const r = s.r;
    const view = this.scene.cameras.main;
    const zoom = view.zoom;
    const wv = view.worldView;
    // The view's top left is a whole screen pixel, so the picture lands on screen pixel for pixel
    // (no resampling), and the world inside it is drawn where it is, to a fraction of a pixel.
    const x0 = wv.x - PAD / zoom;
    const y0 = wv.y - PAD / zoom;
    const ww = this.w / zoom;
    const wh = this.h / zoom;
    const cam = this.cam;
    cam.left = x0;
    cam.right = x0 + ww;
    cam.top = -y0;
    cam.bottom = -(y0 + wh);
    cam.updateProjectionMatrix();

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
    ink.uStep.value = CONFIG.look.toon.step / (FAR - NEAR);
    ink.uLine.value = Math.max(CONFIG.look.toon.lineMin, CONFIG.look.toon.line * zoom) * this.ss;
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
      r.setScissorTest(false);
      this.images[i].setPosition(x0, y0).setDisplaySize(ww, wh);
    }
    this.texture.source[0].update();
  }

  destroy(): void {
    if (this.dead) return;
    this.dead = true;
    this.unhook();
    this.beforeRender.clear();
    for (const t of this.owned) t.dispose();
    this.owned.length = 0;
    this.rt.depthTexture?.dispose();
    this.rt.dispose();
    this.world.clear();
    if (this.scene.textures.exists(this.key)) this.scene.textures.remove(this.key);
  }
}
