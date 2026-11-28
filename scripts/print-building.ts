// Print a generated building as ASCII: npx tsx scripts/print-building.ts K7Q2XM-MDM-SSNT-NLL
// Extra marks: g/p guard posted/patrolling, O objective, E entrance.
import { CONFIG } from '../src/config';
import { PREFABS } from '../src/data/prefabs';
import { generateBuilding } from '../src/logic/building';
import { parseSeedString } from '../src/logic/seed';

const parsed = parseSeedString(process.argv[2] ?? 'K7Q2XM');
if (!parsed.ok) throw new Error(parsed.error);
const b = generateBuilding(parsed.seed, CONFIG.building, CONFIG.difficulty[parsed.seed.difficulty], PREFABS, CONFIG.civilians);
const rows = b.data.rows.map((r) => [...r]);
for (const g of b.data.guards) rows[g.tile[1]][g.tile[0]] = g.route ? 'p' : 'g';
for (const e of b.entrances) rows[e.tile[1]][e.tile[0]] = 'E';
rows[b.objective[1]][b.objective[0]] = 'O';
const entranceDepths = b.entrances.map((e) => b.depth.get(e.room)).join(', ');
console.log(
  b.data.id,
  `${b.cols}x${b.rows} cells, ${b.rooms.length} rooms, ${b.data.guards.length} guards,`,
  `entrances ${entranceDepths} rooms from the objective (max ${Math.max(...b.depth.values())})`,
);
console.log(rows.map((r) => r.join('')).join('\n'));
