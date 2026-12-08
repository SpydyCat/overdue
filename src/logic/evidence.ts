// Bodies and evidence: guards who come across a dead, tied-up or sleeping colleague react to it.
// No Phaser here: the scene keeps an EvidenceState, calls scanEvidence() once a frame and applies
// what it returns (wake a sleeper, show "BODY!", count it for the job).
import { guardCanSee, isBroken, makeAlert, makeSuspicious, type AiConfig, type AiWorld, type Guard } from './ai';
import type { Character } from './character';
import type { Vec2 } from './movement';

/** What a guard sees when it finds one of its own. */
export type EvidenceKind = 'body' | 'tied' | 'sleeping';

export interface EvidenceConfig {
  /** Furthest a guard notices a body from, in tiles (still needs the cone or close sense, and sight). */
  range: number;
  /** A guard this close to a sleeping colleague (tiles) shakes them awake. */
  wakeRadius: number;
  /** Seconds of shaking it takes to wake them. */
  wakeSeconds: number;
  /** Someone knocked down for longer than this (s) counts as asleep; shorter stuns get up on their own. */
  sleepAfter: number;
}

export interface EvidenceState {
  /** Bodies a guard has already reported: they raise no new alarm. */
  found: Set<Character>;
  /** Bodies stashed in a hiding spot: nobody will ever find them. */
  hidden: Set<Character>;
  /** Guards on their way to wake a sleeping colleague, and how long they have been shaking them. */
  waking: Map<Guard, { sleeper: Character; t: number }>;
}

export const newEvidence = (): EvidenceState => ({ found: new Set(), hidden: new Set(), waking: new Map() });

/** Is this guard something the others would react to, and how? null = nothing odd about them. */
export function evidenceKind(g: Guard, cfg: EvidenceConfig): EvidenceKind | null {
  const c = g.char;
  if (!c.alive) return c.deathCause === 'escaped' ? null : 'body';
  if (g.state === 'tied') return 'tied';
  if (c.downFor > cfg.sleepAfter) return 'sleeping';
  return null;
}

export interface Discovery {
  finder: Guard;
  victim: Guard;
  kind: EvidenceKind;
}

/** Can this guard look for bodies right now (alive, on its feet, still in the fight)? */
const canSearch = (g: Guard) => g.char.alive && g.char.downFor <= 0 && !isBroken(g) && !g.type.neutral;

/**
 * One frame of guards looking at the room. A dead or tied-up colleague puts the finder on alert
 * (and the alert spreads through propagateAlerts as usual). A sleeping one makes them go over and
 * shake the sleeper awake. Returns new discoveries and the sleepers woken this frame.
 */
export function scanEvidence(
  guards: readonly Guard[],
  state: EvidenceState,
  world: AiWorld,
  ai: AiConfig,
  cfg: EvidenceConfig,
  tile: number,
  dt: number,
): { found: Discovery[]; woken: Guard[] } {
  const found: Discovery[] = [];
  const woken: Guard[] = [];
  const range = cfg.range * tile;

  // Shaking a sleeper awake: walk over, then a few seconds next to them.
  for (const [finder, w] of state.waking) {
    const sleeper = guards.find((x) => x.char === w.sleeper);
    if (!sleeper || !canSearch(finder) || finder.state === 'alert' || !sleeper.char.alive || sleeper.char.downFor <= 0 || state.hidden.has(w.sleeper) || sleeper.state === 'tied') {
      state.waking.delete(finder);
      continue;
    }
    if (dist(finder.char.pos, sleeper.char.pos) > cfg.wakeRadius * tile) {
      makeSuspicious(finder, sleeper.char.pos, ai); // keep heading over
      continue;
    }
    w.t += dt;
    if (w.t < cfg.wakeSeconds) {
      makeSuspicious(finder, sleeper.char.pos, ai);
      finder.pauseTimer = Math.max(finder.pauseTimer, ai.investigateLookTime); // stay put while shaking them
      continue;
    }
    state.waking.delete(finder);
    sleeper.char.downFor = 0;
    sleeper.char.sedate = 0;
    woken.push(sleeper);
  }

  for (const finder of guards) {
    if (!canSearch(finder)) continue;
    for (const victim of guards) {
      if (victim === finder || state.hidden.has(victim.char)) continue;
      const kind = evidenceKind(victim, cfg);
      if (!kind) continue;
      if (kind !== 'sleeping' && state.found.has(victim.char)) continue;
      // Alert guards are busy with you; a sleeper already being woken needs no second guard.
      if (kind === 'sleeping' && (finder.state === 'alert' || state.waking.has(finder) || [...state.waking.values()].some((w) => w.sleeper === victim.char))) continue;
      if (dist(finder.char.pos, victim.char.pos) > range) continue;
      if (!guardCanSee(finder, victim.char.pos, world, ai)) continue;
      found.push({ finder, victim, kind });
      if (kind === 'sleeping') {
        state.waking.set(finder, { sleeper: victim.char, t: 0 });
        makeSuspicious(finder, victim.char.pos, ai);
      } else {
        state.found.add(victim.char);
        makeAlert(finder, victim.char.pos, true);
      }
    }
  }
  return { found, woken };
}

/**
 * Where a dragged body ends up: `gap` from the person dragging it, on the line from them back to
 * where the body was (like a rope). While they move (`velocity`), the body swings round behind
 * them by `swing` (0..1) of the way each call, so you pull it rather than push it.
 */
export function dragPosition(dragger: Vec2, body: Vec2, gap: number, velocity: Vec2 = { x: 0, y: 0 }, swing = 0): Vec2 {
  let dx = body.x - dragger.x;
  let dy = body.y - dragger.y;
  let d = Math.hypot(dx, dy);
  if (d < 1e-6) (dx = -1), (dy = 0), (d = 1);
  let ux = dx / d;
  let uy = dy / d;
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed > 1e-6 && swing > 0) {
    const bx = -velocity.x / speed; // straight behind
    const by = -velocity.y / speed;
    // Dead ahead of you: blending straight back would never turn it, so it goes round the side.
    if (ux * bx + uy * by < -0.9) (ux += -by * 0.5), (uy += bx * 0.5);
    // Blend toward straight behind, then back onto the circle.
    ux += (bx - ux) * swing;
    uy += (by - uy) * swing;
    const n = Math.hypot(ux, uy) || 1;
    ux /= n;
    uy /= n;
  }
  return { x: dragger.x + ux * gap, y: dragger.y + uy * gap };
}

/** The nearest hiding spot within `radius` of `pos`, or null. */
export function nearestHideSpot(pos: Vec2, spots: readonly Vec2[], radius: number): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = radius;
  for (const s of spots) {
    const d = dist(pos, s);
    if (d <= bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
