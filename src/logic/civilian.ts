// Civilians: they mill about until something scares them, then either cower where they are or
// run for the edge of the map, screaming (which brings guards). Which they do depends on your
// reputation: Professionalism keeps people calmer. No Phaser here.
import type { Character } from './character';
import type { Vec2 } from './movement';
import type { Rng } from './rng';

export interface CivilianConfig {
  walkSpeed: number;
  fleeSpeed: number;
  wanderRadius: number; // px
  wanderPause: [number, number]; // s between strolls
  screamEvery: number; // s
  cowerBase: number; // chance to cower rather than flee at a neutral scale
  cowerPerScale: number;
  minChance: number;
  maxChance: number;
  waypointReach: number;
}

export interface CivilianWorld {
  findPath(from: Vec2, to: Vec2): Vec2[] | null;
  randomFloorNear(centre: Vec2, radius: number): Vec2 | null;
  exitPoint(from: Vec2): Vec2 | null;
  rng: Rng;
}

export interface Civilian {
  char: Character;
  state: 'calm' | 'cower' | 'flee' | 'escaped';
  home: Vec2;
  path: Vec2[];
  goal: Vec2 | null;
  pause: number;
  screamTimer: number;
}

export function makeCivilian(char: Character): Civilian {
  return { char, state: 'calm', home: { ...char.pos }, path: [], goal: null, pause: 0, screamTimer: 0 };
}

export function cowerChance(scale: number, cfg: CivilianConfig): number {
  return Math.max(cfg.minChance, Math.min(cfg.maxChance, cfg.cowerBase + scale * cfg.cowerPerScale));
}

/** Something frightening happened (gunfire, a body). Calm civilians panic. */
export function frighten(c: Civilian, scale: number, cfg: CivilianConfig, world: CivilianWorld): boolean {
  if (!c.char.alive || c.state !== 'calm') return false;
  c.path = [];
  if (world.rng.next() < cowerChance(scale, cfg)) {
    c.state = 'cower';
  } else {
    c.state = 'flee';
    c.goal = world.exitPoint(c.char.pos);
    c.screamTimer = 0;
  }
  return true;
}

export interface CivilianOutput {
  velocity: Vec2;
  scream: boolean; // a scream is a noise that brings guards
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

function walk(c: Civilian, speed: number, world: CivilianWorld, reach: number): Vec2 | null {
  if (!c.goal) return null;
  if (c.path.length === 0) c.path = world.findPath(c.char.pos, c.goal) ?? [];
  while (c.path.length && dist(c.char.pos, c.path[0]) <= reach) c.path.shift();
  const next = c.path[0];
  if (!next) return null;
  const d = dist(c.char.pos, next);
  return { x: ((next.x - c.char.pos.x) / d) * speed, y: ((next.y - c.char.pos.y) / d) * speed };
}

export function updateCivilian(c: Civilian, cfg: CivilianConfig, world: CivilianWorld, dt: number): CivilianOutput {
  const still = { velocity: { x: 0, y: 0 }, scream: false };
  if (!c.char.alive || c.state === 'escaped' || c.state === 'cower' || c.char.downFor > 0) return still;
  if (c.state === 'flee') {
    c.screamTimer -= dt;
    const scream = c.screamTimer <= 0;
    if (scream) c.screamTimer = cfg.screamEvery;
    const v = walk(c, cfg.fleeSpeed, world, cfg.waypointReach);
    if (!v) {
      c.state = 'escaped';
      return still;
    }
    c.char.facing = Math.atan2(v.y, v.x);
    return { velocity: v, scream };
  }
  // Calm: stroll to a nearby spot now and then.
  if (c.pause > 0) {
    c.pause -= dt;
    return still;
  }
  if (!c.goal) {
    c.goal = world.randomFloorNear(c.home, cfg.wanderRadius);
    c.path = [];
  }
  const v = walk(c, cfg.walkSpeed, world, cfg.waypointReach);
  if (!v) {
    c.goal = null;
    c.pause = world.rng.range(cfg.wanderPause[0], cfg.wanderPause[1]);
    return still;
  }
  c.char.facing = Math.atan2(v.y, v.x);
  return { velocity: v, scream: false };
}
