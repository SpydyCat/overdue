// Panels, buttons, cards and bars for the menus and the hub, from the UI pieces in public/ui.
// The pieces are light grey; each is drawn as a tinted nine-slice so it can be any size and sits in
// the game's dark palette. If a file is missing a plain stand-in is drawn instead, so the menus
// still work. Rendering only.
import Phaser from 'phaser';
import { UI_PIECES, type UiPiece } from '../data/art';

/** Queue the UI pieces (once; later scenes reuse them). */
export function preloadUi(scene: Phaser.Scene): void {
  for (const p of Object.values(UI_PIECES)) if (!scene.textures.exists(p.key)) scene.load.image(p.key, p.file);
}

/** A flat light-grey stand-in for a piece whose file did not load. */
function ensureTexture(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0xdcdde6, 1).fillRect(0, 0, 40, 40);
  g.lineStyle(2, 0x8a8d99, 1).strokeRect(1, 1, 38, 38);
  g.generateTexture(key, 40, 40);
  g.destroy();
}

/**
 * A piece stretched to w x h, centred on (x, y), tinted. Interactive like any game object
 * (setInteractive uses its full size).
 */
export function uiBox(scene: Phaser.Scene, piece: UiPiece, x: number, y: number, w: number, h: number, tint: number): Phaser.GameObjects.NineSlice {
  const p = UI_PIECES[piece];
  ensureTexture(scene, p.key);
  const frame = scene.textures.getFrame(p.key);
  // A slice can never be more than half the piece or half the box.
  const [l, r, t, b] = p.slice.map((v, i) => Math.min(v, Math.floor((i < 2 ? Math.min(w, frame.width) : Math.min(h, frame.height)) / 2) - 1));
  return scene.add.nineslice(x, y, p.key, undefined, w, h, l, r, t, b).setTint(tint);
}

/** A bar (track plus fill from `from` to `to`, fractions 0..1 of its width). Returns the parts. */
export function uiBar(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: { piece: UiPiece; from: number; to: number; tint: number }[],
  trackTint: number,
): Phaser.GameObjects.NineSlice[] {
  const out = [uiBox(scene, 'track', x + w / 2, y + h / 2, w, h, trackTint)];
  for (const f of fill) {
    const fw = Math.round((f.to - f.from) * w);
    if (fw < 4) continue;
    out.push(uiBox(scene, f.piece, x + f.from * w + fw / 2, y + h / 2, fw, h, f.tint));
  }
  return out;
}
