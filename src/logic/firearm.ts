// A gun in use: magazine, reloads, fire modes, recoil bloom and readiness. No Phaser here.
import type { WeaponStats } from './weapons';

export interface GunState {
  mag: number; // rounds in the magazine (or cylinder)
  spare: number; // dual clamp: rounds in the second magazine
  reserve: number; // rounds carried for this gun
  cooldown: number; // s until the next shot may fire
  burstLeft: number; // rounds left in the current burst
  bloom: number; // degrees of recoil widening, recovering over time
  held: number; // s of sustained automatic fire
  reloading: number; // s left on a reload (0 = not reloading)
  reloadOf: number; // s the reload under way takes in all
  readyLeft: number; // s until the weapon is raised and can fire
  auto: boolean; // select-fire: full-auto chosen
  fired: number; // rounds fired this mission
}

/** Load a gun from the rounds you carry for it. */
export function newGun(s: WeaponStats, rounds: number): GunState {
  const mag = Math.min(s.capacity, rounds);
  const spare = s.sides > 1 ? Math.min(s.capacity, rounds - mag) : 0;
  return { mag, spare, reserve: rounds - mag - spare, cooldown: 0, burstLeft: 0, bloom: 0, held: 0, reloading: 0, reloadOf: 0, readyLeft: s.ready, auto: false, fired: 0 };
}

export const totalRounds = (g: GunState) => g.mag + g.spare + g.reserve;

/** Drawing the gun or stopping a sprint: it must be raised again. */
export function raise(g: GunState, s: WeaponStats): void {
  g.readyLeft = Math.max(g.readyLeft, s.ready);
}

/** How long a reload would take now, or null if there is nothing to do. */
export function reloadTime(g: GunState, s: WeaponStats): number | null {
  if (g.reloading > 0) return null;
  if (s.sides > 1 && g.mag === 0 && g.spare > 0) return s.swapReload ?? s.reload;
  const missing = s.capacity - g.mag + (s.sides > 1 ? s.capacity - g.spare : 0);
  if (missing <= 0 || g.reserve <= 0) return null;
  if (s.perRoundReload !== null) return Math.min(s.reload, s.perRoundReload * Math.min(missing, g.reserve));
  return s.reload;
}

export function startReload(g: GunState, s: WeaponStats): boolean {
  const t = reloadTime(g, s);
  if (t === null) return false;
  g.reloading = g.reloadOf = t;
  g.burstLeft = 0;
  return true;
}

/** A reload under way, as the body shows it: how far along (0..1) and what the hands do. */
export interface ReloadLook {
  t: number;
  /** A new magazine from the pouch, a clamped pair turned over, or a cylinder filled round by round. */
  kind: 'mag' | 'swap' | 'rounds';
  /** Rounds put in one at a time (kind 'rounds'). */
  rounds: number;
}

export function reloadLook(g: Pick<GunState, 'mag' | 'spare' | 'reloading' | 'reloadOf'>, s: WeaponStats): ReloadLook | null {
  if (g.reloading <= 0) return null;
  const of = g.reloadOf || s.reload;
  const t = Math.max(0, Math.min(1, 1 - g.reloading / of));
  if (s.perRoundReload !== null) return { t, kind: 'rounds', rounds: Math.max(1, Math.round(of / s.perRoundReload)) };
  return { t, kind: s.sides > 1 && g.mag === 0 && g.spare > 0 ? 'swap' : 'mag', rounds: 0 };
}

function finishReload(g: GunState, s: WeaponStats): void {
  if (s.sides > 1 && g.mag === 0 && g.spare > 0) {
    g.mag = g.spare;
    g.spare = 0;
    return;
  }
  // Rounds still in the magazine go back to the reserve, then both magazines are filled.
  g.reserve += g.mag + g.spare;
  g.mag = Math.min(s.capacity, g.reserve);
  g.reserve -= g.mag;
  if (s.sides > 1) {
    g.spare = Math.min(s.capacity, g.reserve);
    g.reserve -= g.spare;
  }
}

export interface TriggerInput {
  down: boolean; // held this frame
  pressed: boolean; // went down this frame (or a buffered click)
}

export interface FrameResult {
  shots: number; // rounds fired this frame
  empty: boolean; // tried to fire with nothing in the magazine
  recoilMul: number; // multiplier on recoil for these shots (sustained fire)
  holdSpread: number; // extra spread while holding the trigger on automatic
}

export function firingMode(g: GunState, s: WeaponStats): 'semi' | 'burst' | 'auto' | 'bolt' | 'pump' {
  if (s.mode === 'select') return g.auto ? 'auto' : 'semi';
  return s.mode;
}

/** Advance the gun by dt and fire if the trigger asks for it. Mutates the state. */
export function updateGun(
  g: GunState,
  s: WeaponStats,
  input: TriggerInput,
  dt: number,
  recovery: number, // degrees of bloom recovered per second at 100% handling
): FrameResult {
  g.cooldown = Math.max(0, g.cooldown - dt);
  g.readyLeft = Math.max(0, g.readyLeft - dt);
  g.bloom = Math.max(0, g.bloom - recovery * s.handling * dt);
  if (g.reloading > 0) {
    g.reloading -= dt;
    if (g.reloading <= 0) {
      g.reloading = 0;
      finishReload(g, s);
    }
    g.held = 0;
    return { shots: 0, empty: false, recoilMul: 1, holdSpread: 0 };
  }
  const mode = firingMode(g, s);
  let shots = 0;
  let empty = false;
  const canFire = () => g.cooldown <= 0 && g.readyLeft <= 0;
  const shoot = () => {
    if (g.mag <= 0) {
      empty = true;
      g.burstLeft = 0;
      return false;
    }
    g.mag--;
    g.fired++;
    shots++;
    return true;
  };

  if (mode === 'burst' && s.burst) {
    if (g.burstLeft === 0 && input.pressed && canFire()) g.burstLeft = s.burst.count;
    if (g.burstLeft > 0 && g.cooldown <= 0 && g.readyLeft <= 0) {
      if (shoot()) {
        g.burstLeft--;
        g.cooldown = g.burstLeft > 0 ? 60 / s.burst.rpm : s.burst.delay;
      }
    }
  } else if (mode === 'auto') {
    if (input.down) {
      if (canFire() && shoot()) g.cooldown += 60 / s.autoRate;
      g.held += dt;
    } else {
      g.held = 0;
    }
  } else if (input.pressed && canFire()) {
    if (shoot()) g.cooldown = 60 / s.rate;
  }
  const sustained = mode === 'auto' ? Math.min(1, g.held) : 0;
  return {
    shots,
    empty,
    recoilMul: 1 + s.holdRecoil * sustained,
    holdSpread: mode === 'auto' && input.down ? s.holdSpread : 0,
  };
}
