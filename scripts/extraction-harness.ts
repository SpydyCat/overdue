// Desert extraction balance harness: npx tsx scripts/extraction-harness.ts [runs] [days]
// Plays whole runs with simple bots (logic/extraction/harness.ts). There is no rent, so it checks
// progress instead of survival:
//   a careful bot reaches trader level 3 by day 30 in >= 50% of runs,
//   careful play ends richer than reckless or lazy play (no shortcut beats it),
//   reckless bots die at least twice as often as careful ones,
//   and dying a lot never locks you out: even reckless bots keep climbing the trader levels.
import { runHarness, type Strategy } from '../src/logic/extraction/harness';

const runs = Number(process.argv[2] ?? 1000);
const days = Number(process.argv[3] ?? 40);
const t0 = performance.now();
const reports = (['careful', 'reckless', 'scavenger', 'grinder'] as Strategy[]).map((s) => runHarness(s, runs, days));
const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
console.log(`${runs} runs per bot, ${days} days (${((performance.now() - t0) / 1000).toFixed(1)} s)\n`);
console.log('bot        L3 by day 30  final level  net worth  deaths / 10 days');
for (const r of reports) {
  console.log(
    `${r.strategy.padEnd(10)} ${pct(r.level3By30)}          ${String(r.medianLevel).padStart(2)}       $${String(r.medianWorth).padStart(6)}     ${r.deathsPer10Days.toFixed(1)}`,
  );
}
const [careful, reckless, scavenger, grinder] = reports;
const checks = [
  ['careful reaches trader level 3 by day 30 in >= 50%', careful.level3By30 >= 0.5],
  ['careful ends richer than reckless, scavenger and grinder', careful.medianWorth > Math.max(reckless.medianWorth, scavenger.medianWorth, grinder.medianWorth)],
  ['reckless dies at least twice as often as careful', reckless.deathsPer10Days >= 2 * careful.deathsPer10Days],
  ['dying a lot never locks you out: reckless still reaches trader level 2', reckless.medianLevel >= 2],
] as const;
console.log('');
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
process.exitCode = checks.every(([, ok]) => ok) ? 0 : 1;
