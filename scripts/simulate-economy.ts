// Rough economy check: node scripts/run-ts.mjs scripts/simulate-economy.ts [success] [days] [mid|max|ev] [old|nopay]
// `old`: the game before the massive update (no specialists, cameras or security doors to make jobs
// harder, no hazard pay). `nopay`: the new threats without hazard pay.
// A "careful" player takes a contract each day and succeeds some of the time: `success` on a job at
// the day's own tier, less on a riskier one (and on a building full of specialists and cameras),
// more on a safer one. They spend ammo and the odd door charge, pick up wounds and treat them, buy
// armor when they can spare it, borrow from the shark on rent night when they must, and pay him
// back as soon as they can. Death is not modelled (that is down to play), only the money.
// The board is the game's own (modifiers, heat, factions), with hazard pay sampled from real buildings.
import { CONFIG } from '../src/config';
import { buildingFor } from '../src/buildingFor';
import { DIFFICULTIES, type DifficultyCode } from '../src/data/missionTags';
import { MEDICAL } from '../src/data/services';
import { hazardBonus, hazardOf } from '../src/logic/hazard';
import { buyAmmo, buyArmor, buyGadget, sellArmor } from '../src/logic/kit';
import { Rng, parseSeed } from '../src/logic/rng';
import { acceptContract, borrow, evict, finishMission, newRun, rentAmount, repay, settleRent, sharkWillLend, tierForDay, treatWounds } from '../src/logic/run';
import { baseCode, type SeedInfo } from '../src/logic/seed';

const success = Number(process.argv[2] ?? 0.7);
const days = Number(process.argv[3] ?? 30);
const strategy = (process.argv[4] ?? 'ev') as 'mid' | 'max' | 'ev';
const variant = process.argv[5] ?? 'now'; // now | old | nopay
const threats = variant !== 'old';
const withHazard = variant === 'now';
const ORDER = Object.keys(DIFFICULTIES) as DifficultyCode[];
const payMul = (d: DifficultyCode) => CONFIG.difficulty[d].payMul;

// Hazard pay from real buildings: a sample per difficulty, picked per contract by its code.
const SAMPLES = 24;
// How much harder a building's threats make it (fixed weights, whatever hazard pay is set to): a
// marksman or a security door costs a few points of success, a heavy more.
const THREAT = { perRole: { shield: 0.015, heavy: 0.025, marksman: 0.02 }, perCamera: 0.008, perDog: 0.008, securityDoor: 0.03, max: 0.125 };
const samples = Object.fromEntries(
  ORDER.map((d) => [
    d,
    Array.from({ length: SAMPLES }, (_, i) => {
      const h = hazardOf(buildingFor({ base: baseCode(i * 7919 + 13), difficulty: d, mission: 'SSNT', params: [] }).data);
      return { pay: hazardBonus(h, CONFIG.hazard), threat: hazardBonus(h, THREAT), door: h.security };
    }),
  ]),
) as Record<DifficultyCode, { pay: number; threat: number; door: boolean }[]>;
const sampled = (s: SeedInfo) => samples[s.difficulty][parseSeed(s.base) % SAMPLES];
const hazardFor = (s: SeedInfo) => (withHazard ? sampled(s).pay : 0);

const RC = { ...CONFIG.run, heat: CONFIG.heat, modifiers: CONFIG.modifiers, loan: CONFIG.loan, factions: CONFIG.factions, hazard: hazardFor };

/** The chance of pulling a job off: `success` at the day's tier, 10 points per tier either way, harder with hazards. */
const chance = (day: number, s: SeedInfo) => {
  const step = ORDER.indexOf(s.difficulty) - tierForDay(day, CONFIG.run);
  return Math.max(0.05, Math.min(0.97, success - 0.1 * step - (threats ? sampled(s).threat : 0)));
};

let survived = 0;
let borrowed = 0;
let sharkEnds = 0;
const lasted: number[] = [];
const trials = 400;
const cashAt: Record<number, number[]> = {};
const earned: Record<number, number[]> = {};
for (let t = 0; t < trials; t++) {
  const rng = new Rng(t + 1);
  const run = newRun(`SIM${t}`, RC, payMul, CONFIG.shop);
  while (!run.over && run.day <= days) {
    const rent = rentAmount(run.rentCycle, CONFIG.run);
    // Morning: pay the shark when it is due, or early once the next rent is covered too.
    if (run.debt) {
      const due = run.day >= run.debt.dueDay - 1;
      const spare = run.cash - (due ? CONFIG.run.upkeep : rent);
      if (spare > 0) repay(run, Math.min(run.debt.owed, spare));
    }
    // Treat wounds, top up ammo, maybe buy a vest.
    for (const z of ['arm', 'leg', 'torso', 'stomach'] as const) if (run.wounds[z] > 0) treatWounds(run, z, run.wounds[z], MEDICAL[z].perPoint);
    if ((run.kit.ammo['556:fmj'] ?? 0) < 60) buyAmmo(run.kit, run, '556', 'fmj', 1);
    if (!run.kit.armor.owned.chest_2 && run.cash > rent + 700) buyArmor(run.kit, run, 'chest_2');
    // Pick a job.
    const odds = run.board.map((c) => chance(run.day, c.seed));
    let i: number;
    if (strategy === 'max') i = run.board.reduce((b, c, k) => (c.fee > run.board[b].fee ? k : b), 0);
    else if (strategy === 'ev') i = run.board.reduce((b, c, k) => (c.fee * odds[k] > run.board[b].fee * odds[b] ? k : b), 0);
    else {
      const mid = run.board.map((c) => c.seed.difficulty).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[1];
      i = Math.max(0, run.board.findIndex((c) => c.seed.difficulty === mid));
    }
    const c = acceptContract(run, i);
    const ok = rng.next() < odds[i];
    // A security door: a door charge, sometimes.
    if (threats && sampled(c.seed).door && rng.next() < 0.5) buyGadget(run.kit, run, 'breach');
    run.kit.ammo['556:fmj'] = Math.max(0, (run.kit.ammo['556:fmj'] ?? 0) - rng.int(10, 40));
    const wounds = { arm: rng.next() < 0.3 ? rng.int(1, 3) : 0, leg: rng.next() < 0.3 ? rng.int(1, 3) : 0, torso: rng.next() < 0.15 ? 1 : 0, stomach: rng.next() < 0.1 ? 1 : 0 };
    (earned[run.day] ??= []).push(ok ? c.fee : 0);
    finishMission(run, { success: ok, payout: ok ? c.fee : 0, died: false, reason: ok ? null : 'failed', wounds }, RC, payMul);
    // Rent night: borrow what is missing if the shark will lend it, pawn the vest, or be evicted.
    if (run.reckoning) {
      let short = Math.ceil((run.reckoning.rent - run.cash) / 10) * 10;
      if (short > sharkWillLend(run, CONFIG.loan, run.reckoning.rent) && run.kit.armor.owned.chest_2) {
        sellArmor(run.kit, run, 'chest_2', CONFIG.shop);
        short = Math.ceil((run.reckoning.rent - run.cash) / 10) * 10;
      }
      if (short <= 0) settleRent(run, RC, payMul);
      else if (short <= sharkWillLend(run, CONFIG.loan, run.reckoning.rent)) {
        borrow(run, short, CONFIG.loan, run.reckoning.rent);
        settleRent(run, RC, payMul);
        borrowed++;
      } else evict(run, RC);
    }
    (cashAt[run.day] ??= []).push(run.cash);
  }
  if (run.over?.kind === 'shark') sharkEnds++;
  if (!run.over) survived++;
  lasted.push(run.over ? run.over.daysSurvived : days);
}
const avg = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
console.log(`success ${success}, ${strategy}, ${variant === 'old' ? 'before the update' : variant === 'nopay' ? 'new threats, no hazard pay' : 'new threats with hazard pay'}: ${Math.round((survived / trials) * 100)}% last ${days} days`);
lasted.sort((a, b) => a - b);
console.log(`  days survived: mean ${(lasted.reduce((s, x) => s + x, 0) / lasted.length).toFixed(1)}, median ${lasted[lasted.length >> 1]}, 90th percentile ${lasted[Math.floor(lasted.length * 0.9)]}`);
const R = CONFIG.run.rentEvery;
console.log(`  rent by cycle: ${[0, 1, 2, 3, 4, 5, 6, 7].map((c) => rentAmount(c, CONFIG.run)).join(', ')}`);
const cyc = (c: number) => [...Array(R).keys()].map((k) => c * R + k + 1).filter((d) => earned[d]).map((d) => avg(earned[d]));
console.log(`  earned per cycle (avg of runs still going): ${[0, 1, 2, 3, 4, 5, 6, 7].map((c) => cyc(c).reduce((s, x) => s + x, 0)).join(', ')}`);
console.log(`  cash after rent: ${[1, 2, 3, 4, 5, 6].map((c) => (cashAt[c * R] ? avg(cashAt[c * R]) : '-')).join(', ')}`);
console.log(`  hazard pay by difficulty (avg): ${ORDER.map((d) => `${d} ${Math.round(avg(samples[d].map((x) => x.pay * 100)))}%`).join('  ')}`);
console.log(`  success lost to threats (avg points): ${ORDER.map((d) => `${d} ${Math.round(avg(samples[d].map((x) => x.threat * 100)))}`).join('  ')}`);
console.log(`  rent nights saved by the shark: ${(borrowed / trials).toFixed(2)} a run; runs ended by the shark: ${Math.round((sharkEnds / trials) * 100)}%`);
