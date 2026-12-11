import type Phaser from 'phaser';
// Saving the current run and the best score in the browser. Storage can be missing or blocked
// (private windows, cleared site data), so every access is guarded and the game works without it.
import { CONFIG } from '../config';
import type { DifficultyCode } from '../data/missionTags';
import { isRunState, newRun, runSummary, type GameOver, type RunState } from '../logic/run';
import { baseCode, type SeedInfo } from '../logic/seed';
import { buildingFor } from '../buildingFor';
import { hazardBonus, hazardOf } from '../logic/hazard';
import { migrateKit } from '../logic/kit';
import { parseSeed, randomSeed } from '../logic/rng';
import { onSavesReplaced, savedLocally } from './account';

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
  hazard: (s: SeedInfo) => hazardBonus(hazardOf(buildingFor(s).data), CONFIG.hazard),
  coop: { deathMedicalBill: CONFIG.coop.deathMedicalBill, upkeepShare: CONFIG.coop.upkeepShare, shop: CONFIG.shop },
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
    savedLocally(key);
  } catch {
    // Storage unavailable: the run still plays, it just will not be there after a reload.
  }
}

/** Kept in memory too, so a run carries on between scenes even when storage is blocked. */
let current: RunState | null = null;
onSavesReplaced(() => (current = null));

export function startNewRun(players = 1): RunState {
  current = newRun(baseCode(randomSeed()), RUN_CFG, payMul, CONFIG.shop, players);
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

// There used to be a log of finished runs here. It only grew, so it is gone; clear old copies.
write('overdue.runlog', null);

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
    // The rifle and pistol became one gun (and fixed barrels became profiles cut to length).
    migrateKit(current.kit);
    current.coop ??= null;
    if (current.coop) {
      const p = current.coop.partner;
      p.wounds ??= { arm: 0, leg: 0, torso: 0, stomach: 0 };
      p.kit.gadgets ??= {};
      p.kit.gadget ??= null;
      migrateKit(p.kit);
    }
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
