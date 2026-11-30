// One bot run, day by day: npx tsx scripts/harness-trace.ts [careful|reckless|scavenger|grinder] [seed] [days]
// With seed "find:<from>-<to>", prints the first run that ends between those days.
import { CONFIG } from '../src/config';
import { playBot, type Strategy } from '../src/logic/extraction/harness';

const s = (process.argv[2] ?? 'careful') as Strategy;
const seedArg = process.argv[3] ?? `H${s}0`;
const days = Number(process.argv[4] ?? 40);
let seed = seedArg;
if (seedArg.startsWith('find:')) {
  const [from, to] = seedArg.slice(5).split('-').map(Number);
  for (let i = 0; i < 500; i++) {
    const r = playBot(`H${s}${i}`, s, days);
    if (r.evicted && r.days >= from && r.days <= to) {
      seed = `H${s}${i}`;
      break;
    }
  }
}
console.log(seed);
const r = playBot(seed, s, days, CONFIG.extraction, (l) => console.log(l));
console.log(r);
