// Which verse the game-over screen shows. It comes from the run's seed and the day, so the same
// ending always shows the same verse. A death and the loan shark each have a verse; eviction has none.
import { DEATH_VERSES, DEBT_VERSES, VERSE_BY_ID, type Verse } from '../data/verses';
import type { GameOver } from './run';
import { Rng } from './rng';
import { deriveSeed } from './seed';

const POOLS: Partial<Record<GameOver['kind'], readonly Verse[]>> = { killed: DEATH_VERSES, shark: DEBT_VERSES };

/** The verse for a run that ended this way on this day, or null if that ending shows none. */
export function endVerse(kind: GameOver['kind'], runSeed: string, day: number): Verse | null {
  const pool = POOLS[kind];
  return pool ? new Rng(deriveSeed(runSeed, `verse-${kind}-${day}`)).pick(pool) : null;
}

/** A stored verse id back to its verse; null if there is none (an old save, or a verse since cut). */
export function verseById(id: string | undefined): Verse | null {
  return (id && VERSE_BY_ID[id]) || null;
}
