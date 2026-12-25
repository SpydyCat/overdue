// What the host and guests say to each other inside relay messages (see protocol.ts). Pure
// TypeScript, no Phaser: input packing, snapshot shapes, and the guest's snapshot buffer.
//
// The host's browser runs the mission. Guests send `in` (their controls, ~30 Hz). The host sends
// `snap` (~20 Hz): the full state of everything a guest draws, plus the effects (sounds, floating
// text, flashes) since the last one. Full state every time means a guest who drops and comes back
// is up to date after one snapshot.
import { ACTIONS, type ActionId } from '../logic/bindings';
import type { GunState, } from '../logic/firearm';
import type { Wounds } from '../logic/wounds';
import type { Vec2 } from '../logic/movement';
import type { GunShape, WeaponSlot } from '../logic/weapons';

/** Actions a guest sends. Back, mute and the map stay on the guest's own machine. */
export const NET_ACTIONS: readonly ActionId[] = ACTIONS.map((a) => a.id).filter((id) => id !== 'back' && id !== 'mute' && id !== 'map');

export function packActions(has: (a: ActionId) => boolean): number {
  let mask = 0;
  NET_ACTIONS.forEach((a, i) => {
    if (has(a)) mask |= 1 << i;
  });
  return mask;
}

export function unpackActions(mask: number, into = new Set<ActionId>()): Set<ActionId> {
  NET_ACTIONS.forEach((a, i) => {
    if (mask & (1 << i)) into.add(a);
  });
  return into;
}

/**
 * Which gun a dropped one is, in a word: how it is held, whose it was, and (a player's) which of their
 * two. A guest has everybody's gun already, so that is enough to draw the right one.
 */
export const dropTag = (shape: GunShape, owner: string, kind?: WeaponSlot): string => [shape, owner, kind ?? ''].join('|');

export function readDropTag(tag: string): { shape: GunShape; owner: string; kind: WeaponSlot } {
  const [shape, owner = '', kind] = tag.split('|');
  return { shape: shape === 'rifle' ? 'rifle' : 'pistol', owner, kind: kind === 'secondary' ? 'secondary' : 'primary' };
}

// ---- messages -------------------------------------------------------------------------------------

/** Guest -> host: controls. Aim is a point in the world (the guest has its own camera). */
export interface InputMsg {
  k: 'in';
  seq: number;
  held: number;
  pressed: number; // pressed since the last input message
  sx: number; // left stick
  sy: number;
  ax: number; // aim point
  ay: number;
}

/** Host -> guests: start (or restart) a mission. Guests find their seat by id. */
export interface StartMsg {
  k: 'start';
  seed: string;
  slots: { id: string; name: string }[];
  /** Rivals (PvP): the match so far (see logic/pvp.ts). Absent for a co-op mission. */
  rv?: unknown;
}

/** Host -> guests: the mission is over; the result text as the host shows it. */
export interface ResultMsg {
  k: 'result';
  text: string;
  color: string;
}

/** Host -> guests: the host went back to the lobby. */
export interface LobbyMsg {
  k: 'lobby';
}

/** Guest -> host: send me the current mission (after joining late or reconnecting). */
export interface ReadyMsg {
  k: 'ready';
}

export type GameMsg = InputMsg | StartMsg | ResultMsg | LobbyMsg | ReadyMsg | SnapMsg;

const num = (v: unknown, lo: number, hi: number, dflt = 0): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);

/**
 * A guest's input, checked and clamped (the host never trusts it): the stick is cut to length 1,
 * the aim to the map, unknown action bits dropped. Null if it is not an input at all.
 */
export function readInput(data: unknown, bounds: { w: number; h: number }): InputMsg | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.k !== 'in') return null;
  const all = (1 << NET_ACTIONS.length) - 1;
  let sx = num(d.sx, -1, 1);
  let sy = num(d.sy, -1, 1);
  const len = Math.hypot(sx, sy);
  if (len > 1) (sx /= len), (sy /= len);
  return {
    k: 'in',
    seq: Math.floor(num(d.seq, 0, Number.MAX_SAFE_INTEGER)),
    held: Math.floor(num(d.held, 0, all)) & all,
    pressed: Math.floor(num(d.pressed, 0, all)) & all,
    sx,
    sy,
    ax: num(d.ax, 0, bounds.w),
    ay: num(d.ay, 0, bounds.h),
  };
}

/** The kind of a game message, or null. */
export function gameKind(data: unknown): GameMsg['k'] | null {
  if (!data || typeof data !== 'object') return null;
  const k = (data as { k?: unknown }).k;
  return k === 'in' || k === 'start' || k === 'result' || k === 'lobby' || k === 'ready' || k === 'snap' ? k : null;
}

// ---- snapshots ------------------------------------------------------------------------------------

/** How a body is drawn: when this changes, the guest redraws it. */
export interface CharLook {
  a: 0 | 1; // alive
  arm: 0 | 1; // armed
  z: string; // wounded zones, comma separated
}

export interface SnapChar extends CharLook {
  x: number;
  y: number;
  f: number; // facing
  d: number; // downFor
  sd: number; // sedate
}

export interface SnapPlayer extends SnapChar {
  vx: number;
  vy: number;
  hand: 'primary' | 'secondary';
  ml?: string; // the melee weapon they carry (its id)
  mo?: 1; // the melee weapon is in their hands instead of a gun
  dn: [0 | 1, number, 0 | 1]; // downed, bleedFor, out
  w: Wounds;
  ar: Record<string, number>; // armor durability by zone
  guns: { primary: GunState | null; secondary: GunState | null };
  aimT: number;
  sn: 0 | 1; // sneaking
  sp: 0 | 1; // sprinting
  ax: number; // aim point
  ay: number;
  gl: number; // gadget uses left
  bl: number; // flash blindness
  still: number;
  dec: number; // decoys
  dress: 0 | 1;
  dc: string | null; // death cause
  ht: number; // s holding use (planting, untying, reviving)
}

export interface SnapGuard extends SnapChar {
  st: string; // state
  aw: number; // awareness
  esc: 0 | 1; // escaped
  hid?: 1; // stashed in a closet
  rl?: number; // reloading: how far along, 0..1
}

export interface SnapCiv extends SnapChar {
  st: string;
}

export interface SnapHostage extends SnapChar {
  fr: 0 | 1; // freed
  rn?: 0 | 1; // has seen the extraction and is running for it
}

export interface SnapMsg {
  k: 'snap';
  time: number; // host clock, ms
  el: number; // mission time, s
  players: SnapPlayer[];
  guards: SnapGuard[];
  civs: SnapCiv[];
  hostage: SnapHostage | null;
  doors: string; // one per door: '0' closed, '1' open, '2' locked, '3' security door, '4' blown
  kc?: number[]; // the keycard: [0] carried by a guard, [1, x, y] dropped there, [2] the team has it
  cams?: [number, number, number][]; // security cameras: facing, state (CAM_STATES index), awareness
  bullets: [number, number, number, number, number, 0 | 1][]; // x, y, vx, vy, traveled, a player's
  drops: [number, number, number, number, string][]; // id, x, y, angle, which gun (dropTag)
  grenades: [number, string, number, number, number, number][]; // id, kind, from x, y, to x, y
  mission: { step: number; status: string; fail: string | null; alarm: 0 | 1 };
  fuse: number | null; // a planted charge
  intel: 0 | 1; // the intel item still lying there
  time_left: number | null;
  slow: number;
  pulse: number;
  fx: FxEvent[];
}

/**
 * Effects that happen once: the host records them as it plays them, the guest plays them back.
 *   ft  floating text      x, y, text, colour
 *   sfx a sound            name, args
 *   c   a fading circle    x, y, r, colour, alpha, end scale, ms
 *   mz  muzzle flash       x, y, r
 *   li  a flash of light   x, y, radius, alpha, ms, colour
 *   sh  camera shake       ms, intensity
 *   sp  blood splatter     x, y, amount
 *   st  a scorch or stain  x, y, r, colour, alpha
 *   wi  a taser wire       x1, y1, x2, y2
 *   ev  a one-off moment   name, x, y
 *   stp a footstep         player index, volume
 */
export type FxEvent =
  | ['ft', number, number, string, string]
  | ['sfx', string, unknown[]]
  | ['c', number, number, number, number, number, number, number]
  | ['mz', number, number, number]
  | ['li', number, number, number, number, number, number]
  | ['sh', number, number]
  | ['sp', number, number, number]
  | ['st', number, number, number, number, number]
  | ['wi', number, number, number, number]
  | ['sw', number, number, number, number, number] // a melee swing: x, y, facing, reach, colour
  | ['ev', string, number, number]
  | ['stp', number, number];

/** Round to 0.1 for positions, 0.01 for angles and timers: smaller messages, nothing visible lost. */
export const r1 = (n: number): number => Math.round(n * 10) / 10;
export const r2 = (n: number): number => Math.round(n * 100) / 100;

export const zonesKey = (w: Wounds): string => w.zones.join(',');

export function packLook(c: { alive: boolean; armed: boolean; wounds: Wounds }): CharLook {
  return { a: c.alive ? 1 : 0, arm: c.armed ? 1 : 0, z: zonesKey(c.wounds) };
}

export const sameLook = (a: CharLook | undefined, b: CharLook): boolean => !!a && a.a === b.a && a.arm === b.arm && a.z === b.z;

/** Shortest turn from angle a to b, in radians. */
function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + angleDiff(a, b) * t;
}

export function lerpPos(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * The guest's snapshot buffer. Snapshots are drawn `delay` ms behind the host, between the two
 * that bracket that moment, so others move smoothly even when snapshots arrive unevenly.
 * `take` hands over each snapshot once, in order, when its moment comes (to play its effects).
 */
export class SnapBuffer<T extends { time: number }> {
  private list: T[] = [];
  private offset: number | null = null; // host clock minus local clock, smallest seen (least delayed)
  private taken = -Infinity;

  private delay: number;

  constructor(delay: number) {
    this.delay = delay;
  }

  push(s: T, localNow: number): void {
    if (this.list.length && s.time <= this.list[this.list.length - 1].time) return; // old or repeated
    const off = s.time - localNow;
    // Follow the fastest arrival (the least delayed), easing down a little each time so that
    // if the network gets slower for good, the estimate follows.
    this.offset = this.offset === null ? off : Math.max(off, this.offset - 0.1);
    this.list.push(s);
    if (this.list.length > 64) this.list.splice(0, this.list.length - 64);
  }

  /** The host time being drawn now. */
  renderTime(localNow: number): number {
    return (this.offset ?? 0) + localNow - this.delay;
  }

  /** Snapshots whose moment has come since the last call, oldest first. */
  take(localNow: number): T[] {
    const at = this.renderTime(localNow);
    const out = this.list.filter((s) => s.time > this.taken && s.time <= at);
    if (out.length) this.taken = out[out.length - 1].time;
    return out;
  }

  /** The two snapshots around the render time and how far between them (0..1). */
  sample(localNow: number): { a: T; b: T; t: number } | null {
    if (!this.list.length) return null;
    const at = this.renderTime(localNow);
    let i = this.list.findIndex((s) => s.time > at);
    if (i === -1) {
      const last = this.list[this.list.length - 1];
      return { a: last, b: last, t: 0 }; // behind: hold the newest
    }
    if (i === 0) return { a: this.list[0], b: this.list[0], t: 0 };
    const a = this.list[i - 1];
    const b = this.list[i];
    // Drop what is no longer needed (keep one before for interpolation). Call take() first.
    if (i > 2) this.list.splice(0, i - 1);
    return { a, b, t: Math.max(0, Math.min(1, (at - a.time) / Math.max(1, b.time - a.time))) };
  }

  clear(): void {
    this.list = [];
    this.offset = null;
    this.taken = -Infinity;
  }
}
