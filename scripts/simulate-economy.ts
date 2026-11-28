// Rough economy check: npx tsx scripts/simulate-economy.ts [successRate] [days]
// A "careful" player takes the middle-difficulty contract each day, succeeds some of the time,
// spends ammo, picks up wounds and treats them, and buys armor when they can spare it.
// Death is not modelled (that is down to play), only whether the money holds up.
import { CONFIG } from '../src/config';
import { acceptContract, dailyUpkeep, finishMission, newRun, rentAmount, treatWounds } from '../src/logic/run';
import { buyAmmo, buyArmor } from '../src/logic/kit';
import { MEDICAL } from '../src/data/services';
import { Rng } from '../src/logic/rng';

const success = Number(process.argv[2] ?? 0.7);
const days = Number(process.argv[3] ?? 21);
const payMul = (d: keyof typeof CONFIG.difficulty) => CONFIG.difficulty[d].payMul;
let survived = 0;
const trials = 500;
const cashAt: Record<number, number[]> = {};
for (let t = 0; t < trials; t++) {
  const rng = new Rng(t + 1);
  const run = newRun(`SIM${t}`, CONFIG.run, payMul, CONFIG.shop);
  while (!run.over && run.day <= days) {
    // Morning: treat wounds, top up ammo, maybe buy a vest.
    for (const z of ['arm', 'leg', 'torso'] as const) if (run.wounds[z] > 0) treatWounds(run, z, run.wounds[z], MEDICAL[z].perPoint);
    if ((run.kit.ammo['556:fmj'] ?? 0) < 60) buyAmmo(run.kit, run, 'rifle', '556', 'fmj', 1);
    if (!run.kit.armor.owned.chest_2 && run.cash > rentAmount(run.rentCycle, CONFIG.run) + 700) buyArmor(run.kit, run, 'chest_2');
    const i = run.board.findIndex((c) => c.seed.difficulty === run.board.map((x) => x.seed.difficulty).sort()[1]);
    const c = acceptContract(run, Math.max(0, i));
    const ok = rng.next() < success;
    run.kit.ammo['556:fmj'] = Math.max(0, (run.kit.ammo['556:fmj'] ?? 0) - rng.int(10, 40));
    const wounds = { arm: rng.next() < 0.3 ? rng.int(1, 3) : 0, leg: rng.next() < 0.3 ? rng.int(1, 3) : 0, torso: rng.next() < 0.15 ? 1 : 0 };
    finishMission(run, { success: ok, payout: ok ? c.fee : 0, died: false, reason: ok ? null : 'failed', wounds }, CONFIG.run, payMul);
    (cashAt[run.day] ??= []).push(run.cash);
  }
  if (!run.over) survived++;
}
const avg = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
console.log(`success ${success}: ${Math.round((survived / trials) * 100)}% avoid eviction for ${days} days`);
for (const d of [7, 8, 14, 15, 21, 22]) if (cashAt[d]) console.log(`  cash entering day ${d}: avg ${avg(cashAt[d])}`);
console.log(`  upkeep with no wounds: ${CONFIG.run.upkeep}/day; rents: ${[0, 1, 2].map((c) => rentAmount(c, CONFIG.run)).join(', ')}`);
void dailyUpkeep;
