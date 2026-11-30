// Raid map statistics: npx tsx scripts/raid-stats.ts [maps] [grid]
// Re-rolls, POIs placed, containers, enemies, and loot value per POI against EXTRACTION.md.
import { POIS, POI_VALUE } from '../src/data/extraction/world';
import { itemValue } from '../src/logic/extraction/items';
import { generateRaidMap } from '../src/logic/extraction/raidMap';
import { raidMapConfig } from '../src/logic/extraction/run';

const n = Number(process.argv[2] ?? 60);
const grid = Number(process.argv[3] ?? 7);
const values: Record<string, number[]> = {};
let rerolls = 0;
let pois = 0;
let enemies = 0;
let containers = 0;
const t0 = performance.now();
for (let i = 0; i < n; i++) {
  const map = generateRaidMap({ seed: `STATS${i}`, grid, pool: POIS.map((p) => p.id), tier1Only: false }, raidMapConfig());
  rerolls += map.attempt;
  pois += map.pois.length;
  enemies += map.squads.reduce((s, q) => s + q.members.length, 0);
  containers += map.containers.length;
  for (const p of map.pois) {
    const v = map.containers.filter((c) => c.poi === p.id && c.kind !== 'locked').reduce((s, c) => s + c.items.reduce((a, it) => a + itemValue(it), 0), 0);
    (values[p.id] ??= []).push(v);
  }
}
const ms = (performance.now() - t0) / n;
console.log(`${n} maps ${grid}x${grid}: ${ms.toFixed(0)} ms each, rerolls avg ${(rerolls / n).toFixed(2)}, POIs ${(pois / n).toFixed(1)}, containers ${(containers / n).toFixed(0)}, enemies ${(enemies / n).toFixed(0)}`);
for (const [id, v] of Object.entries(values)) {
  const avg = v.reduce((s, x) => s + x, 0) / v.length;
  console.log(`  ${id.padEnd(9)} avg $${avg.toFixed(0).padStart(5)}  design $${POI_VALUE[id].join('-$')}  (${v.length} placed)`);
}
