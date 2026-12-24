import { describe, expect, it } from 'vitest';
import { CREDITS } from '../src/data/credits';
import { MUSIC, MUSIC_CUES, type MusicId } from '../src/data/music';

const files = new Set(Object.keys(import.meta.glob('../public/music/*')).map((p) => p.split('/').pop()!));

describe('music', () => {
  it('every track has its file, and there are no stray files', () => {
    expect([...files].sort()).toEqual(Object.keys(MUSIC).map((id) => `${id}.mp3`).sort());
  });

  it('every track of the main game is used, and only tracks by MrGoostavo are', () => {
    const used = new Set<MusicId>(Object.values(MUSIC_CUES).flat() as MusicId[]);
    const his = (Object.keys(MUSIC) as MusicId[]).filter((id) => MUSIC[id].artist === 'MrGoostavo');
    expect([...used].sort()).toEqual(his.sort());
  });

  it('the credits name both musicians and all their tracks', () => {
    const music = CREDITS.find((s) => s.title === 'Music')!;
    expect(music.entries.map((e) => e.name)).toEqual(['Raven Vector', 'MrGoostavo']);
    const text = music.entries.map((e) => e.detail).join(' ');
    for (const t of Object.values(MUSIC)) expect(text).toContain(t.title);
  });
});
