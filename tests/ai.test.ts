import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ENEMY_TYPES } from '../src/data/enemies';
import {
  guardCanSee,
  hearNoise,
  inVisionCone,
  lineOfFireClear,
  makeGuard,
  onAttacked,
  propagateAlerts,
  updateGuard,
  type AiWorld,
  type Guard,
  type GuardTarget,
} from '../src/logic/ai';
import { makeCharacter } from '../src/logic/character';
import { computeStats, starterBuild } from '../src/logic/weapons';
import type { Vec2 } from '../src/logic/movement';
import { Rng } from '../src/logic/rng';

const AI = CONFIG.ai;
const type = ENEMY_TYPES.guard;
const DT = 1 / 60;
const hidden = { pos: { x: 9999, y: 9999 }, alive: true };

/** Open field, no walls: straight-line paths. */
const openWorld = (rng = new Rng(1)): AiWorld => ({
  los: () => true,
  clearShot: () => true,
  findPath: (_from, to) => [to],
  randomFloorNear: (c, r) => ({ x: c.x + rng.range(-r, r), y: c.y + rng.range(-r, r) }),
  exitPoint: (from) => ({ x: from.x + 500, y: from.y }),
  rng,
});

function guardAt(pos: Vec2, facing = 0, route: Vec2[] = []): Guard {
  return makeGuard(makeCharacter('g', 'enemy', pos, facing, 14, 0), 'G', type, 0.2, route);
}

/** Simulate a guard for `seconds`, moving it by its own velocity. Returns shots fired. */
function run(g: Guard, target: GuardTarget, seconds: number, world = openWorld()): number {
  let fired = 0;
  for (let t = 0; t < seconds; t += DT) {
    const out = updateGuard(g, target, world, AI, DT);
    g.char.pos = { x: g.char.pos.x + out.velocity.x * DT, y: g.char.pos.y + out.velocity.y * DT };
    if (out.fire) fired++;
  }
  return fired;
}

describe('guard flashlight (blackout)', () => {
  const dark = (facing = 0) => {
    const g = guardAt({ x: 0, y: 0 }, facing);
    g.type = { ...type, sightRange: 60 };
    g.flashlight = { fov: (40 * Math.PI) / 180, range: 300 };
    return g;
  };
  it('sees far along the beam', () => {
    expect(guardCanSee(dark(), { x: 280, y: 0 }, openWorld(), AI)).toBe(true);
  });
  it('does not see far outside the beam, even inside its normal cone', () => {
    // 45 degrees off: inside the 110 degree cone, outside the 40 degree beam, beyond dark sight.
    expect(guardCanSee(dark(), { x: 150, y: 150 }, openWorld(), AI)).toBe(false);
  });
  it('still sees close by outside the beam', () => {
    expect(guardCanSee(dark(), { x: 35, y: 35 }, openWorld(), AI)).toBe(true);
  });
  it('the beam does not go through walls', () => {
    expect(guardCanSee(dark(), { x: 280, y: 0 }, { ...openWorld(), los: () => false }, AI)).toBe(false);
  });
});

describe('vision', () => {
  it('cone checks angle and range', () => {
    expect(inVisionCone({ x: 0, y: 0 }, 0, { x: 100, y: 10 }, type.fov, 380)).toBe(true);
    expect(inVisionCone({ x: 0, y: 0 }, 0, { x: -100, y: 0 }, type.fov, 380)).toBe(false);
    expect(inVisionCone({ x: 0, y: 0 }, 0, { x: 500, y: 0 }, type.fov, 380)).toBe(false);
  });

  it('walls block sight', () => {
    const g = guardAt({ x: 0, y: 0 });
    expect(guardCanSee(g, { x: 100, y: 0 }, { ...openWorld(), los: () => false }, AI)).toBe(false);
  });

  it('you can stand behind a guard without being seen', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    // Stay outside the look-around sweep: directly behind.
    expect(run(g, { pos: { x: -80, y: 0 }, alive: true }, 5)).toBe(0);
    expect(g.state).toBe('idle');
  });

  it('but not right on top of them', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    run(g, { pos: { x: -20, y: 0 }, alive: true }, 3);
    expect(g.state).toBe('alert');
  });
});

describe('awareness', () => {
  it('builds gradually: suspicious first, then alert, then shoots', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    const target = { pos: { x: 300, y: 0 }, alive: true };
    run(g, target, 0.3);
    expect(g.state).toBe('suspicious');
    run(g, target, 1.5);
    expect(g.state).toBe('alert');
    expect(run(g, target, 2)).toBeGreaterThan(0);
  });

  it('is faster up close', () => {
    const far = guardAt({ x: 0, y: 0 });
    const near = guardAt({ x: 0, y: 0 });
    run(far, { pos: { x: 350, y: 0 }, alive: true }, 0.2);
    run(near, { pos: { x: 60, y: 0 }, alive: true }, 0.2);
    expect(near.awareness).toBeGreaterThan(far.awareness * 2);
  });

  it('a brief glimpse decays and the guard calms down', () => {
    const g = guardAt({ x: 0, y: 0 });
    run(g, { pos: { x: 300, y: 0 }, alive: true }, 0.3);
    expect(g.state).toBe('suspicious');
    run(g, { pos: { x: 300, y: 0 }, alive: false }, 15);
    expect(g.state).toBe('idle');
    expect(g.awareness).toBe(0);
  });
});

describe('noise', () => {
  it('a noise in range makes a guard come and look, then go back to its post', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    expect(hearNoise(g, { pos: { x: -100, y: 50 }, radius: 150, source: 'impact' }, AI)).toBe(true);
    expect(g.state).toBe('suspicious');
    run(g, hidden, 3);
    expect(Math.hypot(g.char.pos.x + 100, g.char.pos.y - 50)).toBeLessThan(AI.waypointReach + 1);
    run(g, hidden, AI.investigateLookTime + 6);
    expect(g.state).toBe('idle');
    expect(Math.hypot(g.char.pos.x, g.char.pos.y)).toBeLessThan(AI.waypointReach + 1);
  });

  it('a noise out of range is ignored', () => {
    const g = guardAt({ x: 0, y: 0 });
    expect(hearNoise(g, { pos: { x: 500, y: 0 }, radius: 150, source: 'player' }, AI)).toBe(false);
    expect(g.state).toBe('idle');
  });

  it('a suppressed pistol is much quieter than the stock one', () => {
    const stock = computeStats(starterBuild('pistol')).noise;
    const sup = computeStats({ ...starterBuild('pistol'), parts: { ...starterBuild('pistol').parts, muzzle: 'mz_sup' } }).noise;
    expect(sup * 3).toBeLessThan(stock);
  });
});

describe('alert and search', () => {
  it('being shot makes a guard alert and warns allies in range only', () => {
    const a = guardAt({ x: 0, y: 0 });
    const near = guardAt({ x: AI.allyAlertRadius - 10, y: 0 });
    const far = guardAt({ x: AI.allyAlertRadius + 200, y: 0 });
    onAttacked(a, { x: -200, y: 0 });
    expect(propagateAlerts([a, near, far], AI.allyAlertRadius)).toEqual([near]);
    expect(near.state).toBe('alert');
    expect(near.lastKnown).toEqual({ x: -200, y: 0 });
    expect(far.state).toBe('idle');
    // Warned guards do not warn others in turn.
    expect(propagateAlerts([a, near, far], AI.allyAlertRadius)).toEqual([]);
  });

  it('an alert guard who loses you goes to your last position, searches, then calms down', () => {
    const g = guardAt({ x: 0, y: 0 });
    onAttacked(g, { x: 200, y: 0 });
    run(g, hidden, 2);
    expect(g.state).toBe('search');
    run(g, hidden, AI.searchDuration + 1);
    expect(g.state).toBe('idle');
  });

  it('guards hold fire when an ally is in the way', () => {
    expect(lineOfFireClear({ x: 0, y: 0 }, { x: 200, y: 0 }, [{ x: 100, y: 10 }], 20)).toBe(false);
    expect(lineOfFireClear({ x: 0, y: 0 }, { x: 200, y: 0 }, [{ x: 100, y: 40 }], 20)).toBe(true);
    expect(lineOfFireClear({ x: 0, y: 0 }, { x: 200, y: 0 }, [{ x: -50, y: 0 }], 20)).toBe(true);
    // Overlapping the shooter from behind still blocks: the bullet starts inside the ally.
    expect(lineOfFireClear({ x: 0, y: 0 }, { x: 200, y: 0 }, [{ x: -8, y: 3 }], 20)).toBe(false);
    const g = guardAt({ x: 0, y: 0 });
    onAttacked(g, { x: 100, y: 0 });
    const blocked = { ...openWorld(), clearShot: () => false };
    expect(run(g, { pos: { x: 100, y: 0 }, alive: true }, 3, blocked)).toBe(0);
  });

  it('disarmed guards never fire', () => {
    const g = guardAt({ x: 0, y: 0 });
    g.char.armed = false;
    onAttacked(g, { x: 100, y: 0 });
    expect(run(g, { pos: { x: 100, y: 0 }, alive: true }, 3)).toBe(0);
  });
});

describe('patrol', () => {
  it('walks its route in a loop', () => {
    const g = guardAt({ x: 0, y: 0 }, 0, [{ x: 0, y: 0 }, { x: 200, y: 0 }]);
    expect(g.state).toBe('patrol');
    let maxX = 0;
    for (let i = 0; i < 6 * 60; i++) {
      run(g, hidden, DT);
      maxX = Math.max(maxX, g.char.pos.x);
    }
    expect(maxX).toBeGreaterThan(200 - AI.waypointReach - 1);
    run(g, hidden, 3);
    expect(g.char.pos.x).toBeLessThan(150); // heading back
  });
});

describe('seeing in the dark', () => {
  const lit = (level: number): AiWorld => ({ ...openWorld(), lightAt: () => level });
  const far = () => ({ x: type.sightRange * 0.8, y: 0 }); // in the cone, near the edge of sight

  it('a guard sees less far into the dark', () => {
    expect(guardCanSee(guardAt({ x: 0, y: 0 }), far(), lit(1), AI)).toBe(true);
    expect(guardCanSee(guardAt({ x: 0, y: 0 }), far(), lit(0), AI)).toBe(false);
    // close in, the dark does not hide you
    expect(guardCanSee(guardAt({ x: 0, y: 0 }), { x: type.sightRange * 0.3, y: 0 }, lit(0), AI)).toBe(true);
  });

  it('a guard takes longer to notice you in the dark', () => {
    const target = { pos: { x: type.sightRange * 0.3, y: 0 }, alive: true };
    const bright = guardAt({ x: 0, y: 0 });
    const dim = guardAt({ x: 0, y: 0 });
    run(bright, target, 0.2, lit(1));
    run(dim, target, 0.2, lit(0));
    expect(dim.awareness).toBeGreaterThan(0);
    expect(dim.awareness).toBeLessThan(bright.awareness * 0.6);
  });

  it("the guard's own flashlight beam lights you up", () => {
    const g = guardAt({ x: 0, y: 0 });
    g.flashlight = { fov: (40 * Math.PI) / 180, range: type.sightRange };
    expect(guardCanSee(g, far(), lit(0), AI)).toBe(true);
  });

  it('a lit spot (a laser dot) can be passed in as fully lit', () => {
    expect(guardCanSee(guardAt({ x: 0, y: 0 }), far(), lit(0), AI, 1)).toBe(true);
  });
});

describe('concealed weapons', () => {
  it('a guard who sees an armed man at 200 px goes alert and shoots', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    const shots = run(g, { pos: { x: 200, y: 0 }, alive: true }, 6, { ...openWorld(), findPath: () => [] });
    expect(g.state).toBe('alert');
    expect(shots).toBeGreaterThan(0);
  });

  it('the same man with nothing on show only makes him suspicious from afar: no shots', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    // He stays put: the guard cannot walk over (no path), so he never gets a close look.
    const shots = run(g, { pos: { x: 200, y: 0 }, alive: true, discreet: true }, 10, { ...openWorld(), findPath: () => [] });
    expect(g.state).not.toBe('alert');
    expect(g.awareness).toBeLessThan(1);
    expect(shots).toBe(0);
  });

  it('from afar he walks over for a close look, and then sees through it', () => {
    const g = guardAt({ x: 0, y: 0 }, 0);
    const you = { x: 300, y: 0 };
    let alertAt = Infinity;
    for (let t = 0; t < 15 && alertAt === Infinity; t += DT) {
      const out = updateGuard(g, { pos: you, alive: true, discreet: true }, openWorld(), AI, DT);
      g.char.pos = { x: g.char.pos.x + out.velocity.x * DT, y: g.char.pos.y + out.velocity.y * DT };
      if (g.state === 'alert') alertAt = t;
    }
    expect(alertAt).toBeLessThan(8);
    expect(Math.hypot(g.char.pos.x - you.x, g.char.pos.y - you.y)).toBeLessThanOrEqual(AI.conceal.checkRange);
  });

  it('a close look gives you away, but slower than with a gun out', () => {
    const near = { x: AI.conceal.checkRange - 20, y: 0 };
    const time = (discreet: boolean) => {
      const g = guardAt({ x: 0, y: 0 }, 0);
      for (let t = 0; t < 30; t += DT) {
        updateGuard(g, { pos: near, alive: true, discreet }, { ...openWorld(), findPath: () => [] }, AI, DT);
        if (g.state === 'alert') return t;
      }
      return Infinity;
    };
    expect(time(true)).toBeLessThan(Infinity);
    expect(time(true)).toBeGreaterThan(time(false) * 2);
  });
});
