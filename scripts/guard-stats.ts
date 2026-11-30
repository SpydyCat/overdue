// Guard counts per difficulty and building type: npx tsx scripts/guard-stats.ts [samples]
import { buildingFor } from '../src/buildingFor';
import { DIFFICULTIES, type DifficultyCode } from '../src/data/missionTags';
import { baseCode } from '../src/logic/seed';

const n = Number(process.argv[2] ?? 300);
for (const d of Object.keys(DIFFICULTIES) as DifficultyCode[]) {
  const by: Record<string, number[]> = {};
  for (let i = 0; i < n; i++) {
    const b = buildingFor({ base: baseCode(i * 2654435761 + 7), difficulty: d, mission: 'SSNT', params: [] });
    (by[`${b.typeName} ${b.size}`] ??= []).push(b.data.guards.length);
  }
  const line = Object.entries(by)
    .sort()
    .map(([t, g]) => `${t} ${Math.min(...g)}-${Math.max(...g)} avg ${(g.reduce((s, x) => s + x, 0) / g.length).toFixed(1)}`)
    .join(' | ');
  console.log(d.padEnd(4), line);
}
