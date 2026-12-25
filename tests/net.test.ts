import { describe, expect, it } from 'vitest';
import { dropTag, NET_ACTIONS, packActions, readDropTag, readInput, SnapBuffer, unpackActions, lerpAngle } from '../src/net/game';

describe('input packing', () => {
  it('round-trips any set of actions', () => {
    const want = new Set(['fire', 'moveUp', 'interact', 'gadget'] as const);
    const mask = packActions((a) => want.has(a as never));
    expect([...unpackActions(mask)].sort()).toEqual([...want].sort());
    expect(NET_ACTIONS).not.toContain('back');
    expect(NET_ACTIONS.length).toBeLessThanOrEqual(31);
  });
});

describe('a dropped gun, in a word', () => {
  it('says how it is held, whose it was and which of their two', () => {
    expect(readDropTag(dropTag('rifle', 'enemy12'))).toEqual({ shape: 'rifle', owner: 'enemy12', kind: 'primary' });
    expect(readDropTag(dropTag('pistol', 'p1', 'secondary'))).toEqual({ shape: 'pistol', owner: 'p1', kind: 'secondary' });
  });
  it('reads one that only says how it is held', () => {
    expect(readDropTag('rifle')).toMatchObject({ shape: 'rifle', owner: '' });
    expect(readDropTag('')).toMatchObject({ shape: 'pistol', owner: '' });
  });
});

describe('readInput (the host never trusts a guest)', () => {
  const bounds = { w: 1000, h: 500 };
  it('clamps the stick and the aim, and drops unknown bits', () => {
    const m = readInput({ k: 'in', seq: 3, held: 0x7fffffff, pressed: -5, sx: 3, sy: 4, ax: -50, ay: 9e9 }, bounds)!;
    expect(Math.hypot(m.sx, m.sy)).toBeCloseTo(1);
    expect(m.ax).toBe(0);
    expect(m.ay).toBe(500);
    expect(m.held).toBe((1 << NET_ACTIONS.length) - 1);
    expect(m.pressed).toBe(0);
  });
  it('rejects what is not an input', () => {
    expect(readInput(null, bounds)).toBeNull();
    expect(readInput({ k: 'snap' }, bounds)).toBeNull();
    expect(readInput({ k: 'in', sx: 'x', ax: NaN }, bounds)).toMatchObject({ sx: 0, ax: 0 });
  });
});

describe('SnapBuffer', () => {
  it('draws between the two snapshots around the delayed moment, and hands each over once', () => {
    const buf = new SnapBuffer<{ time: number; v: number }>(100);
    // Host clock runs 5000 ms ahead of ours; snapshots every 50 ms, arriving instantly.
    for (let i = 0; i <= 4; i++) buf.push({ time: 5000 + i * 50, v: i }, i * 50);
    const now = 200; // host time 5200, drawn at 5100: exactly snapshot 2
    expect(buf.take(now).map((s) => s.v)).toEqual([0, 1, 2]);
    const s = buf.sample(now + 25)!; // 5125: halfway from 2 to 3
    expect(s.a.v).toBe(2);
    expect(s.b.v).toBe(3);
    expect(s.t).toBeCloseTo(0.5);
    expect(buf.take(now + 25)).toEqual([]);
    expect(buf.take(now + 50).map((x) => x.v)).toEqual([3]);
  });
  it('ignores repeated or out-of-order snapshots', () => {
    const buf = new SnapBuffer<{ time: number }>(0);
    buf.push({ time: 10 }, 0);
    buf.push({ time: 10 }, 1);
    buf.push({ time: 5 }, 2);
    expect(buf.take(100)).toHaveLength(1);
  });
});

describe('lerpAngle', () => {
  it('turns the short way round', () => {
    expect(lerpAngle(3, -3, 0.5)).toBeCloseTo(Math.PI, 1);
  });
});
