// Import the sound effects from Assets/ (the raw downloaded packs) into public/audio/.
//   node scripts/import-audio.mjs [assetsDir]
// Archives are unpacked with the system `tar` (bsdtar reads zip and 7z). WAV files are
// mixed to mono, downsampled to 48 kHz or less, trimmed, optionally split into single hits and
// normalised, then written as 16-bit WAV. OGG and MP3 files are copied as they are.
// It writes public/audio/manifest.json: sound id -> list of files. Volumes and pitch live
// in src/data/sounds.ts; this file only decides which recordings make up each sound.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const assets = path.resolve(process.argv[2] ?? path.join(root, 'Assets'));
const out = path.join(root, 'public', 'audio');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'overdue-audio-'));

const unpack = (archive) => {
  const dir = path.join(tmp, path.basename(archive).replace(/\.\w+$/, ''));
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar', ['-xf', path.join(assets, archive), '-C', dir]);
  }
  return dir;
};
const src = (archive, file) => (archive ? path.join(unpack(archive), file) : path.join(assets, file));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---- WAV in and out ----
function readWav(f) {
  const b = fs.readFileSync(f);
  let o = 12, fmt, data;
  while (o < b.length - 8) {
    const id = b.toString('ascii', o, o + 4), len = b.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = { tag: b.readUInt16LE(o + 8), ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) };
    if (id === 'data') { data = b.subarray(o + 8, Math.min(b.length, o + 8 + len)); break; }
    o += 8 + len + (len & 1);
  }
  const bps = fmt.bits / 8, n = Math.floor(data.length / bps / fmt.ch);
  const read = (p) => fmt.tag === 3 ? data.readFloatLE(p) : fmt.bits === 16 ? data.readInt16LE(p) / 32768 : fmt.bits === 24 ? data.readIntLE(p, 3) / 8388608 : data.readInt32LE(p) / 2147483648;
  let x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < fmt.ch; c++) s += read((i * fmt.ch + c) * bps);
    x[i] = s / fmt.ch;
  }
  let sr = fmt.sr;
  while (sr > 48000) { // halve the rate: average pairs (a gentle low-pass) and drop every other sample
    const y = new Float32Array(Math.floor(x.length / 2));
    for (let i = 0; i < y.length; i++) y[i] = (x[2 * i] + x[2 * i + 1]) / 2;
    x = y; sr /= 2;
  }
  return { sr, x };
}
function writeWav(f, x, sr) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(f, b);
}
const halfRate = (w) => { // for long ambience where the top octave does not matter
  const y = new Float32Array(Math.floor(w.x.length / 2));
  for (let i = 0; i < y.length; i++) y[i] = (w.x[2 * i] + w.x[2 * i + 1]) / 2;
  return { sr: w.sr / 2, x: y };
};

/** RMS loudness in 10 ms windows. */
function envelope(x, sr) {
  const k = Math.round(sr * 0.01), e = [];
  for (let i = 0; i < x.length; i += k) {
    let s = 0; const end = Math.min(x.length, i + k);
    for (let j = i; j < end; j++) s += x[j] * x[j];
    e.push(Math.sqrt(s / (end - i)));
  }
  return { e, k };
}

/** Split a recording of several hits at each new onset after a quiet gap. */
function split(w, { gap = 0.12, rise = 0.3, quiet = 0.06 } = {}) {
  const { e, k } = envelope(w.x, w.sr), pk = Math.max(...e);
  // Armed once it has been quiet for `gap`; the next window loud enough is a new hit, which
  // starts where the quiet ended (so a slow swell is kept whole).
  const starts = [];
  let quietFor = Infinity, armed = true, lastQuiet = 0;
  for (let i = 0; i < e.length; i++) {
    if (e[i] < quiet * pk) {
      quietFor++;
      lastQuiet = i;
      if (quietFor * 0.01 >= gap) armed = true;
    } else quietFor = 0;
    if (armed && e[i] >= rise * pk) {
      starts.push(lastQuiet);
      armed = false;
    }
  }
  return starts.map((s, n) => w.x.subarray(s * k, n + 1 < starts.length ? starts[n + 1] * k : w.x.length));
}

/** Trim silence at both ends, cap the length with a fade, normalise the peak. */
function tidy(x, sr, { max = 1.5, floor = 0.01, peak = 0.89 } = {}) {
  let pk = 0;
  for (const v of x) pk = Math.max(pk, Math.abs(v));
  if (pk === 0) return x;
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < floor * pk) a++;
  while (b > a && Math.abs(x[b]) < floor * pk) b--;
  a = Math.max(0, a - Math.round(sr * 0.003));
  b = Math.min(x.length - 1, b, a + Math.round(sr * max));
  const y = Float32Array.from(x.subarray(a, b + 1), (v) => (v / pk) * peak);
  const fade = Math.min(y.length, Math.round(sr * 0.06));
  for (let i = 0; i < fade; i++) y[y.length - 1 - i] *= i / fade;
  return y;
}

// ---- what goes where ----
// Each entry: [archive or null, file, options]. Options: split (several hits in one file),
// max (seconds), loop (keep whole, no trim or normalise), half (halve the sample rate).
const I = 'impacts.zip', K = 'kenney_rpg-audio.zip', M = 'MoreSounds.zip', B = '25-CC0-bang-sfx.zip';
const SOUNDS = {
  shot_rifle: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [I, `Impacts/Gunshot ${n}.wav`, { max: 1.1 }]),
  shot_heavy: [[null, 'Unkown.wav', { split: true, max: 1.3 }]],
  shot_pistol: [...range(1, 4).map((n) => [I, `Impacts/Pistol ${n}.wav`, { max: 0.9 }]), [null, '22 Pistol.wav', { split: true, max: 0.8 }]],
  shot_magnum: [[null, 'Black Powder.wav', { split: true, max: 1.2 }]],
  shot_light: [[null, '22 Magnum.wav', { split: true, max: 0.7 }]],
  shot_suppressed: range(1, 10).map((n) => ['silencers_-_wav.zip', `Silencers - ${n}.wav`, { max: 0.7 }]),
  hit_flesh: [1, 2, 3, 4, 5, 6].map((n) => [I, `Impacts/Impact ${n}.wav`, { max: 0.6 }]),
  hit_armor: range(1, 3).map((n) => [I, `Impacts/Impact Gun ${n}.wav`, { max: 0.6 }]),
  explosion: range(1, 5).map((n) => [B, `cannon_0${n}.ogg`]),
  flashbang: [[I, 'Impacts/Flash Recive.wav', { max: 2.2 }]],
  reload: [[null, 'reload.wav'], ['gun_reload_-_starninjas.zip', 'gun_reload.1.ogg'], ['gun_reload_-_starninjas.zip', 'gun_reload.2.ogg']],
  empty: [[K, 'Audio/metalClick.ogg']],
  door_open: range(1, 2).map((n) => [K, `Audio/doorOpen_${n}.ogg`]),
  door_close: range(1, 4).map((n) => [K, `Audio/doorClose_${n}.ogg`]),
  step: ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'].map((n) => ['Fantozzi-footsteps.7z', `Fantozzi-footsteps/ogg/Fantozzi-Stone${n}.ogg`]),
  hurt: range(1, 6).map((n) => [null, `hurt_0${n}.mp3`]),
  death: [[null, 'death pain grunts.wav', { split: true, max: 1.6, gap: 0.25, half: true }]],
  heartbeat_slow: [[null, 'heartbeat_slow_0.wav', { loop: true }]],
  heartbeat_fast: [[null, 'heartbeat_fast_0.wav', { loop: true }]],
  rain: [['Rain OGG.zip', '1.ogg']],
  rain_window: [[null, 'rain_on_window_loop.wav', { loop: true, half: true }]],
  cash: range(1, 5).map((n) => [M, `Money/Money_0${n}.wav`, { max: 1.2, half: true }]),
  paper: range(1, 4).map((n) => [M, `Paper & Stationery/${paperFile(n)}`, { max: 1, half: true }]),
  latch: [[K, 'Audio/metalLatch.ogg']],
  gear: range(1, 4).map((n) => [K, `Audio/cloth${n}.ogg`]),
  pickup_gun: [[K, 'Audio/beltHandle1.ogg'], [K, 'Audio/beltHandle2.ogg']],
};
function paperFile(n) {
  const dir = path.join(unpack(M), 'Paper & Stationery');
  return fs.readdirSync(dir).filter((f) => /\.wav$/i.test(f)).sort()[n - 1];
}

// ---- run ----
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const manifest = {};
let bytes = 0;
for (const [id, list] of Object.entries(SOUNDS)) {
  const files = [];
  for (const [archive, file, opt = {}] of list) {
    const from = src(archive, file);
    if (!fs.existsSync(from)) throw new Error(`missing ${archive ?? ''} ${file}`);
    const ext = path.extname(from).toLowerCase();
    if (ext !== '.wav') {
      const name = `${id}_${files.length + 1}${ext}`;
      fs.copyFileSync(from, path.join(out, name));
      files.push(name);
      continue;
    }
    let w = readWav(from);
    if (opt.half) w = halfRate(w);
    const parts = opt.split ? split(w, opt) : [w.x];
    for (const p of parts) {
      const x = opt.loop ? p : tidy(p, w.sr, opt);
      if (x.length < w.sr * 0.05) continue; // a click, not a sound
      const name = `${id}_${files.length + 1}.wav`;
      writeWav(path.join(out, name), x, w.sr);
      files.push(name);
    }
  }
  for (const f of files) bytes += fs.statSync(path.join(out, f)).size;
  manifest[id] = files;
  console.log(`${id.padEnd(16)} ${files.length}`);
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${(bytes / 1048576).toFixed(1)} MB in ${out}`);
