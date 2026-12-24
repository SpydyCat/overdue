// The one place buildings are generated from a seed with the game's data and config, so the
// mission, the hub's recon, the tests and the scripts all get exactly the same building. A story
// level's seed code gives its hand-built map instead (floor plans in LEVELS.md, notes in
// data/levels.ts).
import { CONFIG } from './config';
import { BUILDING_TYPES } from './data/buildingTypes';
import { LEVEL_BY_CODE } from './data/levels';
import { SANTA_LEVEL_BY_CODE } from './data/santaLevels';
import { PREFABS } from './data/prefabs';
import { generateBuilding, type Building } from './logic/building';
import { coopGuardMul, coopTierUpChance } from './logic/coop';
import { parsePlans, planBuilding, type Plan } from './logic/plan';
import { santaPlan, type SantaProps } from './logic/santaPlan';
import type { SeedInfo } from './logic/seed';
import LEVELS_MD from '../LEVELS.md?raw';
import SANTA_LEVELS_MD from '../SANTA_LEVELS.md?raw';

const PLANS: Record<string, Plan> = Object.fromEntries(parsePlans(LEVELS_MD).map((p) => [p.id, p]));

// The Christmas special's plans: the same marks plus its machines and pickups, which are taken off
// the map here and handed over next to it.
const SANTA_PLANS: Record<string, { plan: Plan; props: SantaProps }> = Object.fromEntries(parsePlans(SANTA_LEVELS_MD).map((p) => [p.id, santaPlan(p)]));

/** A Santa level's map and what stands on it. */
export function santaBuilding(base: string): { building: Building; props: SantaProps } {
  const spec = SANTA_LEVEL_BY_CODE[base];
  const found = spec && SANTA_PLANS[spec.plan];
  if (!found) throw new Error(`no Santa level for ${base}`);
  return { building: planBuilding(found.plan, spec), props: found.props };
}

/** Is this seed code a story level's? */
export const isStoryCode = (base: string): boolean => !!LEVEL_BY_CODE[base];

/** A story level's map. `start` picks its second start (job 10: the elevator). */
export function storyBuilding(base: string, start: 'P' | 'Q' = 'P'): Building {
  const spec = LEVEL_BY_CODE[base];
  const plan = spec && PLANS[spec.plan];
  if (!plan) throw new Error(`no story level for ${base}`);
  return planBuilding(plan, spec, start);
}

/** `players` > 1 is a co-op contract: same layout, more and tougher guards. */
export function buildingFor(seed: SeedInfo, players = 1): Building {
  if (isStoryCode(seed.base)) return storyBuilding(seed.base);
  const s = CONFIG.coop.scaling;
  return generateBuilding(seed, CONFIG.building, CONFIG.difficulty[seed.difficulty], PREFABS, {
    civ: CONFIG.civilians,
    types: BUILDING_TYPES,
    extraGuards: CONFIG.modifiers.extraGuards,
    consoleRooms: CONFIG.cameras.consoleRooms,
    ...(players > 1 ? { coop: { guardMul: coopGuardMul(players, s), tierUp: coopTierUpChance(players, s) } } : {}),
  });
}
