// Seed strings: a base code plus tags, e.g. "K7Q2XM-MDM-SSNT-NLL".
// The base code alone decides the layout and objective spot; the difficulty tag decides the guards, so
// players can change a tag and keep the same building. No Phaser here.
import {
  DIFFICULTIES,
  MISSION_PARAMS,
  MISSION_TYPES,
  NO_PARAMS,
  type DifficultyCode,
  type MissionCode,
} from '../data/missionTags';
import { parseSeed, randomSeed, Rng } from './rng';

export interface SeedInfo {
  base: string; // uppercase letters and digits
  difficulty: DifficultyCode;
  mission: MissionCode;
  params: string[]; // empty = NLL
}

export const DEFAULT_DIFFICULTY: DifficultyCode = 'MDM';
export const DEFAULT_MISSION: MissionCode = 'SSNT';

// No 0/O or 1/I, so codes read aloud or copied by hand survive.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const BASE_LENGTH = 6;

export function formatSeed(s: SeedInfo): string {
  return `${s.base}-${s.difficulty}-${s.mission}-${s.params.length ? s.params.join('+') : NO_PARAMS}`;
}

/** A numeric seed for one generation stream, e.g. deriveSeed('K7Q2XM', 'layout'). */
export function deriveSeed(base: string, stream: string): number {
  return parseSeed(`${base}|${stream}`);
}

/** Turn any number into a base code. */
export function baseCode(n: number): string {
  let x = n >>> 0;
  let out = '';
  for (let i = 0; i < BASE_LENGTH; i++) {
    out += ALPHABET[x % ALPHABET.length];
    x = Math.floor(x / ALPHABET.length) ^ (Math.imul(x, 0x9e3779b1) >>> 7);
    x >>>= 0;
  }
  return out;
}

/** A fresh random seed for a new run (the only non-seeded source). */
export function randomSeedInfo(difficulty: DifficultyCode = DEFAULT_DIFFICULTY): SeedInfo {
  const rng = new Rng(randomSeed());
  // Pick the kind of mission first so intel (which has several codes) is not over-represented.
  const codes = Object.keys(MISSION_TYPES) as MissionCode[];
  const kind = rng.pick([...new Set(codes.map((c) => MISSION_TYPES[c].kind))]);
  const mission = rng.pick(codes.filter((c) => MISSION_TYPES[c].kind === kind));
  return { base: baseCode(rng.int(0, 0xffffffff)), difficulty, mission, params: [] };
}

export type SeedParse = { ok: true; seed: SeedInfo } | { ok: false; error: string };

/**
 * Parse what a player typed. Case and spacing are forgiving, tags can come in any order and
 * missing tags fall back to MDM / SSNT / NLL. Unknown tags are an error rather than ignored,
 * so a typo does not silently give a different mission.
 */
export function parseSeedString(text: string): SeedParse {
  const tokens = text
    .trim()
    .toUpperCase()
    .split(/[\s\-_]+/)
    .filter(Boolean);
  if (tokens.length === 0) return { ok: false, error: 'Enter a seed, e.g. K7Q2XM-MDM-SSNT-NLL' };
  const [base, ...tags] = tokens;
  if (!/^[A-Z0-9]+$/.test(base)) return { ok: false, error: `Seed code "${base}" may only use letters and digits` };
  if (base in DIFFICULTIES || base in MISSION_TYPES || base === NO_PARAMS) {
    return { ok: false, error: 'The seed must start with its code, e.g. K7Q2XM-MDM-SSNT-NLL' };
  }

  let difficulty: DifficultyCode | null = null;
  let mission: MissionCode | null = null;
  let params: string[] | null = null;
  for (const tag of tags) {
    if (tag in DIFFICULTIES) {
      if (difficulty) return { ok: false, error: `Two difficulty tags (${difficulty}, ${tag})` };
      difficulty = tag as DifficultyCode;
    } else if (tag in MISSION_TYPES) {
      if (mission) return { ok: false, error: `Two mission tags (${mission}, ${tag})` };
      mission = tag as MissionCode;
    } else if (tag === NO_PARAMS || tag.split('+').every((p) => p in MISSION_PARAMS)) {
      if (params) return { ok: false, error: 'Two parameter tags' };
      params = tag === NO_PARAMS ? [] : tag.split('+');
    } else {
      const known = [...Object.keys(DIFFICULTIES), ...Object.keys(MISSION_TYPES), NO_PARAMS].join(' ');
      return { ok: false, error: `Unknown tag "${tag}". Known: ${known}` };
    }
  }
  return {
    ok: true,
    seed: { base, difficulty: difficulty ?? DEFAULT_DIFFICULTY, mission: mission ?? DEFAULT_MISSION, params: params ?? [] },
  };
}
