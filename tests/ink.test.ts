import { describe, expect, it } from 'vitest';
import { ink, type InkStyle } from '../src/art3d/ink';

const STYLE: InkStyle = { ink: 0x000000, step: 4, seam: 0.5, line: 1 };

/**
 * Buffers from a picture, top row first: '.' empty, a digit is a surface of that height (x10) and
 * that part id, grey 200. Turned bottom-up as WebGL reads them.
 */
function buffers(rows: string[]): { w: number; h: number; color: number[]; data: number[] } {
  const h = rows.length;
  const w = rows[0].length;
  const color = new Array(w * h * 4).fill(0);
  const data = new Array(w * h * 4).fill(0);
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '.') return;
      const i = ((h - 1 - y) * w + x) * 4;
      color.splice(i, 4, 200, 200, 200, 255);
      data.splice(i, 4, Number(c) * 10, Number(c), 0, 255);
    });
  });
  return { w, h, color, data };
}

/** The output as a picture: '.' empty, '#' ink, 'o' surface, 's' seam. */
function picture(out: Uint8ClampedArray, w: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < out.length / 4 / w; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      row += out[i + 3] === 0 ? '.' : out[i] === 0 ? '#' : out[i] === 200 ? 'o' : 's';
    }
    rows.push(row);
  }
  return rows;
}

describe('ink', () => {
  it('outlines a shape inside its silhouette', () => {
    const b = buffers(['......', '.1111.', '.1111.', '.1111.', '.1111.', '......']);
    const out = ink({ ...b, ss: 1, cellW: 6, cellH: 6 }, STYLE);
    expect(picture(out, 6)).toEqual(['......', '.####.', '.#oo#.', '.#oo#.', '.####.', '......']);
  });

  it('puts the line on the lower surface where one thing stands on another', () => {
    const b = buffers(['11111', '11111', '11511', '11111', '11111']);
    const out = ink({ ...b, ss: 1, cellW: 5, cellH: 5 }, STYLE);
    // No ink round the edge (the cell is full); a ring round the raised middle, on the base.
    expect(picture(out, 5)).toEqual(['ooooo', 'o###o', 'o#o#o', 'o###o', 'ooooo']);
  });

  it('draws seams, not ink, between parts at the same height', () => {
    const b = buffers(['1122', '1122']);
    const out = ink({ ...b, ss: 1, cellW: 4, cellH: 2 }, { ...STYLE, step: 15 }); // 10 apart: the same height here
    expect(picture(out, 4)).toEqual(['osoo', 'osoo']);
  });

  it('does not ink across cell borders', () => {
    const b = buffers(['11..', '11..']);
    const out = ink({ ...b, ss: 1, cellW: 2, cellH: 2 }, STYLE);
    expect(picture(out, 4)).toEqual(['oo..', 'oo..']);
  });

  it('draws wider lines when asked, still inside the shape', () => {
    const b = buffers(['........', '.111111.', '.111111.', '.111111.', '.111111.', '.111111.', '.111111.', '........']);
    const out = ink({ ...b, ss: 1, cellW: 8, cellH: 8 }, { ...STYLE, line: 2 });
    expect(picture(out, 8)).toEqual(['........', '.######.', '.######.', '.##oo##.', '.##oo##.', '.######.', '.######.', '........']);
  });

  it('downsamples: a pixel is as opaque as the share of its samples drawn', () => {
    // 4x4 samples to 2x2 pixels; the bottom-right pixel has only one drawn sample of four.
    const b = buffers(['1111', '1111', '11..', '11.1']);
    const out = ink({ ...b, ss: 2, cellW: 2, cellH: 2 }, STYLE);
    expect(out[(1 * 2 + 1) * 4 + 3]).toBe(64);
    expect(out[3]).toBe(255);
  });
});
