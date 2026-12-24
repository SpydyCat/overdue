// Marks drawn straight onto a Graphics: the shadow at someone's feet, blood, scorch marks and muzzle
// flashes. Their ragged shapes come from where they are, not from the game's random numbers, so
// every player sees the same mark and nothing about a run changes. Rendering only.
import type Phaser from 'phaser';
import { hash } from './worldArt';

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };

/**
 * The soft shadow under someone standing, in their own frame (facing +x, so broad across the
 * shoulders): darkest at the feet, fading out in steps.
 */
export function footShadow(g: G): void {
  for (let i = 0; i < 6; i++) g.fillStyle(0x000000, 0.06).fillEllipse(0, 0, 25 - i * 2.4, 33 - i * 2.4, 24);
}

/** A rough round shape about `r` across, its edge wandering by `rough` of that; `n` points. */
function blob(x: number, y: number, r: number, rough: number, n: number): P[] {
  const id = [Math.round(x * 10), Math.round(y * 10)];
  const ph = [0, 1, 2].map((i) => hash('blob', i, ...id) * Math.PI * 2);
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + rough * (0.5 * Math.sin(2 * a + ph[0]) + 0.32 * Math.sin(3 * a + ph[1]) + 0.18 * Math.sin(5 * a + ph[2]));
    out.push({ x: x + Math.cos(a) * r * k, y: y + Math.sin(a) * r * k });
  }
  return out;
}

/** A pool of something spilt, `r` across. */
export function pool(g: G, x: number, y: number, r: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha).fillPoints(blob(x, y, r, 0.3, 26), true);
}

/** A drop that flew out from (cx, cy) and landed at (x, y): longer the further it went. */
export function drop(g: G, cx: number, cy: number, x: number, y: number, r: number, color: number, alpha: number): void {
  const d = Math.hypot(x - cx, y - cy);
  const a = Math.atan2(y - cy, x - cx);
  const long = 1 + Math.min(1.3, d / 8);
  const pts: P[] = [];
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    // Round at the far end, drawn out to a point behind.
    const u = Math.cos(t) * (Math.cos(t) < 0 ? long : 1);
    const v = Math.sin(t) * (Math.cos(t) < 0 ? 1 + Math.cos(t) * 0.55 : 1);
    pts.push({ x: x + (u * Math.cos(a) - v * Math.sin(a)) * r, y: y + (u * Math.sin(a) + v * Math.cos(a)) * r });
  }
  g.fillStyle(color, alpha).fillPoints(pts, true);
}

/** A burnt patch: soot thrown out in short ragged streaks, darkest in the middle. */
export function scorch(g: G, x: number, y: number, r: number, color: number, alpha: number): void {
  const id = [Math.round(x * 10), Math.round(y * 10)];
  for (const [layer, size, rough, a] of [[0, 1.08, 0.3, 0.34], [1, 0.82, 0.26, 0.4], [2, 0.52, 0.22, 0.5]]) {
    // A wandering edge, nicked here and there where the soot falls short.
    const pts = blob(x, y, r * size, 0.16, 30).map((p, i) => {
      const k = 1 - rough * hash('soot', layer, i, ...id) ** 2;
      return { x: x + (p.x - x) * k, y: y + (p.y - y) * k };
    });
    g.fillStyle(color, alpha * a * 1.3).fillPoints(pts, true);
  }
}

/** A muzzle flash: a ragged star, hot white in the middle. */
export function muzzleStar(g: G, x: number, y: number, size: number): void {
  const turn = hash('flash', Math.round(x * 10), Math.round(y * 10)) * Math.PI;
  const star = (r: number, inner: number): P[] =>
    Array.from({ length: 12 }, (_, i) => {
      const a = turn + (i / 12) * Math.PI * 2;
      const k = i % 2 ? inner : i % 4 ? 0.72 : 1;
      return { x: x + Math.cos(a) * r * k, y: y + Math.sin(a) * r * k };
    });
  g.fillStyle(0xffb347, 0.75).fillPoints(star(size * 1.5, 0.42), true);
  g.fillStyle(0xfff1a8, 0.95).fillPoints(star(size * 1.05, 0.5), true);
  g.fillStyle(0xffffff, 1).fillCircle(x, y, size * 0.36);
}
