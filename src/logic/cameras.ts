// Security cameras: fixed to a wall, sweeping a narrow cone back and forth. Seeing someone for a
// moment calls the alarm. They can be shot out (loud) or looped from the camera console in the
// security room. Tunables are in config.ts (cameras). No Phaser here.
import type { Vec2 } from './movement';

export interface CameraConfig {
  fov: number; // rad, full width of the cone
  range: number; // px
  sweep: number; // rad either side of where it is mounted to point
  period: number; // s for a full sweep there and back
  noticeTime: number; // s of seeing you (at the edge of its range) before the alarm
  nearMul: number; // how much faster it notices you right under it
  decay: number; // awareness lost per second when it cannot see you
  alarmCooldown: number; // s after an alarm before it can call another
  trackSpeed: number; // rad/s it turns to follow you while it is noticing you
}

export type CameraState = 'watch' | 'alarm' | 'dead' | 'looped';

/** Every state, in a fixed order (online snapshots send the index). */
export const CAM_STATES: readonly CameraState[] = ['watch', 'alarm', 'dead', 'looped'];

export interface SecurityCamera {
  id: string;
  pos: Vec2;
  base: number; // rad, where it points in the middle of its sweep
  facing: number;
  t: number; // s into its sweep
  awareness: number; // 0..1
  state: CameraState;
  cooldown: number;
}

export function makeCamera(id: string, pos: Vec2, base: number, phase: number): SecurityCamera {
  return { id, pos: { ...pos }, base, facing: base, t: phase, awareness: 0, state: 'watch', cooldown: 0 };
}

const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

/** Is `p` inside the camera's cone (walls are the caller's job)? */
export function inCameraCone(cam: SecurityCamera, p: Vec2, cfg: CameraConfig): boolean {
  const dx = p.x - cam.pos.x;
  const dy = p.y - cam.pos.y;
  const d = Math.hypot(dx, dy);
  if (d > cfg.range) return false;
  if (d < 1) return true;
  return Math.abs(wrap(Math.atan2(dy, dx) - cam.facing)) <= cfg.fov / 2;
}

/** Working cameras watch; dead and looped ones do nothing. */
export const cameraWorks = (cam: SecurityCamera) => cam.state === 'watch' || cam.state === 'alarm';

/**
 * One frame. `seen` lists the targets this camera can see (in the cone, a clear line, lit enough):
 * the caller checks walls and light. Returns where it saw someone if it calls the alarm this frame.
 */
/** `noticeMul`: how fast it works out what it sees (below 1: nobody on screen has a weapon showing). */
export function updateCamera(cam: SecurityCamera, dt: number, seen: readonly Vec2[], cfg: CameraConfig, noticeMul = 1): Vec2 | null {
  if (!cameraWorks(cam)) return null;
  if (cam.state === 'alarm') {
    cam.cooldown -= dt;
    if (cam.cooldown <= 0) {
      cam.state = 'watch';
      cam.awareness = 0;
    }
  }
  const target = seen
    .map((p) => ({ p, d: Math.hypot(p.x - cam.pos.x, p.y - cam.pos.y) }))
    .sort((a, b) => a.d - b.d)[0];
  if (target && cam.state === 'watch') {
    // It slows its sweep to follow you while it works out what it is looking at.
    const want = Math.atan2(target.p.y - cam.pos.y, target.p.x - cam.pos.x);
    const turn = Math.max(-cfg.trackSpeed * dt, Math.min(cfg.trackSpeed * dt, wrap(want - cam.facing)));
    cam.facing = wrap(cam.facing + turn);
    const near = 1 + (cfg.nearMul - 1) * (1 - Math.min(1, target.d / cfg.range));
    cam.awareness = Math.min(1, cam.awareness + (dt / cfg.noticeTime) * near * noticeMul);
    if (cam.awareness >= 1) {
      cam.state = 'alarm';
      cam.cooldown = cfg.alarmCooldown;
      return { ...target.p };
    }
    return null;
  }
  cam.awareness = Math.max(0, cam.awareness - cfg.decay * dt);
  cam.t += dt;
  const want = cam.base + cfg.sweep * Math.sin((cam.t / cfg.period) * Math.PI * 2);
  const turn = Math.max(-cfg.trackSpeed * dt, Math.min(cfg.trackSpeed * dt, wrap(want - cam.facing)));
  cam.facing = wrap(cam.facing + turn);
  return null;
}

/** Shot out: it stops working for good. */
export function breakCamera(cam: SecurityCamera): void {
  cam.state = 'dead';
  cam.awareness = 0;
}

/** Looped from the console: it shows an empty corridor for the rest of the mission. */
export function loopCamera(cam: SecurityCamera): void {
  if (cam.state !== 'dead') cam.state = 'looped';
  cam.awareness = 0;
}
