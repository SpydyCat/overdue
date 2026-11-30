import type Phaser from 'phaser';
// Saving the current run and the best score in the browser. Storage can be missing or blocked
// (private windows, cleared site data), so every access is guarded and the game works without it.
import { CONFIG } from '../config';
import type { DifficultyCode } from '../data/missionTags';
import { isRunState, newRun, runSummary, type GameOver, type RunState } from '../logic/run';
import { baseCode, type SeedInfo } from '../logic/seed';
import { buildingFor } from '../buildingFor';
import { migrateBuild, migrateOwnedParts } from '../logic/weapons';
import { parseSeed, randomSeed } from '../logic/rng';

const RUN_KEY = 'overdue.run';
const BEST_KEY = 'overdue.best';

export const payMul = (d: DifficultyCode): number => CONFIG.difficulty[d].payMul;

/** The run rules the game plays with: CONFIG.run plus heat and contract modifiers. */
export const RUN_CFG = {
  ...CONFIG.run,
  heat: CONFIG.heat,
  modifiers: CONFIG.modifiers,
  loan: CONFIG.loan,
  factions: CONFIG.factions,
  guardCount: (s: SeedInfo) => buildingFor(s).data.guards.length,
};

export interface BestScore {
  days: number;
  cause: string;
}

export function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function write(key: string, value: unknown): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the run still plays, it just will not be there after a reload.
  }
}

/** Kept in memory too, so a run carries on between scenes even when storage is blocked. */
let current: RunState | null = null;

export function startNewRun(): RunState {
  current = newRun(baseCode(randomSeed()), RUN_CFG, payMul, CONFIG.shop);
  saveRun(current);
  return current;
}

/** Today's date, YYYY-MM-DD (local time). */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The daily run: the same run seed for everyone on the same date. */
export function startDailyRun(date = today()): RunState {
  current = newRun(baseCode(parseSeed(`daily-${date}`)), RUN_CFG, payMul, CONFIG.shop);
  current.daily = date;
  saveRun(current);
  return current;
}

const LOG_KEY = 'overdue.runlog';

/** Finished runs, newest last, for balance tuning. */
export function loadRunLog(): ReturnType<typeof runSummary>[] {
  const l = read(LOG_KEY);
  return Array.isArray(l) ? l : [];
}

function logRun(run: RunState): void {
  write(LOG_KEY, [...loadRunLog(), runSummary(run)].slice(-100));
}

/** Download the run log as JSON. */
export function exportRunLog(): void {
  const blob = new Blob([JSON.stringify(loadRunLog(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `overdue-runs-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** The run in progress, if there is one that has not ended. */
export function loadRun(): RunState | null {
  if (current && !current.over) return current;
  const saved = read(RUN_KEY);
  current = isRunState(saved) && !saved.over ? saved : null;
  if (current) {
    // Saves from before these existed.
    current.morality ??= 0;
    current.wounds ??= { arm: 0, leg: 0, torso: 0, stomach: 0 };
    current.wounds.stomach ??= 0;
    current.kit.gadgets ??= {};
    current.kit.gadget ??= null;
    current.recon ??= {};
    current.heat ??= 0;
    current.upgrades ??= [];
    current.debt ??= null;
    current.revive ??= false;
    current.history ??= [];
    current.daily ??= null;
    current.standing ??= { lantern: 0, halberd: 0, exchange: 0 };
    // Fixed barrels and the magazine slider became barrel profiles, a length and a layout.
    current.kit.builds.rifle = migrateBuild(current.kit.builds.rifle);
    current.kit.builds.pistol = migrateBuild(current.kit.builds.pistol);
    current.kit.owned = migrateOwnedParts(current.kit.owned);
  }
  return current;
}

export function saveRun(run: RunState): void {
  current = run;
  write(RUN_KEY, run.over ? null : run); // finished runs cannot be continued
}

export function loadBest(): BestScore | null {
  const b = read(BEST_KEY) as BestScore | null;
  return b && typeof b.days === 'number' ? b : null;
}

/** After a day ends: save, then on to the hub, or to the game-over screen if the run ended. */
export function continueRun(scene: Phaser.Scene, run: RunState): void {
  saveRun(run);
  if (run.over) {
    logRun(run);
    const { previous, isRecord } = recordScore(run.over);
    scene.scene.start('GameOver', { over: run.over, previous, isRecord, summary: runSummary(run), history: run.history ?? [] });
  } else {
    scene.scene.start('Hub');
  }
}

/** Store the score if it beats the best. Returns the previous best and whether this is a record. */
export function recordScore(over: GameOver): { previous: BestScore | null; isRecord: boolean } {
  const previous = loadBest();
  const isRecord = !previous || over.daysSurvived > previous.days;
  if (isRecord) write(BEST_KEY, { days: over.daysSurvived, cause: over.cause });
  return { previous, isRecord };
}
