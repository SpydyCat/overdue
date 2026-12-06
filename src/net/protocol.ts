// Messages between game clients and the game server (server/rooms.ts). Pure TypeScript: no
// Phaser, DOM or Node, so the browser and the server both use it. Limits come in as arguments
// (from CONFIG.net) so this file imports nothing.
//
// For now the server only relays: it keeps rooms and passes `relay` messages between the room's
// host (whose browser runs the mission) and the guests. What goes inside a relay is the game's
// business (src/net/game.ts); the server never looks at it.

/** A player as everyone in the room sees them. */
export interface PeerInfo {
  id: string;
  name: string;
  connected: boolean;
}

/** Client to server. */
export type ClientMsg =
  | { t: 'hello'; v: number; name: string; token: string }
  | { t: 'create' }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  | { t: 'ping'; at: number }
  | { t: 'pong'; at: number }
  /** Host: to one player (`to`) or to every guest. Guest: always to the host. */
  | { t: 'relay'; to?: string; data: unknown };

/** Server to client. */
export type ServerMsg =
  | { t: 'welcome'; id: string }
  | { t: 'refused'; reason: string }
  | { t: 'room'; code: string; hostId: string; players: PeerInfo[] }
  | { t: 'left'; reason: string }
  | { t: 'error'; reason: string }
  | { t: 'ping'; at: number }
  | { t: 'pong'; at: number }
  | { t: 'relay'; from: string; data: unknown };

export interface MsgLimits {
  nameMax: number;
  codeLength: number;
}

/** Letters only, without O and I (and so without 0 and 1 mix-ups). */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** A fresh room code from a 0..1 random source. */
export function makeRoomCode(length: number, random: () => number): string {
  let s = '';
  for (let i = 0; i < length; i++) s += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return s;
}

/** What a player typed, made into a code: upper case, spaces and anything not in a code removed. */
export function normaliseCode(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .filter((c) => CODE_ALPHABET.includes(c))
    .join('');
}

/** A display name: printable, trimmed, at most `max` characters; empty becomes "Player". */
export function cleanName(text: unknown, max: number): string {
  const s = typeof text === 'string' ? text.replace(/[^\p{L}\p{N} _.\-']/gu, '').trim().slice(0, max).trim() : '';
  return s || 'Player';
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Check a message from a client. Anything malformed, or with fields of the wrong type, gives
 * null (the server drops it and counts it). Names are cleaned, codes normalised.
 */
export function parseClientMsg(raw: string, lim: MsgLimits): ClientMsg | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(v) || typeof v.t !== 'string') return null;
  switch (v.t) {
    case 'hello':
      if (!isNum(v.v) || !isStr(v.token, 64) || !/^[A-Za-z0-9_-]{16,64}$/.test(v.token)) return null;
      return { t: 'hello', v: v.v, name: cleanName(v.name, lim.nameMax), token: v.token };
    case 'create':
      return { t: 'create' };
    case 'join': {
      if (!isStr(v.code, 16)) return null;
      const code = normaliseCode(v.code);
      return code.length === lim.codeLength ? { t: 'join', code } : null;
    }
    case 'leave':
      return { t: 'leave' };
    case 'ping':
    case 'pong':
      return isNum(v.at) ? { t: v.t, at: v.at } : null;
    case 'relay':
      if (v.to !== undefined && !isStr(v.to, 32)) return null;
      if (!('data' in v)) return null;
      return v.to === undefined ? { t: 'relay', data: v.data } : { t: 'relay', to: v.to as string, data: v.data };
    default:
      return null;
  }
}

/** Check a message from the server (the client trusts the server, but not blindly its shape). */
export function parseServerMsg(raw: string): ServerMsg | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(v) || typeof v.t !== 'string') return null;
  return v as ServerMsg;
}
