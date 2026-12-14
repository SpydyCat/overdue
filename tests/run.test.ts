import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { DIFFICULTIES, MISSION_TYPES, type DifficultyCode } from '../src/data/missionTags';
import { buildingFor } from '../src/buildingFor';
import { completeStep, contractFee, extract, payout, startMission } from '../src/logic/mission';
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
  buyUpgrade,
  borrow,
  evict,
  settleRent,
  sharkWillLend,
  sellRevive,
  repay,
  buyRevive,
  runSummary,
  tierForDay,
  withSharkJob,
  capForDay,
  type MissionOutcome,
  type RunState,
} from '../src/logic/run';
import { formatSeed, parseSeedString } from '../src/logic/seed';
import { noConduct } from '../src/logic/morale';
import { endVerse, verseById } from '../src/logic/verses';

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
    const order = Object.keys(DIFFICULTIES);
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

  it('not enough cash on rent day opens rent night; giving up evicts you, counting that day', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    for (let d = 1; d <= R.rentEvery; d++) play(run, lose);
    expect(run.over).toBeNull();
    expect(run.reckoning).toEqual({ rent: rentAmount(0, R), day: R.rentEvery });
    expect(run.day).toBe(R.rentEvery); // the day is held open
    expect(() => acceptContract(run, 0)).toThrow();
    expect(settleRent(run, R, payMul).ok).toBe(false);
    evict(run, R);
    expect(run.reckoning).toBeNull();
    expect(run.over?.kind).toBe('evicted');
    expect(run.over?.daysSurvived).toBe(R.rentEvery);
    expect(run.over?.cause).toContain('rent');
  });

  it('finding the money on rent night pays the rent and ends the day as usual', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    for (let d = 1; d <= R.rentEvery; d++) play(run, lose);
    const before = run.cash;
    run.cash += 2000; // borrowed or pawned
    expect(settleRent(run, R, payMul).ok).toBe(true);
    expect(run.reckoning).toBeNull();
    expect(run.over).toBeNull();
    expect(run.cash).toBe(before + 2000 - rentAmount(0, R));
    expect(run.day).toBe(R.rentEvery + 1);
    expect(run.rentCycle).toBe(1);
    expect(run.rentDay).toBe(R.rentEvery * 2);
    expect(run.board).toHaveLength(R.boardSize);
  });

  it('dying ends the run; the day you die on does not count', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    play(run);
    play(run);
    play(run, { success: false, payout: 0, died: true, reason: 'Head shot by Guard 2' });
    expect(run.over).toEqual({ kind: 'killed', cause: 'Head shot by Guard 2', daysSurvived: 2, verse: endVerse('killed', 'RUNSEED', 3)!.id });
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
  it('each mission moves the Fear / Mercy scale by your conduct', () => {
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
    run.wounds = { arm: 2, leg: 1, torso: 1, stomach: 0 };
    expect(dailyUpkeep(run, R)).toBe(R.upkeep + 4 * R.upkeepPerWound);
  });

  it('wounds come home from the mission and stay until treated', () => {
    const run = newRun('RUNSEED', R, payMul, CONFIG.shop);
    acceptContract(run, 0);
    finishMission(run, { ...win(), wounds: { arm: 3, leg: 0, torso: 1, stomach: 0 } }, R, payMul);
    expect(run.wounds).toEqual({ arm: 3, leg: 0, torso: 1, stomach: 0 });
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

describe('early days', () => {
  const order = Object.keys(DIFFICULTIES);
  const guardCount = (s: Parameters<typeof buildingFor>[0]) => buildingFor(s).data.guards.length;
  const RC = { ...R, heat: CONFIG.heat, modifiers: CONFIG.modifiers, loan: CONFIG.loan, guardCount };
  const runSeeds = Array.from({ length: 15 }, (_, i) => `EARLY${i}`);

  it('never offers a job past the day cap, even with heat or a shark job', () => {
    for (const rs of runSeeds) {
      for (let day = 1; day <= 6; day++) {
        const cap = capForDay(day, RC)!;
        const board = withSharkJob(generateBoard(rs, day, RC, payMul, CONFIG.heat.max), rs, day, RC, payMul);
        for (const c of board) {
          expect(order.indexOf(c.seed.difficulty), `${rs} day ${day} ${formatSeed(c.seed)}`).toBeLessThanOrEqual(order.indexOf(cap.maxDifficulty));
          expect(cap.noKinds ?? []).not.toContain(MISSION_TYPES[c.seed.mission].kind);
          if (!c.shark) expect(c.seed.params.length).toBeLessThanOrEqual(cap.maxModifiers);
        }
      }
    }
  }, 30000);

  it('day 1 jobs are small: no modifiers and few guards', () => {
    const cap = capForDay(1, RC)!;
    const boards = runSeeds.map((rs) => generateBoard(rs, 1, RC, payMul));
    for (const c of boards.flat()) {
      expect(c.seed.params).toEqual([]);
      expect(guardCount(c.seed), formatSeed(c.seed)).toBeLessThanOrEqual(cap.maxGuards!);
    }
    // Every day-1 board has a Rookie or Easy option.
    for (const b of boards) expect(b.some((c) => order.indexOf(c.seed.difficulty) <= order.indexOf('ESY'))).toBe(true);
  }, 30000);

  it('the board still climbs to Impossible later in a run', () => {
    const late = runSeeds.flatMap((rs) => generateBoard(rs, 14, RC, payMul));
    expect(late.some((c) => c.seed.difficulty === 'PSB')).toBe(true);
    expect(late.some((c) => c.seed.difficulty === 'VTR')).toBe(true);
  });
});

describe('heat, modifiers and upgrades', () => {
  const RC = { ...R, heat: CONFIG.heat, modifiers: CONFIG.modifiers };
  const order = Object.keys(DIFFICULTIES);
  const avgTier = (heat: number) => {
    let sum = 0;
    for (let d = 1; d <= 20; d++) for (const c of generateBoard('RUNSEED', d, RC, payMul, heat)) sum += order.indexOf(c.seed.difficulty);
    return sum / 60;
  };

  it('heat makes the board harder and drives security firms away', () => {
    expect(avgTier(CONFIG.heat.tierAt[1])).toBeGreaterThan(avgTier(0));
    const hot = Array.from({ length: 20 }, (_, d) => generateBoard('RUNSEED', d + 1, RC, payMul, 90)).flat();
    const securityNames = ['Halberd Security', 'Cordon Group', 'Northline Risk'];
    expect(hot.some((c) => securityNames.includes(c.client))).toBe(false);
  });

  it('heat rises with a messy job and falls by the day', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    acceptContract(run, 0);
    finishMission(run, { ...win(), heat: 20 }, RC, payMul);
    expect(run.heat).toBe(20 - CONFIG.heat.decayPerDay);
    acceptContract(run, 0);
    finishMission(run, { ...win(), heat: 500 }, RC, payMul);
    expect(run.heat).toBeLessThanOrEqual(20 - CONFIG.heat.decayPerDay + CONFIG.heat.maxPerMission);
  });

  it('modifiers appear more as days go on, are valid seed tags, and pay extra', () => {
    const early = Array.from({ length: 10 }, (_, d) => generateBoard('RUNSEED', d + 1, RC, payMul)).flat();
    const late = Array.from({ length: 10 }, (_, d) => generateBoard('RUNSEED', d + 30, RC, payMul)).flat();
    const count = (b: typeof early) => b.reduce((s, c) => s + c.seed.params.length, 0);
    expect(count(late)).toBeGreaterThan(count(early));
    for (const c of late) {
      const parsed = parseSeedString(formatSeed(c.seed));
      expect(parsed.ok && parsed.seed).toEqual(c.seed);
      if (c.seed.params.length) {
        const plain = contractFee(c.seed.mission, payMul(c.seed.difficulty));
        expect(c.fee).toBeGreaterThan(plain);
      }
    }
  });

  it('upgrades are bought once', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    run.cash = 1000;
    expect(buyUpgrade(run, 'silent', 450).ok).toBe(true);
    expect(buyUpgrade(run, 'silent', 450).ok).toBe(false);
    expect(run.cash).toBe(550);
    expect(run.upgrades).toEqual(['silent']);
  });
});

describe('safety nets', () => {
  const RC = { ...R, heat: CONFIG.heat, modifiers: CONFIG.modifiers, loan: CONFIG.loan };
  const L = CONFIG.loan;

  it('the loan shark lends at brutal interest and puts his jobs on the board', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    borrow(run, 1000, L);
    expect(run.cash).toBe(R.startingCash + 1000);
    expect(run.debt).toEqual({ owed: 1400, dueDay: 1 + L.dueDays });
    acceptContract(run, 0);
    finishMission(run, lose, RC, payMul);
    expect(run.board.filter((c) => c.shark)).toHaveLength(1);
    const shark = run.board.find((c) => c.shark)!;
    expect(shark.seed.params.length).toBeGreaterThan(0);
  });

  it('a shark job pays off the debt first', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    borrow(run, 300, L);
    acceptContract(run, 0);
    finishMission(run, lose, RC, payMul);
    const i = run.board.findIndex((c) => c.shark);
    const owed = run.debt!.owed;
    acceptContract(run, i);
    finishMission(run, win(1000), RC, payMul);
    expect(run.debt === null || run.debt.owed < owed).toBe(true);
  });

  it('late payments grow, and then his men come for you', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    run.cash = 100000; // no eviction, only the shark
    borrow(run, 500, L);
    let owedOnDue = 0;
    while (!run.over && run.day < 20) {
      if (run.day === run.debt?.dueDay) owedOnDue = run.debt.owed;
      acceptContract(run, 0);
      finishMission(run, lose, RC, payMul);
    }
    expect(owedOnDue).toBe(700);
    expect(run.over?.kind).toBe('shark');
    expect(run.over?.daysSurvived).toBe(1 + L.dueDays + L.maxLateDays);
    expect(verseById(run.over?.verse)?.theme).toBe('debt');
  });

  it('the shark caps what you owe by the rent, and lends nothing while you are late', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    const rent = rentAmount(0, R);
    const most = sharkWillLend(run, L, rent);
    expect(most).toBeGreaterThan(0);
    expect(Math.round(most * (1 + L.interest))).toBeLessThanOrEqual(rent * L.maxOwedRentMul);
    expect(borrow(run, most + 10, L, rent).ok).toBe(false);
    expect(borrow(run, most, L, rent).ok).toBe(true);
    expect(sharkWillLend(run, L, rent)).toBeLessThan(50);
    run.day = run.debt!.dueDay + 1;
    expect(sharkWillLend(run, L, rent * 10)).toBe(0);
  });

  it('the pawn shop takes the revive back', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    expect(sellRevive(run, 900, 0.4).ok).toBe(false);
    run.revive = true;
    expect(sellRevive(run, 900, 0.4).ok).toBe(true);
    expect(run.revive).toBe(false);
    expect(run.cash).toBe(R.startingCash + 360);
  });

  it('repaying clears the debt', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    borrow(run, 300, L);
    expect(repay(run, 1000).ok).toBe(true);
    expect(run.debt).toBeNull();
    expect(run.cash).toBe(R.startingCash + 300 - 420);
  });

  it('aborting pays part of the fee; it still counts as not done', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    acceptContract(run, 0);
    finishMission(run, { success: false, payout: 100, died: false, reason: 'aborted', aborted: true }, RC, payMul);
    expect(run.cash).toBe(R.startingCash + 100 - R.upkeep);
    expect(run.history[0].result).toBe('aborted');
  });

  it('a revive is single use', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    run.cash = 2000;
    expect(buyRevive(run, 900).ok).toBe(true);
    expect(buyRevive(run, 900).ok).toBe(false);
    acceptContract(run, 0);
    finishMission(run, { ...win(), usedRevive: true }, RC, payMul);
    expect(run.revive).toBe(false);
  });

  it('every day is recorded, and the summary has what balance tuning needs', () => {
    const run = newRun('RUNSEED', RC, payMul, CONFIG.shop);
    play(run, win(400));
    play(run, lose);
    play(run, { success: false, payout: 0, died: true, reason: 'Head shot', conduct: { ...noConduct(), combatantKills: 2 } });
    const s = runSummary(run);
    expect(s.days).toBe(2);
    expect(s.end).toBe('killed');
    expect(s.jobs).toEqual({ done: 1, failed: 1, aborted: 0 });
    expect(s.kills).toBe(2);
    expect(s.choices).toHaveLength(3);
  });

  it('a daily seed gives the same run to everyone', () => {
    const a = newRun('DAILYX', RC, payMul, CONFIG.shop);
    const b = newRun('DAILYX', RC, payMul, CONFIG.shop);
    expect(a.board).toEqual(b.board);
  });
});
