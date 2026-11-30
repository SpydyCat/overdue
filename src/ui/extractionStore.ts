// Saving the desert extraction run and its best score in the browser. Storage can be missing or
// blocked, so every access is guarded and the run still plays without it (kept in memory).
import { isXRun, newXRun, xRunSummary, type XRun } from '../logic/extraction/run';
import { baseCode } from '../logic/seed';
import { randomSeed } from '../logic/rng';
import { read, write } from './runStore';

const RUN_KEY = 'overdue.extraction';
const BEST_KEY = 'overdue.extraction.best';
const HISTORY_KEY = 'overdue.extraction.history';

let current: XRun | null = null;

export function loadXRun(): XRun | null {
  if (current) return current;
  const r = read(RUN_KEY);
  current = isXRun(r) ? r : null;
  return current;
}

export function saveXRun(run: XRun): void {
  current = run;
  write(RUN_KEY, run);
  if (run.over) recordEnd(run);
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

export interface XBest {
  days: number;
  deaths: number;
}

export function loadXBest(): XBest | null {
  const b = read(BEST_KEY) as XBest | null;
  return b && typeof b.days === 'number' ? b : null;
}

/** Run history for the profile: best day count, deaths, richest raid. Days first, deaths break ties. */
function recordEnd(run: XRun): void {
  const s = xRunSummary(run);
  const best = loadXBest();
  if (!best || s.days > best.days || (s.days === best.days && s.deaths < best.deaths)) write(BEST_KEY, { days: s.days, deaths: s.deaths });
  const hist = read(HISTORY_KEY);
  const list = Array.isArray(hist) ? hist : [];
  if (!list.some((h: { seed?: string }) => h.seed === run.runSeed)) write(HISTORY_KEY, [...list, { seed: run.runSeed, ...s }].slice(-50));
}
