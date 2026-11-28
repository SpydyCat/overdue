import type Phaser from 'phaser';
// Saving the current run and the best score in the browser. Storage can be missing or blocked
// (private windows, cleared site data), so every access is guarded and the game works without it.
import { CONFIG } from '../config';
import type { DifficultyCode } from '../data/missionTags';
import { isRunState, newRun, type GameOver, type RunState } from '../logic/run';
import { baseCode } from '../logic/seed';
import { randomSeed } from '../logic/rng';

const RUN_KEY = 'overdue.run';
const BEST_KEY = 'overdue.best';

export const payMul = (d: DifficultyCode): number => CONFIG.difficulty[d].payMul;

/** The run rules the game plays with: CONFIG.run plus heat and contract modifiers. */
export const RUN_CFG = { ...CONFIG.run, heat: CONFIG.heat, modifiers: CONFIG.modifiers };

export interface BestScore {
  days: number;
  cause: string;
}

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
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

/** The run in progress, if there is one that has not ended. */
export function loadRun(): RunState | null {
  if (current && !current.over) return current;
  const saved = read(RUN_KEY);
  current = isRunState(saved) && !saved.over ? saved : null;
  if (current) {
    // Saves from before these existed.
    current.morality ??= 0;
    current.wounds ??= { arm: 0, leg: 0, torso: 0 };
    current.recon ??= {};
    current.heat ??= 0;
    current.upgrades ??= [];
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
    const { previous, isRecord } = recordScore(run.over);
    scene.scene.start('GameOver', { over: run.over, previous, isRecord });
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
