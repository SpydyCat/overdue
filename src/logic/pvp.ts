// Rivals (PvP) rules with no Phaser in them: who is on which side, when a round is over and who won
// it, the score, where everyone starts, and the building for each round. The scene (RivalsScene)
// asks these; the host sends the match to guests in the start message, read back with readMatch.
import { DIFFICULTIES, type DifficultyCode } from '../data/missionTags';
import type { Vec2 } from './movement';
import { Rng } from './rng';
import { baseCode, deriveSeed, type SeedInfo } from './seed';

export interface RivalsSettings {
  teams: boolean; // false: every player for themselves; true: P1 and P3 against P2 and P4
  guards: boolean; // the building's guards are in, and they shoot at everyone
  toWin: number; // rounds a side needs to take the match
  difficulty: DifficultyCode; // how many guards, and how tough (when they are in)
}

export interface RivalsMatch {
  settings: RivalsSettings;
  code: string; // the match's base code: every round's building comes from it
  round: number; // 1 for the first round
  scores: number[]; // rounds won, per side
  draws: number;
}

/** The choices on the setup screens. */
export const TO_WIN_CHOICES = [2, 3, 5] as const;

export const DEFAULT_RIVALS: RivalsSettings = { teams: false, guards: false, toWin: 3, difficulty: 'MDM' };

/** Which side a player is on: their own in a free-for-all, alternating seats in teams. */
export function sideOf(index: number, s: RivalsSettings): number {
  return s.teams ? index % 2 : index;
}

/** How many sides there are for this many players. */
export function sideCount(players: number, s: RivalsSettings): number {
  return s.teams ? Math.min(2, players) : players;
}

export const TEAM_NAMES = ['Blue', 'Orange'] as const;

/** A side as the score line names it. */
export function sideName(side: number, s: RivalsSettings): string {
  return s.teams ? `${TEAM_NAMES[side] ?? `Team ${side + 1}`} team` : `P${side + 1}`;
}

export function newMatch(settings: RivalsSettings, players: number, code: string): RivalsMatch {
  return { settings: { ...settings }, code, round: 1, scores: new Array(sideCount(players, settings)).fill(0), draws: 0 };
}

/**
 * Who is left: the round is over when one side (or none) still has someone on their feet. A side
 * whose last player is down cannot get up again (nobody is left to help), so it is out.
 */
export function roundOutcome(standing: readonly boolean[], s: RivalsSettings): { over: boolean; winner: number | null } {
  const sides = new Set<number>();
  standing.forEach((up, i) => up && sides.add(sideOf(i, s)));
  if (sides.size >= 2) return { over: false, winner: null };
  return { over: true, winner: sides.size === 1 ? [...sides][0] : null };
}

/** The clock ran out: the side with the most players on their feet takes it; level is a draw. */
export function timeoutWinner(standing: readonly boolean[], s: RivalsSettings): number | null {
  const count = new Map<number, number>();
  standing.forEach((up, i) => up && count.set(sideOf(i, s), (count.get(sideOf(i, s)) ?? 0) + 1));
  let best: number | null = null;
  let most = 0;
  let tied = false;
  for (const [side, n] of count) {
    if (n > most) (best = side), (most = n), (tied = false);
    else if (n === most) tied = true;
  }
  return tied ? null : best;
}

/** The match after a round: the winner scores (a draw scores nobody), and the next round is up. */
export function scoreRound(m: RivalsMatch, winner: number | null): RivalsMatch {
  const scores = [...m.scores];
  if (winner !== null && winner >= 0 && winner < scores.length) scores[winner]++;
  return { ...m, scores, round: m.round + 1, draws: m.draws + (winner === null ? 1 : 0) };
}

/** The side that has taken the match, or null while it goes on. */
export function matchWinner(m: RivalsMatch): number | null {
  const i = m.scores.findIndex((n) => n >= m.settings.toWin);
  return i >= 0 ? i : null;
}

/**
 * The building for a round: its own base code from the match code, so a match replays the same
 * buildings in the same order. There is no contract: the tag is Wipe out, which puts nothing in
 * the building (no target, no item). The difficulty sets the guards.
 */
export function roundSeed(m: RivalsMatch): SeedInfo {
  return { base: baseCode(deriveSeed(m.code, `rivals-round-${m.round}`)), difficulty: m.settings.difficulty, mission: 'WPOT', params: [] };
}

/** The match for this many players: a side per player in a free-for-all, so someone leaving drops a score. */
export function fitMatch(m: RivalsMatch, players: number): RivalsMatch {
  const n = sideCount(players, m.settings);
  if (m.scores.length === n) return m;
  return { ...m, scores: Array.from({ length: n }, (_, i) => m.scores[i] ?? 0) };
}

/**
 * Starting points for `count` sides, as far apart as they can be. The first is a random one of
 * `first` (outside an entrance), each next one the candidate furthest from all chosen so far.
 * `within` (one shared screen) keeps every pick that close to the others on each axis; when no
 * candidate fits, the side starts on the first point.
 */
export function pickSpawns(first: readonly Vec2[], rest: readonly Vec2[], count: number, rng: Rng, within?: { x: number; y: number }): Vec2[] {
  const pool = [...first, ...rest];
  if (!pool.length || count <= 0) return [];
  const out: Vec2[] = [first.length ? rng.pick(first) : rng.pick(pool)];
  while (out.length < count) {
    let best: Vec2 | null = null;
    let bestD = -1;
    for (const c of pool) {
      if (within && out.some((o) => Math.abs(o.x - c.x) > within.x || Math.abs(o.y - c.y) > within.y)) continue;
      const d = Math.min(...out.map((o) => Math.hypot(o.x - c.x, o.y - c.y)));
      if (d > bestD) (bestD = d), (best = c);
    }
    out.push(best ? { ...best } : { ...out[0] });
  }
  return out;
}

/** The score line, e.g. "P1 2  ·  P2 1  (first to 3)". */
export function scoreLine(m: RivalsMatch): string {
  const parts = m.scores.map((n, i) => `${sideName(i, m.settings)} ${n}`);
  return `${parts.join('  ·  ')}   (first to ${m.settings.toWin})`;
}

/** A short line for the mode, e.g. "Teams · guards on · first to 3". */
export function settingsLine(s: RivalsSettings): string {
  return `${s.teams ? 'Teams' : 'Free-for-all'}  ·  guards ${s.guards ? `on (${DIFFICULTIES[s.difficulty]})` : 'off'}  ·  first to ${s.toWin}`;
}

/** A match from the network (the host's start message), checked; null if it is not one. */
export function readMatch(data: unknown, players: number): RivalsMatch | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const s = d.settings as Record<string, unknown> | undefined;
  if (!s || typeof s !== 'object') return null;
  const difficulty = typeof s.difficulty === 'string' && s.difficulty in DIFFICULTIES ? (s.difficulty as DifficultyCode) : 'MDM';
  const toWin = typeof s.toWin === 'number' && Number.isInteger(s.toWin) ? Math.max(1, Math.min(9, s.toWin)) : DEFAULT_RIVALS.toWin;
  const settings: RivalsSettings = { teams: s.teams === true, guards: s.guards === true, toWin, difficulty };
  const code = typeof d.code === 'string' && /^[A-Z0-9]{1,12}$/.test(d.code) ? d.code : null;
  if (!code) return null;
  const n = sideCount(players, settings);
  const raw = Array.isArray(d.scores) ? d.scores : [];
  const scores = Array.from({ length: n }, (_, i) => {
    const v = raw[i];
    return typeof v === 'number' && Number.isInteger(v) ? Math.max(0, Math.min(toWin, v)) : 0;
  });
  const round = typeof d.round === 'number' && Number.isInteger(d.round) ? Math.max(1, Math.min(999, d.round)) : 1;
  const draws = typeof d.draws === 'number' && Number.isInteger(d.draws) ? Math.max(0, Math.min(999, d.draws)) : 0;
  return { settings, code, round, scores, draws };
}

/** A fresh match code (the menu's one non-seeded moment, like a new seed). */
export function newMatchCode(n: number): string {
  return baseCode(new Rng(n).int(0, 0xffffffff));
}
