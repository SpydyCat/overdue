import { describe, expect, it } from 'vitest';
import { DEATH_VERSES, DEBT_VERSES, VERSE_BY_ID } from '../src/data/verses';
import { endVerse, verseById } from '../src/logic/verses';

const ALL = [...DEATH_VERSES, ...DEBT_VERSES];

describe('game-over verses', () => {
  it('every verse has text, a reference and a theme, and its own id', () => {
    expect(DEATH_VERSES.length).toBeGreaterThanOrEqual(30);
    expect(DEBT_VERSES.length).toBeGreaterThanOrEqual(10);
    for (const v of ALL) {
      expect(v.text.length).toBeGreaterThan(10);
      expect(v.ref).toMatch(/^(\d )?[A-Z][a-z]+ \d+:\d+(–\d+)?$/);
      expect(VERSE_BY_ID[v.id]).toBe(v);
    }
    expect(Object.keys(VERSE_BY_ID)).toHaveLength(ALL.length);
  });

  it('fits in the three lines the game-over screen gives it', () => {
    for (const v of ALL) expect(v.text.length, v.ref).toBeLessThanOrEqual(260);
  });

  it('deaths are mostly mercy, revenge, sacrifice and destruction; the shark is debt', () => {
    const count = (t: string) => DEATH_VERSES.filter((v) => v.theme === t).length;
    for (const t of ['mercy', 'revenge', 'sacrifice', 'destruction']) expect(count(t)).toBeGreaterThanOrEqual(8);
    expect(count('death')).toBeLessThan(DEATH_VERSES.length / 4);
    expect(DEBT_VERSES.every((v) => v.theme === 'debt')).toBe(true);
  });

  it('picks from the ending’s own pool, and eviction has no verse', () => {
    for (let day = 1; day <= 20; day++) {
      expect(DEATH_VERSES).toContain(endVerse('killed', 'RUNSEED', day));
      expect(DEBT_VERSES).toContain(endVerse('shark', 'RUNSEED', day));
    }
    expect(endVerse('evicted', 'RUNSEED', 4)).toBeNull();
  });

  it('the same run and day always give the same verse, and runs vary', () => {
    expect(endVerse('killed', 'RUNSEED', 4)).toBe(endVerse('killed', 'RUNSEED', 4));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => endVerse('killed', `RUN${i}`, 3)!.id));
    expect(seen.size).toBeGreaterThan(15);
  });

  it('looks a stored id back up, and gives null for one that is gone', () => {
    const v = endVerse('shark', 'RUNSEED', 1)!;
    expect(verseById(v.id)).toBe(v);
    expect(verseById('nahum-99-1')).toBeNull();
    expect(verseById(undefined)).toBeNull();
  });
});
