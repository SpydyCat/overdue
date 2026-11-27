// Pure movement maths, independent of Phaser.
export interface Vec2 {
  x: number;
  y: number;
}

export interface MoveInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export interface MoveParams {
  maxSpeed: number;
  acceleration: number;
  deceleration: number;
}

/** Unit direction from WASD; diagonals are normalised so they are not faster. */
export function inputDirection(input: MoveInput): Vec2 {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(x, y);
  return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
}

/** Move `current` toward `target` by at most `maxDelta` (vector step). */
function approach(current: Vec2, target: Vec2, maxDelta: number): Vec2 {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxDelta || dist === 0) return { x: target.x, y: target.y };
  return { x: current.x + (dx / dist) * maxDelta, y: current.y + (dy / dist) * maxDelta };
}

/** Next velocity given input, with acceleration and deceleration. dt in seconds. */
export function stepVelocity(velocity: Vec2, input: MoveInput, params: MoveParams, dt: number): Vec2 {
  const dir = inputDirection(input);
  const moving = dir.x !== 0 || dir.y !== 0;
  const target = { x: dir.x * params.maxSpeed, y: dir.y * params.maxSpeed };
  const rate = moving ? params.acceleration : params.deceleration;
  return approach(velocity, target, rate * dt);
}
