import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { CALIBERS } from '../src/data/calibers';
import { hitsLock, hitsToBreak, lockDamage } from '../src/logic/lock';

const cfg = CONFIG.doors.lock;
const round = (id: string, extra: { lessLethal?: boolean; tranq?: boolean } = {}) => ({
  power: CALIBERS[id].power,
  velocity: CALIBERS[id].velocity,
  lessLethal: extra.lessLethal ?? false,
  tranq: extra.tranq,
});

describe('shooting a lock off', () => {
  it('takes a few pistol rounds, fewer rifle rounds and one big round', () => {
    expect(hitsToBreak(round('9mm'), cfg)).toBe(3);
    expect(hitsToBreak(round('556'), cfg)).toBe(2);
    expect(hitsToBreak(round('10mm'), cfg)).toBe(2);
    expect(hitsToBreak(round('762x39'), cfg)).toBe(1);
    expect(hitsToBreak(round('762x51'), cfg)).toBe(1);
    expect(hitsToBreak(round('44mag'), cfg)).toBe(1);
  });

  it('a close buckshot shell breaks it when a handful of pellets land on the lock', () => {
    expect(lockDamage(round('12ga')) * 4).toBeGreaterThanOrEqual(cfg.hp);
  });

  it('rubber and darts never break it', () => {
    expect(lockDamage(round('9mm', { lessLethal: true }))).toBe(0);
    expect(hitsToBreak(round('9mm', { lessLethal: true, tranq: true }), cfg)).toBe(Infinity);
  });

  it('only counts a hit on the middle of the door, from either side, wherever the round stops in depth', () => {
    // A door in a vertical wall: you walk through left-right, the door runs top to bottom.
    const door = { centre: { x: 592, y: 976 }, rect: { x: 576, y: 960, w: 32, h: 32 }, inVerticalWall: true };
    expect(hitsLock({ x: 576, y: 978 }, door, cfg)).toBe(true); // from the left, at the tile edge
    expect(hitsLock({ x: 608, y: 976 - cfg.radius }, door, cfg)).toBe(true); // from the right
    expect(hitsLock({ x: 576, y: 990 }, door, cfg)).toBe(false); // near the hinge
    expect(hitsLock({ x: 560, y: 976 }, door, cfg)).toBe(false); // the floor in front of it
    // A door in a horizontal wall runs left to right.
    const flat = { ...door, inVerticalWall: false };
    expect(hitsLock({ x: 595, y: 960 }, flat, cfg)).toBe(true);
    expect(hitsLock({ x: 576 + 3, y: 960 }, flat, cfg)).toBe(false);
  });
});
