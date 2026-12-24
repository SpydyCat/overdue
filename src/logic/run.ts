// A run: days, cash, rent and the contract board. No Phaser and no storage here.
//
// Each day you take one contract from the board. The mission takes the day. At the end of a
// rent day the rent is taken from your cash, or the run ends in eviction. Dying ends the run.
// The campaign has no rent day: most of each job's pay goes to the rent as it comes in.
// The board for any day comes from the run seed, so a run is reproducible from its seed.
import type { SantaState } from './santa';
import { CLIENTS } from '../data/clients';
import { FACTIONS, FACTION_BY_ID } from '../data/factions';
import { applyJob, factionPayMul, hitTonight, newStanding, offering, pickClient, rivalsOf, type FactionConfig, type Standing } from './factions';
import { DIFFICULTIES, MISSION_PARAMS, MISSION_TYPES, type DifficultyCode, type MissionCode, type MissionKind } from '../data/missionTags';
import { newKit, type Kit, type ShopConfig } from './kit';
import { contractFee } from './mission';
import { applyShift, scaleShift, type Conduct, type MoralityConfig } from './morale';
import { Rng } from './rng';
import { baseCode, deriveSeed, type SeedInfo } from './seed';
import { newCampaign, stepJob, storyResult, type CampaignConfig, type CampaignState } from './campaign';
import { JOB_BY_ID, SPEAKERS, type StoryJob } from '../data/campaign';
import { endVerse } from './verses';

export interface RunConfig {
  startingCash: number;
  rentEvery: number;
  rentBase: number;
  rentGrowth: number;
  boardSize: number;
  tierDays: number;
  startTier: number;
  logLength: number;
  upkeep: number; // living costs per day
  upkeepPerWound: number; // painkillers per untreated wound point per day
  heat?: HeatConfig;
  modifiers?: ModifierConfig;
  loan?: LoanConfig;
  factions?: FactionConfig;
  /** Limits on the board in the first days, so a new run never opens on a job you cannot win. */
  dayCaps?: readonly DayCap[];
  /** How many guards a contract's building would have. Lets the board keep early jobs small. */
  guardCount?: (seed: SeedInfo) => number;
  /** Hazard pay for a contract's building, as a share of the fee (logic/hazard.ts). */
  hazard?: (seed: SeedInfo) => number;
  /** Two-player runs: what a death costs, and the second mouth to feed. */
  coop?: CoopRunConfig;
  /**
   * The campaign: story jobs (the only jobs it offers) pay this many times a normal contract, and
   * there is no rent day: `rentShare` of every job's pay goes to the rent as it comes in.
   */
  campaign?: { storyPayMul: number; rentShare: number } & Partial<CampaignConfig>;
}

export interface CoopRunConfig {
  deathMedicalBill: number; // charged to the shared cash when a player bleeds out but the job goes on
  upkeepShare: number; // the partner's living costs, as a share of cfg.upkeep
  shop: ShopConfig; // the starter kit a player comes back with after losing theirs
}

/** The board's limits from `fromDay` until the next cap takes over. */
export interface DayCap {
  fromDay: number;
  maxDifficulty: DifficultyCode;
  maxModifiers: number;
  maxGuards?: number; // the board rerolls the building until it has no more guards than this
  noKinds?: readonly MissionKind[]; // mission kinds not offered yet
}

/** The cap in force on a day (none = no limits). */
export function capForDay(day: number, cfg: RunConfig): DayCap | null {
  let cap: DayCap | null = null;
  for (const c of cfg.dayCaps ?? []) if (c.fromDay <= day && (!cap || c.fromDay >= cap.fromDay)) cap = c;
  return cap;
}

/** Highest difficulty index allowed on a day. */
function maxTierForDay(day: number, cfg: RunConfig): number {
  const cap = capForDay(day, cfg);
  return cap ? DIFF_ORDER.indexOf(cap.maxDifficulty) : DIFF_ORDER.length - 1;
}

/**
 * A base code for a contract. Under a guard cap, reroll the building a few times and keep the
 * first that fits (or the smallest seen), so early jobs are not in a huge, crowded building.
 */
function pickBase(rng: Rng, seedOf: (base: string) => SeedInfo, cfg: RunConfig, cap: DayCap | null): string {
  let base = baseCode(rng.int(0, 0xffffffff));
  if (!cap?.maxGuards || !cfg.guardCount) return base;
  let best = { base, guards: cfg.guardCount(seedOf(base)) };
  for (let i = 0; i < 16 && best.guards > cap.maxGuards; i++) {
    base = baseCode(rng.int(0, 0xffffffff));
    const guards = cfg.guardCount(seedOf(base));
    if (guards < best.guards) best = { base, guards };
  }
  return best.base;
}

/** The loan shark: fast cash, brutal terms. */
export interface LoanConfig {
  interest: number; // owed = borrowed * (1 + interest)
  dueDays: number;
  lateInterest: number; // per day late
  maxLateDays: number; // then his men come for you
  sharkFeeToDebt: number; // shark jobs pay this share of their fee straight off the debt
  /** He will not let you owe more than this many times the current rent (none = no limit). */
  maxOwedRentMul?: number;
}

/**
 * Rent night: the last job before rent left you short. The evening is held open so you can borrow
 * or pawn your gear; then you pay (and the day ends as usual) or you are evicted.
 */
export interface Reckoning {
  rent: number;
  day: number;
}

/** Heat: attention you have drawn. Raises the board's difficulty and scares some clients off. */
export interface HeatConfig {
  decayPerDay: number;
  tierAt: readonly number[];
  securityRefuseAt: number;
  max: number;
  maxPerMission: number;
}

/** Contract modifiers (seed parameters) on the board. */
export interface ModifierConfig {
  pay: Record<string, number>;
  chance: readonly number[];
  chancePerDay: number;
}

export interface Contract {
  seed: SeedInfo;
  client: string;
  fee: number; // paid on success
  shark?: boolean; // a job for the loan shark: the pay goes off your debt
  faction?: string; // the client's faction
  target?: string; // whose people you are hitting
  rival?: boolean; // a rival of a faction that likes you, paying extra to hurt it
  hazard?: number; // share added to the fee for what the building holds (specialists, cameras, ...)
  story?: string; // a campaign story job (data/campaign.ts id)
  start?: 'P' | 'Q'; // a story level with two starts: which one (job 10: Q is the elevator)
}

/** One day of the run, for the recap and the balance log. */
export interface DayRecord {
  day: number;
  mission: string; // mission code
  difficulty: string;
  params: string[];
  client: string;
  result: 'done' | 'failed' | 'aborted' | 'died';
  payout: number;
  kills: number;
  story?: string; // a campaign story job's id
}

export interface GameOver {
  kind: 'killed' | 'evicted' | 'shark';
  cause: string;
  daysSurvived: number;
  verse?: string; // the ending's verse (data/verses.ts), shown on the game-over screen
}

export interface RunState {
  version: 2;
  runSeed: string;
  day: number; // the day you are on, starting at 1
  cash: number;
  rentDay: number; // rent is due at the end of this day
  rentCycle: number; // how many rents have been paid
  board: Contract[];
  /** Set while a mission is being played. A saved run with one set was quit mid-mission. */
  active: Contract | null;
  log: string[];
  over: GameOver | null;
  kit: Kit; // weapons, ammo and armor
  morality: number; // -100 Fear .. +100 Mercy
  wounds: CarriedWounds; // wounds you carry between days until treated
  recon: Record<number, string[]>; // recon bought for today's contracts (board index -> recon ids)
  heat: number; // 0..100
  upgrades: string[]; // upgrade ids bought this run
  debt: { owed: number; dueDay: number } | null; // the loan shark
  revive: boolean; // a single-use revive in your pocket
  history: DayRecord[];
  daily: string | null; // the date, for a daily-seed run
  standing: Standing; // faction reputation
  /** A two-player run: player 2's gear and wounds. Cash, rent, heat and standing are shared. */
  coop?: CoopRun | null;
  /** Set on rent night when you are short: the day is held open until you pay or give up. */
  reckoning?: Reckoning | null;
  /** A campaign run: the story's progress (logic/campaign.ts). Survival runs have none. */
  campaign?: CampaignState | null;
  /** Santa Vs the IDF (logic/santa.ts): how far it has got. Cash is Aid there, and there is no rent. */
  santa?: SantaState | null;
  /** Campaign: what the jobs have paid toward the rent so far. */
  rentPaid?: number;
}

export interface CoopRun {
  partner: { kit: Kit; wounds: CarriedWounds };
}

/** Player `who`'s kit (0 = player 1, 1 = the co-op partner). */
export function kitOf(run: RunState, who: number): Kit {
  return who > 0 && run.coop ? run.coop.partner.kit : run.kit;
}

/** Player `who`'s carried wounds. */
export function woundsOf(run: RunState, who: number): CarriedWounds {
  return who > 0 && run.coop ? run.coop.partner.wounds : (run.wounds ?? noCarriedWounds());
}

function setWounds(run: RunState, who: number, w: CarriedWounds): void {
  if (who > 0 && run.coop) run.coop.partner.wounds = w;
  else run.wounds = w;
}

/** How many players the run is for. */
export const runPlayers = (run: RunState): number => (run.coop ? 2 : 1);

/** Wound points that last between missions. */
export interface CarriedWounds {
  arm: number;
  leg: number;
  torso: number; // bleeding
  stomach: number; // gut shots: you start the next job this many closer to the lethal one
}

export const noCarriedWounds = (): CarriedWounds => ({ arm: 0, leg: 0, torso: 0, stomach: 0 });

export interface MissionOutcome {
  success: boolean;
  payout: number; // total, including bonuses
  died: boolean;
  reason: string | null; // why it failed (death cause, hostage killed, ...)
  conduct?: Conduct; // what you did, for the Fear / Mercy scale
  wounds?: CarriedWounds; // the wounds you came home with
  heat?: number; // heat this mission drew
  aborted?: boolean; // left at the exit before finishing: partial pay
  usedRevive?: boolean;
  /** Co-op: how player 2 came out of it (died = bled out or finished off). */
  partner?: { died: boolean; wounds?: CarriedWounds };
  alarm?: boolean; // the alarm went up (the campaign's clients hear whether it was quiet)
  /** The campaign's finale: what happened to Baal. */
  storyEnd?: 'killed' | 'spared';
}

const DIFF_ORDER = Object.keys(DIFFICULTIES) as DifficultyCode[];

/** $1,234 */
export const money = (n: number): string => {
  const cents = Math.round(n * 100) % 100 !== 0;
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
};

export function rentAmount(cycle: number, cfg: RunConfig): number {
  return Math.round((cfg.rentBase * cfg.rentGrowth ** cycle) / 10) * 10;
}

export function daysUntilRent(run: RunState): number {
  return run.rentDay - run.day;
}

/** The difficulty tier for a day: rises every `tierDays` days. */
export function tierForDay(day: number, cfg: RunConfig): number {
  return Math.min(DIFF_ORDER.length - 1, cfg.startTier + Math.floor((day - 1) / cfg.tierDays));
}

/** Extra pay for a contract's modifiers, as a fraction (0.2 = +20%). */
export function modifierBonus(params: readonly string[], pay: Record<string, number> = {}): number {
  return params.reduce((s, p) => s + (pay[p] ?? 0), 0);
}

/** Difficulty tiers added by heat. */
export function heatTiers(heat: number, cfg?: HeatConfig): number {
  return cfg ? cfg.tierAt.filter((t) => heat >= t).length : 0;
}

/** The contracts on offer for a day. Same run seed, day and heat, same board. */
export function generateBoard(
  runSeed: string,
  day: number,
  cfg: RunConfig,
  payMul: (d: DifficultyCode) => number,
  heat = 0,
  standing: Standing = newStanding(),
): Contract[] {
  const rng = new Rng(deriveSeed(runSeed, `board-${day}`));
  const cap = capForDay(day, cfg);
  const maxTier = maxTierForDay(day, cfg);
  const tier = Math.min(maxTier, tierForDay(day, cfg) + heatTiers(heat, cfg.heat));
  // With too much heat, the security firms will not touch you.
  const clients = cfg.heat && heat >= cfg.heat.securityRefuseAt ? CLIENTS.filter((c) => c.kind !== 'security') : CLIENTS;
  const fc = cfg.factions;
  const willHire = fc ? offering(standing, fc).filter((id) => clients.some((c) => c.faction === id)) : [];
  // A faction that trusts you makes its rivals want to hurt it through you.
  const friend = fc ? FACTIONS.find((f) => (standing[f.id] ?? 0) >= fc.rivalAbove) : undefined;
  const rivalHirers = friend ? rivalsOf(friend.id).filter((id) => willHire.includes(id)) : [];
  const rivalSlot = fc && rivalHirers.length && rng.next() < fc.rivalChance ? rng.int(0, cfg.boardSize - 1) : -1;
  const paramCodes = Object.keys(MISSION_PARAMS);
  const codes = Object.keys(MISSION_TYPES) as MissionCode[];
  const kinds = [...new Set(codes.map((c) => MISSION_TYPES[c].kind))].filter((k) => !cap?.noKinds?.includes(k));
  const board: Contract[] = [];
  for (let i = 0; i < cfg.boardSize; i++) {
    // Spread around the day's tier: one safer, one on par, one riskier (clamped at the ends).
    const offset = (i % 3) - 1;
    const difficulty = DIFF_ORDER[Math.max(0, Math.min(maxTier, tier + offset))];
    const kind = rng.pick(kinds);
    const mission = rng.pick(codes.filter((c) => MISSION_TYPES[c].kind === kind));
    // Modifiers: more likely as the days go on.
    let count = 0;
    if (cfg.modifiers) {
      const roll = rng.next();
      count = cfg.modifiers.chance.filter((c) => roll < c + cfg.modifiers!.chancePerDay * (day - 1)).length;
    }
    if (cap) count = Math.min(count, cap.maxModifiers);
    const params = rng.shuffle(paramCodes).slice(0, count).sort();
    const base = pickBase(rng, (b) => ({ base: b, difficulty, mission, params }), cfg, cap);
    const seed: SeedInfo = { base, difficulty, mission, params };
    const hazard = cfg.hazard?.(seed) ?? 0;
    const bonus = modifierBonus(params, cfg.modifiers?.pay) + hazard;
    const hz = hazard > 0 ? { hazard } : {};
    if (!fc || willHire.length === 0) {
      const fee = contractFee(mission, payMul(difficulty), bonus);
      board.push({ seed, client: rng.pick(clients).name, fee, ...hz });
      continue;
    }
    const rival = i === rivalSlot;
    const faction = rival ? rng.pick(rivalHirers) : pickClient(standing, willHire, rng, fc);
    const target = rival ? friend!.id : rng.pick(FACTIONS.filter((f) => f.id !== faction)).id;
    const client = rng.pick(clients.filter((c) => c.faction === faction)).name;
    const mul = factionPayMul(standing[faction] ?? 0, fc) * (rival ? 1 + fc.rivalPayBonus : 1);
    const fee = Math.round(contractFee(mission, payMul(difficulty), bonus) * mul);
    board.push({ seed, client, fee, faction, target, ...(rival ? { rival: true } : {}), ...hz });
  }
  return rng.shuffle(board);
}

export function newRun(
  runSeed: string,
  cfg: RunConfig,
  payMul: (d: DifficultyCode) => number,
  shop: ShopConfig,
  players = 1,
): RunState {
  return {
    version: 2,
    runSeed,
    day: 1,
    cash: cfg.startingCash,
    rentDay: cfg.rentEvery,
    rentCycle: 0,
    board: generateBoard(runSeed, 1, cfg, payMul),
    active: null,
    log: [`Day 1. Rent of ${money(rentAmount(0, cfg))} is due at the end of day ${cfg.rentEvery}.`],
    over: null,
    kit: newKit(shop),
    morality: 0,
    wounds: noCarriedWounds(),
    recon: {},
    heat: 0,
    upgrades: [],
    debt: null,
    revive: false,
    history: [],
    daily: null,
    standing: newStanding(),
    coop: players > 1 ? { partner: { kit: newKit(shop), wounds: noCarriedWounds() } } : null,
  };
}

/** A new campaign: a one-player run with the story's first messages and its first job on the board. */
export function newCampaignRun(runSeed: string, cfg: RunConfig, payMul: (d: DifficultyCode) => number, shop: ShopConfig): RunState {
  const run = newRun(runSeed, cfg, payMul, shop, 1);
  run.campaign = newCampaign();
  run.board = storyBoard(run, cfg, payMul);
  run.rentPaid = 0;
  const share = Math.round((cfg.campaign?.rentShare ?? 0) * 100);
  run.log = [`Day 1. ${share}% of every job's pay goes to the rent; the rest is yours to spend.`];
  return run;
}

/**
 * Campaign: how a job's pay splits between the rent and what you keep. Outside the campaign you
 * keep all of it (the rent is due on rent day instead).
 */
export function splitPay(payout: number, cfg: RunConfig): { rent: number; keep: number } {
  const rent = Math.round(payout * (cfg.campaign?.rentShare ?? 0));
  return { rent, keep: payout - rent };
}

/** A story job as a contract: the same fee rules as any contract, times the story bonus. */
export function storyContract(job: StoryJob, cfg: RunConfig, payMul: (d: DifficultyCode) => number): Contract {
  const { seed } = job;
  const hazard = cfg.hazard?.(seed) ?? 0;
  const bonus = modifierBonus(seed.params, cfg.modifiers?.pay) + hazard;
  const fee = job.unpaid ? 0 : Math.round(contractFee(seed.mission, payMul(seed.difficulty), bonus) * (cfg.campaign?.storyPayMul ?? 1));
  return {
    seed,
    client: SPEAKERS[job.client].name,
    fee,
    story: job.id,
    ...(job.faction ? { faction: job.faction } : {}),
    ...(job.target ? { target: job.target } : {}),
    ...(hazard > 0 ? { hazard } : {}),
  };
}

/** The campaign's board: the current story job and nothing else. Empty once the story is over. */
export function storyBoard(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): Contract[] {
  const job = run.campaign ? stepJob(run.campaign) : null;
  return job ? [storyContract(job, cfg, payMul)] : [];
}

function addLog(run: RunState, line: string, cfg: RunConfig): void {
  run.log.push(line);
  if (run.log.length > cfg.logLength) run.log.splice(0, run.log.length - cfg.logLength);
}

/** Take a contract from today's board. */
export function acceptContract(run: RunState, index: number): Contract {
  if (run.over) throw new Error('the run is over');
  if (run.active) throw new Error('already on a contract');
  if (run.reckoning) throw new Error('the rent is due');
  const c = run.board[index];
  if (!c) throw new Error(`no contract ${index}`);
  run.active = c;
  return c;
}

/** Apply a mission's outcome and end the day (rent, next board). */
export function finishMission(
  run: RunState,
  outcome: MissionOutcome,
  cfg: RunConfig,
  payMul: (d: DifficultyCode) => number,
  morality?: MoralityConfig,
): void {
  const c = run.active;
  if (!c) throw new Error('no active contract');
  run.active = null;
  if (outcome.usedRevive) run.revive = false;
  // Co-op: the run only ends if nobody came back. One death costs that player's kit and a bill.
  const coop = run.coop && outcome.partner ? outcome.partner : null;
  const allDead = outcome.died && (!coop || coop.died);
  const kills = outcome.conduct ? outcome.conduct.combatantKills + outcome.conduct.civilianKills + outcome.conduct.executions : 0;
  run.history = [
    ...(run.history ?? []),
    {
      day: run.day,
      mission: c.seed.mission,
      difficulty: c.seed.difficulty,
      params: c.seed.params,
      client: c.client,
      result: allDead ? 'died' : outcome.success ? 'done' : outcome.aborted ? 'aborted' : 'failed',
      payout: outcome.payout,
      kills,
      ...(c.story ? { story: c.story } : {}),
    },
  ];
  if (allDead) {
    run.over = { kind: 'killed', cause: outcome.reason ?? 'Killed on a job', daysSurvived: run.day - 1, verse: endVerse('killed', run.runSeed, run.day)?.id };
    addLog(run, `Day ${run.day}: ${coop ? 'both killed' : 'killed'} on the job.`, cfg);
    return;
  }
  if (coop) {
    [outcome.died, coop.died].forEach((died, who) => {
      if (died) {
        loseKit(run, who, cfg);
        addLog(run, `Day ${run.day}: P${who + 1} bled out. Patched up for ${money(cfg.coop?.deathMedicalBill ?? 0)}; their kit is gone.`, cfg);
      }
    });
    if (!coop.died && coop.wounds) run.coop!.partner.wounds = { ...coop.wounds };
  }
  let shift = 0;
  // The epilogue does not move the scale: the story has already decided.
  const story = c.story ? JOB_BY_ID[c.story] : undefined;
  if (outcome.conduct && morality && !story?.epilogue) shift = scaleShift(outcome.conduct, outcome.success, morality);
  // A job with no target (a story job against nobody's people) still counts with the client.
  if (cfg.factions && c.faction) {
    const before = run.standing ?? newStanding();
    run.standing = applyJob(before, c.faction, c.target ?? '', outcome.success, shift, cfg.factions);
    const moved = FACTIONS.map((f) => ({ f, d: Math.round(run.standing[f.id] - (before[f.id] ?? 0)) })).filter((x) => x.d !== 0);
    if (moved.length) addLog(run, `Day ${run.day}: ${moved.map((x) => `${x.f.short} ${x.d > 0 ? '+' : ''}${x.d}`).join(', ')}.`, cfg);
  }
  if (outcome.conduct && morality && !story?.epilogue) {
    run.morality = applyShift(run.morality ?? 0, shift, morality);
    if (shift !== 0) {
      const side = shift > 0 ? `Mercy +${shift}` : `Fear +${-shift}`;
      addLog(run, `Day ${run.day}: word gets around (${side}).`, cfg);
    }
  }
  if (outcome.wounds && !outcome.died) run.wounds = { ...outcome.wounds };
  if (outcome.heat && cfg.heat) {
    const added = Math.min(cfg.heat.maxPerMission, outcome.heat);
    run.heat = Math.min(cfg.heat.max, (run.heat ?? 0) + added);
    if (added >= 5) addLog(run, `Day ${run.day}: the job made noise (heat +${Math.round(added)}).`, cfg);
  }
  if (outcome.success && c.shark && run.debt && cfg.loan) {
    // The shark takes his cut first.
    const off = Math.min(run.debt.owed, Math.round(outcome.payout * cfg.loan.sharkFeeToDebt));
    run.debt.owed -= off;
    run.cash += outcome.payout - off;
    addLog(run, `Day ${run.day}: shark job done; ${money(off)} off the debt.`, cfg);
    if (run.debt.owed <= 0) run.debt = null;
  } else if (outcome.success || outcome.aborted) {
    // In the campaign most of it goes straight to the rent.
    const { rent, keep } = splitPay(outcome.payout, cfg);
    run.cash += keep;
    if (cfg.campaign) run.rentPaid = (run.rentPaid ?? 0) + rent;
    addLog(
      run,
      rent > 0
        ? `Day ${run.day}: ${outcome.success ? 'job done' : 'aborted'}, paid ${money(outcome.payout)}: ${money(rent)} rent, ${money(keep)} to spend.`
        : outcome.success
          ? `Day ${run.day}: job done for ${c.client}, +${money(outcome.payout)}.`
          : `Day ${run.day}: aborted the job, kept ${money(outcome.payout)}.`,
      cfg,
    );
  } else {
    addLog(run, `Day ${run.day}: job failed (${outcome.reason ?? 'no reason'}). No pay.`, cfg);
  }
  if (c.story && run.campaign) {
    const how = kills > 0 ? 'bodies' : outcome.alarm ? 'loud' : 'quiet';
    const cc = cfg.campaign;
    storyResult(
      run.campaign,
      c.story,
      { success: outcome.success, morality: run.morality ?? 0, how, ...(outcome.storyEnd ? { baal: outcome.storyEnd } : {}) },
      { bandAt: cc?.bandAt ?? 20, renameAt: cc?.renameAt ?? 60, finaleAt: cc?.finaleAt ?? 60 },
    );
    // The story is over: no evening, no rent.
    if (run.campaign.ending) return;
    // Baal is dead: the epilogue starts at once, the same day.
    if (run.campaign.chain) {
      run.board = storyBoard(run, cfg, payMul);
      return;
    }
  }
  endDay(run, cfg, payMul);
}

/** Quitting a mission part way counts as failing it. */
export function abandonMission(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): void {
  finishMission(run, { success: false, payout: 0, died: false, reason: 'walked away' }, cfg, payMul);
}

/** Evening: pay rent if due, then move to the next day. */
export function endDay(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): void {
  // The campaign has no rent day and no living costs: the rent came out of the job's pay.
  if (cfg.campaign) return closeDay(run, cfg, payMul);
  // Living costs come out every evening (you can go into debt; rent day is what evicts you).
  const upkeep = dailyUpkeep(run, cfg);
  run.cash = Math.round((run.cash - upkeep) * 100) / 100;
  addLog(run, `Day ${run.day}: living costs ${money(upkeep)}.`, cfg);
  if (run.day === run.rentDay) {
    const rent = rentAmount(run.rentCycle, cfg);
    if (run.cash < rent) {
      // Not evicted yet: one evening to borrow or pawn (settleRent or evict ends it).
      run.reckoning = { rent, day: run.day };
      addLog(run, `Day ${run.day}: rent of ${money(rent)} is due tonight and you are ${money(rent - run.cash)} short.`, cfg);
      return;
    }
    payRent(run, rent, cfg);
  }
  closeDay(run, cfg, payMul);
}

function payRent(run: RunState, rent: number, cfg: RunConfig): void {
  run.cash = Math.round((run.cash - rent) * 100) / 100;
  run.rentCycle++;
  run.rentDay += cfg.rentEvery;
  addLog(run, `Day ${run.day}: paid ${money(rent)} rent. Next rent ${money(rentAmount(run.rentCycle, cfg))} on day ${run.rentDay}.`, cfg);
}

/** Rent night: pay the rent once you have found the money, and the day ends as usual. */
export function settleRent(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): { ok: true } | { ok: false; reason: string } {
  const r = run.reckoning;
  if (!r) return { ok: false, reason: 'No rent is due' };
  if (run.cash < r.rent) return { ok: false, reason: `Still ${money(r.rent - run.cash)} short` };
  run.reckoning = null;
  payRent(run, r.rent, cfg);
  closeDay(run, cfg, payMul);
  return { ok: true };
}

/**
 * A campaign saved on rent night, from before the campaign stopped having a rent day: the night
 * passes as if the rent were paid (the cash is kept).
 */
export function skipRentNight(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): void {
  if (!run.reckoning) return;
  run.reckoning = null;
  closeDay(run, cfg, payMul);
}

/** Rent night: give up the flat. The run ends in eviction, counting that day. */
export function evict(run: RunState, cfg: RunConfig): void {
  const r = run.reckoning ?? { rent: rentAmount(run.rentCycle, cfg), day: run.day };
  run.reckoning = null;
  run.over = {
    kind: 'evicted',
    cause: `Could not pay ${money(r.rent)} rent on day ${r.day} (had ${money(run.cash)})`,
    daysSurvived: r.day,
  };
  addLog(run, `Day ${r.day}: could not pay the rent.`, cfg);
}

/** The night after rent: the shark, faction hits, heat, then the next day's board. */
function closeDay(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): void {
  // The loan shark: late payments grow fast, and then his men come for you.
  if (run.debt && cfg.loan && run.day >= run.debt.dueDay) {
    const late = run.day - run.debt.dueDay;
    if (late >= cfg.loan.maxLateDays) {
      run.over = { kind: 'shark', cause: `The loan shark's men came to collect ${money(run.debt.owed)}`, daysSurvived: run.day, verse: endVerse('shark', run.runSeed, run.day)?.id };
      addLog(run, `Day ${run.day}: the loan shark ran out of patience.`, cfg);
      return;
    }
    run.debt.owed = Math.round(run.debt.owed * (1 + cfg.loan.lateInterest));
    addLog(run, `Day ${run.day}: the shark is waiting. You owe ${money(run.debt.owed)}.`, cfg);
  }
  // Factions that hate you send people to your door.
  if (cfg.factions) {
    const fc = cfg.factions;
    const rng = new Rng(deriveSeed(run.runSeed, `hit-${run.day}`));
    const who = hitTonight(run.standing ?? newStanding(), rng, fc);
    if (who) {
      const lost = Math.min(Math.max(0, run.cash), rng.int(fc.hitCash[0], fc.hitCash[1]));
      run.cash -= lost;
      for (let who = 0; who < runPlayers(run); who++) {
        const w = woundsOf(run, who);
        setWounds(run, who, { ...w, arm: w.arm + rng.int(0, fc.hitWounds[1]), leg: w.leg + rng.int(fc.hitWounds[0], fc.hitWounds[1]) });
      }
      addLog(run, `Day ${run.day}: the ${FACTION_BY_ID[who].name} sent men to your door. Lost ${money(lost)}, hurt.`, cfg);
    }
  }
  if (cfg.heat) run.heat = Math.max(0, (run.heat ?? 0) - cfg.heat.decayPerDay);
  run.day++;
  // The campaign offers its story job and nothing else: no other contracts, no shark jobs.
  if (run.campaign) run.board = storyBoard(run, cfg, payMul);
  else {
    run.board = generateBoard(run.runSeed, run.day, cfg, payMul, run.heat ?? 0, run.standing ?? newStanding());
    if (run.debt) run.board = withSharkJob(run.board, run.runSeed, run.day, cfg, payMul);
  }
  run.recon = {};
}

/** Food, transport, phone; untreated wounds add painkillers. */
export function dailyUpkeep(run: RunState, cfg: RunConfig): number {
  const points = (w: CarriedWounds) => w.arm + w.leg + w.torso + (w.stomach ?? 0);
  let cost = cfg.upkeep + cfg.upkeepPerWound * points(run.wounds ?? noCarriedWounds());
  if (run.coop) cost += cfg.upkeep * (cfg.coop?.upkeepShare ?? 1) + cfg.upkeepPerWound * points(run.coop.partner.wounds);
  return Math.round(cost * 100) / 100;
}

/** Co-op: a player who bled out comes back next day with a starter kit, no wounds, and a bill. */
function loseKit(run: RunState, who: number, cfg: RunConfig): void {
  const fresh = cfg.coop ? newKit(cfg.coop.shop) : null;
  if (fresh) {
    if (who > 0 && run.coop) run.coop.partner.kit = fresh;
    else run.kit = fresh;
  }
  setWounds(run, who, noCarriedWounds());
  run.cash -= cfg.coop?.deathMedicalBill ?? 0;
}

/** Pay the clinic to treat wound points. */
export function treatWounds(
  run: RunState,
  zone: keyof CarriedWounds,
  points: number,
  pricePerPoint: number,
  who = 0,
): { ok: true } | { ok: false; reason: string } {
  const wounds = woundsOf(run, who);
  const have = wounds[zone] ?? 0;
  const n = Math.min(points, have);
  if (n <= 0) return { ok: false, reason: 'Nothing to treat' };
  const cost = n * pricePerPoint;
  if (run.cash < cost) return { ok: false, reason: `Not enough cash (${money(cost)})` };
  run.cash -= cost;
  setWounds(run, who, { ...wounds, [zone]: have - n });
  return { ok: true };
}

/**
 * While you owe the shark, one contract on the board is his: a harder job with a modifier or two,
 * whose pay goes mostly off your debt.
 */
export function withSharkJob(board: Contract[], runSeed: string, day: number, cfg: RunConfig, payMul: (d: DifficultyCode) => number): Contract[] {
  const rng = new Rng(deriveSeed(runSeed, `shark-${day}`));
  // A step harder than anything else on the board, but never past the day's cap.
  const cap = capForDay(day, cfg);
  const hardest = Math.min(maxTierForDay(day, cfg), Math.max(...board.map((c) => DIFF_ORDER.indexOf(c.seed.difficulty))) + 1);
  const difficulty = DIFF_ORDER[hardest];
  const mission = rng.pick((Object.keys(MISSION_TYPES) as MissionCode[]).filter((m) => !cap?.noKinds?.includes(MISSION_TYPES[m].kind)));
  const params = rng.shuffle(Object.keys(MISSION_PARAMS)).slice(0, rng.int(1, 2)).sort();
  const base = pickBase(rng, (b) => ({ base: b, difficulty, mission, params }), cfg, cap);
  const seed: SeedInfo = { base, difficulty, mission, params };
  const fee = Math.round(contractFee(mission, payMul(difficulty), modifierBonus(params, cfg.modifiers?.pay)) * 1.5);
  const out = [...board];
  out[rng.int(0, out.length - 1)] = { seed, client: 'The loan shark', fee, shark: true };
  return out;
}

/**
 * How much more the shark will lend today (what you get in hand, before interest). Nothing while you
 * are late; otherwise up to his cap on what you owe, which grows with the rent.
 */
export function sharkWillLend(run: RunState, cfg: LoanConfig, rent: number): number {
  if (run.debt && run.day > run.debt.dueDay) return 0;
  if (!cfg.maxOwedRentMul) return Infinity;
  const room = rent * cfg.maxOwedRentMul - (run.debt?.owed ?? 0);
  return Math.max(0, Math.floor(room / (1 + cfg.interest) / 10) * 10);
}

/**
 * Borrow from the loan shark. Interest is added up front; it is due in a few days. Pass the current
 * rent to apply his limit (sharkWillLend).
 */
export function borrow(run: RunState, amount: number, cfg: LoanConfig, rent?: number): { ok: true } | { ok: false; reason: string } {
  if (amount <= 0) return { ok: false, reason: 'Nothing to borrow' };
  if (rent !== undefined) {
    const most = sharkWillLend(run, cfg, rent);
    if (most <= 0) return { ok: false, reason: run.debt && run.day > run.debt.dueDay ? 'You are late: he will not lend you more' : 'He will not lend you more' };
    if (amount > most) return { ok: false, reason: `He will only lend you ${money(most)} more` };
  }
  const owed = Math.round(amount * (1 + cfg.interest));
  run.cash += amount;
  run.debt = run.debt ? { owed: run.debt.owed + owed, dueDay: run.debt.dueDay } : { owed, dueDay: run.day + cfg.dueDays };
  return { ok: true };
}

export function repay(run: RunState, amount: number): { ok: true } | { ok: false; reason: string } {
  if (!run.debt) return { ok: false, reason: 'You owe nothing' };
  const pay = Math.min(amount, run.debt.owed);
  if (run.cash < pay) return { ok: false, reason: `Not enough cash (${money(pay)})` };
  run.cash -= pay;
  run.debt.owed -= pay;
  if (run.debt.owed <= 0) run.debt = null;
  return { ok: true };
}

/** The pawn shop takes the revive back for a share of its price. */
export function sellRevive(run: RunState, price: number, share: number): { ok: true } | { ok: false; reason: string } {
  if (!run.revive) return { ok: false, reason: 'You do not carry one' };
  run.revive = false;
  run.cash += Math.round(price * share);
  return { ok: true };
}

export function buyRevive(run: RunState, price: number): { ok: true } | { ok: false; reason: string } {
  if (run.revive) return { ok: false, reason: 'You already carry one' };
  if (run.cash < price) return { ok: false, reason: `Not enough cash (${money(price)})` };
  run.cash -= price;
  run.revive = true;
  return { ok: true };
}

/** A compact summary of a finished run, for the balance log. */
export function runSummary(run: RunState) {
  const h = run.history ?? [];
  return {
    runSeed: run.runSeed,
    daily: run.daily,
    days: run.over?.daysSurvived ?? run.day - 1,
    end: run.over?.kind ?? 'ongoing',
    cause: run.over?.cause ?? null,
    cash: run.cash,
    earned: h.reduce((s, d) => s + d.payout, 0),
    jobs: { done: h.filter((d) => d.result === 'done').length, failed: h.filter((d) => d.result === 'failed').length, aborted: h.filter((d) => d.result === 'aborted').length },
    kills: h.reduce((s, d) => s + d.kills, 0),
    reputation: run.morality ?? 0,
    upgrades: run.upgrades ?? [],
    choices: h.map((d) => `${d.day}:${d.mission}-${d.difficulty}${d.params.length ? '-' + d.params.join('+') : ''}:${d.result}`),
  };
}

/** Buy an upgrade; it lasts the rest of the run. */
export function buyUpgrade(run: RunState, id: string, price: number): { ok: true } | { ok: false; reason: string } {
  if (run.upgrades.includes(id)) return { ok: false, reason: 'Already owned' };
  if (run.cash < price) return { ok: false, reason: `Not enough cash (${money(price)})` };
  run.cash -= price;
  run.upgrades = [...run.upgrades, id];
  return { ok: true };
}

/** Buy recon for one of today's contracts. */
export function buyRecon(run: RunState, index: number, id: string, price: number): { ok: true } | { ok: false; reason: string } {
  if (!run.board[index]) return { ok: false, reason: 'No such contract' };
  const have = run.recon[index] ?? [];
  if (have.includes(id)) return { ok: false, reason: 'Already bought' };
  if (run.cash < price) return { ok: false, reason: `Not enough cash (${money(price)})` };
  run.cash -= price;
  run.recon = { ...run.recon, [index]: [...have, id] };
  return { ok: true };
}

/** Check a parsed save looks like a run we can continue. */
export function isRunState(x: unknown): x is RunState {
  const r = x as RunState;
  return !!r && r.version === 2 && typeof r.day === 'number' && typeof r.cash === 'number' && Array.isArray(r.board) && !!r.kit;
}
