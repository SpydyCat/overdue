// Turning the host's "start" message into what the mission scene needs, for the lobby and for a
// guest already in a mission (a restart or a new map).
import { readMatch, type RivalsMatch } from '../logic/pvp';
import { parseSeedString, type SeedInfo } from '../logic/seed';
import type { NetSession } from './session';
import type { StartMsg } from './game';
import type { OnlineGame } from '../scenes/GameScene';

/** `rivals`: the host started a Rivals round (PvP), with the match as it stands. */
export type StartResult = { ok: true; seed: SeedInfo; online: OnlineGame; rivals: RivalsMatch | null } | { ok: false; reason: string };

export function fromStart(session: NetSession, msg: StartMsg): StartResult {
  const parsed = parseSeedString(String(msg.seed ?? ''));
  if (!parsed.ok) return { ok: false, reason: `The host sent a seed this game cannot read (${parsed.error}).` };
  const slots = Array.isArray(msg.slots) ? msg.slots.filter((s) => s && typeof s.id === 'string').map((s) => ({ id: s.id, name: String(s.name ?? '') })) : [];
  const localIndex = slots.findIndex((s) => s.id === session.id);
  if (localIndex < 0) return { ok: false, reason: 'A mission is under way without you. You are in for the next one.' };
  if (localIndex === 0) return { ok: false, reason: 'Odd: the host sent you your own seat.' };
  const rivals = msg.rv === undefined ? null : readMatch(msg.rv, slots.length);
  if (msg.rv !== undefined && !rivals) return { ok: false, reason: 'The host sent a Rivals match this game cannot read.' };
  return { ok: true, seed: parsed.seed, online: { session, slots, localIndex }, rivals };
}
