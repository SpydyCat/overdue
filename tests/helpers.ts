import { CONFIG } from '../src/config';
import { LOOT } from '../src/data/loot';
import { PREFABS } from '../src/data/prefabs';
import { visibleAreas, type ZoneDef } from '../src/logic/body';
import { generateBuilding, type Building } from '../src/logic/building';
import { makeCharacter } from '../src/logic/character';
import { spawnBullet, stepBullet, type CombatConfig } from '../src/logic/combat';
import { Rng } from '../src/logic/rng';
import { parseSeedString } from '../src/logic/seed';

export const zones = CONFIG.body.zones as unknown as ZoneDef[];
export const areas = visibleAreas(zones, CONFIG.body.areaSampleStep);

export function combatCfg(): CombatConfig {
  return {
    zones,
    areas,
    impactRadius: CONFIG.body.impactRadius,
    impactScatter: CONFIG.body.impactScatter,
    maxRange: CONFIG.bullets.maxRange,
    wounds: CONFIG.wounds,
  };
}

/** Generate the building for a seed string like "K7Q2XM-MDM-SSNT-NLL". */
export function building(seedText: string): Building {
  const parsed = parseSeedString(seedText);
  if (!parsed.ok) throw new Error(parsed.error);
  return generateBuilding(parsed.seed, CONFIG.building, CONFIG.difficulty[parsed.seed.difficulty], PREFABS, LOOT);
}

/** Fire `n` bullets from random directions with random lateral offsets across the hit circle. */
export function hitDistribution(n: number, seed: number): Record<string, number> {
  const rng = new Rng(seed);
  const counts: Record<string, number> = { head: 0, chest: 0, arm: 0, leg: 0, graze: 0 };
  const cfg = combatCfg();
  for (let i = 0; i < n; i++) {
    const target = makeCharacter('t', 'enemy', { x: 0, y: 0 }, rng.range(-Math.PI, Math.PI), 14, 0);
    const dir = rng.range(-Math.PI, Math.PI);
    const off = rng.range(-14, 14);
    const shooter = makeCharacter(
      's',
      'player',
      {
        x: -Math.cos(dir) * 200 - Math.sin(dir) * off,
        y: -Math.sin(dir) * 200 + Math.cos(dir) * off,
      },
      dir,
      14,
      0,
    );
    const b = spawnBullet(shooter, dir, 1600);
    const ev = stepBullet(b, 0.25, [], [target], cfg, rng, () => 's');
    const e = ev[0];
    if (e?.type === 'hit') counts[e.zone.kind]++;
    else counts.graze++;
  }
  return counts;
}
