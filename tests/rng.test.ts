import { describe, expect, it } from 'vitest';
import { parseSeed, Rng } from '../src/logic/rng';

describe('rng', () => {
  it('same seed gives same sequence', () => {
    const a = new Rng(1234);
    const b = new Rng(1234);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('different seeds diverge', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });

  it('int stays in range', () => {
    const r = new Rng(9);
    for (let i = 0; i < 1000; i++) {
      const n = r.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });

  it('parses numeric and text seeds stably', () => {
    expect(parseSeed('42')).toBe(42);
    expect(parseSeed('rent-day')).toBe(parseSeed('rent-day'));
  });
});
