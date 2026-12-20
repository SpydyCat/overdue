import { describe, expect, it } from 'vitest';
import { anyoneStanding, bleed, framePoint, frameZoom, leashVelocity, pickTarget, revive, standingState, takeLethalHit } from '../src/logic/coop';

const cfg = { bleedOutSeconds: 20, reviveSeconds: 3, leash: { x: 700, y: 300 } };

describe('co-op: going down', () => {
  it('a lethal hit downs a standing player, and a second one finishes them', () => {
    const s = standingState();
    expect(takeLethalHit(s, cfg)).toBe('downed');
    expect(s).toEqual({ downed: true, bleedFor: 20, out: false });
    expect(takeLethalHit(s, cfg)).toBe('out');
    expect(s.out).toBe(true);
    expect(takeLethalHit(s, cfg)).toBeNull();
  });

  it('bleeds out after the timer unless revived', () => {
    const s = standingState();
    takeLethalHit(s, cfg);
    expect(bleed(s, 19)).toBe(false);
    revive(s);
    expect(s.downed).toBe(false);
    expect(bleed(s, 100)).toBe(false); // standing players do not bleed out
    takeLethalHit(s, cfg);
    expect(bleed(s, 20)).toBe(true);
    expect(s.out).toBe(true);
  });

  it('the mission goes on while anyone is standing', () => {
    const a = standingState();
    const b = standingState();
    takeLethalHit(a, cfg);
    expect(anyoneStanding([a, b])).toBe(true);
    takeLethalHit(b, cfg);
    expect(anyoneStanding([a, b])).toBe(false);
  });
});

describe('co-op: guards pick a target', () => {
  const p1 = { id: 'player', pos: { x: 100, y: 0 } };
  const p2 = { id: 'player2', pos: { x: 300, y: 0 } };
  const at = { x: 0, y: 0 };

  it('goes for the nearest player it can see', () => {
    expect(pickTarget(at, [p1, p2], () => true, null)).toBe(p1);
    expect(pickTarget(at, [p1, p2], (t) => t === p2, 'player')).toBe(p2);
  });
  it('keeps its old target when it sees nobody, else the nearest', () => {
    expect(pickTarget(at, [p1, p2], () => false, 'player2')).toBe(p2);
    expect(pickTarget(at, [p1, p2], () => false, null)).toBe(p1);
    expect(pickTarget(at, [], () => true, null)).toBeNull();
  });
});

describe('co-op: one screen', () => {
  it('stops moving further apart past the leash, but not coming back', () => {
    const other = [{ x: 0, y: 0 }];
    expect(leashVelocity({ x: 700, y: 0 }, { x: 100, y: 50 }, other, cfg.leash, 0.1)).toEqual({ x: 0, y: 50 });
    expect(leashVelocity({ x: 700, y: 0 }, { x: -100, y: 0 }, other, cfg.leash, 0.1)).toEqual({ x: -100, y: 0 });
    expect(leashVelocity({ x: 100, y: -300 }, { x: 0, y: -80 }, other, cfg.leash, 0.1)).toEqual({ x: 0, y: 0 });
    expect(leashVelocity({ x: 10, y: 10 }, { x: 100, y: 100 }, [], cfg.leash, 0.1)).toEqual({ x: 100, y: 100 });
  });
  it('frames the middle of the players', () => {
    expect(framePoint([{ x: 0, y: 0 }, { x: 200, y: 100 }])).toEqual({ x: 100, y: 50 });
    expect(framePoint([{ x: 5, y: 6 }])).toEqual({ x: 5, y: 6 });
  });
});

describe('shared camera zoom', () => {
  const span = { x: 720, y: 330 };
  it('stays at 1 while players are within the span', () => {
    expect(frameZoom([{ x: 0, y: 0 }, { x: 700, y: 300 }], span, 0.6)).toBe(1);
    expect(frameZoom([{ x: 5, y: 5 }], span, 0.6)).toBe(1);
    expect(frameZoom([{ x: 5, y: 5 }, { x: 5, y: 5 }], span, 0.6)).toBe(1);
  });
  it('zooms out by the axis that is furthest past the span', () => {
    expect(frameZoom([{ x: 0, y: 0 }, { x: 900, y: 0 }], span, 0.6)).toBeCloseTo(0.8);
    expect(frameZoom([{ x: 0, y: 0 }, { x: 800, y: 440 }], span, 0.6)).toBeCloseTo(0.75);
  });
  it('never goes below the minimum', () => {
    expect(frameZoom([{ x: 0, y: 0 }, { x: 5000, y: 0 }], span, 0.6)).toBe(0.6);
  });
});
