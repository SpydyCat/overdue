// Saving the desert extraction run in the browser. Storage can be missing or
// blocked, so every access is guarded and the run still plays without it (kept in memory).
import { isXRun, migrateXRun, newXRun, type XRun } from '../logic/extraction/run';
import { baseCode } from '../logic/seed';
import { randomSeed } from '../logic/rng';
import { read, write } from './runStore';
import { onSavesReplaced } from './account';

const RUN_KEY = 'overdue.extraction';

let current: XRun | null = null;
onSavesReplaced(() => (current = null));

export function loadXRun(): XRun | null {
  if (current) return current;
  const r = read(RUN_KEY);
  current = isXRun(r) ? migrateXRun(r) : null;
  return current;
}

export function saveXRun(run: XRun): void {
  current = run;
  write(RUN_KEY, run);
}

export function newExtractionRun(): XRun {
  current = newXRun(baseCode(randomSeed()));
  write(RUN_KEY, current);
  return current;
}

export function clearXRun(): void {
  current = null;
  write(RUN_KEY, null);
}
