import { describe, expect, it } from 'vitest';
import { PENDING_RECORDINGS, SOUNDS, shotSound, type SoundId } from '../src/data/sounds';
import { computeStats, starterBuild } from '../src/logic/weapons';

import manifestJson from '../public/audio/manifest.json';

const manifest = manifestJson as Record<string, string[]>;
// Every file in public/audio, by name (Vite resolves the glob at build time; nothing is loaded).
const files = new Set(Object.keys(import.meta.glob('../public/audio/*')).map((p) => p.split('/').pop()!));

describe('sound files', () => {
  it('every sound has at least one recording (except those listed as pending), and every file exists', () => {
    for (const id of Object.keys(SOUNDS) as SoundId[]) {
      if (PENDING_RECORDINGS.includes(id)) {
        expect(manifest[id], `${id} has a recording now: take it off PENDING_RECORDINGS`).toBeUndefined();
        continue;
      }
      expect(manifest[id]?.length, id).toBeGreaterThan(0);
      for (const f of manifest[id]) expect(files.has(f), f).toBe(true);
    }
  });
});

describe('shotSound', () => {
  const stats = (w: 'rifle' | 'pistol', parts: Record<string, string> = {}, ammo?: string) => {
    const b = starterBuild(w === 'rifle' ? 'primary' : 'secondary');
    return computeStats({ ...b, parts: { ...b.parts, ...parts }, ...(ammo ? { ammo } : {}) });
  };
  const is = (s: ReturnType<typeof stats>, id: SoundId) => expect(shotSound(s)).toBe(id);

  it('picks the gunshot by weapon and caliber', () => {
    is(stats('rifle'), 'shot_rifle');
    is(stats('pistol'), 'shot_pistol');
    is(stats('rifle', { chambering: 'ch_762x51' }), 'shot_heavy');
    is(stats('pistol', { action: 'act_heavy', chambering: 'ch_44' }), 'shot_magnum');
    is(stats('rifle', { chambering: 'ch_12ga' }, 'buck'), 'shot_heavy');
    is(stats('rifle', { chambering: 'ch_9mm' }), 'shot_pistol'); // by the round, not the gun
  });

  it('a suppressor always gives the suppressed shot', () => {
    is(stats('rifle', { muzzle: 'mz_suph' }), 'shot_suppressed');
    is(stats('pistol', { muzzle: 'mz_sup' }), 'shot_suppressed');
  });
});
