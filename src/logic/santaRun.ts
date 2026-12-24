// A new game of Santa Vs the IDF: an ordinary run (so the workbench, armour, ammo and missions all
// work on it as they are) with Santa's kit, Aid for cash, and the campaign's progress on it.
import type { DifficultyCode } from '../data/missionTags';
import { newKit, supplyAmmo, type Kit, type ShopConfig } from './kit';
import { newRun, type RunConfig, type RunState } from './run';
import { newSanta } from './santa';
import { recipeBuild } from './weapons';
import type { GunRecipe } from '../data/weaponParts';

/** What Yusuf has put back together: the rifle, and the launcher off the back of the sleigh. */
export const SANTA_GUNS: Record<'primary' | 'secondary', GunRecipe> = {
  primary: { parts: { chambering: 'ch_556', stock: 'stk_fixed', magazine: 'mag_30' }, barrelIn: 16 },
  secondary: { parts: { action: 'act_pump', chambering: 'ch_present', magazine: 'mag_30' }, barrelIn: 12, ammo: 'gift' },
};

export function santaKit(shop: ShopConfig, ammoBoxes: number): Kit {
  const kit = newKit(shop);
  kit.secondarySlot = true;
  kit.builds = { primary: recipeBuild(SANTA_GUNS.primary), secondary: recipeBuild(SANTA_GUNS.secondary) };
  const parts = Object.values(kit.builds).flatMap((b) => Object.values(b.parts));
  kit.owned = [...new Set([...kit.owned, ...parts])];
  kit.ammo = {};
  supplyAmmo(kit, ammoBoxes);
  return kit;
}

export function newSantaRun(
  runSeed: string,
  cfg: RunConfig,
  payMul: (d: DifficultyCode) => number,
  shop: ShopConfig,
  santa: { startAid: number; ammoBoxes: number },
): RunState {
  const run = newRun(runSeed, cfg, payMul, shop, 1);
  return { ...run, cash: santa.startAid, board: [], log: [], kit: santaKit(shop, santa.ammoBoxes), santa: newSanta() };
}
