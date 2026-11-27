import { describe, expect, it } from 'vitest';
import { baseCode, formatSeed, parseSeedString, randomSeedInfo } from '../src/logic/seed';

describe('seed strings', () => {
  it('round-trips through format and parse', () => {
    const s = { base: 'K7Q2XM', difficulty: 'HRD', mission: 'RSCU', params: [] } as const;
    const text = formatSeed({ ...s, params: [] });
    expect(text).toBe('K7Q2XM-HRD-RSCU-NLL');
    const p = parseSeedString(text);
    expect(p.ok && p.seed).toEqual({ ...s, params: [] });
  });

  it('is forgiving about case, spacing and missing tags', () => {
    const p = parseSeedString('  k7q2xm  psb ');
    expect(p.ok && formatSeed(p.seed)).toBe('K7Q2XM-PSB-SSNT-NLL');
    const q = parseSeedString('K7Q2XM');
    expect(q.ok && formatSeed(q.seed)).toBe('K7Q2XM-MDM-SSNT-NLL');
    const r = parseSeedString('K7Q2XM-DSTYR-ESY');
    expect(r.ok && formatSeed(r.seed)).toBe('K7Q2XM-ESY-DSTYR-NLL');
  });

  it('rejects unknown or duplicated tags instead of guessing', () => {
    expect(parseSeedString('K7Q2XM-MED').ok).toBe(false);
    expect(parseSeedString('K7Q2XM-ESY-HRD').ok).toBe(false);
    expect(parseSeedString('K7Q2XM-SSNT-NTLA').ok).toBe(false);
    expect(parseSeedString('K7Q2XM-NTLL').ok).toBe(false); // retired: intel codes now name the item
    expect(parseSeedString('').ok).toBe(false);
    expect(parseSeedString('MDM-SSNT').ok).toBe(false);
    expect(parseSeedString('K7Q2XM!-MDM').ok).toBe(false);
  });

  it('random seeds are valid and parse back to themselves', () => {
    for (let i = 0; i < 50; i++) {
      const s = randomSeedInfo();
      const p = parseSeedString(formatSeed(s));
      expect(p.ok && p.seed).toEqual(s);
    }
  });

  it('base codes avoid look-alike characters', () => {
    for (let n = 0; n < 2000; n += 7) expect(baseCode(n * 2654435761)).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
  });
});
