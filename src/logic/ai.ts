// Guard AI: perception (vision cone + noise) and the patrol / suspicious / alert / search
// state machine. No Phaser here: the scene supplies an AiWorld and applies the output.
import type { EnemyTypeData } from '../data/enemies';
import type { Character } from './character';
import { turnToward, wrapAngle } from './geometry';
import type { Vec2 } from './movement';
import type { Rng } from './rng';

export type GuardState = 'idle' | 'patrol' | 'suspicious' | 'alert' | 'search' | 'flee' | 'surrender' | 'tied';

/** States in which a guard has given up fighting: they ignore noises and alarms. */
export const BROKEN_STATES: readonly GuardState[] = ['flee', 'surrender', 'tied'];
export const isBroken = (g: Guard) => BROKEN_STATES.includes(g.state);

export interface AiConfig {
  closeSenseRadius: number;
  awarenessNearBonus: number;
  awarenessDecay: number;
  suspiciousThreshold: number;
  heightenedRateMul: number;
  walkSpeed: number;
  runSpeed: number;
  calmTurnSpeed: number;
  waypointReach: number;
  repathDistance: number;
  routePause: number;
  idleSweepAngle: number;
  idleSweepPeriod: number;
  investigateLookTime: number;
  searchDuration: number;
  searchRadius: number;
  searchPause: number;
  allyAlertRadius: number;
  fleeShoutEvery: number;
  fleeSpeedMul: number;
}

export interface Noise {
  pos: Vec2;
  radius: number;
  source: 'player' | 'guard' | 'impact';
}

export interface AiWorld {
  los(a: Vec2, b: Vec2): boolean;
  /** False when another guard stands in the line of fire from `shooter` to `target`. */
  clearShot(shooter: Guard, target: Vec2): boolean;
  findPath(from: Vec2, to: Vec2): Vec2[] | null;
  /** The nearest way off the map from here, for fleeing. */
  exitPoint(from: Vec2): Vec2 | null;
  /** A reachable floor point within `radius` of `centre`, or null. */
  randomFloorNear(centre: Vec2, radius: number): Vec2 | null;
  rng: Rng;
}

export interface Guard {
  char: Character;
  name: string;
  type: EnemyTypeData;
  fireInterval: number; // s between shots with their weapon, before the type's multiplier
  state: GuardState;
  stateTime: number;
  awareness: number; // 0..1; reaching 1 makes the guard alert
  post: Vec2;
  postFacing: number;
  route: Vec2[];
  routeIndex: number;
  path: Vec2[];
  pathGoal: Vec2 | null;
  focus: Vec2 | null; // where a suspicious guard is going to look
  lastKnown: Vec2 | null; // where an alert / searching guard thinks you are
  pauseTimer: number; // s left looking around at a waypoint or search spot
  searchTimer: number;
  lookBase: number; // facing to sweep around while pausing
  reaction: number;
  sinceSeen: number;
  cooldown: number;
  seesTarget: boolean;
  /** Set when the guard becomes alert by itself; propagateAlerts() warns allies and clears it. */
  shouldWarnAllies: boolean;
  morale: number; // 0..100; breaking point depends on the Fear / Professionalism scale
  escaped: boolean; // fled off the map
  fleeGoal: Vec2 | null;
  shoutTimer: number; // fleeing guards shout the alarm every few seconds
  /**
   * In the dark (blackout): the guard carries a flashlight and sees far only along its beam.
   * Outside the beam it sees only as far as type.sightRange (cut short by the dark). null = lights on.
   */
  flashlight: { fov: number; range: number } | null;
}

export function makeGuard(
  char: Character,
  name: string,
  type: EnemyTypeData,
  fireInterval: number,
  route: Vec2[],
): Guard {
  return {
    char,
    name,
    type,
    fireInterval,
    state: route.length > 1 ? 'patrol' : 'idle',
    stateTime: 0,
    awareness: 0,
    post: { ...char.pos },
    postFacing: char.facing,
    route: route.map((p) => ({ ...p })),
    routeIndex: 0,
    path: [],
    pathGoal: null,
    focus: null,
    lastKnown: null,
    pauseTimer: 0,
    searchTimer: 0,
    lookBase: char.facing,
    reaction: 0,
    sinceSeen: Infinity,
    cooldown: 0,
    seesTarget: false,
    shouldWarnAllies: false,
    morale: 100,
    escaped: false,
    fleeGoal: null,
    shoutTimer: 0,
    flashlight: null,
  };
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Is `target` inside the cone (ignores walls)? */
export function inVisionCone(pos: Vec2, facing: number, target: Vec2, fov: number, range: number): boolean {
  if (dist(pos, target) > range) return false;
  const a = Math.atan2(target.y - pos.y, target.x - pos.x);
  return Math.abs(wrapAngle(a - facing)) <= fov / 2;
}

/** True if no body in `others` lies within `margin` of the segment from `from` to `to`. */
export function lineOfFireClear(from: Vec2, to: Vec2, others: readonly Vec2[], margin: number): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return true;
  for (const o of others) {
    // Clamped, so an ally overlapping the shooter (bullets start at the shooter's centre) also blocks.
    const t = Math.max(0, Math.min(1, ((o.x - from.x) * dx + (o.y - from.y) * dy) / len2));
    if (Math.hypot(from.x + dx * t - o.x, from.y + dy * t - o.y) <= margin) return false;
  }
  return true;
}

/** Can this guard see `target` right now: in cone (or very close) and not behind a wall. */
export function guardCanSee(g: Guard, target: Vec2, world: AiWorld, cfg: AiConfig): boolean {
  const d = dist(g.char.pos, target);
  const near = d <= cfg.closeSenseRadius;
  const inSight = inVisionCone(g.char.pos, g.char.facing, target, g.type.fov, g.type.sightRange);
  const fl = g.flashlight;
  const inBeam = !!fl && inVisionCone(g.char.pos, g.char.facing, target, fl.fov, fl.range);
  if (!near && !inSight && !inBeam) return false;
  return world.los(g.char.pos, target);
}

function setState(g: Guard, s: GuardState): void {
  if (g.state !== s) g.stateTime = 0;
  g.state = s;
  g.pauseTimer = 0;
}

/** Become alert with a known target position. `self` = this guard noticed it, so it warns allies. */
export function makeAlert(g: Guard, at: Vec2, self: boolean): void {
  if (!g.char.alive || isBroken(g)) return;
  g.awareness = 1;
  g.lastKnown = { ...at };
  if (g.state !== 'alert') {
    setState(g, 'alert');
    g.path = [];
    g.shouldWarnAllies = self;
  }
}

function makeSuspicious(g: Guard, at: Vec2, cfg: AiConfig): void {
  // Something new somewhere else: stop looking around and go there.
  if (!g.focus || dist(g.focus, at) > cfg.repathDistance) g.pauseTimer = 0;
  g.focus = { ...at };
  g.awareness = Math.max(g.awareness, cfg.suspiciousThreshold);
  if (g.state !== 'suspicious') {
    setState(g, 'suspicious');
    g.path = [];
  }
}

function backToCalm(g: Guard): void {
  g.focus = null;
  g.lastKnown = null;
  g.path = [];
  setState(g, g.route.length > 1 ? 'patrol' : 'idle');
}

/** A guard hears a noise. Alert guards only care about noises you made. */
export function hearNoise(g: Guard, noise: Noise, cfg: AiConfig): boolean {
  if (!g.char.alive || isBroken(g) || dist(g.char.pos, noise.pos) > noise.radius) return false;
  if (g.state === 'alert') {
    if (!g.seesTarget && noise.source === 'player') g.lastKnown = { ...noise.pos };
    return true;
  }
  if (g.state === 'search') {
    g.lastKnown = { ...noise.pos };
    g.focus = { ...noise.pos };
    g.pauseTimer = 0;
    return true;
  }
  makeSuspicious(g, noise.pos, cfg);
  return true;
}

/** Shot at (hit or a near miss): they know exactly where it came from. */
export function onAttacked(g: Guard, from: Vec2): void {
  makeAlert(g, from, true);
}

/** Guards that just became alert by themselves warn allies within the radius. Returns who was warned. */
export function propagateAlerts(guards: readonly Guard[], radius: number): Guard[] {
  const warned: Guard[] = [];
  for (const src of guards) {
    if (!src.shouldWarnAllies) continue;
    src.shouldWarnAllies = false;
    if (!src.char.alive || !src.lastKnown) continue;
    for (const g of guards) {
      if (g === src || !g.char.alive || g.state === 'alert' || isBroken(g)) continue;
      if (dist(g.char.pos, src.char.pos) > radius) continue;
      makeAlert(g, src.lastKnown, false);
      warned.push(g);
    }
  }
  return warned;
}

/** Walk the current path toward `goal`, (re)planning when needed. Returns velocity; null when arrived. */
function moveTo(g: Guard, goal: Vec2, speed: number, world: AiWorld, cfg: AiConfig): Vec2 | null {
  if (dist(g.char.pos, goal) <= cfg.waypointReach) {
    g.path = [];
    return null;
  }
  if (!g.pathGoal || dist(g.pathGoal, goal) > cfg.repathDistance || g.path.length === 0) {
    g.path = world.findPath(g.char.pos, goal) ?? [];
    g.pathGoal = { ...goal };
    if (g.path.length === 0) return null; // unreachable: treat as arrived
  }
  while (g.path.length && dist(g.char.pos, g.path[0]) <= cfg.waypointReach) g.path.shift();
  if (g.path.length === 0) return null;
  const next = g.path[0];
  const d = dist(g.char.pos, next);
  return { x: ((next.x - g.char.pos.x) / d) * speed, y: ((next.y - g.char.pos.y) / d) * speed };
}

function faceMovement(g: Guard, v: Vec2, turn: number, dt: number): void {
  g.char.facing = turnToward(g.char.facing, Math.atan2(v.y, v.x), turn * dt);
}

function lookAround(g: Guard, cfg: AiConfig, dt: number): void {
  const t = g.stateTime + g.pauseTimer;
  const want = g.lookBase + cfg.idleSweepAngle * Math.sin((t / cfg.idleSweepPeriod) * Math.PI * 2);
  g.char.facing = turnToward(g.char.facing, want, cfg.calmTurnSpeed * dt);
}

/** Give up: run for it, or surrender (drops the weapon). */
export function breakGuard(g: Guard, how: 'flee' | 'surrender', world: AiWorld): void {
  if (!g.char.alive || isBroken(g)) return;
  setState(g, how);
  g.path = [];
  g.focus = null;
  if (how === 'flee') {
    g.fleeGoal = world.exitPoint(g.char.pos);
    g.shoutTimer = 0;
  } else {
    g.char.armed = false;
  }
}

export interface AiOutput {
  velocity: Vec2;
  fire: boolean;
}

const STILL: Vec2 = { x: 0, y: 0 };

/**
 * One frame of guard behaviour. `speedMul` comes from leg wounds.
 * Mutates the guard (state, facing, timers); the caller applies velocity and fires.
 */
function updateBroken(g: Guard, world: AiWorld, cfg: AiConfig, dt: number): AiOutput {
  const run = cfg.runSpeed;
  if (g.state === 'flee') {
    g.shoutTimer -= dt;
    if (g.shoutTimer <= 0 && g.lastKnown) {
      g.shoutTimer = cfg.fleeShoutEvery;
      g.shouldWarnAllies = true;
    }
    const v = g.fleeGoal ? moveTo(g, g.fleeGoal, run * cfg.fleeSpeedMul, world, cfg) : null;
    if (!v) {
      g.escaped = true;
      return { velocity: STILL, fire: false };
    }
    faceMovement(g, v, g.type.turnSpeed, dt);
    return { velocity: v, fire: false };
  }
  return { velocity: STILL, fire: false };
}

export function updateGuard(
  g: Guard,
  target: { pos: Vec2; alive: boolean },
  world: AiWorld,
  cfg: AiConfig,
  dt: number,
  speedMul = 1,
): AiOutput {
  g.cooldown = Math.max(0, g.cooldown - dt);
  if (!g.char.alive || g.char.downFor > 0) {
    g.seesTarget = false;
    return { velocity: STILL, fire: false };
  }
  g.stateTime += dt;

  // ---- perception
  const sees = target.alive && guardCanSee(g, target.pos, world, cfg);
  g.seesTarget = sees;
  if (isBroken(g)) return updateBroken(g, world, cfg, dt);
  if (sees) {
    g.sinceSeen = 0;
    g.reaction += dt;
    if (g.state === 'alert') {
      g.lastKnown = { ...target.pos };
    } else {
      const d = dist(g.char.pos, target.pos);
      const near = 1 + cfg.awarenessNearBonus * Math.max(0, 1 - d / g.type.sightRange);
      const heightened = g.state === 'suspicious' || g.state === 'search' ? cfg.heightenedRateMul : 1;
      g.awareness = Math.min(1, g.awareness + g.type.awarenessRate * near * heightened * dt);
      if (g.awareness >= 1) makeAlert(g, target.pos, true);
      else if (g.awareness >= cfg.suspiciousThreshold || g.state === 'suspicious') makeSuspicious(g, target.pos, cfg);
    }
  } else {
    g.sinceSeen += dt;
    if (g.sinceSeen > g.type.loseSightGrace) g.reaction = 0;
    if (g.state !== 'alert') g.awareness = Math.max(0, g.awareness - cfg.awarenessDecay * dt);
  }

  // ---- behaviour
  const walk = cfg.walkSpeed * speedMul;
  const run = cfg.runSpeed * speedMul;
  switch (g.state) {
    case 'idle': {
      const v = moveTo(g, g.post, walk, world, cfg);
      if (v) {
        faceMovement(g, v, cfg.calmTurnSpeed, dt);
        return { velocity: v, fire: false };
      }
      g.lookBase = g.postFacing;
      lookAround(g, cfg, dt);
      return { velocity: STILL, fire: false };
    }

    case 'patrol': {
      if (g.pauseTimer > 0) {
        g.pauseTimer -= dt;
        lookAround(g, cfg, dt);
        return { velocity: STILL, fire: false };
      }
      const v = moveTo(g, g.route[g.routeIndex], walk, world, cfg);
      if (!v) {
        g.routeIndex = (g.routeIndex + 1) % g.route.length;
        g.pauseTimer = cfg.routePause;
        g.lookBase = g.char.facing;
        return { velocity: STILL, fire: false };
      }
      faceMovement(g, v, cfg.calmTurnSpeed, dt);
      return { velocity: v, fire: false };
    }

    case 'suspicious': {
      const focus = g.focus!;
      if (sees) {
        // Stop and stare while awareness builds.
        g.char.facing = turnToward(g.char.facing, Math.atan2(focus.y - g.char.pos.y, focus.x - g.char.pos.x), cfg.calmTurnSpeed * dt);
        return { velocity: STILL, fire: false };
      }
      const v = g.pauseTimer > 0 ? null : moveTo(g, focus, walk, world, cfg);
      if (v) {
        faceMovement(g, v, cfg.calmTurnSpeed, dt);
        return { velocity: v, fire: false };
      }
      if (g.pauseTimer <= 0) {
        g.pauseTimer = cfg.investigateLookTime;
        g.lookBase = g.char.facing;
      }
      g.pauseTimer -= dt;
      lookAround(g, cfg, dt);
      if (g.pauseTimer <= 0) backToCalm(g);
      return { velocity: STILL, fire: false };
    }

    case 'alert': {
      if (sees) {
        const want = Math.atan2(target.pos.y - g.char.pos.y, target.pos.x - g.char.pos.x);
        g.char.facing = turnToward(g.char.facing, want, g.type.turnSpeed * dt);
        const aimed = Math.abs(wrapAngle(want - g.char.facing)) <= g.type.aimTolerance;
        const fire =
          g.char.armed && aimed && g.reaction >= g.type.reactionTime && g.cooldown <= 0 && world.clearShot(g, target.pos);
        if (fire) g.cooldown = g.fireInterval * g.type.fireIntervalMul;
        return { velocity: STILL, fire };
      }
      const v = g.lastKnown ? moveTo(g, g.lastKnown, run, world, cfg) : null;
      if (v) {
        faceMovement(g, v, g.type.turnSpeed, dt);
        return { velocity: v, fire: false };
      }
      // Reached the last known position and nobody is there.
      setState(g, 'search');
      g.focus = null;
      g.searchTimer = cfg.searchDuration;
      g.awareness = cfg.suspiciousThreshold;
      return { velocity: STILL, fire: false };
    }

    case 'flee':
    case 'surrender':
    case 'tied':
      return updateBroken(g, world, cfg, dt);

    case 'search': {
      g.searchTimer -= dt;
      if (g.searchTimer <= 0) {
        backToCalm(g);
        return { velocity: STILL, fire: false };
      }
      if (g.pauseTimer > 0) {
        g.pauseTimer -= dt;
        lookAround(g, cfg, dt);
        return { velocity: STILL, fire: false };
      }
      if (!g.focus) g.focus = world.randomFloorNear(g.lastKnown ?? g.char.pos, cfg.searchRadius);
      const v = g.focus ? moveTo(g, g.focus, walk, world, cfg) : null;
      if (v) {
        faceMovement(g, v, cfg.calmTurnSpeed, dt);
        return { velocity: v, fire: false };
      }
      g.focus = null;
      g.pauseTimer = cfg.searchPause;
      g.lookBase = g.char.facing;
      return { velocity: STILL, fire: false };
    }
  }
}
