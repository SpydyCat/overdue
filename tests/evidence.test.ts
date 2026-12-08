import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import { makeGuard, propagateAlerts, type AiWorld, type Guard } from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { dragPosition, evidenceKind, nearestHideSpot, newEvidence, scanEvidence } from '../src/logic/evidence';
import type { Vec2 } from '../src/logic/movement';
import { Rng } from '../src/logic/rng';
import { hasLineOfSight } from '../src/logic/geometry';
import type { Rect } from '../src/logic/room';

const AI = CONFIG.ai;
const EV = CONFIG.evidence;
const TS = CONFIG.tileSize;
const DT = 1 / 60;

const world = (walls: Rect[] = []): AiWorld => ({
  los: (a, b) => hasLineOfSight(a, b, walls),
  clearShot: () => true,
  findPath: (_from, to) => [to],
  randomFloorNear: (c) => c,
  exitPoint: (from) => ({ x: from.x + 500, y: from.y }),
  rng: new Rng(1),
});

let n = 0;
function guardAt(pos: Vec2, facing = 0): Guard {
  return makeGuard(makeCharacter(`g${n++}`, 'enemy', pos, facing, 14, 0), 'G', ENEMY_TYPES.guard, 0.2, []);
}
const dead = (g: Guard) => {
  g.char.alive = false;
  g.char.deathCause = 'Shot in the head';
  return g;
};

describe('evidence kinds', () => {
  it('tells bodies, tied-up guards and sleepers apart, and ignores the escaped and the briefly stunned', () => {
    expect(evidenceKind(dead(guardAt({ x: 0, y: 0 })), EV)).toBe('body');
    const tied = guardAt({ x: 0, y: 0 });
    tied.state = 'tied';
    expect(evidenceKind(tied, EV)).toBe('tied');
    const asleep = guardAt({ x: 0, y: 0 });
    asleep.char.downFor = 60;
    expect(evidenceKind(asleep, EV)).toBe('sleeping');
    const kicked = guardAt({ x: 0, y: 0 });
    kicked.char.downFor = 2;
    expect(evidenceKind(kicked, EV)).toBeNull();
    const gone = guardAt({ x: 0, y: 0 });
    gone.char.alive = false;
    gone.char.deathCause = 'escaped';
    expect(evidenceKind(gone, EV)).toBeNull();
  });
});

describe('finding bodies', () => {
  it('a guard who sees a body goes on alert, and the alarm spreads', () => {
    const finder = guardAt({ x: 0, y: 0 }, 0);
    const friend = guardAt({ x: -40, y: 0 }, Math.PI); // looking away
    const body = dead(guardAt({ x: 4 * TS, y: 0 }));
    const st = newEvidence();
    const res = scanEvidence([finder, friend, body], st, world(), AI, EV, TS, DT);
    expect(res.found).toHaveLength(1);
    expect(res.found[0].kind).toBe('body');
    expect(finder.state).toBe('alert');
    expect(friend.state).not.toBe('alert');
    propagateAlerts([finder, friend, body], AI.allyAlertRadius);
    expect(friend.state).toBe('alert');
  });

  it('a body is reported only once', () => {
    const finder = guardAt({ x: 0, y: 0 }, 0);
    const body = dead(guardAt({ x: 4 * TS, y: 0 }));
    const st = newEvidence();
    scanEvidence([finder, body], st, world(), AI, EV, TS, DT);
    expect(scanEvidence([finder, body], st, world(), AI, EV, TS, DT).found).toHaveLength(0);
  });

  it('a stashed body is never found', () => {
    const finder = guardAt({ x: 0, y: 0 }, 0);
    const body = dead(guardAt({ x: 4 * TS, y: 0 }));
    const st = newEvidence();
    st.hidden.add(body.char);
    expect(scanEvidence([finder, body], st, world(), AI, EV, TS, DT).found).toHaveLength(0);
    expect(finder.state).not.toBe('alert');
  });

  it('walls and closed doors hide a body', () => {
    const finder = guardAt({ x: 0, y: 0 }, 0);
    const body = dead(guardAt({ x: 4 * TS, y: 0 }));
    const wall: Rect = { x: 2 * TS, y: -TS, w: 8, h: 2 * TS };
    expect(scanEvidence([finder, body], newEvidence(), world([wall]), AI, EV, TS, DT).found).toHaveLength(0);
  });

  it('a body behind the guard, or too far away, goes unnoticed', () => {
    const behind = guardAt({ x: 0, y: 0 }, Math.PI);
    const far = guardAt({ x: 0, y: 0 }, 0);
    const body = dead(guardAt({ x: 4 * TS, y: 0 }));
    expect(scanEvidence([behind, body], newEvidence(), world(), AI, EV, TS, DT).found).toHaveLength(0);
    const distant = dead(guardAt({ x: (EV.range + 2) * TS, y: 0 }));
    expect(scanEvidence([far, distant], newEvidence(), world(), AI, EV, TS, DT).found).toHaveLength(0);
  });

  it('broken and downed guards do not look for bodies', () => {
    const scared = guardAt({ x: 0, y: 0 }, 0);
    scared.state = 'surrender';
    const dazed = guardAt({ x: 0, y: 10 }, 0);
    dazed.char.downFor = 3;
    const body = dead(guardAt({ x: 4 * TS, y: 0 }));
    expect(scanEvidence([scared, dazed, body], newEvidence(), world(), AI, EV, TS, DT).found).toHaveLength(0);
  });
});

describe('waking sleepers', () => {
  it('a guard walks over and shakes a sleeping colleague awake', () => {
    const finder = guardAt({ x: 0, y: 0 }, 0);
    const sleeper = guardAt({ x: 4 * TS, y: 0 });
    sleeper.char.downFor = 80;
    const st = newEvidence();
    const first = scanEvidence([finder, sleeper], st, world(), AI, EV, TS, DT);
    expect(first.found[0].kind).toBe('sleeping');
    expect(finder.state).toBe('suspicious'); // not an alarm: just going to look
    // Too far: nothing yet. Then next to them for wakeSeconds.
    expect(scanEvidence([finder, sleeper], st, world(), AI, EV, TS, 1).woken).toHaveLength(0);
    finder.char.pos = { x: sleeper.char.pos.x - TS, y: 0 };
    let woken: Guard[] = [];
    for (let t = 0; t <= EV.wakeSeconds + 0.1 && !woken.length; t += 0.1) woken = scanEvidence([finder, sleeper], st, world(), AI, EV, TS, 0.1).woken;
    expect(woken).toEqual([sleeper]);
    expect(sleeper.char.downFor).toBe(0);
  });

  it('a tied-up sleeper stays put (tied up counts as an intruder)', () => {
    const finder = guardAt({ x: 0, y: 0 }, 0);
    const tied = guardAt({ x: 4 * TS, y: 0 });
    tied.state = 'tied';
    const res = scanEvidence([finder, tied], newEvidence(), world(), AI, EV, TS, DT);
    expect(res.found[0].kind).toBe('tied');
    expect(finder.state).toBe('alert');
  });
});

describe('dragging and stashing', () => {
  it('the body trails a fixed gap behind you, on the side it was', () => {
    const at = dragPosition({ x: 100, y: 100 }, { x: 60, y: 100 }, 20);
    expect(at).toEqual({ x: 80, y: 100 });
    const swung = dragPosition({ x: 100, y: 100 }, { x: 100, y: 160 }, 20);
    expect(swung.x).toBeCloseTo(100);
    expect(swung.y).toBeCloseTo(120);
  });

  it('walking toward the body swings it round behind you instead of pushing it', () => {
    let body = { x: 80, y: 100 }; // in front of you as you walk left
    let me = { x: 100, y: 100 };
    for (let i = 0; i < 30; i++) {
      me = { x: me.x - 3, y: me.y };
      body = dragPosition(me, body, 20, { x: -180, y: 0 }, 0.1);
    }
    expect(body.x).toBeGreaterThan(me.x + 15); // now trailing on the right
  });

  it('finds the nearest closet in reach', () => {
    const spots = [{ x: 0, y: 0 }, { x: 25, y: 0 }, { x: 200, y: 0 }];
    expect(nearestHideSpot({ x: 20, y: 0 }, spots, 30)).toEqual({ x: 25, y: 0 });
    expect(nearestHideSpot({ x: 100, y: 0 }, spots, 30)).toBeNull();
  });
});
