// Frame-rate independent smoothing. Pure maths, independent of Phaser.

/**
 * How much of the gap to close in a frame `dt` seconds long, for a follow tuned to close `perFrame`
 * of it each frame at 60 frames a second (Phaser's camera lerp is applied once a frame). The same
 * pace in seconds at any frame rate: at 20 frames a second a per-frame lerp would trail three
 * times as long behind.
 */
export function followLerp(perFrame: number, dt: number): number {
  if (perFrame >= 1) return 1;
  if (perFrame <= 0 || dt <= 0) return 0;
  return 1 - Math.pow(1 - perFrame, dt * 60);
}
