// Desert hazards as pure functions: the heat meter and the sandstorm timeline. No Phaser here.

export interface HeatConfig {
  walk: number;
  sprint: number;
  sprintScorching: number;
  still: number;
  shade: number;
  sip: number;
  max: number;
  tiredAt: number;
  tiredSprintMul: number;
  swayAt: number;
  swayMul: number;
  strokeAt: number;
  strokeSpeedMul: number;
  strokeClearAt: number;
  armorMul: readonly number[];
}

export interface HeatInput {
  moving: 'still' | 'walk' | 'sprint';
  shade: boolean; // in shade, indoors or underground
  noHeat?: boolean; // underground (the mine): no heat gain at all
  timeMul: number; // time of day
  weatherMul: number;
  scorchingMidday: boolean; // sprinting heats twice as fast
  armorTier: number; // heaviest armor tier worn (0 = none)
}

/** Heat change per second. Armor multiplies gains, never cooling. */
export function heatRate(i: HeatInput, cfg: HeatConfig): number {
  if (i.shade || i.noHeat) return cfg.shade;
  const base = i.moving === 'sprint' ? (i.scorchingMidday ? cfg.sprintScorching : cfg.sprint) : i.moving === 'walk' ? cfg.walk : cfg.still;
  const armor = cfg.armorMul[Math.max(0, Math.min(cfg.armorMul.length - 1, i.armorTier))];
  return base * i.timeMul * i.weatherMul * armor;
}

export interface HeatState {
  heat: number;
  stroke: boolean;
}

/** Advance the meter. Heatstroke starts at strokeAt and lasts until you cool below strokeClearAt. */
export function stepHeat(s: HeatState, rate: number, dt: number, cfg: HeatConfig): HeatState {
  const heat = Math.max(0, Math.min(cfg.max, s.heat + rate * dt));
  const stroke = s.stroke ? heat > cfg.strokeClearAt : heat >= cfg.strokeAt;
  return { heat, stroke };
}

export function drink(s: HeatState, cfg: HeatConfig): HeatState {
  const heat = Math.max(0, s.heat - cfg.sip);
  return { heat, stroke: s.stroke && heat > cfg.strokeClearAt };
}

/** What the meter does to you: sprint bonus share, sway and speed multipliers. */
export function heatEffects(s: HeatState, cfg: HeatConfig): { sprintShare: number; swayMul: number; speedMul: number; blur: boolean } {
  return {
    sprintShare: s.heat >= cfg.tiredAt ? cfg.tiredSprintMul : 1,
    swayMul: s.heat >= cfg.swayAt ? cfg.swayMul : 1,
    speedMul: s.stroke ? cfg.strokeSpeedMul : 1,
    blur: s.stroke,
  };
}

// ---------------------------------------------------------------- sandstorms

export interface StormConfig {
  fromMinute: number;
  toMinute: number;
  warning: number;
  closeAfter: number;
}

export type StormPhase = 'none' | 'warning' | 'storm';

/** Where a raid is in the storm's timeline. `onset` in seconds from the drop, or null for no storm. */
export function stormPhase(t: number, onset: number | null, cfg: StormConfig): StormPhase {
  if (onset === null) return 'none';
  if (t >= onset) return 'storm';
  if (t >= onset - cfg.warning) return 'warning';
  return 'none';
}

/** When the raid closes: the time limit, or closeAfter seconds after a storm begins. */
export function raidCloses(minutes: number, onset: number | null, cfg: StormConfig): number {
  return Math.min(minutes * 60, onset === null ? Infinity : onset + cfg.closeAfter);
}
