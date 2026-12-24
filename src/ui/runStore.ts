import type Phaser from 'phaser';
// Saving the current run and the best score in the browser. Storage can be missing or blocked
// (private windows, cleared site data), so every access is guarded and the game works without it.
import { CONFIG } from '../config';
import type { DifficultyCode } from '../data/missionTags';
import { isRunState, newCampaignRun, newRun, runSummary, skipRentNight, storyBoard, type GameOver, type RunConfig, type RunState } from '../logic/run';
import { chapterOf, chapterTitle, isCampaignState, nameOf, repairCampaign } from '../logic/campaign';
import { ENDING_IDS, type EndingId } from '../data/campaign';
import { acceptContract } from '../logic/run';
import { baseCode, type SeedInfo } from '../logic/seed';
import { buildingFor } from '../buildingFor';
import { hazardBonus, hazardOf } from '../logic/hazard';
import { migrateKit } from '../logic/kit';
import { isSantaState, type SantaEnding } from '../logic/santa';
import { SANTA_JOBS } from '../data/santaCampaign';
import { newSantaRun } from '../logic/santaRun';
import { parseSeed, randomSeed } from '../logic/rng';
import { onSavesReplaced, savedLocally } from './account';

const BEST_KEY = 'overdue.best';

/**
 * Three save slots: the survival run, the campaign and Santa Vs the IDF. All are a RunState; the
 * campaign's has a `campaign` part and Santa's a `santa` part. The menu picks the slot, and every loadRun / saveRun after that uses it.
 */
export type Slot = 'survival' | 'campaign' | 'santa';
const SLOT_KEY: Record<Slot, string> = { survival: 'overdue.run', campaign: 'overdue.campaign', santa: 'overdue.santa' };
/** The campaign as it was at the start of the current chapter, for "retry chapter". */
const CHECKPOINT_KEY = 'overdue.campaign.checkpoint';
/** Endings reached, for the menu. */
const DONE_KEY = 'overdue.campaign.done';
const SANTA_DONE_KEY = 'overdue.santa.done';
let slot: Slot = 'survival';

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

/**
 * The campaign's rules: the run's, with the story bonus and no rent day (a share of every job's pay
 * goes to the rent instead). No heat: it only makes the survival board harder, and the campaign's
 * board is the story's fixed jobs. No loan shark: there is no rent to borrow for.
 */
export const CAMPAIGN_CFG: RunConfig = {
  ...RUN_CFG,
  heat: undefined,
  loan: undefined,
  campaign: {
    storyPayMul: CONFIG.campaign.storyPayMul,
    rentShare: CONFIG.campaign.rentShare,
    bandAt: CONFIG.campaign.bandAt,
    renameAt: CONFIG.campaign.renameAt,
    finaleAt: CONFIG.campaign.finaleAt,
  },
};

/** The rules a run plays by (survival or campaign). */
export const cfgFor = (run: RunState | null): RunConfig => (run?.campaign ? CAMPAIGN_CFG : RUN_CFG);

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

/** Switch save slot. The menu does this before starting or continuing anything. */
export function useSlot(s: Slot): void {
  if (slot === s) return;
  slot = s;
  current = null;
}

export const activeSlot = (): Slot => slot;

/** The run saved in a slot, without switching to it (for the menu). */
export function peekRun(s: Slot): RunState | null {
  if (s === slot) return loadRun();
  const saved = read(SLOT_KEY[s]);
  if (isRunState(saved) && saved.campaign && !isCampaignState(saved.campaign)) return null; // the old story
  return isRunState(saved) && !saved.over ? saved : null;
}

export function startNewRun(players = 1): RunState {
  useSlot('survival');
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
  useSlot('survival');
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
  const saved = read(SLOT_KEY[slot]);
  // A campaign from the old story ("Final Notice") cannot go on in this one: it is dropped.
  if (isRunState(saved) && saved.campaign && !isCampaignState(saved.campaign)) {
    write(SLOT_KEY[slot], null);
    write(CHECKPOINT_KEY, null);
    current = null;
    return null;
  }
  current = isRunState(saved) && !saved.over ? migrate(saved) : null;
  return current;
}

/** Bring a saved run up to date: fields added since it was saved, and the campaign's board. */
function migrate(run: RunState): RunState {
  // Saves from before these existed.
  run.morality ??= 0;
  run.wounds ??= { arm: 0, leg: 0, torso: 0, stomach: 0 };
  run.wounds.stomach ??= 0;
  run.kit.gadgets ??= {};
  run.kit.gadget ??= null;
  run.recon ??= {};
  run.heat ??= 0;
  run.upgrades ??= [];
  run.debt ??= null;
  run.revive ??= false;
  run.history ??= [];
  run.daily ??= null;
  run.standing ??= { lantern: 0, halberd: 0, exchange: 0 };
  // The rifle and pistol became one gun (and fixed barrels became profiles cut to length).
  migrateKit(run.kit);
  run.coop ??= null;
  if (run.coop) {
    const p = run.coop.partner;
    p.wounds ??= { arm: 0, leg: 0, torso: 0, stomach: 0 };
    p.kit.gadgets ??= {};
    p.kit.gadget ??= null;
    migrateKit(p.kit);
  }
  if (run.campaign && !isCampaignState(run.campaign)) run.campaign = null;
  if (run.santa && !isSantaState(run.santa)) run.santa = null;
  if (run.campaign) {
    repairCampaign(run.campaign);
    run.coop = null; // the campaign is for one player
    run.heat = 0;
    // Campaigns from when it had a rent day and the loan shark: the jobs pay the rent now, so a
    // debt is forgiven and a rent night passes (the cash is yours to spend).
    run.rentPaid ??= 0;
    run.debt = null;
    if (run.reckoning) skipRentNight(run, CAMPAIGN_CFG, payMul);
    // Campaigns saved when the board had other jobs next to the story's: only the story job now
    // (its recon comes with it). Not mid-job: that contract is settled when the run is continued.
    if (!run.active) {
      const want = storyBoard(run, CAMPAIGN_CFG, payMul);
      const was = run.board.findIndex((c) => c.story && c.story === want[0]?.story);
      const fine = run.board.length === want.length && (want.length === 0 || was === 0);
      if (!fine) {
        run.recon = was >= 0 && run.recon[was] ? { 0: run.recon[was] } : {};
        run.board = want;
      }
    }
  }
  return run;
}

export function saveRun(run: RunState): void {
  current = run;
  write(SLOT_KEY[slot], run.over ? null : run); // finished runs cannot be continued
  if (run.campaign) checkpoint(run);
}

// ---------------------------------------------------------------- the campaign

export function startCampaign(): RunState {
  useSlot('campaign');
  write(CHECKPOINT_KEY, null);
  current = newCampaignRun(baseCode(randomSeed()), CAMPAIGN_CFG, payMul, CONFIG.shop);
  saveRun(current);
  return current;
}

/** The saved start of the campaign's current chapter. */
export function loadCheckpoint(): RunState | null {
  const cp = read(CHECKPOINT_KEY);
  return isRunState(cp) && cp.campaign && isCampaignState(cp.campaign) ? cp : null;
}

/**
 * Remember the morning a new chapter starts (not mid-job), so a death can go back to it.
 */
function checkpoint(run: RunState): void {
  const c = run.campaign;
  if (!c || run.over || run.active || run.reckoning || c.ending) return;
  const cp = loadCheckpoint();
  if (cp && cp.runSeed === run.runSeed && chapterOf(cp.campaign!) >= chapterOf(c)) return;
  write(CHECKPOINT_KEY, run);
}

/** Back to the start of the chapter: the checkpoint becomes the campaign in progress. */
export function retryChapter(): RunState | null {
  const cp = loadCheckpoint();
  if (!cp) return null;
  useSlot('campaign');
  current = migrate(cp);
  write(SLOT_KEY.campaign, current);
  return current;
}

export interface CampaignDone {
  endings: EndingId[];
  bestDays: number | null; // fewest days to an ending
}

export function loadCampaignDone(): CampaignDone {
  const d = read(DONE_KEY) as CampaignDone | null;
  // Endings from the old story do not count toward this one's.
  return d && Array.isArray(d.endings) ? { endings: d.endings.filter((e) => ENDING_IDS.includes(e)), bestDays: d.bestDays } : { endings: [], bestDays: null };
}

/** The finale is done: note the ending, and clear the campaign and its checkpoint. */
function finishCampaign(run: RunState, ending: EndingId): void {
  const d = loadCampaignDone();
  const days = run.day;
  write(DONE_KEY, { endings: [...new Set([...d.endings, ending])], bestDays: d.bestDays === null ? days : Math.min(d.bestDays, days) });
  write(SLOT_KEY.campaign, null);
  write(CHECKPOINT_KEY, null);
  current = null;
}

export function loadBest(): BestScore | null {
  const b = read(BEST_KEY) as BestScore | null;
  return b && typeof b.days === 'number' ? b : null;
}

/** After a day ends: save, then on to the hub, or to the game-over screen if the run ended. */
/** Santa Vs the IDF, from the crash. */
export function startSanta(): RunState {
  useSlot('santa');
  current = newSantaRun(baseCode(randomSeed()), RUN_CFG, payMul, CONFIG.shop, CONFIG.santa);
  saveRun(current);
  return current;
}

/** Its endings reached, for the menu. */
export function loadSantaDone(): SantaEnding[] {
  const d = read(SANTA_DONE_KEY);
  return Array.isArray(d) ? (['spare', 'kill'] as const).filter((e) => d.includes(e)) : [];
}

/** The last job is done: remember the ending. The save goes back to before that job, so the other
 * answer is one mission away and not eleven. */
export function finishSanta(run: RunState, ending: SantaEnding): void {
  write(SANTA_DONE_KEY, [...new Set([...loadSantaDone(), ending])]);
  if (!run.santa) return;
  run.santa.job = SANTA_JOBS.length - 1;
  delete run.santa.ending;
  saveRun(run);
}

export function continueRun(scene: Phaser.Scene, run: RunState): void {
  const c = run.campaign;
  // Baal is dead: the epilogue starts where you stand, with no evening in between.
  if (c?.chain && !run.over && !run.active && run.board[0]?.story) {
    c.chain = false;
    const job = acceptContract(run, 0);
    saveRun(run);
    scene.scene.start('Game', { seed: job.seed, mode: 'run', recon: [] });
    return;
  }
  saveRun(run);
  if (c?.ending) {
    const data = { ending: c.ending, wasJoshua: c.wasJoshua, day: run.day, reputation: run.morality ?? 0, summary: runSummary(run) };
    finishCampaign(run, c.ending);
    scene.scene.start('CampaignEnd', data);
    return;
  }
  if (run.over && c) {
    // The campaign does not keep a best score; it offers the chapter again.
    const n = loadCheckpoint() ? chapterOf(loadCheckpoint()!.campaign!) : 0;
    const campaign = { chapter: chapterOf(c), title: chapterTitle(chapterOf(c)), day: run.day, retry: n ? `Chapter ${n}: ${chapterTitle(n)}` : null, name: nameOf(c) };
    scene.scene.start('GameOver', { over: run.over, previous: null, isRecord: false, summary: runSummary(run), history: run.history ?? [], campaign });
    return;
  }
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
