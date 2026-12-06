// Gamepad maths with no browser or Phaser in it: deadzones and where a stick puts the crosshair.
import type { Vec2 } from './movement';

/**
 * Radial deadzone: inside `dead` the stick reads centred. Outside it the push is rescaled so the
 * edge of the deadzone reads 0 and a full push reads 1, which keeps slow walking possible.
 */
export function applyDeadzone(x: number, y: number, dead: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len <= dead || len === 0) return { x: 0, y: 0 };
  const scaled = Math.min(1, (len - dead) / (1 - dead));
  return { x: (x / len) * scaled, y: (y / len) * scaled };
}

/** Where the crosshair goes for a stick aim: `distance` px from you along the aim angle. */
export function stickAimPoint(from: Vec2, angle: number, distance: number): Vec2 {
  return { x: from.x + Math.cos(angle) * distance, y: from.y + Math.sin(angle) * distance };
}

/** Digital direction (-1, 0 or 1 per axis) for menus, from a stick that is already deadzoned. */
export function menuDirection(stick: Vec2): Vec2 {
  const ax = Math.abs(stick.x);
  const ay = Math.abs(stick.y);
  if (ax < 0.5 && ay < 0.5) return { x: 0, y: 0 };
  return ax > ay ? { x: Math.sign(stick.x), y: 0 } : { x: 0, y: Math.sign(stick.y) };
}

/**
 * Key repeat for menus: true on the first frame a direction is held, then after `delay` seconds,
 * then every `every` seconds. `held` is how long the direction has been held, including this frame.
 */
export function repeatFires(held: number, dt: number, delay: number, every: number): boolean {
  const before = held - dt;
  if (before <= 0) return true;
  if (held < delay) return false;
  const n = (t: number) => (t < delay ? -1 : Math.floor((t - delay) / every));
  return n(held) > n(before);
}
