// How a gun on the workbench comes apart and goes back together, as numbers from 0 to 1. One clock
// runs from whole (0) to in pieces (1); each piece has its own share of it, so they leave one after
// another and go back in the opposite order. Turning the clock round at any moment is always smooth.
// No three.js here, so it can be tested. Rendering only.

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The clock after dt seconds, heading for `apart`: `apartTime` to come apart, `togetherTime` to go back. */
export function runClock(clock: number, apart: boolean, dt: number, times: { apartTime: number; togetherTime: number }): number {
  return clamp01(apart ? clock + dt / times.apartTime : clock - dt / times.togetherTime);
}

/** How far a piece is on its way at this clock: `order` 0 leaves first, 1 last; each takes `share` of the clock. */
export function pieceProgress(clock: number, order: number, share: number): number {
  return clamp01((clock - clamp01(order) * (1 - share)) / share);
}

/** Where a piece is on its way: how much of its first move (off the gun), of its resting place, and of its turning. */
export function piecePath(e: number): { via: number; out: number; spin: number } {
  if (e <= 0) return { via: 0, out: 0, spin: 0 };
  if (e >= 1) return { via: 0, out: 1, spin: 1 };
  const off = 1 - (1 - Math.min(1, e / 0.4)) ** 3;
  const go = smooth(clamp01((e - 0.2) / 0.8));
  // A little past its place, then back.
  return { via: off * (1 - go), out: go * (1 + 0.1 * Math.sin(Math.PI * go) * go), spin: smooth(e) };
}

/** A part coming in to the bench: 0 to 1, a touch too far at the end. */
export function arrive(t: number): number {
  const u = clamp01(t) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
}
