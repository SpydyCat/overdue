// Sound effects: how loud each recorded sound plays and how much its pitch varies.
// The recordings themselves are in public/audio (made by scripts/import-audio.mjs from Assets/),
// listed in public/audio/manifest.json. A sound with no recording falls back to the synthesised one.
import type { WeaponStats } from '../logic/weapons';

export type SoundId =
  | 'shot_rifle'
  | 'shot_heavy'
  | 'shot_pistol'
  | 'shot_magnum'
  | 'shot_light'
  | 'shot_suppressed'
  | 'hit_flesh'
  | 'hit_armor'
  | 'explosion'
  | 'flashbang'
  | 'reload'
  | 'empty'
  | 'door_open'
  | 'door_close'
  | 'step'
  | 'hurt'
  | 'death'
  | 'heartbeat_slow'
  | 'heartbeat_fast'
  | 'rain'
  | 'rain_window'
  | 'cash'
  | 'paper'
  | 'latch'
  | 'gear'
  | 'pickup_gun'
  // desert extraction (EXTRACTION.md): no verified CC0 recordings yet, so these log a warning
  | 'heat_warning'
  | 'wind'
  | 'sandstorm'
  | 'clinic'
  | 'flare';

export interface SoundDef {
  volume: number; // 0..1 before distance and the master volume
  pitch?: number; // random playback-rate spread, +-fraction (0.06 = +-6%)
  rate?: number; // base playback rate
}

export const SOUNDS: Record<SoundId, SoundDef> = {
  shot_rifle: { volume: 0.9, pitch: 0.05 },
  shot_heavy: { volume: 1.0, pitch: 0.04 },
  shot_pistol: { volume: 0.75, pitch: 0.06 },
  shot_magnum: { volume: 0.95, pitch: 0.05 },
  shot_light: { volume: 0.5, pitch: 0.06 },
  shot_suppressed: { volume: 0.55, pitch: 0.06 },
  hit_flesh: { volume: 0.55, pitch: 0.1 },
  hit_armor: { volume: 0.5, pitch: 0.1 },
  explosion: { volume: 1.0, pitch: 0.05 },
  flashbang: { volume: 0.9, pitch: 0.03 },
  reload: { volume: 0.6, pitch: 0.04 },
  empty: { volume: 0.6, pitch: 0.05 },
  door_open: { volume: 0.55, pitch: 0.08 },
  door_close: { volume: 0.5, pitch: 0.08 },
  step: { volume: 0.35, pitch: 0.1 },
  hurt: { volume: 0.6, pitch: 0.08 },
  death: { volume: 0.7, pitch: 0.05 },
  heartbeat_slow: { volume: 0.55 },
  heartbeat_fast: { volume: 0.6 },
  rain: { volume: 0.35 },
  rain_window: { volume: 0.25 },
  cash: { volume: 0.55, pitch: 0.05 },
  paper: { volume: 0.6, pitch: 0.05 },
  latch: { volume: 0.55, pitch: 0.08 },
  gear: { volume: 0.5, pitch: 0.08 },
  pickup_gun: { volume: 0.55, pitch: 0.06 },
  heat_warning: { volume: 0.5 },
  wind: { volume: 0.35 },
  sandstorm: { volume: 0.45 },
  clinic: { volume: 0.5 },
  flare: { volume: 0.6, pitch: 0.05 },
};

/**
 * Sound events that have no recording yet (EXTRACTION.md: no verified CC0 wind or sandstorm loop).
 * They log a warning when played. Remove an id from here once its recording is in the manifest.
 */
export const PENDING_RECORDINGS: SoundId[] = ['heat_warning', 'wind', 'sandstorm', 'clinic', 'flare'];

/** Which gunshot a gun makes: suppressed, less-lethal and darts pop, then by caliber. */
export function shotSound(s: Pick<WeaponStats, 'shape' | 'caliber' | 'suppressor' | 'lessLethal' | 'tranq'>): SoundId {
  if (s.suppressor) return 'shot_suppressed';
  if (s.lessLethal || s.tranq) return 'shot_light';
  if (s.caliber.id === '762x51' || s.caliber.family === 'shotgun') return 'shot_heavy';
  if (s.caliber.id === '44mag') return 'shot_magnum';
  return s.caliber.family === 'rifle' ? 'shot_rifle' : 'shot_pistol';
}
