import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import type { DifficultyCode } from '../src/data/missionTags';
import { completeStep, extract, payout, startMission } from '../src/logic/mission';
import {
  abandonMission,
  acceptContract,
  daysUntilRent,
  finishMission,
  generateBoard,
  isRunState,
  newRun,
  rentAmount,
  dailyUpkeep,
  treatWounds,
  buyRecon,
  tierForDay,
  type MissionOutcome,
  type RunState,
} from '../src/logic/run';
import { formatSeed, parseSeedString } from '../src/logic/seed';

const R = CONFIG.run;
const payMul = (d: DifficultyCode) => CONFIG.difficulty[d].payMul;
const win = (pay = 1000): MissionOutcome => ({ success: true, payout: pay, died: false, reason: null });
const lose: MissionOutcome = { success: false, payout: 0, died: false, reason: 'The hostage was killed' };

/** Take the first contract and apply an outcome. */
function play(run: RunState, outcome: MissionOutcome = win()) {
  acceptContract(run, 0);
  finishMission(run, outcome, R, payMul);
}

describe('contract board', () => {
  it('offers boardSize contracts, the same for the same run seed and day', () => {
    const a = generateBoard('RUNSEED', 3, R, payMul);
    expect(a).toHaveLength(R.boardSize);
    expect(generateBoard('RUNSEED', 3, R, payMul)).toEqual(a);
    expect(generateBoard('RUNSEED', 4, R, payMul)).not.toEqual(a);
    expect(generateBoard('OTHER', 3, R, payMul)).not.toEqual(a);
  });

  it('contracts are valid seeds with different difficulties and the fee the mission pays', () => {
    const board = generateBoard('RUNSEED', 1, R, payMul);
    expect(new Set(board.map((c) => c.seed.difficulty)).size).toBe(3);
    for (const c of board) {
      const parsed = parseSeedString(formatSeed(c.seed));
      expect(parsed.ok && parsed.seed).toEqual(c.seed);
      const m = startMission(c.seed.mission);
      for (const s of m.objective.steps) if (s.id !== 'extract') completeStep(m, s.id);
      extract(m);
      expect(payout(m, payMul(c.seed.difficulty)).fee).toBe(c.fee);
    }
  });

  it('gets harder as the days go on', () => {
    expect(tierForDay(1, R)).toBeLessThan(tierForDay(R.tierDays * 2 + 1, R));
    const order = ['ESY', 'MDM', 'HRD', 'PSB'];
    const avg = (day: number) =>
      generateBoard('RUNSEED', day, R, payMul).reduce((s, c) => s + order.indexOf(c.seed.difficulty), 0) / R.boardSize;
    expect(avg(R.tierDays * 2 + 1)).toBeGreaterThan(avg(1));
  });
});

describe('days and rent', () => {
  it('starts on day 1 with starting cash and rent due on day rentEvery', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    expect(run.day).toBe(1);
    expect(run.cash).toBe(R.startingCash);
    expect(daysUntilRent(run)).toBe(R.rentEvery - 1);
  });

  it('a mission takes the day and success pays', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    play(run, win(750));
    expect(run.day).toBe(2);
    expect(run.cash).toBe(R.startingCash + 750 - R.upkeep);
    expect(run.active).toBeNull();
    expect(run.board).toEqual(generateBoard('RUNSEED', 2, R, payMul));
  });

  it('a failed mission still takes the day but pays nothing', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    play(run, lose);
    expect(run.day).toBe(2);
    expect(run.cash).toBe(R.startingCash - R.upkeep);
    expect(run.over).toBeNull();
  });

  it('rent is taken at the end of the rent day and rises each cycle', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    for (let d = 1; d < R.rentEvery; d++) play(run, win(1000));
    expect(run.day).toBe(R.rentEvery);
    const before = run.cash;
    play(run, win(1000));
    expect(run.cash).toBe(before + 1000 - R.upkeep - rentAmount(0, R));
    expect(run.rentDay).toBe(R.rentEvery * 2);
    expect(rentAmount(1, R)).toBeGreaterThan(rentAmount(0, R));
  });

  it('not enough cash on rent day ends the run in eviction, counting that day', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    for (let d = 1; d <= R.rentEvery; d++) play(run, lose);
    expect(run.over?.kind).toBe('evicted');
    expect(run.over?.daysSurvived).toBe(R.rentEvery);
    expect(run.over?.cause).toContain('rent');
  });

  it('dying ends the run; the day you die on does not count', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    play(run);
    play(run);
    play(run, { success: false, payout: 0, died: true, reason: 'Head shot by Guard 2' });
    expect(run.over).toEqual({ kind: 'killed', cause: 'Head shot by Guard 2', daysSurvived: 2 });
  });

  it('walking away from a contract counts as a failed day', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    acceptContract(run, 1);
    abandonMission(run, R, payMul);
    expect(run.day).toBe(2);
    expect(run.cash).toBe(R.startingCash - R.upkeep);
  });

  it('cannot take two contracts at once or play on after the run ends', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    acceptContract(run, 0);
    expect(() => acceptContract(run, 1)).toThrow();
    finishMission(run, { success: false, payout: 0, died: true, reason: 'x' }, R, payMul);
    expect(() => acceptContract(run, 0)).toThrow();
  });

  it('a run survives a save and load as JSON', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    play(run);
    acceptContract(run, 2);
    const loaded = JSON.parse(JSON.stringify(run));
    expect(isRunState(loaded)).toBe(true);
    expect(loaded).toEqual(run);
    expect(isRunState({ version: 1, day: 1, cash: 0, board: [] })).toBe(false); // old saves are not continued
  });
});

describe('reputation', () => {
  it('each mission moves the Fear / Professionalism scale by your conduct', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    expect(run.morality).toBe(0);
    acceptContract(run, 0);
    finishMission(run, { ...win(), conduct: { combatantKills: 4, civilianKills: 1, executions: 0, nonLethal: 0, surrenders: 0 } }, R, payMul, CONFIG.morality);
    expect(run.morality).toBe(4 * CONFIG.morality.combatantKill + CONFIG.morality.civilianKill);
    expect(run.log.some((l) => l.includes('Fear'))).toBe(true);
    acceptContract(run, 0);
    finishMission(run, { ...win(), conduct: { combatantKills: 0, civilianKills: 0, executions: 0, nonLethal: 2, surrenders: 3 } }, R, payMul, CONFIG.morality);
    expect(run.morality).toBeGreaterThan(-31);
  });
});

describe('costs between missions', () => {
  it('living costs every evening, more with untreated wounds', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    expect(dailyUpkeep(run, R)).toBe(R.upkeep);
    run.wounds = { arm: 2, leg: 1, torso: 1 };
    expect(dailyUpkeep(run, R)).toBe(R.upkeep + 4 * R.upkeepPerWound);
  });

  it('wounds come home from the mission and stay until treated', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    acceptContract(run, 0);
    finishMission(run, { ...win(), wounds: { arm: 3, leg: 0, torso: 1 } }, R, payMul);
    expect(run.wounds).toEqual({ arm: 3, leg: 0, torso: 1 });
    run.cash = 1000;
    expect(treatWounds(run, 'arm', 2, 70).ok).toBe(true);
    expect(run.wounds.arm).toBe(1);
    expect(run.cash).toBe(860);
    expect(treatWounds(run, 'leg', 1, 70).ok).toBe(false);
    run.cash = 10;
    expect(treatWounds(run, 'torso', 1, 110).ok).toBe(false);
  });

  it('recon is bought per contract and resets with the new board', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    expect(buyRecon(run, 1, 'guards', 40).ok).toBe(true);
    expect(buyRecon(run, 1, 'guards', 40).ok).toBe(false);
    expect(run.cash).toBe(R.startingCash - 40);
    expect(run.recon[1]).toEqual(['guards']);
    acceptContract(run, 1);
    finishMission(run, win(), R, payMul);
    expect(run.recon).toEqual({});
  });
});
