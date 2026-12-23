import { describe, expect, it } from 'vitest';
import { followLerp } from '../src/logic/smoothing';

/** The gap left after following for `seconds` (a whole number of frames) at `fps` frames a second. */
function gapAfter(perFrame: number, fps: number, seconds: number): number {
  let gap = 1;
  const frames = Math.round(seconds * fps);
  for (let i = 0; i < frames; i++) gap *= 1 - followLerp(perFrame, 1 / fps);
  return gap;
}

describe('followLerp', () => {
  it('is the per-frame lerp at 60 frames a second', () => {
    expect(followLerp(0.12, 1 / 60)).toBeCloseTo(0.12, 10);
  });

  it('keeps the same pace in seconds at any frame rate', () => {
    const at60 = gapAfter(0.12, 60, 0.2); // 12 frames: about a tenth of the gap left
    for (const fps of [15, 20, 30, 120]) expect(gapAfter(0.12, fps, 0.2)).toBeCloseTo(at60, 9);
  });

  it('closes more of the gap in a longer frame, never more than all of it', () => {
    expect(followLerp(0.12, 1 / 20)).toBeGreaterThan(0.12);
    expect(followLerp(0.12, 10)).toBeLessThanOrEqual(1);
    expect(followLerp(1, 1 / 60)).toBe(1);
  });

  it('does not move in no time', () => {
    expect(followLerp(0.12, 0)).toBe(0);
    expect(followLerp(0, 1 / 60)).toBe(0);
  });
});
