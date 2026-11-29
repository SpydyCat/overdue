// Where do bullets land on the player? npx tsx scripts/simulate-hits.ts [shots] [spreadDeg]
// Fires real bullets through stepBullet at an unarmored player from random directions and
// distances, aimed at the centre with some spread, and tallies the zone each hit lands on.
import { CONFIG } from '../src/config';
import { visibleAreas, type ZoneDef } from '../src/logic/body';
import { makeCharacter } from '../src/logic/character';
import { spawnBullet, stepBullet, type CombatConfig } from '../src/logic/combat';
import { Rng } from '../src/logic/rng';

const shots = Number(process.argv[2] ?? 100000);
const spreadDeg = Number(process.argv[3] ?? 3);

const zones = CONFIG.body.zones as unknown as ZoneDef[];
const areas = visibleAreas(zones, CONFIG.body.areaSampleStep);
const cfg: CombatConfig = {
  zones,
  areas,
  impactRadius: CONFIG.body.impactRadius,
  impactScatter: CONFIG.body.impactScatter,
  wounds: CONFIG.wounds,
};

console.log('Visible area (hit weight) per zone:');
for (const [id, a] of areas) console.log(`  ${id.padEnd(8)} ${a.toFixed(1)} px^2`);

const rng = new Rng(12345);
const tally = new Map<string, number>();
const deaths = new Map<string, number>();
let misses = 0;
for (let i = 0; i < shots; i++) {
  const player = makeCharacter('player', 'player', { x: 0, y: 0 }, rng.range(-Math.PI, Math.PI), CONFIG.player.hitRadius, 0);
  const dir = rng.range(-Math.PI, Math.PI);
  const dist = rng.range(80, 600);
  const shooter = makeCharacter('guard', 'enemy', { x: Math.cos(dir) * dist, y: Math.sin(dir) * dist }, 0, CONFIG.enemy.hitRadius, 0);
  const aim = Math.atan2(-shooter.pos.y, -shooter.pos.x) + ((rng.next() + rng.next() - 1) * spreadDeg * Math.PI) / 180;
  const b = spawnBullet(shooter, aim, 1200);
  let outcome = 'miss';
  for (let step = 0; step < 200 && b.alive; step++) {
    for (const ev of stepBullet(b, 1 / 60, [], [player], cfg, rng, () => 'Guard')) {
      if (ev.type === 'hit') {
        outcome = ev.zone.id;
        if (ev.lethal) deaths.set(ev.zone.kind, (deaths.get(ev.zone.kind) ?? 0) + 1);
      }
    }
  }
  if (outcome === 'miss') misses++;
  else tally.set(outcome, (tally.get(outcome) ?? 0) + 1);
}

const hits = shots - misses;
console.log(`\n${shots} shots, ${spreadDeg} deg spread: ${hits} hits, ${misses} misses/grazes`);
for (const z of zones) {
  const n = tally.get(z.id) ?? 0;
  console.log(`  ${z.id.padEnd(8)} ${String(n).padStart(7)}  ${((n / Math.max(1, hits)) * 100).toFixed(1)}%`);
}
console.log('Lethal first hits by kind:', Object.fromEntries(deaths));
