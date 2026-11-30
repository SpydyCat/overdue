// Desert extraction balance harness: npx tsx scripts/extraction-harness.ts [runs] [maxDays]
// Plays whole runs with simple bots (logic/extraction/harness.ts) and checks EXTRACTION.md X9:
//   careful bot reaches day 30 in >= 50% of runs, reckless bot is evicted before day 15 in >= 80%,
//   no single strategy dominates, and a careful bot's cash still grows per cycle at the rent ceiling.
import { runHarness, type Strategy } from '../src/logic/extraction/harness';

const runs = Number(process.argv[2] ?? 1000);
const maxDays = Number(process.argv[3] ?? 70);
const t0 = performance.now();
const reports = (['careful', 'reckless', 'scavenger', 'grinder'] as Strategy[]).map((s) => runHarness(s, runs, maxDays));
const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
console.log(`${runs} runs per bot, up to day ${maxDays} (${((performance.now() - t0) / 1000).toFixed(1)} s)\n`);
console.log('bot        day30  evicted<15  day60  median  deaths  net/cycle at ceiling');
for (const r of reports) {
  console.log(
    `${r.strategy.padEnd(10)} ${pct(r.reached30)}   ${pct(r.evictedBy15)}       ${pct(r.reached60)}   ${String(r.medianDays).padStart(4)}   ${r.avgDeaths.toFixed(1).padStart(5)}   ${r.ceilingNet === null ? '-' : `$${Math.round(r.ceilingNet)}`}`,
  );
}
const [careful, reckless] = reports;
const checks = [
  ['careful reaches day 30 in >= 50%', careful.reached30 >= 0.5],
  ['reckless evicted before day 15 in >= 80%', reckless.evictedBy15 >= 0.8],
  ['no strategy reaches day 60 in > 90%', reports.every((r) => r.reached60 <= 0.9)],
  ['careful net income per cycle > 0 at the ceiling', careful.ceilingNet !== null && careful.ceilingNet > 0],
] as const;
console.log('');
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
process.exitCode = checks.every(([, ok]) => ok) ? 0 : 1;
