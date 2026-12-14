// Which verse a death shows. It comes from the run's seed and the day, so the same death always
// shows the same verse.
import { DEATH_VERSES, VERSE_BY_ID, type Verse } from '../data/verses';
import { Rng } from './rng';
import { deriveSeed } from './seed';

/** The verse for dying on this day of this run. */
export function deathVerse(runSeed: string, day: number): Verse {
  return new Rng(deriveSeed(runSeed, `death-${day}`)).pick(DEATH_VERSES);
}

/** A stored verse id back to its verse; null if there is none (an old save, or a verse since cut). */
export function verseById(id: string | undefined): Verse | null {
  return (id && VERSE_BY_ID[id]) || null;
}
