// Copies the soundtrack from Music/ to public/music under plain names (src/data/music.ts says
// which file is which). Tracks above 160 kbit/s are made smaller; the rest are copied as they are.
// Needs ffmpeg and ffprobe. Run: node --experimental-strip-types scripts/import-music.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MUSIC } from '../src/data/music.ts';

const FROM = 'Music';
const TO = join('public', 'music');
if (!existsSync(FROM)) throw new Error('No Music folder here: run this from the project folder.');
mkdirSync(TO, { recursive: true });
for (const f of readdirSync(TO)) if (f.endsWith('.mp3') && !(f.slice(0, -4) in MUSIC)) rmSync(join(TO, f));

let total = 0;
for (const [id, t] of Object.entries(MUSIC)) {
  const src = join(FROM, t.source);
  const out = join(TO, `${id}.mp3`);
  const rate = Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', src]).toString().trim());
  const codec = rate > 165000 ? ['-c:a', 'libmp3lame', '-b:a', '160k'] : ['-c:a', 'copy'];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-map_metadata', '-1', ...codec, '-metadata', `title=${t.title}`, '-metadata', `artist=${t.artist}`, out]);
  total += statSync(out).size;
}
console.log(`${Object.keys(MUSIC).length} tracks, ${(total / 1e6).toFixed(1)} MB`);
