// The three factions that hand out contracts. Each remembers what you did for and against them,
// and cares about your reputation in its own way. Tuning numbers are in config.ts (factions).
export interface FactionData {
  id: string;
  name: string;
  short: string;
  color: number;
  /** How your Fear / Professionalism moves sit with them: + likes Professionalism, - likes Fear. */
  morality: number;
  rival: string; // the faction they most want hurt
  blurb: string;
}

export const FACTIONS: FactionData[] = [
  {
    id: 'lantern',
    name: 'Lantern Syndicate',
    short: 'Syndicate',
    color: 0xd9534f,
    morality: -1,
    rival: 'halberd',
    blurb: 'Organised crime. Respects a reputation for violence.',
  },
  {
    id: 'halberd',
    name: 'Halberd Group',
    short: 'Halberd',
    color: 0x4fc3f7,
    morality: 1,
    rival: 'lantern',
    blurb: 'Private security. Pays for clean, professional work.',
  },
  {
    id: 'exchange',
    name: 'The Exchange',
    short: 'Exchange',
    color: 0xffd34d,
    morality: 0,
    rival: 'lantern',
    blurb: 'Independent fixers. Care about results, not methods.',
  },
];

export const FACTION_BY_ID: Record<string, FactionData> = Object.fromEntries(FACTIONS.map((f) => [f.id, f]));
