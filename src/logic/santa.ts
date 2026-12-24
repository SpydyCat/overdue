// Santa Vs the IDF without a canvas: how far the campaign has got, the machines and their shields,
// the drones, the attacks that warn before they land, Christmas Spirit, and claimed ground.
// The scene (scenes/SantaScene.ts) draws all this and applies it to people. Distances are pixels
// unless a name says tiles.
import { MACHINES, type MachineData, type MachineKind } from '../data/santaMachines';
import { segmentCircle } from './geometry';
import type { Vec2 } from './movement';

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------------------------------------------------------------- the campaign

export type SantaEnding = 'spare' | 'kill';

export interface SantaState {
  /** Jobs finished: the index of the next one (data/santaCampaign.ts). */
  job: number;
  /** Rudolph's memories found, by job id. */
  memories: string[];
  /** Soldiers and people left alive who could have been killed, for the ending's last page. */
  spared: number;
  killed: number;
  ending?: SantaEnding;
}

export const newSanta = (): SantaState => ({ job: 0, memories: [], spared: 0, killed: 0 });

export const isSantaState = (x: unknown): x is SantaState => {
  const s = x as SantaState;
  return !!s && Number.isInteger(s.job) && s.job >= 0 && Array.isArray(s.memories);
};

export interface SantaResult {
  job: string;
  success: boolean;
  memory: boolean;
  machines: number;
  spared: number;
  killed: number;
}

/** What a finished job pays, in Aid. A failed one pays nothing and can be tried again. */
export function santaAid(r: SantaResult, cfg: { jobAid: number; machineAid: number; sparedAid: number }): number {
  return r.success ? cfg.jobAid + r.machines * cfg.machineAid + r.spared * cfg.sparedAid : 0;
}

/** Bring a job's result into the campaign. Returns the Aid it paid. */
export function finishSantaJob(s: SantaState, r: SantaResult, cfg: { jobAid: number; machineAid: number; sparedAid: number }): number {
  // A memory you found is yours even if the job went wrong.
  if (r.memory && !s.memories.includes(r.job)) s.memories.push(r.job);
  if (!r.success) return 0;
  s.job++;
  s.spared += r.spared;
  s.killed += r.killed;
  return santaAid(r, cfg);
}

// ---------------------------------------------------------------- Christmas Spirit

export const addSpirit = (now: number, by: number, max: number): number => Math.max(0, Math.min(max, now + by));

// ---------------------------------------------------------------- machines

export interface Machine {
  id: number;
  kind: MachineKind;
  data: MachineData;
  pos: Vec2;
  hp: number;
  max: number;
  /** Seconds to its next attack. */
  cooldown: number;
  facing: number;
}

export function makeMachine(id: number, kind: MachineKind, pos: Vec2, hpMul = 1): Machine {
  const data = MACHINES[kind];
  const max = Math.round(data.hp * hpMul);
  // Staggered, so four launchers do not fire as one.
  return { id, kind, data, pos: { ...pos }, hp: max, max, cooldown: (data.every ?? 0) * (0.5 + 0.17 * (id % 4)), facing: 0 };
}

export const working = (m: Machine): boolean => m.hp > 0;

/** Its radius for bullets and blasts. */
export const machineRadius = (m: Machine, tile: number): number => (m.data.size * tile) / 2;

/** Is it behind a shield? `shields` says which kinds protect which (a level's rule). */
export function shielded(m: Machine, all: readonly Machine[], shields: Partial<Record<MachineKind, readonly MachineKind[]>>): boolean {
  const by = shields[m.kind];
  return !!by && all.some((o) => working(o) && by.includes(o.kind));
}

export type MachineHit = 'shield' | 'bounce' | 'hit' | 'broke';

/** Damage from a bullet or a blast. Shields and blast-only armour are why it may do nothing. */
export function hurtMachine(m: Machine, damage: number, by: 'bullet' | 'blast', isShielded: boolean): MachineHit {
  if (isShielded) return 'shield';
  const dealt = by === 'bullet' ? damage * m.data.bulletMul : damage;
  if (dealt <= 0) return 'bounce';
  m.hp = Math.max(0, m.hp - dealt);
  return m.hp === 0 ? 'broke' : 'hit';
}

/** A present's blast at `at`: full damage touching the machine, less out to its wound radius. */
export function giftDamage(m: Machine, at: Vec2, reach: { lethal: number; wound: number }, tile: number, cfg: { near: number; far: number }): number {
  const gap = dist(m.pos, at) - machineRadius(m, tile);
  if (gap <= reach.lethal * tile * 0.5) return cfg.near;
  return gap <= reach.wound * tile * 0.5 ? cfg.far : 0;
}

// ---------------------------------------------------------------- attacks that warn first

export type Hazard =
  /** A ring on the ground, then a blast. */
  | { kind: 'strike'; pos: Vec2; t: number; warn: number; lethal: number; wound: number; label: string }
  /** The laser from orbit: its spot walks after you, stops, and then it fires. */
  | { kind: 'orbital'; pos: Vec2; t: number; follow: number; warn: number; speed: number; lethal: number; wound: number; label: string }
  /** A line that shows where the beam will be, then the beam. */
  | { kind: 'beam'; from: Vec2; angle: number; length: number; t: number; warn: number; fire: number; width: number; label: string };

export type HazardPhase = 'warn' | 'fire' | 'over';

/**
 * Move an attack on by dt. `fire` comes back once for a strike (when it lands) and on every step
 * of a beam's burn.
 */
export function stepHazard(h: Hazard, dt: number, target: Vec2): HazardPhase {
  const before = h.t;
  h.t += dt;
  if (h.kind === 'beam') return h.t < h.warn ? 'warn' : h.t < h.warn + h.fire ? 'fire' : 'over';
  if (h.kind === 'orbital' && h.t < h.follow) {
    const d = dist(h.pos, target);
    const go = Math.min(d, h.speed * dt);
    if (d > 0) h.pos = { x: h.pos.x + ((target.x - h.pos.x) / d) * go, y: h.pos.y + ((target.y - h.pos.y) / d) * go };
  }
  const lands = h.kind === 'orbital' ? h.follow + h.warn : h.warn;
  if (h.t < lands) return 'warn';
  return before < lands ? 'fire' : 'over';
}

/** Is a body of this radius in the beam? */
export function inBeam(h: Extract<Hazard, { kind: 'beam' }>, p: Vec2, radius: number): boolean {
  const end = { x: h.from.x + Math.cos(h.angle) * h.length, y: h.from.y + Math.sin(h.angle) * h.length };
  return !!segmentCircle(h.from, end, p, radius + h.width / 2);
}

/** Where to aim so that a blast `warn` seconds from now lands on someone moving at `vel`. */
export const leadPoint = (p: Vec2, vel: Vec2, warn: number, share: number): Vec2 => ({ x: p.x + vel.x * warn * share, y: p.y + vel.y * warn * share });

// ---------------------------------------------------------------- bomb drones

export interface Drone {
  id: number;
  pos: Vec2;
  /** fly: coming for you; lock: hanging still with its red line on you; dive: on its way down. */
  phase: 'fly' | 'lock' | 'dive';
  t: number;
  angle: number;
  /** How far it has dived. */
  dived: number;
  alive: boolean;
}

export interface DroneConfig {
  speed: number;
  lockRange: number;
  lock: number;
  freeze: number;
  dive: number;
  diveRange: number;
  hitRadius: number;
}

export const makeDrone = (id: number, pos: Vec2): Drone => ({ id, pos: { ...pos }, phase: 'fly', t: 0, angle: 0, dived: 0, alive: true });

/**
 * Fly a drone for dt. It flies over walls until it is near, hangs still while its line follows you,
 * stops turning a moment before it goes (that is when to dash), then dives in a straight line.
 * Returns 'boom' when it hits you or the end of its dive.
 */
export function stepDrone(d: Drone, dt: number, target: Vec2, sees: boolean, cfg: DroneConfig, tile: number): 'fly' | 'locked' | 'lock' | 'dive' | 'boom' {
  d.t += dt;
  const to = Math.atan2(target.y - d.pos.y, target.x - d.pos.x);
  const gap = dist(d.pos, target);
  if (d.phase === 'fly') {
    d.angle = to;
    if (gap <= cfg.lockRange * tile && sees) {
      d.phase = 'lock';
      d.t = 0;
      return 'locked';
    }
    const go = Math.min(gap, cfg.speed * tile * dt);
    d.pos = { x: d.pos.x + Math.cos(to) * go, y: d.pos.y + Math.sin(to) * go };
    return 'fly';
  }
  if (d.phase === 'lock') {
    if (d.t < cfg.lock - cfg.freeze) d.angle = to;
    if (d.t >= cfg.lock) {
      d.phase = 'dive';
      d.t = 0;
    }
    return 'lock';
  }
  const go = cfg.dive * tile * dt;
  const next = { x: d.pos.x + Math.cos(d.angle) * go, y: d.pos.y + Math.sin(d.angle) * go };
  const hit = segmentCircle(d.pos, next, target, cfg.hitRadius * tile);
  d.pos = next;
  d.dived += go;
  return hit || d.dived >= cfg.diveRange * tile ? 'boom' : 'dive';
}

// ---------------------------------------------------------------- claimed ground

/** The radius of a claim after `t` seconds (tiles), and whether someone stands on any of them. */
export const claimRadius = (t: number, cfg: { grow: number; max: number }): number => Math.min(cfg.max, 1.2 + t * cfg.grow);

export const onClaim = (p: Vec2, claims: readonly { pos: Vec2; radius: number }[], tile: number): boolean => claims.some((c) => dist(c.pos, p) <= c.radius * tile);

// ---------------------------------------------------------------- the hook

/** The nearest thing along your aim within reach: each candidate is tested against the line. */
export function hookTarget<T extends { pos: Vec2 }>(from: Vec2, angle: number, reach: number, width: number, list: readonly T[], clear: (p: Vec2) => boolean): T | null {
  const end = { x: from.x + Math.cos(angle) * reach, y: from.y + Math.sin(angle) * reach };
  let best: T | null = null;
  let bestT = Infinity;
  for (const c of list) {
    const x = segmentCircle(from, end, c.pos, width);
    if (x && x.tEnter < bestT && clear(c.pos)) {
      best = c;
      bestT = x.tEnter;
    }
  }
  return best;
}
