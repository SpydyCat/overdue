// The one place buildings are generated from a seed with the game's data and config, so the
// mission, the hub's recon, the tests and the scripts all get exactly the same building.
import { CONFIG } from './config';
import { BUILDING_TYPES } from './data/buildingTypes';
import { PREFABS } from './data/prefabs';
import { generateBuilding, type Building } from './logic/building';
import type { SeedInfo } from './logic/seed';

export function buildingFor(seed: SeedInfo): Building {
  return generateBuilding(seed, CONFIG.building, CONFIG.difficulty[seed.difficulty], PREFABS, {
    civ: CONFIG.civilians,
    types: BUILDING_TYPES,
    extraGuards: CONFIG.modifiers.extraGuards,
  });
}
