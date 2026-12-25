// The game draws at the screen's own resolution. The world and every screen are still laid out in
// view px (CONFIG.view, 960 x 540); the canvas is RES times that, every camera zooms by RES, and
// text, the art sheets and the live 3D view are made at RES, so nothing is drawn small and blown up
// into blocks. Rendering only.
import Phaser from 'phaser';
import { CONFIG } from '../config';

/**
 * True when the browser draws WebGL without the graphics card (hardware acceleration turned off, or
 * a blocked driver): the processor works out every pixel, many times slower. The game then draws at
 * CONFIG.view.softwareScale with no supersampling, and the menu says how to turn acceleration on.
 * `?gpu=soft` or `?gpu=hard` in the address overrides it.
 */
function softwareGl(): boolean {
  if (typeof document === 'undefined') return false; // tests
  const asked = new URLSearchParams(window.location.search).get('gpu');
  if (asked) return asked === 'soft';
  // The renderer's name, or null where a context cannot be made with these attributes.
  const probe = (attrs?: WebGLContextAttributes): string | null => {
    const gl = document.createElement('canvas').getContext('webgl2', attrs);
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  };
  try {
    const name = probe();
    if (name === null) return false; // no WebGL2 at all: the flat fallback, nothing to scale down
    // The browser refuses a context that must be fast when it can only make a slow one.
    return probe({ failIfMajorPerformanceCaveat: true }) === null || /swiftshader|basic render|llvmpipe|softpipe|software/i.test(name);
  } catch {
    return false;
  }
}

export const SOFTWARE_GL = softwareGl();

/**
 * Screen pixels per view px: enough for the whole screen (the window can be made full screen), in
 * halves, at most CONFIG.view.maxScale. `?res=1.5` in the address overrides it.
 */
function pickRes(): number {
  if (typeof window === 'undefined') return 1; // tests
  const asked = Number(new URLSearchParams(window.location.search).get('res'));
  if (asked > 0) return Math.min(4, Math.max(0.5, Math.round(asked * 2) / 2));
  if (SOFTWARE_GL) return CONFIG.view.softwareScale;
  const dpr = window.devicePixelRatio || 1;
  const fit = dpr * Math.min(window.screen.width / CONFIG.view.width, window.screen.height / CONFIG.view.height);
  // Round up to the next half, unless only just over one (a little too sharp beats blurred).
  return Math.min(CONFIG.view.maxScale, Math.max(1, Math.ceil(fit * 2 - 0.15) / 2));
}

export const RES = pickRes();

/** A camera that never scrolls (menus, the HUD): view px (0, 0) at the top left, RES times bigger. */
export function fitScreen(cam: Phaser.Cameras.Scene2D.Camera): Phaser.Cameras.Scene2D.Camera {
  return cam.setOrigin(0, 0).setZoom(RES).setScroll(0, 0);
}

/**
 * A screen that covers a scene has opened (the workbench). Without the graphics card, drawing the
 * scene behind it takes as long as the screen's own picture, so it is not drawn until the function
 * this gives back is called. The scene still runs.
 */
export function coverScene(scene: Phaser.Scene): () => void {
  if (!SOFTWARE_GL) return () => undefined;
  scene.scene.setVisible(false);
  return () => void scene.scene.setVisible(true);
}

/** World cameras (their id bits) that must not draw an object: a split screen hides from each view what its player cannot see. */
const hidden = new WeakMap<object, number>();

/**
 * Keep `obj` out of the world cameras in `bits` (camera ids OR'd together; 0 shows it in all of
 * them). Takes effect at once, and hudCamera keeps it each frame.
 */
export function hideFromCameras(obj: Phaser.GameObjects.GameObject, bits: number): void {
  const prev = hidden.get(obj) ?? 0;
  if (prev === bits) return;
  if (bits) hidden.set(obj, bits);
  else hidden.delete(obj);
  obj.cameraFilter = (obj.cameraFilter & ~prev) | bits;
}

/** The world cameras `obj` is kept out of (hideFromCameras). */
export function hiddenFromCameras(obj: object): number {
  return hidden.get(obj) ?? 0;
}

/**
 * A camera for the HUD over the whole screen: everything at `fromDepth` or above is drawn by it
 * (fixed to the screen, laid out in view px) and nothing else, while the main camera (and any
 * other world camera, as on a split screen) follows and zooms the world. (A zoomed camera that
 * scrolls cannot also hold things fixed to the screen in view px.) Add it after the world cameras.
 */
export function hudCamera(scene: Phaser.Scene, fromDepth: number): Phaser.Cameras.Scene2D.Camera {
  const hud = fitScreen(scene.cameras.add(0, 0, scene.scale.width, scene.scale.height));
  const split = () => {
    let world = 0;
    for (const c of scene.cameras.cameras) if (c !== hud) world |= c.id;
    for (const o of scene.children.list) o.cameraFilter = ((o as unknown as { depth: number }).depth >= fromDepth ? world : hud.id) | (hidden.get(o) ?? 0);
  };
  split();
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, split);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, split));
  return hud;
}

/** Text is drawn at RES unless a style asks for another resolution (call once, before any scene). */
export function sharpText(): void {
  const proto = Phaser.GameObjects.TextStyle.prototype as unknown as {
    setStyle: (style: Phaser.Types.GameObjects.Text.TextStyle | undefined, update?: boolean, defaults?: boolean) => unknown;
  };
  const setStyle = proto.setStyle;
  proto.setStyle = function (style, update, defaults) {
    // Only when a Text is made (defaults): later style changes keep the resolution it has.
    if (defaults && !style?.resolution) style = { ...style, resolution: RES };
    return setStyle.call(this, style, update, defaults);
  };
}
