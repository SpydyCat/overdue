// Who is playing on this machine right now: the devices picked on the co-op join screen. Kept in
// memory for the session (devices can change between visits), so a co-op run asks again after a reload.
import type { CoopPlayer } from '../scenes/playerSlot';

let players: CoopPlayer[] | null = null;

export const coopSession = (): CoopPlayer[] | null => players;

export function setCoopSession(p: CoopPlayer[] | null): void {
  players = p && p.length > 1 ? p : null;
}
