import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { TEST_ROOM } from '../src/data/rooms';
import { ENEMY_TYPES } from '../src/data/enemies';
import { WEAPONS } from '../src/data/weapons';
import { makeCharacter } from '../src/logic/character';
import { spawnBullet, stepBullet } from '../src/logic/combat';
import { newBrain, updateEnemy } from '../src/logic/enemyBrain';
import { hasLineOfSight, segmentRectT } from '../src/logic/geometry';
import { parseRoom } from '../src/logic/room';
import { Rng } from '../src/logic/rng';
import { applyHit, noWounds, stumble, woundedMoveParams } from '../src/logic/wounds';
import { combatCfg } from './helpers';

const W = CONFIG.wounds;

describe('geometry', () => {
  it('segment vs rect', () => {
    const r = { x: 10, y: -5, w: 10, h: 10 };
    expect(segmentRectT({ x: 0, y: 0 }, { x: 20, y: 0 }, r)).toBeCloseTo(0.5);
    expect(segmentRectT({ x: 0, y: 20 }, { x: 20, y: 20 }, r)).toBeNull();
    expect(segmentRectT({ x: 0, y: 0 }, { x: 5, y: 0 }, r)).toBeNull();
  });
});

describe('bullets', () => {
  it('stop at walls', () => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    const target = makeCharacter('t', 'enemy', { x: 200, y: 0 }, Math.PI, 14, 0);
    const wall = { x: 100, y: -50, w: 32, h: 100 };
    const b = spawnBullet(shooter, 0, 1600);
    const ev = stepBullet(b, 0.5, [wall], [shooter, target], combatCfg(), new Rng(1), () => 's');
    expect(ev).toHaveLength(1);
    expect(ev[0].type).toBe('wall');
    expect(ev[0].point.x).toBeCloseTo(100);
    expect(target.alive).toBe(true);
  });

  it('never hit their owner and hit the first body in line', () => {
    const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
    const near = makeCharacter('a', 'enemy', { x: 100, y: 0 }, Math.PI, 14, 0);
    const far = makeCharacter('b', 'enemy', { x: 200, y: 0 }, Math.PI, 14, 0);
    const b = spawnBullet(shooter, 0, 1600);
    const ev = stepBullet(b, 0.5, [], [far, shooter, near], combatCfg(), new Rng(3), () => 's');
    const hit = ev.find((e) => e.type === 'hit');
    expect(hit && hit.type === 'hit' && hit.target.id).toBe('a');
    expect(b.alive).toBe(false);
  });

  it('same seed resolves the same hit', () => {
    const run = (seed: number) => {
      const shooter = makeCharacter('s', 'player', { x: 0, y: 0 }, 0, 14, 0);
      const t = makeCharacter('t', 'enemy', { x: 150, y: 3 }, 1, 14, 0);
      const ev = stepBullet(spawnBullet(shooter, 0, 1600), 0.5, [], [t], combatCfg(), new Rng(seed), () => 's');
      return ev.map((e) => (e.type === 'hit' ? e.zone.id : e.type)).join();
    };
    for (let s = 0; s < 20; s++) expect(run(s)).toBe(run(s));
  });

  it('head and chest hits kill, limb hits do not', () => {
    const rng = new Rng(1);
    for (const kind of ['arm', 'leg'] as const) {
      const w = noWounds();
      for (let i = 0; i < 10; i++) expect(applyHit(w, kind, kind, W, rng).lethal).toBe(false);
      expect(w[kind]).toBe(W[kind].maxStacks);
    }
    expect(applyHit(noWounds(), 'head', 'head', W, rng).lethal).toBe(true);
    expect(applyHit(noWounds(), 'chest', 'chest', W, rng).lethal).toBe(true);
  });
});

describe('wounds', () => {
  it('leg wounds slow you down', () => {
    const w = noWounds();
    w.leg = 2;
    expect(woundedMoveParams(CONFIG.player, w, W).maxSpeed).toBeLessThan(CONFIG.player.maxSpeed * 0.6);
  });

  it('leg wounds make you stumble sideways', () => {
    const w = noWounds();
    w.leg = 3;
    const rng = new Rng(5);
    let kicks = 0;
    for (let i = 0; i < 600; i++) {
      const k = stumble({ x: 150, y: 0 }, w, W, rng, 1 / 60);
      if (k) {
        kicks++;
        expect(k.x).toBeCloseTo(0);
      }
    }
    expect(kicks).toBeGreaterThan(0);
    expect(stumble({ x: 150, y: 0 }, noWounds(), W, rng, 1)).toBeNull();
  });
});

describe('guard brain', () => {
  const type = ENEMY_TYPES.guard;
  const weapon = WEAPONS.pistol;

  it('waits for its reaction time, then fires', () => {
    const g = makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, 14, 0);
    const brain = newBrain();
    let firedAt = -1;
    for (let i = 0; i < 120 && firedAt < 0; i++) if (updateEnemy(g, brain, type, weapon, true, { x: 100, y: 0 }, 1 / 60)) firedAt = i / 60;
    expect(firedAt).toBeGreaterThanOrEqual(type.reactionTime - 1 / 60);
  });

  it('does not fire without sight or when disarmed', () => {
    const g = makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, 14, 0);
    const brain = newBrain();
    for (let i = 0; i < 300; i++) expect(updateEnemy(g, brain, type, weapon, false, { x: 100, y: 0 }, 1 / 60)).toBe(false);
    g.armed = false;
    for (let i = 0; i < 300; i++) expect(updateEnemy(g, brain, type, weapon, true, { x: 100, y: 0 }, 1 / 60)).toBe(false);
  });
});

describe('test room', () => {
  it('has three enemies, none visible from the spawn', () => {
    const room = parseRoom(TEST_ROOM, CONFIG.tileSize);
    expect(room.enemies).toHaveLength(3);
    for (const e of room.enemies) expect(hasLineOfSight(room.spawn, e, room.walls)).toBe(false);
  });
});
