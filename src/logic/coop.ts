// Local co-op rules with no Phaser in them: going down and bleeding out, which player a guard goes
// after, keeping two players on one screen, and where the shared camera looks.
import type { Vec2 } from './movement';

export interface CoopConfig {
  bleedOutSeconds: number; // a downed player dies after this long without help
  reviveSeconds: number; // how long a teammate holds use to get them up
  leash: { x: number; y: number }; // px: the furthest two players may be apart on each axis
}

/** One player's standing in a co-op mission. */
export interface DownState {
  downed: boolean; // hit lethally: on the floor, bleeding out, cannot act
  bleedFor: number; // s left before a downed player dies
  out: boolean; // dead for the rest of the mission
}

export const standingState = (): DownState => ({ downed: false, bleedFor: 0, out: false });

/** A lethal hit: a standing player goes down; a player already down is finished. */
export function takeLethalHit(s: DownState, cfg: CoopConfig): 'downed' | 'out' | null {
  if (s.out) return null;
  if (s.downed) {
    s.downed = false;
    s.out = true;
    return 'out';
  }
  s.downed = true;
  s.bleedFor = cfg.bleedOutSeconds;
  return 'downed';
}

/** Time passes for a downed player. Returns true the moment they bleed out. */
export function bleed(s: DownState, dt: number): boolean {
  if (!s.downed) return false;
  s.bleedFor = Math.max(0, s.bleedFor - dt);
  if (s.bleedFor > 0) return false;
  s.downed = false;
  s.out = true;
  return true;
}

export function revive(s: DownState): void {
  if (!s.downed) return;
  s.downed = false;
  s.bleedFor = 0;
}

export const isStanding = (s: DownState): boolean => !s.downed && !s.out;

/** The mission goes on while at least one player is on their feet. */
export const anyoneStanding = (all: DownState[]): boolean => all.some(isStanding);

/**
 * Which player a guard goes after: one it can see (the nearest of those), else the one it was
 * already after, else the nearest. Null when there is nobody left to fight.
 */
export function pickTarget<T extends { id: string; pos: Vec2 }>(from: Vec2, candidates: T[], canSee: (t: T) => boolean, prevId: string | null): T | null {
  if (!candidates.length) return null;
  const d = (t: T) => Math.hypot(t.pos.x - from.x, t.pos.y - from.y);
  const nearest = (list: T[]) => list.reduce((a, b) => (d(b) < d(a) ? b : a));
  const seen = candidates.filter(canSee);
  if (seen.length) return nearest(seen);
  const prev = candidates.find((t) => t.id === prevId);
  return prev ?? nearest(candidates);
}

/**
 * Keep players on one screen: any part of the velocity that would carry `pos` further than the
 * leash from another player, and further than it already is, is dropped. Moving back is always fine.
 */
export function leashVelocity(pos: Vec2, vel: Vec2, others: Vec2[], leash: { x: number; y: number }, dt: number): Vec2 {
  let { x, y } = vel;
  for (const o of others) {
    const nx = pos.x + x * dt - o.x;
    if (Math.abs(nx) > leash.x && Math.abs(nx) > Math.abs(pos.x - o.x)) x = 0;
    const ny = pos.y + y * dt - o.y;
    if (Math.abs(ny) > leash.y && Math.abs(ny) > Math.abs(pos.y - o.y)) y = 0;
  }
  return { x, y };
}

/** Where a shared camera looks: the middle of the points (the players still in the mission). */
export function framePoint(points: Vec2[]): Vec2 {
  if (!points.length) return { x: 0, y: 0 };
  const sum = points.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

/**
 * How far a shared camera zooms out so everyone stays on screen: 1 while the players are within
 * `span` of each other (the spread one screen shows comfortably at normal zoom), less as they spread
 * further, never below `min`.
 */
export function frameZoom(points: Vec2[], span: { x: number; y: number }, min: number): number {
  if (points.length < 2) return 1;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const dx = Math.max(...xs) - Math.min(...xs);
  const dy = Math.max(...ys) - Math.min(...ys);
  const fit = Math.min(dx > 0 ? span.x / dx : Infinity, dy > 0 ? span.y / dy : Infinity);
  return Math.max(min, Math.min(1, fit));
}

/** The furthest apart players may get on a shared screen: the normal span, at the furthest zoom out. */
export const zoomedLeash = (span: { x: number; y: number }, min: number): { x: number; y: number } => ({ x: span.x / min, y: span.y / min });

/** How a contract grows with more players: more guards, better-armoured ones, bigger pay. */
export interface CoopScaling {
  guardsPerPlayer: number; // extra share of the guard count per player past the first
  tierUpPerPlayer: number; // chance per player past the first that a guard is one tier tougher
  payPerPlayer: number; // extra share of the fee per player past the first
}

const extra = (players: number) => Math.max(0, Math.floor(players) - 1);

export const coopGuardMul = (players: number, s: CoopScaling): number => 1 + s.guardsPerPlayer * extra(players);
export const coopTierUpChance = (players: number, s: CoopScaling): number => Math.min(1, s.tierUpPerPlayer * extra(players));
export const coopPayMul = (players: number, s: CoopScaling): number => 1 + s.payPerPlayer * extra(players);
