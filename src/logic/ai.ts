// Guard AI: perception (vision cone + noise) and the patrol / suspicious / alert / search
// state machine. No Phaser here: the scene supplies an AiWorld and applies the output.
import { NO_TACTICS, type EnemyTypeData, type Tactics } from '../data/enemies';
import type { Character } from './character';
import { turnToward, wrapAngle } from './geometry';
import type { Vec2 } from './movement';
import type { Rng } from './rng';

export type GuardState = 'idle' | 'patrol' | 'suspicious' | 'alert' | 'search' | 'flee' | 'surrender' | 'rearm' | 'tied';

/**
 * States in which a guard is out of the fight: they ignore noises and alarms. (`rearm`: he gave up,
 * thought better of it, and is going back for his gun; he fights again once he has it.)
 */
export const BROKEN_STATES: readonly GuardState[] = ['flee', 'surrender', 'rearm', 'tied'];
export const isBroken = (g: Guard) => BROKEN_STATES.includes(g.state);

export interface AiConfig {
  closeSenseRadius: number;
  awarenessNearBonus: number;
  awarenessDecay: number;
  suspiciousThreshold: number;
  heightenedRateMul: number;
  /**
   * Seeing in the dark: at no light a guard sees `sightMin` of its range and notices you at
   * `awarenessMin` of its rate; fully lit, both are whole. Unset: light makes no difference.
   */
  dark?: { sightMin: number; awarenessMin: number };
  /**
   * A target with nothing on show (target.discreet): a calm guard notices at `awarenessMul` of
   * the rate, and from further than `checkRange` px gets no further than suspicious: he comes over
   * to look, and only a close look gives you away. Unset: concealment makes no difference.
   */
  conceal?: { awarenessMul: number; checkRange: number; approachShare: number };
  /**
   * Running away: back off facing you for backOff s first, then rethink the way out every rethink s
   * if you have moved more than rethinkMove px. Unset: straight for the nearest exit.
   */
  flee?: { backOff: number; backOffSpeedMul: number; rethink: number; rethinkMove: number };
  /**
   * Going back for a dropped gun (state `rearm`): he walks to it and takes grabTime s to pick it up.
   * One he cannot walk to he can still reach from `reach` px.
   */
  rearm: { grabTime: number; reach: number };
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
  cover: { searchRadius: number; hideTime: readonly [number, number]; peekTime: readonly [number, number]; giveUpAfter: number };
  peek: { range: number; speedMul: number; readyShare: number; readyCone: number };
  squad: { radius: number; boundTime: number; spread: number };
  shareRadius: number;
}

/** A place to hide from `threat`, and a spot next to it to lean out and shoot from. */
export interface CoverSpot {
  cover: Vec2;
  peek: Vec2;
}

export interface Noise {
  pos: Vec2;
  radius: number;
  source: 'player' | 'guard' | 'impact';
  /** An everyday sound (footsteps, a door handle): guards may come to look, civilians do not panic. */
  mundane?: boolean;
}

export interface AiWorld {
  los(a: Vec2, b: Vec2): boolean;
  /** False when another guard stands in the line of fire from `shooter` to `target`. */
  clearShot(shooter: Guard, target: Vec2): boolean;
  findPath(from: Vec2, to: Vec2): Vec2[] | null;
  /** The nearest way off the map from here, for fleeing. */
  exitPoint(from: Vec2): Vec2 | null;
  /**
   * A way off the map that keeps clear of `threat` (logic/escape.ts), or null when every way out
   * goes past it: cornered. Optional: without it a fleeing guard heads for exitPoint.
   */
  escapeRoute?(from: Vec2, threat: Vec2 | null): Vec2 | null;
  /** A reachable floor point within `radius` of `centre`, or null. */
  randomFloorNear(centre: Vec2, radius: number): Vec2 | null;
  /** Cover from `threat` near `from` (within `radius`), or null. Optional: no cover without it. */
  findCover?(from: Vec2, threat: Vec2, radius: number): CoverSpot | null;
  /** How lit a spot is, 0 (pitch dark) to 1 (well lit). Unset: everywhere is lit. */
  lightAt?(p: Vec2): number;
  rng: Rng;
}

/** The magazine in a guard's gun. */
export interface GuardGun {
  left: number; // shots before he changes it
  size: number;
  time: number; // s a reload takes him
  reloading: number; // s left on the one under way (0 = none)
}

/** A guard's gun from his weapon: how many shots he fires between reloads, and how long one takes. */
export function guardGun(s: { capacity: number; reload: number }, cfg: { share: number; min: number; timeMul: number }): GuardGun {
  const size = Math.min(s.capacity, Math.max(cfg.min, Math.round(s.capacity * cfg.share)));
  return { left: size, size, time: s.reload * cfg.timeMul, reloading: 0 };
}

const isReloading = (g: Guard) => !!g.gun && g.gun.reloading > 0;

/** Work through a reload; with nobody in sight and the magazine low, start one. */
function tendGun(g: Guard, dt: number): void {
  const gun = g.gun;
  if (!gun) return;
  if (!g.char.armed) {
    gun.reloading = 0;
    return;
  }
  if (gun.reloading > 0) {
    gun.reloading = Math.max(0, gun.reloading - dt);
    if (gun.reloading === 0) gun.left = gun.size;
  } else if (gun.left <= 0 || (g.state === 'search' && !g.seesTarget && gun.left <= gun.size / 2)) gun.reloading = gun.time;
}

export interface Guard {
  char: Character;
  name: string;
  type: EnemyTypeData;
  fireInterval: number; // s between shots with their weapon, before the type's multiplier
  gun: GuardGun | null; // null: never has to reload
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
  morale: number; // 0..100; breaking point depends on the Fear / Mercy scale
  escaped: boolean; // fled off the map
  fleeGoal: Vec2 | null;
  fleeTimer: number; // s until a fleeing guard rethinks his way out
  fleeFrom: Vec2 | null; // where the threat was when he last chose it
  /** Set when a fleeing guard finds every way out goes past you and gives up; the scene clears it. */
  cornered: boolean;
  shoutTimer: number; // fleeing guards shout the alarm every few seconds
  /** s since a player last had eyes on him (kept while he has given up; see secondThoughts in logic/morale.ts). */
  unwatched: number;
  /** Where the gun he dropped lies, or null (the scene sets it). */
  weaponAt: Vec2 | null;
  grabTimer: number; // rearm: s left picking the gun up; 0 = still walking to it
  /** Set when a guard going back for his gun picks it up; the scene takes it off the floor and clears it. */
  rearmed: boolean;
  /**
   * In the dark (blackout): the guard carries a flashlight and sees far only along its beam.
   * Outside the beam it sees only as far as type.sightRange (cut short by the dark). null = lights on.
   */
  flashlight: { fov: number; range: number } | null;
  // ---- tactics (see Tactics in data/enemies.ts)
  usesCover: boolean | null; // rolled when a fight starts; null = not decided yet
  coverSpot: CoverSpot | null;
  coverPhase: 'move' | 'hide' | 'peek';
  coverTimer: number;
  /** Squad bounding: move while the other half covers, or hold and cover. null = not in a squad move. */
  bound: 'move' | 'hold' | null;
  boundTimer: number; // on a squad's lead: time left in this bound
  boundFlip: boolean; // on a squad's lead: which half is moving
  squadGoal: Vec2 | null; // where this member is heading (spread around the target)
  squadAnchor: Vec2 | null; // the squad position squadGoal was chosen for
  squadFollow: boolean; // searching behind a squad lead: wait for them to pick the next spot
}

export const tacticsOf = (g: Guard): Tactics => g.type.tactics ?? NO_TACTICS;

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
    gun: null,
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
    fleeTimer: 0,
    fleeFrom: null,
    cornered: false,
    shoutTimer: 0,
    unwatched: 0,
    weaponAt: null,
    grabTimer: 0,
    rearmed: false,
    flashlight: null,
    usesCover: null,
    coverSpot: null,
    coverPhase: 'move',
    coverTimer: 0,
    bound: null,
    boundTimer: 0,
    boundFlip: false,
    squadGoal: null,
    squadAnchor: null,
    squadFollow: false,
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

/**
 * How lit `target` is to this guard, 0..1: its own flashlight beam, or standing right beside it,
 * shows you whatever the room is like.
 */
export function targetLight(g: Guard, target: Vec2, world: AiWorld, cfg: AiConfig): number {
  if (!world.lightAt || dist(g.char.pos, target) <= cfg.closeSenseRadius) return 1;
  const fl = g.flashlight;
  if (fl && inVisionCone(g.char.pos, g.char.facing, target, fl.fov, fl.range)) return 1;
  return Math.max(0, Math.min(1, world.lightAt(target)));
}

/** A multiplier that runs from `min` in the dark to 1 in full light. */
export const darkMul = (light: number, min: number) => min + (1 - min) * light;

/**
 * Can this guard see `target` right now: in cone (or very close) and not behind a wall. In the
 * dark the cone reaches less far (`light` overrides how lit the target is, e.g. a laser dot is a light).
 */
export function guardCanSee(g: Guard, target: Vec2, world: AiWorld, cfg: AiConfig, light?: number): boolean {
  const d = dist(g.char.pos, target);
  const near = d <= cfg.closeSenseRadius;
  const fl = g.flashlight;
  const inBeam = !!fl && inVisionCone(g.char.pos, g.char.facing, target, fl.fov, fl.range);
  let inSight = !near && !inBeam && inVisionCone(g.char.pos, g.char.facing, target, g.type.fov, g.type.sightRange);
  if (inSight && cfg.dark) {
    const range = g.type.sightRange * darkMul(light ?? targetLight(g, target, world, cfg), cfg.dark.sightMin);
    inSight = d <= range;
  }
  if (!near && !inSight && !inBeam) return false;
  return world.los(g.char.pos, target);
}

function setState(g: Guard, s: GuardState): void {
  if (g.state !== s) {
    g.stateTime = 0;
    g.unwatched = 0;
  }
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

export function makeSuspicious(g: Guard, at: Vec2, cfg: AiConfig): void {
  // Something new somewhere else: stop looking around and go there.
  if (!g.focus || dist(g.focus, at) > cfg.repathDistance) g.pauseTimer = 0;
  g.focus = { ...at };
  g.awareness = Math.max(g.awareness, cfg.suspiciousThreshold);
  if (g.state !== 'suspicious') {
    setState(g, 'suspicious');
    g.path = [];
  }
}

/** Forget the fight's cover and squad plans (when it ends or turns into a search). */
function clearTactics(g: Guard): void {
  g.usesCover = null;
  g.coverSpot = null;
  g.bound = null;
  g.squadGoal = null;
  g.squadAnchor = null;
}

function backToCalm(g: Guard): void {
  g.focus = null;
  g.lastKnown = null;
  g.path = [];
  clearTactics(g);
  setState(g, g.route.length > 1 ? 'patrol' : 'idle');
}

/** A guard hears a noise. Alert guards only care about noises you made. */
export function hearNoise(g: Guard, noise: Noise, cfg: AiConfig): boolean {
  if (!g.char.alive || isBroken(g) || dist(g.char.pos, noise.pos) > noise.radius) return false;
  if (g.type.neutral && g.state !== 'alert') return false;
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

/**
 * Guards that just became alert by themselves warn allies within the radius. With an rng, a guard
 * only does so with its tactics' warnChance (fleeing guards shouting the alarm always do).
 * Returns who was warned.
 */
export function propagateAlerts(guards: readonly Guard[], radius: number, rng?: Rng): Guard[] {
  const warned: Guard[] = [];
  for (const src of guards) {
    if (!src.shouldWarnAllies) continue;
    src.shouldWarnAllies = false;
    if (!src.char.alive || !src.lastKnown) continue;
    if (rng && src.state !== 'flee' && rng.next() >= tacticsOf(src).warnChance) continue;
    for (const g of guards) {
      if (g === src || !g.char.alive || g.state === 'alert' || isBroken(g)) continue;
      if (dist(g.char.pos, src.char.pos) > radius) continue;
      makeAlert(g, src.lastKnown, false);
      warned.push(g);
    }
  }
  return warned;
}

/** Alert guards that can see you tell alert allies with radios (tactics.shareIntel) where you are. */
export function shareContacts(guards: readonly Guard[], radius: number): void {
  for (const src of guards) {
    if (!src.char.alive || src.state !== 'alert' || !src.seesTarget || !src.lastKnown || !tacticsOf(src).shareIntel) continue;
    for (const g of guards) {
      if (g === src || !g.char.alive || g.state !== 'alert' || g.seesTarget || !tacticsOf(g).shareIntel) continue;
      if (dist(g.char.pos, src.char.pos) <= radius) g.lastKnown = { ...src.lastKnown };
    }
  }
}

/**
 * Squads (tactics.squad) that have lost sight of you move as one: in a fight, half bound toward
 * your last position while the other half holds and covers, swapping every boundTime; while
 * searching, the lead picks where to look and the rest stack up on the same spot.
 */
export function coordinateSquads(guards: readonly Guard[], world: AiWorld, cfg: AiConfig, dt: number): void {
  const sc = cfg.squad;
  const active = (g: Guard) =>
    g.char.alive && !isBroken(g) && tacticsOf(g).squad && ((g.state === 'alert' && !g.seesTarget) || g.state === 'search');
  for (const g of guards) {
    g.squadFollow = false;
    if (!active(g)) g.bound = null;
  }
  const left = guards.filter(active);
  while (left.length) {
    const lead = left.shift()!;
    const team = [lead];
    for (let i = left.length - 1; i >= 0; i--) {
      if (dist(left[i].char.pos, lead.char.pos) <= sc.radius) team.push(...left.splice(i, 1));
    }
    if (team.length < 2) {
      lead.bound = null;
      continue;
    }
    if (lead.state === 'alert' && lead.lastKnown) {
      const target = lead.lastKnown;
      lead.boundTimer -= dt;
      if (lead.boundTimer <= 0) {
        lead.boundTimer = sc.boundTime;
        lead.boundFlip = !lead.boundFlip;
      }
      team.sort((a, b) => dist(a.char.pos, target) - dist(b.char.pos, target));
      team.forEach((m, i) => {
        if (m.state !== 'alert') makeAlert(m, target, false);
        m.lastKnown = { ...target };
        m.bound = (i % 2 === 0) !== lead.boundFlip ? 'move' : 'hold';
        if (!m.squadAnchor || !m.squadGoal || dist(m.squadAnchor, target) > cfg.repathDistance) {
          m.squadAnchor = { ...target };
          m.squadGoal = i === 0 ? { ...target } : (world.randomFloorNear(target, sc.spread) ?? { ...target });
        }
      });
    } else if (lead.state === 'search') {
      for (const m of team) {
        if (m === lead) continue;
        m.bound = null;
        m.squadFollow = true;
        if (m.state !== 'search') continue;
        m.searchTimer = Math.max(m.searchTimer, lead.searchTimer);
        if (lead.focus && (!m.squadAnchor || dist(m.squadAnchor, lead.focus) > cfg.repathDistance)) {
          m.squadAnchor = { ...lead.focus };
          m.focus = world.randomFloorNear(lead.focus, sc.spread) ?? { ...lead.focus };
          m.pauseTimer = 0;
        }
      }
    }
  }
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
  if (g.type.melee) how = 'flee'; // a dog does not put its hands up
  setState(g, how);
  g.path = [];
  g.focus = null;
  if (how === 'flee') {
    // The way out is chosen on his first frame of running (updateBroken), knowing where you are.
    g.fleeGoal = world.escapeRoute ? null : world.exitPoint(g.char.pos);
    g.fleeTimer = 0;
    g.fleeFrom = null;
    g.shoutTimer = 0;
  } else {
    g.char.armed = false;
  }
}

/** Second thoughts with his hands up: he lowers them and goes back for the gun he dropped. */
export function goForGun(g: Guard): void {
  setState(g, 'rearm');
  g.path = [];
  g.grabTimer = 0;
}

/** Seen going for his gun (or he cannot get to it): hands back up. */
export function handsUp(g: Guard): void {
  setState(g, 'surrender');
  g.path = [];
  g.char.armed = false;
}

/**
 * Second thoughts: back in the fight, after where he last saw you (or searching, if he never did).
 * Whoever lets him off the hook (morale.ts) sees to his nerve.
 */
export function fightOn(g: Guard): void {
  g.path = [];
  g.focus = null;
  g.fleeGoal = null;
  g.reaction = 0;
  g.awareness = 1;
  clearTactics(g);
  setState(g, 'alert');
}

function faceToward(g: Guard, at: Vec2, turn: number, dt: number): void {
  g.char.facing = turnToward(g.char.facing, Math.atan2(at.y - g.char.pos.y, at.x - g.char.pos.x), turn * dt);
}

/** Turn onto the target and say whether to fire this frame. */
function aimAndFire(g: Guard, at: Vec2, world: AiWorld, dt: number): boolean {
  const want = Math.atan2(at.y - g.char.pos.y, at.x - g.char.pos.x);
  g.char.facing = turnToward(g.char.facing, want, g.type.turnSpeed * dt);
  const aimed = Math.abs(wrapAngle(want - g.char.facing)) <= g.type.aimTolerance;
  const fire = g.char.armed && !isReloading(g) && aimed && g.reaction >= g.type.reactionTime && g.cooldown <= 0 && world.clearShot(g, at);
  if (fire) {
    g.cooldown = g.fireInterval * g.type.fireIntervalMul;
    if (g.gun && --g.gun.left <= 0) g.gun.reloading = g.gun.time;
  }
  return fire;
}

const between = (r: readonly [number, number], rng: Rng) => r[0] + rng.next() * (r[1] - r[0]);

/**
 * The cover cycle: run to cover, hide, lean out to the peek spot and shoot, duck back. Dynamic
 * guards move to new cover when you flank their spot. Returns null when the guard gives up on
 * cover (none found, or you went quiet), and the normal alert behaviour takes over.
 */
function fightFromCover(
  g: Guard,
  target: { pos: Vec2; alive: boolean },
  sees: boolean,
  world: AiWorld,
  cfg: AiConfig,
  dt: number,
  walk: number,
  run: number,
): AiOutput | null {
  const t = tacticsOf(g);
  const cc = cfg.cover;
  const threat = sees ? target.pos : g.lastKnown;
  if (!threat || !world.findCover) return null;
  const drop = (): null => {
    g.coverSpot = null;
    g.usesCover = false;
    return null;
  };
  if (!g.coverSpot) {
    if (!sees) return null; // only dive for cover with you in sight
    g.coverSpot = world.findCover(g.char.pos, threat, cc.searchRadius);
    if (!g.coverSpot) return drop();
    g.coverPhase = 'move';
  }
  // Flanked: you can see their cover spot. Dynamic guards find new cover; the rest stay put.
  if (t.dynamicCover && sees && g.coverPhase === 'hide' && world.los(g.coverSpot.cover, target.pos)) {
    const fresh = world.findCover(g.char.pos, target.pos, cc.searchRadius);
    if (!fresh) return drop();
    g.coverSpot = fresh;
    g.coverPhase = 'move';
  }
  // You went quiet: dynamic guards push on soon, the others hold their cover a good while.
  if (!sees && g.sinceSeen > cc.giveUpAfter * (t.dynamicCover ? 1 : 3)) return drop();

  const spot = g.coverSpot;
  if (g.coverPhase === 'move') {
    const v = moveTo(g, spot.cover, run, world, cfg);
    if (v) {
      faceMovement(g, v, g.type.turnSpeed, dt);
      return { velocity: v, fire: false };
    }
    g.coverPhase = 'hide';
    g.coverTimer = between(cc.hideTime, world.rng);
  }
  if (g.coverPhase === 'hide') {
    if (!isReloading(g)) g.coverTimer -= dt; // stays down until the gun is loaded
    if (g.coverTimer <= 0) {
      g.coverPhase = 'peek';
      g.coverTimer = between(cc.peekTime, world.rng);
    }
    if (sees) return { velocity: STILL, fire: aimAndFire(g, target.pos, world, dt) };
    faceToward(g, threat, g.type.turnSpeed, dt);
    return { velocity: STILL, fire: false };
  }
  // Peeking: lean out toward the peek spot, shoot while you are in sight, then duck back.
  g.coverTimer -= dt;
  if (g.coverTimer <= 0 || isReloading(g)) {
    g.coverPhase = 'move'; // back behind it, to reload if the magazine is empty
    g.coverTimer = 0;
  }
  if (sees) return { velocity: STILL, fire: aimAndFire(g, target.pos, world, dt) };
  const v = moveTo(g, spot.peek, walk, world, cfg);
  faceToward(g, threat, g.type.turnSpeed, dt);
  return { velocity: v ?? STILL, fire: false };
}

/**
 * A melee fighter (a dog) once alert: run at the target and bite when close (`fire` = a bite).
 * Returns null on reaching your last known position without finding you (start searching).
 */
function chargeAndBite(g: Guard, target: { pos: Vec2; alive: boolean }, sees: boolean, world: AiWorld, cfg: AiConfig, dt: number, run: number): AiOutput | null {
  const m = g.type.melee!;
  if (sees && dist(g.char.pos, target.pos) <= m.range) {
    faceToward(g, target.pos, g.type.turnSpeed, dt);
    const bite = g.reaction >= g.type.reactionTime && g.cooldown <= 0;
    if (bite) g.cooldown = m.interval;
    return { velocity: STILL, fire: bite };
  }
  const goal = sees ? target.pos : g.lastKnown;
  const v = goal ? moveTo(g, goal, run * m.speedMul, world, cfg) : null;
  if (v) {
    faceMovement(g, v, g.type.turnSpeed, dt);
    return { velocity: v, fire: false };
  }
  if (sees) {
    faceToward(g, target.pos, g.type.turnSpeed, dt);
    return { velocity: STILL, fire: false };
  }
  return null;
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
function updateBroken(g: Guard, target: GuardTarget, sees: boolean, world: AiWorld, cfg: AiConfig, dt: number): AiOutput {
  const run = cfg.runSpeed;
  if (g.state === 'flee') {
    if (sees) g.lastKnown = { ...target.pos };
    const threat = sees ? target.pos : g.lastKnown;
    g.shoutTimer -= dt;
    if (g.shoutTimer <= 0 && g.lastKnown) {
      g.shoutTimer = cfg.fleeShoutEvery;
      g.shouldWarnAllies = true;
    }
    const f = cfg.flee;
    // First he backs off, still facing you, before he turns his back and runs (not a dog).
    if (f && threat && !g.type.melee && g.stateTime < f.backOff) {
      const d = dist(g.char.pos, threat) || 1;
      faceToward(g, threat, g.type.turnSpeed, dt);
      const s = cfg.walkSpeed * f.backOffSpeedMul;
      return { velocity: { x: ((g.char.pos.x - threat.x) / d) * s, y: ((g.char.pos.y - threat.y) / d) * s }, fire: false };
    }
    // Pick (or rethink) the way out: one that does not run past you.
    if (world.escapeRoute && f) {
      g.fleeTimer -= dt;
      const moved = !!threat && (!g.fleeFrom || dist(threat, g.fleeFrom) > f.rethinkMove);
      if (!g.fleeGoal || (g.fleeTimer <= 0 && moved)) {
        g.fleeTimer = f.rethink;
        g.fleeFrom = threat ? { ...threat } : null;
        const goal = world.escapeRoute(g.char.pos, threat);
        if (!goal) {
          if (!g.type.melee && threat) {
            // Every way out goes past you: he gives up.
            setState(g, 'surrender');
            g.path = [];
            g.char.armed = false;
            g.cornered = true;
            return { velocity: STILL, fire: false };
          }
          g.fleeGoal ??= world.exitPoint(g.char.pos);
        } else if (!g.fleeGoal || dist(goal, g.fleeGoal) > cfg.waypointReach) {
          g.fleeGoal = goal;
          g.path = [];
        }
      }
    }
    const v = g.fleeGoal ? moveTo(g, g.fleeGoal, run * cfg.fleeSpeedMul, world, cfg) : null;
    if (!v) {
      g.escaped = true;
      return { velocity: STILL, fire: false };
    }
    faceMovement(g, v, g.type.turnSpeed, dt);
    return { velocity: v, fire: false };
  }
  if (g.state === 'rearm') {
    const at = g.weaponAt;
    if (!at) {
      handsUp(g); // his gun is gone
      return { velocity: STILL, fire: false };
    }
    if (g.grabTimer <= 0) {
      const v = moveTo(g, at, cfg.walkSpeed, world, cfg);
      if (v) {
        faceMovement(g, v, g.type.turnSpeed, dt);
        return { velocity: v, fire: false };
      }
      if (dist(g.char.pos, at) > cfg.rearm.reach) {
        handsUp(g); // no way to it
        return { velocity: STILL, fire: false };
      }
      g.grabTimer = cfg.rearm.grabTime;
    }
    // Stooped over it, picking it up.
    g.grabTimer -= dt;
    if (g.grabTimer > 0) return { velocity: STILL, fire: false };
    g.char.armed = true;
    g.weaponAt = null;
    g.rearmed = true;
    fightOn(g);
  }
  return { velocity: STILL, fire: false };
}

/** Who a guard is after. `discreet`: they look like nobody to shoot at (weapons concealed). */
export interface GuardTarget {
  pos: Vec2;
  alive: boolean;
  discreet?: boolean;
}

export function updateGuard(
  g: Guard,
  target: GuardTarget,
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
  tendGun(g, dt);

  // ---- perception
  // Neutral people (the smugglers) leave you alone until someone starts a fight.
  const sees = target.alive && !(g.type.neutral && g.state !== 'alert') && guardCanSee(g, target.pos, world, cfg);
  g.seesTarget = sees;
  // Nothing on show: slower, and only a close look tells him you are trouble.
  const hidden = target.discreet && cfg.conceal ? cfg.conceal : null;
  if (isBroken(g)) return updateBroken(g, target, sees, world, cfg, dt);
  if (sees) {
    // A guard who was slicing toward you, already aimed where you were, gets a head start.
    if (g.reaction === 0 && g.state === 'alert' && tacticsOf(g).peek) {
      const toward = Math.atan2(target.pos.y - g.char.pos.y, target.pos.x - g.char.pos.x);
      if (Math.abs(wrapAngle(toward - g.char.facing)) <= cfg.peek.readyCone) g.reaction = g.type.reactionTime * cfg.peek.readyShare;
    }
    g.sinceSeen = 0;
    g.reaction += dt;
    if (g.state === 'alert') {
      g.lastKnown = { ...target.pos };
    } else {
      const d = dist(g.char.pos, target.pos);
      const near = 1 + cfg.awarenessNearBonus * Math.max(0, 1 - d / g.type.sightRange);
      const heightened = g.state === 'suspicious' || g.state === 'search' ? cfg.heightenedRateMul : 1;
      // In the dark a shape takes longer to make out.
      const dim = cfg.dark ? darkMul(targetLight(g, target.pos, world, cfg), cfg.dark.awarenessMin) : 1;
      const cap = hidden && d > hidden.checkRange ? Math.max(g.awareness, cfg.suspiciousThreshold + 0.05) : 1;
      // (No bonus for being close: he has to look you over, which takes a few seconds.)
      const gain = g.type.awarenessRate * (hidden ? hidden.awarenessMul : near) * heightened * dim * dt;
      g.awareness = Math.min(cap, 1, g.awareness + gain);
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
        const toward = Math.atan2(focus.y - g.char.pos.y, focus.x - g.char.pos.x);
        // Weapons concealed and too far to tell: walk over for a closer look, eyes on you.
        if (hidden && dist(g.char.pos, target.pos) > hidden.checkRange * hidden.approachShare) {
          const v = moveTo(g, focus, walk, world, cfg);
          g.char.facing = turnToward(g.char.facing, toward, cfg.calmTurnSpeed * dt);
          if (v) return { velocity: v, fire: false };
        }
        // Stop and stare while awareness builds.
        g.char.facing = turnToward(g.char.facing, toward, cfg.calmTurnSpeed * dt);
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
      if (g.type.melee) {
        const out = chargeAndBite(g, target, sees, world, cfg, dt, run);
        if (out) return out;
        setState(g, 'search');
        g.focus = null;
        g.searchTimer = cfg.searchDuration;
        g.awareness = cfg.suspiciousThreshold;
        return { velocity: STILL, fire: false };
      }
      const t = tacticsOf(g);
      if (g.usesCover === null) g.usesCover = t.cover > 0 && !!world.findCover && world.rng.next() < t.cover;
      if (g.usesCover) {
        const out = fightFromCover(g, target, sees, world, cfg, dt, walk, run);
        if (out) return out;
      }
      if (sees) return { velocity: STILL, fire: aimAndFire(g, target.pos, world, dt) };
      // Lost sight. A squad half on hold covers the others' move.
      if (g.bound === 'hold' && g.lastKnown) {
        faceToward(g, g.lastKnown, g.type.turnSpeed, dt);
        return { velocity: STILL, fire: false };
      }
      const goal = (g.bound === 'move' && g.squadGoal) || g.lastKnown;
      if (goal) {
        // Close to where you were, careful guards slow down and keep their gun on that spot.
        const careful = t.peek && !!g.lastKnown && dist(g.char.pos, g.lastKnown) <= cfg.peek.range;
        const v = moveTo(g, goal, careful ? run * cfg.peek.speedMul : run, world, cfg);
        if (v) {
          if (careful) faceToward(g, g.lastKnown!, g.type.turnSpeed, dt);
          else faceMovement(g, v, g.type.turnSpeed, dt);
          return { velocity: v, fire: false };
        }
      }
      // Reached the last known position and nobody is there.
      setState(g, 'search');
      clearTactics(g);
      g.focus = null;
      g.searchTimer = cfg.searchDuration;
      g.awareness = cfg.suspiciousThreshold;
      return { velocity: STILL, fire: false };
    }

    case 'flee':
    case 'surrender':
    case 'rearm':
    case 'tied':
      return updateBroken(g, target, false, world, cfg, dt);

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
      if (!g.focus && g.squadFollow) {
        // Stacked behind the squad lead: wait for them to pick the next room.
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
