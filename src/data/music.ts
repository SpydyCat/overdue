// The music, by who made it. Files are in public/music, copied there from Music/ by
// scripts/import-music.mjs (`source` is the name in Music/). `lufs` is the measured loudness; the
// player evens the tracks out with it, so a loud track and a quiet one sit at the same level.
export interface MusicTrack {
  title: string;
  artist: 'Raven Vector' | 'MrGoostavo';
  source: string;
  lufs: number;
  /** Plays once instead of looping (a sting). */
  once?: true;
}

export const MUSIC = {
  // ---- MrGoostavo ----
  'fire-in-a-vacuum': { title: 'Fire in a Vacuum', artist: 'MrGoostavo', source: 'Fire in a vacuum.mp3', lufs: -22.7 },
  'project-1': { title: 'Project 1', artist: 'MrGoostavo', source: 'Project_1 (1).mp3', lufs: -18.6, once: true },
  'project-14': { title: 'Project 14', artist: 'MrGoostavo', source: 'Project_14-5.mp3', lufs: -13.1 },
  'project-3': { title: 'Project 3', artist: 'MrGoostavo', source: 'Project_3-Fin.mp3', lufs: -18.7 },
  'project-60': { title: 'Project 60', artist: 'MrGoostavo', source: 'Project_60.mp3', lufs: -13.5 },
  'project-74': { title: 'Project 74', artist: 'MrGoostavo', source: 'Project_74-2.mp3', lufs: -8.7 },
  'project-77': { title: 'Project 77', artist: 'MrGoostavo', source: 'Project_77.mp3', lufs: -14.3 },
  hate: { title: 'HATE', artist: 'MrGoostavo', source: 'hate.mp3', lufs: -17.2 },
  // ---- Raven Vector: made for Santa Vs the IDF, and in the main game too ----
  'santa-menu': { title: 'Main Menu', artist: 'Raven Vector', source: '01 - Santa VS the IDF official ost - Main Menu.mp3', lufs: -9.2 },
  'santa-atnas': { title: 'NEGA-Santa (ATNAS)', artist: 'Raven Vector', source: '02 - Santa VS the IDF official ost - NEGA-Santa (ATNAS).mp3', lufs: -15.7 },
  'santa-idf-theme': { title: 'IDF Theme', artist: 'Raven Vector', source: '03 - Santa VS the IDF official ost - IDF Theme.mp3', lufs: -15.7 },
  'santa-iron-dome': { title: 'THE IRON DOME', artist: 'Raven Vector', source: '04 - Santa VS the IDF official ost - THE IRON DOME.mp3', lufs: -14.1 },
  'santa-claus': { title: 'CLAUS', artist: 'Raven Vector', source: '05 - Santa VS the IDF official^2st - CLAUS.mp3', lufs: -14.8 },
  'santa-third-party': { title: 'Third Party', artist: 'Raven Vector', source: '06 - Santa VS the... IDF？ ost - Third Party.mp3', lufs: -16.7 },
  'santa-space-laser': { title: 'IDF Space Laser Bossfight', artist: 'Raven Vector', source: '07 - Santa VS the IDF official ost - IDF Space Laser Bossfight.mp3', lufs: -12.7 },
  'santa-great-ally': { title: 'The Great Ally', artist: 'Raven Vector', source: '08 - Santa VS the IDF ost - The Great Ally.mp3', lufs: -15.3 },
  'santa-idf-instrumental': {
    title: 'IDF Theme (Instrumental)',
    artist: 'Raven Vector',
    source: '09 - Santa VS the IDF official ost - IDF Theme (INSTRUMENTAL VERSION).mp3',
    lufs: -16.0,
  },
  // Almost silent on purpose (that is the joke), so it is not evened out with the rest.
  'santa-deaf': { title: 'The IDF made santa deaf', artist: 'Raven Vector', source: '10 - Santa VS the IDF ost - The IDF made santa deaf.mp3', lufs: -16 },
  'santa-emp': { title: 'EMP', artist: 'Raven Vector', source: '11 - Santa VS the IDF - EMP.mp3', lufs: -18.4 },
} as const satisfies Record<string, MusicTrack>;

export type MusicId = keyof typeof MUSIC;

/** What plays where in the main game, every track somewhere. A list takes turns (cueTrack). */
export const MUSIC_CUES = {
  /** One for each visit. */
  menu: ['fire-in-a-vacuum', 'santa-menu'],
  /** Day about. */
  hub: ['project-77', 'santa-third-party'],
  /** On a job while nobody is fighting you, and once they are: one of each for a mission. */
  calm: ['project-3', 'santa-idf-instrumental', 'project-14', 'santa-great-ally'],
  fight: ['project-74', 'santa-iron-dome', 'project-60', 'santa-idf-theme', 'santa-space-laser'],
  /** Any job with the power out, until the shooting starts. */
  blackout: 'santa-emp',
  /** A flashbang took your ears: this one is all but silent. */
  deafened: 'santa-deaf',
  /** The finale on the way in: the other you. Then the fight, and the last chapter's hold-outs. */
  finaleCalm: 'santa-atnas',
  finale: 'hate',
  /** A round each. */
  rivals: ['project-60', 'santa-claus', 'santa-iron-dome', 'santa-space-laser'],
  gameOver: 'project-1',
  ending: 'fire-in-a-vacuum',
} as const satisfies Record<string, MusicId | readonly MusicId[]>;

/** The track of a list whose turn it is. */
export const cueTrack = (list: readonly MusicId[], turn: number): MusicId => list[Math.abs(Math.floor(turn)) % list.length];

export const trackDef = (id: MusicId): MusicTrack => MUSIC[id];
