// A run: days, cash, rent and the contract board. No Phaser and no storage here.
//
// Each day you take one contract from the board. The mission takes the day. At the end of a
// rent day the rent is taken from your cash, or the run ends in eviction. Dying ends the run.
// The board for any day comes from the run seed, so a run is reproducible from its seed.
import { CLIENTS } from '../data/clients';
import { DIFFICULTIES, MISSION_PARAMS, MISSION_TYPES, type DifficultyCode, type MissionCode } from '../data/missionTags';
import { newKit, type Kit, type ShopConfig } from './kit';
import { contractFee } from './mission';
import { applyShift, scaleShift, type Conduct, type MoralityConfig } from './morale';
import { Rng } from './rng';
import { baseCode, deriveSeed, type SeedInfo } from './seed';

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
}

export interface GameOver {
  kind: 'killed' | 'evicted';
  cause: string;
  daysSurvived: number;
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
  morality: number; // -100 Fear .. +100 Professionalism
  wounds: CarriedWounds; // wounds you carry between days until treated
  recon: Record<number, string[]>; // recon bought for today's contracts (board index -> recon ids)
  heat: number; // 0..100
  upgrades: string[]; // upgrade ids bought this run
}

/** Wound points that last between missions. */
export interface CarriedWounds {
  arm: number;
  leg: number;
  torso: number; // bleeding
}

export const noCarriedWounds = (): CarriedWounds => ({ arm: 0, leg: 0, torso: 0 });

export interface MissionOutcome {
  success: boolean;
  payout: number; // total, including bonuses
  died: boolean;
  reason: string | null; // why it failed (death cause, hostage killed, ...)
  conduct?: Conduct; // what you did, for the Fear / Professionalism scale
  wounds?: CarriedWounds; // the wounds you came home with
  heat?: number; // heat this mission drew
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
): Contract[] {
  const rng = new Rng(deriveSeed(runSeed, `board-${day}`));
  const tier = tierForDay(day, cfg) + heatTiers(heat, cfg.heat);
  // With too much heat, the security firms will not touch you.
  const clients = cfg.heat && heat >= cfg.heat.securityRefuseAt ? CLIENTS.filter((c) => c.kind !== 'security') : CLIENTS;
  const paramCodes = Object.keys(MISSION_PARAMS);
  const codes = Object.keys(MISSION_TYPES) as MissionCode[];
  const kinds = [...new Set(codes.map((c) => MISSION_TYPES[c].kind))];
  const board: Contract[] = [];
  for (let i = 0; i < cfg.boardSize; i++) {
    // Spread around the day's tier: one safer, one on par, one riskier (clamped at the ends).
    const offset = (i % 3) - 1;
    const difficulty = DIFF_ORDER[Math.max(0, Math.min(DIFF_ORDER.length - 1, tier + offset))];
    const kind = rng.pick(kinds);
    const mission = rng.pick(codes.filter((c) => MISSION_TYPES[c].kind === kind));
    // Modifiers: more likely as the days go on.
    let count = 0;
    if (cfg.modifiers) {
      const roll = rng.next();
      count = cfg.modifiers.chance.filter((c) => roll < c + cfg.modifiers!.chancePerDay * (day - 1)).length;
    }
    const params = rng.shuffle(paramCodes).slice(0, count).sort();
    const seed: SeedInfo = { base: baseCode(rng.int(0, 0xffffffff)), difficulty, mission, params };
    const fee = contractFee(mission, payMul(difficulty), modifierBonus(params, cfg.modifiers?.pay));
    board.push({ seed, client: rng.pick(clients).name, fee });
  }
  return rng.shuffle(board);
}

export function newRun(
  runSeed: string,
  cfg: RunConfig,
  payMul: (d: DifficultyCode) => number,
  shop: ShopConfig,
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
  };
}

function addLog(run: RunState, line: string, cfg: RunConfig): void {
  run.log.push(line);
  if (run.log.length > cfg.logLength) run.log.splice(0, run.log.length - cfg.logLength);
}

/** Take a contract from today's board. */
export function acceptContract(run: RunState, index: number): Contract {
  if (run.over) throw new Error('the run is over');
  if (run.active) throw new Error('already on a contract');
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
  if (outcome.died) {
    run.over = { kind: 'killed', cause: outcome.reason ?? 'Killed on a job', daysSurvived: run.day - 1 };
    addLog(run, `Day ${run.day}: killed on the job.`, cfg);
    return;
  }
  if (outcome.conduct && morality) {
    const shift = scaleShift(outcome.conduct, outcome.success, morality);
    run.morality = applyShift(run.morality ?? 0, shift, morality);
    if (shift !== 0) {
      const side = shift > 0 ? `Professionalism +${shift}` : `Fear +${-shift}`;
      addLog(run, `Day ${run.day}: word gets around (${side}).`, cfg);
    }
  }
  if (outcome.wounds) run.wounds = { ...outcome.wounds };
  if (outcome.heat && cfg.heat) {
    const added = Math.min(cfg.heat.maxPerMission, outcome.heat);
    run.heat = Math.min(cfg.heat.max, (run.heat ?? 0) + added);
    if (added >= 5) addLog(run, `Day ${run.day}: the job made noise (heat +${Math.round(added)}).`, cfg);
  }
  if (outcome.success) {
    run.cash += outcome.payout;
    addLog(run, `Day ${run.day}: job done for ${c.client}, +${money(outcome.payout)}.`, cfg);
  } else {
    addLog(run, `Day ${run.day}: job failed (${outcome.reason ?? 'no reason'}). No pay.`, cfg);
  }
  endDay(run, cfg, payMul);
}

/** Quitting a mission part way counts as failing it. */
export function abandonMission(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): void {
  finishMission(run, { success: false, payout: 0, died: false, reason: 'walked away' }, cfg, payMul);
}

/** Evening: pay rent if due, then move to the next day. */
export function endDay(run: RunState, cfg: RunConfig, payMul: (d: DifficultyCode) => number): void {
  // Living costs come out every evening (you can go into debt; rent day is what evicts you).
  const upkeep = dailyUpkeep(run, cfg);
  run.cash = Math.round((run.cash - upkeep) * 100) / 100;
  addLog(run, `Day ${run.day}: living costs ${money(upkeep)}.`, cfg);
  if (run.day === run.rentDay) {
    const rent = rentAmount(run.rentCycle, cfg);
    if (run.cash < rent) {
      run.over = {
        kind: 'evicted',
        cause: `Could not pay ${money(rent)} rent on day ${run.day} (had ${money(run.cash)})`,
        daysSurvived: run.day,
      };
      addLog(run, `Day ${run.day}: could not pay the rent.`, cfg);
      return;
    }
    run.cash -= rent;
    run.rentCycle++;
    run.rentDay += cfg.rentEvery;
    addLog(run, `Day ${run.day}: paid ${money(rent)} rent. Next rent ${money(rentAmount(run.rentCycle, cfg))} on day ${run.rentDay}.`, cfg);
  }
  if (cfg.heat) run.heat = Math.max(0, (run.heat ?? 0) - cfg.heat.decayPerDay);
  run.day++;
  run.board = generateBoard(run.runSeed, run.day, cfg, payMul, run.heat ?? 0);
  run.recon = {};
}

/** Food, transport, phone; untreated wounds add painkillers. */
export function dailyUpkeep(run: RunState, cfg: RunConfig): number {
  const w = run.wounds ?? noCarriedWounds();
  return cfg.upkeep + cfg.upkeepPerWound * (w.arm + w.leg + w.torso);
}

/** Pay the clinic to treat wound points. */
export function treatWounds(
  run: RunState,
  zone: keyof CarriedWounds,
  points: number,
  pricePerPoint: number,
): { ok: true } | { ok: false; reason: string } {
  const have = run.wounds[zone];
  const n = Math.min(points, have);
  if (n <= 0) return { ok: false, reason: 'Nothing to treat' };
  const cost = n * pricePerPoint;
  if (run.cash < cost) return { ok: false, reason: `Not enough cash (${money(cost)})` };
  run.cash -= cost;
  run.wounds = { ...run.wounds, [zone]: have - n };
  return { ok: true };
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
