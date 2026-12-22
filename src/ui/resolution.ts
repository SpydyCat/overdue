// The game draws at the screen's own resolution. The world and every screen are still laid out in
// view px (CONFIG.view, 960 x 540); the canvas is RES times that, every camera zooms by RES, and
// text, the art sheets and the live 3D view are made at RES, so nothing is drawn small and blown up
// into blocks. Rendering only.
import Phaser from 'phaser';
import { CONFIG } from '../config';

/**
 * Screen pixels per view px: enough for the whole screen (the window can be made full screen), in
 * halves, at most CONFIG.view.maxScale. `?res=1.5` in the address overrides it.
 */
function pickRes(): number {
  if (typeof window === 'undefined') return 1; // tests
  const asked = Number(new URLSearchParams(window.location.search).get('res'));
  if (asked > 0) return Math.min(4, Math.max(0.5, Math.round(asked * 2) / 2));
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
 * A second camera for the HUD: everything at `fromDepth` or above is drawn by it (fixed to the
 * screen, laid out in view px) and nothing else, while the main camera follows and zooms the world.
 * (A zoomed camera that scrolls cannot also hold things fixed to the screen in view px.)
 */
export function hudCamera(scene: Phaser.Scene, fromDepth: number): Phaser.Cameras.Scene2D.Camera {
  const main = scene.cameras.main;
  const hud = fitScreen(scene.cameras.add(0, 0, main.width, main.height));
  const split = () => {
    for (const o of scene.children.list) o.cameraFilter = (o as unknown as { depth: number }).depth >= fromDepth ? main.id : hud.id;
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
