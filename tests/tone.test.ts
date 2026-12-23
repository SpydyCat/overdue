import { describe, expect, it } from 'vitest';
import { greyOf, HUE, keepsColor, shade, tint } from '../src/art3d/tone';

const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const luma = (c: number) => {
  const [r, g, b] = rgb(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

describe('tint', () => {
  it('keeps the grey it was given and takes on the hue', () => {
    for (const g of [0.2, 0.5, 0.7]) {
      const { color } = tint(g, HUE.wood);
      expect(luma(color)).toBeCloseTo(g, 1);
      const [r, , b] = rgb(color);
      expect(r).toBeGreaterThan(b); // wood stays warm
    }
  });

  it('is grey for a grey hue, black for black', () => {
    const [r, g, b] = rgb(tint(0.5, 0x808080).color);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(tint(0, HUE.carpet).color).toBe(0);
  });
});

describe('shade', () => {
  it('lightens a grey, held to 0..1', () => {
    expect(shade(0.5, 0.1)).toBeCloseTo(0.6);
    expect(shade(0.95, 0.1)).toBe(1);
  });

  it('lightens a colour and keeps it a colour', () => {
    const base = tint(0.4, HUE.navy);
    const out = shade(base, 0.1);
    expect(typeof out).toBe('object');
    expect(luma((out as { color: number }).color)).toBeCloseTo(0.5, 1);
  });
});

describe('greyOf', () => {
  it('takes the colour back out of a tint, leaving its grey', () => {
    for (const hue of Object.values(HUE)) {
      for (const g of [0.1, 0.45, 0.8]) {
        const [r, gr, b] = rgb(greyOf(tint(g, hue).color));
        expect(r).toBe(gr);
        expect(gr).toBe(b);
        expect(r / 255).toBeCloseTo(g, 1);
      }
    }
  });
});

describe('keepsColor', () => {
  it('keeps glowing and accent tones only', () => {
    expect(keepsColor(0.5)).toBe(false);
    expect(keepsColor(tint(0.5, HUE.crimson))).toBe(false);
    expect(keepsColor({ color: 0x5fe6ff, glow: true })).toBe(true);
    expect(keepsColor({ color: 0x6fe0ff, accent: true })).toBe(true);
    expect(keepsColor(shade({ color: 0xd84a3a, accent: true }, 0.1))).toBe(true);
  });
});
