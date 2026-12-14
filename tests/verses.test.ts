import { describe, expect, it } from 'vitest';
import { DEATH_VERSES, VERSE_BY_ID } from '../src/data/verses';
import { deathVerse, verseById } from '../src/logic/verses';

describe('death verses', () => {
  it('every verse has text, a reference and a theme, and its own id', () => {
    expect(DEATH_VERSES.length).toBeGreaterThanOrEqual(30);
    for (const v of DEATH_VERSES) {
      expect(v.text.length).toBeGreaterThan(10);
      expect(v.ref).toMatch(/^(\d )?[A-Z][a-z]+ \d+:\d+(–\d+)?$/);
      expect(VERSE_BY_ID[v.id]).toBe(v);
    }
    expect(Object.keys(VERSE_BY_ID)).toHaveLength(DEATH_VERSES.length);
  });

  it('fits in the three lines the game-over screen gives it', () => {
    for (const v of DEATH_VERSES) expect(v.text.length, v.ref).toBeLessThanOrEqual(260);
  });

  it('is mostly mercy, revenge, sacrifice and destruction', () => {
    const count = (t: string) => DEATH_VERSES.filter((v) => v.theme === t).length;
    for (const t of ['mercy', 'revenge', 'sacrifice', 'destruction']) expect(count(t)).toBeGreaterThanOrEqual(8);
    expect(count('death')).toBeLessThan(DEATH_VERSES.length / 4);
  });

  it('the same run and day always give the same verse, and runs vary', () => {
    expect(deathVerse('RUNSEED', 4)).toBe(deathVerse('RUNSEED', 4));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => deathVerse(`RUN${i}`, 3).id));
    expect(seen.size).toBeGreaterThan(15);
  });

  it('looks a stored id back up, and gives null for one that is gone', () => {
    const v = deathVerse('RUNSEED', 1);
    expect(verseById(v.id)).toBe(v);
    expect(verseById('nahum-99-1')).toBeNull();
    expect(verseById(undefined)).toBeNull();
  });
});
