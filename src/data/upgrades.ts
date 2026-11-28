// Upgrades: sidegrades that change how you play rather than raw stats. Bought once per run in the
// workbench and kept for the rest of the run. Tuning numbers are in config.ts under `upgrades`.
export interface UpgradeData {
  id: string;
  name: string;
  price: number;
  key?: string; // key used in a mission
  effect: string;
}

export const UPGRADES: UpgradeData[] = [
  { id: 'silent', name: 'Silent steps', price: 450, effect: 'Footsteps make far less noise.' },
  { id: 'kick', name: 'Door kick', price: 350, key: 'F', effect: 'Kick a closed door open: anyone right behind it is knocked down. Loud.' },
  { id: 'decoy', name: 'Noise decoy', price: 300, key: 'T', effect: 'Throw a noisemaker where you aim; it goes off a second later. Two per mission.' },
  { id: 'pulse', name: 'Wall-sight pulse', price: 550, key: 'X', effect: 'Briefly shows every guard nearby, their vision cones and state, through walls and darkness.' },
  { id: 'quick', name: 'Quick hands', price: 400, effect: 'Reload and raise your weapon 30% faster.' },
  { id: 'slowmo', name: 'Slow-motion burst', price: 700, key: 'Z', effect: 'For a few seconds the world slows down; you do not. Long cooldown.' },
  { id: 'dressing', name: 'Field dressing', price: 250, key: 'H', effect: 'Once per mission, stop a torso bleed on the spot.' },
  { id: 'steady', name: 'Steady hands', price: 350, effect: 'Arm wounds make your aim sway half as much.' },
];

export const UPGRADE_BY_ID: Record<string, UpgradeData> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
