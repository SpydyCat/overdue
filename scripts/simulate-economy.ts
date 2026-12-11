// Rough economy check: npx tsx scripts/simulate-economy.ts [successRate] [days] [mid|max]
// A "careful" player takes the middle-difficulty contract each day, succeeds some of the time,
// spends ammo, picks up wounds and treats them, and buys armor when they can spare it.
// Death is not modelled (that is down to play), only whether the money holds up.
import { CONFIG } from '../src/config';
import { acceptContract, borrow, dailyUpkeep, evict, finishMission, newRun, rentAmount, settleRent, sharkWillLend, treatWounds } from '../src/logic/run';
import { buyAmmo, buyArmor } from '../src/logic/kit';
import { MEDICAL } from '../src/data/services';
import { Rng } from '../src/logic/rng';

const success = Number(process.argv[2] ?? 0.7);
const days = Number(process.argv[3] ?? 21);
const greedy = process.argv[4] === 'max'; // take the best-paying contract instead of the middle one
const payMul = (d: keyof typeof CONFIG.difficulty) => CONFIG.difficulty[d].payMul;
const RC = { ...CONFIG.run, loan: CONFIG.loan };
let survived = 0;
let borrowed = 0;
const lasted: number[] = [];
const trials = 500;
const cashAt: Record<number, number[]> = {};
for (let t = 0; t < trials; t++) {
  const rng = new Rng(t + 1);
  const run = newRun(`SIM${t}`, CONFIG.run, payMul, CONFIG.shop);
  while (!run.over && run.day <= days) {
    // Morning: treat wounds, top up ammo, maybe buy a vest.
    for (const z of ['arm', 'leg', 'torso', 'stomach'] as const) if (run.wounds[z] > 0) treatWounds(run, z, run.wounds[z], MEDICAL[z].perPoint);
    if ((run.kit.ammo['556:fmj'] ?? 0) < 60) buyAmmo(run.kit, run, '556', 'fmj', 1);
    if (!run.kit.armor.owned.chest_2 && run.cash > rentAmount(run.rentCycle, CONFIG.run) + 700) buyArmor(run.kit, run, 'chest_2');
    const best = Math.max(...run.board.map((c) => c.fee));
    const i = greedy ? run.board.findIndex((c) => c.fee === best) : run.board.findIndex((c) => c.seed.difficulty === run.board.map((x) => x.seed.difficulty).sort()[1]);
    const c = acceptContract(run, Math.max(0, i));
    const ok = rng.next() < success;
    run.kit.ammo['556:fmj'] = Math.max(0, (run.kit.ammo['556:fmj'] ?? 0) - rng.int(10, 40));
    const wounds = { arm: rng.next() < 0.3 ? rng.int(1, 3) : 0, leg: rng.next() < 0.3 ? rng.int(1, 3) : 0, torso: rng.next() < 0.15 ? 1 : 0, stomach: rng.next() < 0.1 ? 1 : 0 };
    finishMission(run, { success: ok, payout: ok ? c.fee : 0, died: false, reason: ok ? null : 'failed', wounds }, RC, payMul);
    // Rent night: borrow what is missing if the shark will lend it, or be evicted.
    if (run.reckoning) {
      const short = Math.ceil((run.reckoning.rent - run.cash) / 10) * 10;
      if (short <= sharkWillLend(run, CONFIG.loan, run.reckoning.rent)) {
        borrow(run, short, CONFIG.loan, run.reckoning.rent);
        settleRent(run, RC, payMul);
        borrowed++;
      } else evict(run, RC);
    }
    (cashAt[run.day] ??= []).push(run.cash);
  }
  if (!run.over) survived++;
  lasted.push(run.over ? run.over.daysSurvived : days);
}
const avg = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
console.log(`success ${success}: ${Math.round((survived / trials) * 100)}% avoid eviction for ${days} days`);
const R = CONFIG.run.rentEvery;
for (const d of [R, R + 1, 2 * R, 2 * R + 1, 3 * R, 3 * R + 1, 5 * R, 5 * R + 1]) if (cashAt[d]) console.log(`  cash entering day ${d}: avg ${avg(cashAt[d])}`);
lasted.sort((a, b) => a - b);
console.log(`  days survived: median ${lasted[lasted.length >> 1]}, 90th percentile ${lasted[Math.floor(lasted.length * 0.9)]}`);
console.log(`  upkeep with no wounds: ${CONFIG.run.upkeep}/day; rents: ${[0, 1, 2, 3, 4, 5, 6].map((c) => rentAmount(c, CONFIG.run)).join(', ')}`);
console.log(`  rent nights saved by the shark: ${borrowed} (${(borrowed / trials).toFixed(2)} a run)`);
void dailyUpkeep;
