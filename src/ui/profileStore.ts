// What belongs to the player rather than to a run: saved weapon presets and the firing range's
// builds. Kept in the browser, so they survive starting new runs. Like the run, they also live in
// memory, so everything works (for this session) when storage is blocked.
import { CONFIG } from '../config';
import type { Kit } from '../logic/kit';
import { cleanPresetName, presetFromBuild, readPreset, type WeaponPreset } from '../logic/presets';
import { rangeKit } from '../logic/range';
import type { Build } from '../logic/weapons';
import { read, write } from './runStore';

const PRESETS_KEY = 'overdue.presets';
const RANGE_KEY = 'overdue.range';

let presets: WeaponPreset[] | null = null;
let range: Kit | null = null;

export function loadPresets(): WeaponPreset[] {
  if (presets) return presets;
  const saved = read(PRESETS_KEY);
  presets = Array.isArray(saved) ? saved.map(readPreset).filter((p): p is WeaponPreset => !!p) : [];
  return presets;
}

function savePresets(): void {
  write(PRESETS_KEY, presets);
}

let idCounter = 0;
const newId = () => `${Date.now().toString(36)}${(idCounter++).toString(36)}`;

/** Save a build as a new preset, or say why not (the list is full). */
export function addPreset(name: string, build: Build): { preset: WeaponPreset } | { error: string } {
  const list = loadPresets();
  if (list.length >= CONFIG.presets.max) return { error: `You can keep up to ${CONFIG.presets.max} presets: delete one first.` };
  const fallback = `Build ${list.length + 1}`;
  const preset = presetFromBuild(newId(), cleanPresetName(name, fallback), build);
  list.push(preset);
  savePresets();
  return { preset };
}

export function deletePreset(id: string): void {
  presets = loadPresets().filter((p) => p.id !== id);
  savePresets();
}

/** The range's sandbox kit, with the builds you left there last time. */
export function loadRangeKit(): Kit {
  if (range) return range;
  range = rangeKit(CONFIG.shop, read(RANGE_KEY) as Parameters<typeof rangeKit>[1]);
  return range;
}

export function saveRangeKit(kit: Kit): void {
  range = kit;
  write(RANGE_KEY, kit.builds);
}
