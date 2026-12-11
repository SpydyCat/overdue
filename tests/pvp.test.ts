import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RIVALS,
  matchWinner,
  newMatch,
  pickSpawns,
  readMatch,
  roundOutcome,
  roundSeed,
  scoreLine,
  scoreRound,
  sideCount,
  sideOf,
  timeoutWinner,
  type RivalsSettings,
} from '../src/logic/pvp';
import { Rng } from '../src/logic/rng';
import { formatSeed, parseSeedString } from '../src/logic/seed';
import { buildingFor } from '../src/buildingFor';
import { fromStart } from '../src/net/online';

const ffa: RivalsSettings = { ...DEFAULT_RIVALS, teams: false };
const teams: RivalsSettings = { ...DEFAULT_RIVALS, teams: true };

describe('Rivals sides', () => {
  it('free-for-all gives everyone their own side; teams alternate seats', () => {
    expect([0, 1, 2, 3].map((i) => sideOf(i, ffa))).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2, 3].map((i) => sideOf(i, teams))).toEqual([0, 1, 0, 1]);
    expect(sideCount(3, ffa)).toBe(3);
    expect(sideCount(4, teams)).toBe(2);
    expect(sideCount(2, teams)).toBe(2);
  });
});

describe('Rivals rounds', () => {
  it('goes on while two sides have someone standing', () => {
    expect(roundOutcome([true, true, false], ffa)).toEqual({ over: false, winner: null });
    expect(roundOutcome([true, false, false, true], teams)).toEqual({ over: false, winner: null });
  });

  it('the last side standing wins; nobody left is a draw', () => {
    expect(roundOutcome([false, true, false], ffa)).toEqual({ over: true, winner: 1 });
    // Teams: P1 and P3 are blue; P3 alone keeps blue in it, and wins once orange is gone.
    expect(roundOutcome([false, false, true, false], teams)).toEqual({ over: true, winner: 0 });
    expect(roundOutcome([false, false], ffa)).toEqual({ over: true, winner: null });
  });

  it('on time, the side with more players up wins; level is a draw', () => {
    expect(timeoutWinner([true, false, true, true], teams)).toBe(0);
    expect(timeoutWinner([true, true, false, false], teams)).toBeNull();
    expect(timeoutWinner([true, true, true], ffa)).toBeNull();
    expect(timeoutWinner([false, false], ffa)).toBeNull();
  });

  it('scores rounds until a side reaches the target', () => {
    let m = newMatch({ ...ffa, toWin: 2 }, 3, 'ABC234');
    expect(m.scores).toEqual([0, 0, 0]);
    m = scoreRound(m, 1);
    m = scoreRound(m, null);
    expect(m.round).toBe(3);
    expect(m.draws).toBe(1);
    expect(matchWinner(m)).toBeNull();
    m = scoreRound(m, 1);
    expect(matchWinner(m)).toBe(1);
    expect(scoreLine(m)).toBe('P1 0  ·  P2 2  ·  P3 0   (first to 2)');
  });
});

describe('Rivals buildings', () => {
  it('each round has its own building, the same every time the match is replayed', () => {
    const m = newMatch(ffa, 2, 'K7Q2XM');
    const a = roundSeed(m);
    const b = roundSeed(scoreRound(m, 0));
    expect(a.base).not.toBe(b.base);
    expect(roundSeed(m)).toEqual(a);
    expect(parseSeedString(formatSeed(a)).ok).toBe(true);
    expect(a.difficulty).toBe(m.settings.difficulty);
  });

  it('has entrances to start players outside', () => {
    const m = newMatch(ffa, 4, 'K7Q2XM');
    for (let r = 0; r < 5; r++) {
      const b = buildingFor(roundSeed({ ...m, round: r + 1 }), 4);
      expect(b.entrances.length).toBeGreaterThan(0);
    }
  });
});

describe('Rivals spawns', () => {
  const corners = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 0, y: 800 },
    { x: 1000, y: 800 },
  ];

  it('spreads sides as far apart as it can', () => {
    const [a, b] = pickSpawns(corners, [], 2, new Rng(1));
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(Math.hypot(1000, 800));
    const four = pickSpawns(corners, [], 4, new Rng(2));
    expect(new Set(four.map((p) => `${p.x},${p.y}`)).size).toBe(4);
  });

  it('keeps everyone within reach on one screen', () => {
    const grid = Array.from({ length: 11 }, (_, i) => Array.from({ length: 9 }, (_, j) => ({ x: i * 100, y: j * 100 }))).flat();
    const within = { x: 400, y: 300 };
    const out = pickSpawns(corners, grid, 3, new Rng(3), within);
    for (const p of out) for (const q of out) {
      expect(Math.abs(p.x - q.x)).toBeLessThanOrEqual(within.x);
      expect(Math.abs(p.y - q.y)).toBeLessThanOrEqual(within.y);
    }
    // Spread within the limit, not stacked.
    expect(new Set(out.map((p) => `${p.x},${p.y}`)).size).toBe(3);
  });

  it('is reproducible from its seed', () => {
    expect(pickSpawns(corners, [], 3, new Rng(9))).toEqual(pickSpawns(corners, [], 3, new Rng(9)));
  });
});

describe('Rivals over the network', () => {
  it('reads back a match the host sent', () => {
    const m = scoreRound(newMatch({ ...teams, guards: true, difficulty: 'HRD' }, 4, 'ZZ99AB'), 1);
    expect(readMatch(JSON.parse(JSON.stringify(m)), 4)).toEqual(m);
  });

  it('turns junk away and clamps what is out of range', () => {
    expect(readMatch(null, 2)).toBeNull();
    expect(readMatch({ settings: {}, code: 'bad code!' }, 2)).toBeNull();
    const m = readMatch({ settings: { teams: 'yes', guards: 1, toWin: 99, difficulty: 'XXX' }, code: 'AB23', round: -4, scores: [50, 'x', 2] }, 3);
    expect(m).toEqual({ settings: { teams: false, guards: false, toWin: 9, difficulty: 'MDM' }, code: 'AB23', round: 1, scores: [9, 0, 2], draws: 0 });
  });
});

describe('Rivals start message', () => {
  const session = { id: 'g1' } as unknown as Parameters<typeof fromStart>[0];
  const slots = [
    { id: 'h', name: 'Host' },
    { id: 'g1', name: 'Guest' },
  ];

  it('carries the match to a guest, and a co-op start carries none', () => {
    const m = scoreRound(newMatch(teams, 2, 'AB23CD'), 0);
    const r = fromStart(session, { k: 'start', seed: formatSeed(roundSeed(m)), slots, rv: m });
    expect(r.ok && r.rivals).toEqual(m);
    const coop = fromStart(session, { k: 'start', seed: formatSeed(roundSeed(m)), slots });
    expect(coop.ok && coop.rivals).toBeNull();
  });

  it('turns away a match it cannot read', () => {
    const r = fromStart(session, { k: 'start', seed: 'K7Q2XM-MDM-WPOT-NLL', slots, rv: { junk: 1 } });
    expect(r.ok).toBe(false);
  });
});
