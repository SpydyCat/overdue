// The credits shown in the game (ui/creditsScreen.ts, from the menu). CREDITS.md has the full list
// of sound files and their licenses.
import { MUSIC, type MusicTrack } from './music';

export interface CreditSection {
  title: string;
  /** Big names first, then the smaller lines under them. */
  entries: { name: string; detail?: string }[];
}

/** The titles by one artist, for the line under their name. */
const titlesBy = (artist: MusicTrack['artist']): string =>
  Object.values(MUSIC)
    .filter((t) => t.artist === artist)
    .map((t) => t.title)
    .join('  ·  ');

export const CREDITS: CreditSection[] = [
  {
    title: 'Music',
    entries: [
      { name: 'Raven Vector', detail: titlesBy('Raven Vector') },
      { name: 'MrGoostavo', detail: titlesBy('MrGoostavo') },
    ],
  },
  {
    title: 'Sound effects and interface',
    entries: [
      { name: 'Kenney', detail: 'RPG Audio, UI Pack: Space Expansion, Kenney Future font (kenney.nl)' },
      { name: 'starninjas, Fantozzi, and the makers of the packs in CREDITS.md' },
    ],
  },
  {
    title: 'Special contributors: Santa Vs the IDF',
    entries: [
      { name: 'Raven Vector  ·  MrGoostavo', detail: 'Music' },
      { name: 'SpydyCat  ·  Raven Vector', detail: 'Creative decisions, with Claude Sonnet 5.5 and Grok 4.7 (Fast)' },
      { name: 'Claude Opus 5.5', detail: 'Coding' },
      { name: '@guardsoc  ·  @ricko1747  ·  @Século19  ·  @milkman7459  ·  @FENNEXFIELD  ·  @Warhawk198', detail: 'Minor contributions' },
    ],
  },
  { title: 'Built with', entries: [{ name: 'Phaser 3, three.js, TypeScript, Vite' }] },
];
