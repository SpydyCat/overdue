import { describe, expect, it } from 'vitest';
import { CREDITS } from '../src/data/credits';
import { MUSIC, MUSIC_CUES, cueTrack, type MusicId } from '../src/data/music';

const files = new Set(Object.keys(import.meta.glob('../public/music/*')).map((p) => p.split('/').pop()!));

describe('music', () => {
  it('every track has its file, and there are no stray files', () => {
    expect([...files].sort()).toEqual(Object.keys(MUSIC).map((id) => `${id}.mp3`).sort());
  });

  it('every track, by both artists, plays somewhere in the main game', () => {
    const used = new Set<MusicId>(Object.values(MUSIC_CUES).flat() as MusicId[]);
    expect([...used].sort()).toEqual(Object.keys(MUSIC).sort());
  });

  it('a list takes turns and never runs out', () => {
    const { fight } = MUSIC_CUES;
    expect(Array.from({ length: fight.length }, (_, i) => cueTrack(fight, i))).toEqual([...fight]);
    expect(cueTrack(fight, fight.length * 7 + 1)).toBe(fight[1]);
    expect(MUSIC[cueTrack(fight, 2 ** 31 - 1)]).toBeTruthy();
  });

  it('the credits name both musicians and all their tracks', () => {
    const music = CREDITS.find((s) => s.title === 'Music')!;
    expect(music.entries.map((e) => e.name)).toEqual(['Raven Vector', 'MrGoostavo']);
    const text = music.entries.map((e) => e.detail).join(' ');
    for (const t of Object.values(MUSIC)) expect(text).toContain(t.title);
  });
});
