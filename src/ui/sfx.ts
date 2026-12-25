// Sound effects with WebAudio. Recorded sounds (public/audio, see data/sounds.ts) load after the
// first user gesture; until they arrive, or if one fails to load, the old synthesised sound plays.
// Browsers only allow audio after a user gesture, so the context starts on the first input.
// Math.random here only varies how sounds play; it never touches gameplay.
import { CONFIG } from '../config';
import { SOUNDS, type SoundId } from '../data/sounds';
import { onSavesReplaced, savedLocally } from './account';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
const buffers = new Map<SoundId, AudioBuffer[]>();
const storedMute = (): boolean => {
  try {
    return window.localStorage.getItem('overdue.muted') === '1';
  } catch {
    return false;
  }
};
let muted = storedMute();
/** The music (ui/music.ts) follows the same mute. */
const muteListeners: (() => void)[] = [];
export const onMuteChange = (fn: () => void): void => void muteListeners.push(fn);
// Logging in can bring a different sound setting.
onSavesReplaced(() => {
  muted = storedMute();
  if (master) master.gain.value = muted ? 0 : CONFIG.sound.volume;
  muteListeners.forEach((fn) => fn());
});

export function unlockAudio(): void {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return; // no audio available
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : CONFIG.sound.volume;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    void loadSounds(ctx);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

/** Fetch and decode every recording in the manifest. Missing files just keep the synth sound. */
async function loadSounds(ac: AudioContext): Promise<void> {
  const base = `${import.meta.env.BASE_URL}audio/`;
  let manifest: Record<string, string[]>;
  try {
    manifest = await (await fetch(`${base}manifest.json`)).json();
  } catch {
    return;
  }
  await Promise.all(
    Object.entries(manifest).map(async ([id, files]) => {
      if (!(id in SOUNDS)) return;
      const got: AudioBuffer[] = [];
      for (const f of files) {
        try {
          const data = await (await fetch(base + encodeURIComponent(f))).arrayBuffer();
          got.push(await ac.decodeAudioData(data));
        } catch {
          // this browser cannot decode it, or the file is missing
        }
      }
      if (got.length) buffers.set(id as SoundId, got);
      if (loops.size) for (const [slot, l] of loops) if (l.id === id && !l.src) startLoop(slot, l);
    }),
  );
}

export function toggleMute(): boolean {
  muted = !muted;
  try {
    window.localStorage.setItem('overdue.muted', muted ? '1' : '0');
    savedLocally('overdue.muted');
  } catch {
    // ignore
  }
  if (master) master.gain.value = muted ? 0 : CONFIG.sound.volume;
  muteListeners.forEach((fn) => fn());
  return muted;
}

export const isMuted = () => muted;

/** Swallow every sound effect (Santa's silence towers) or let them back in. The music has its own say. */
export function hush(on: boolean): void {
  if (!ctx || !master || muted) return;
  master.gain.setTargetAtTime(on ? 0 : CONFIG.sound.volume, ctx.currentTime, 0.12);
}

/** Play one recording of a sound. False if there is none (yet), so the caller can synthesise. */
function play(id: SoundId, vol = 1, rateMul = 1): boolean {
  const list = buffers.get(id);
  if (!list || !ctx || !master) return false;
  if (vol <= 0.001) return true;
  const def = SOUNDS[id];
  const src = ctx.createBufferSource();
  src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = (def.rate ?? 1) * rateMul * (1 + (Math.random() * 2 - 1) * (def.pitch ?? 0));
  const g = ctx.createGain();
  g.gain.value = Math.min(1.5, def.volume * vol);
  src.connect(g).connect(master);
  src.start();
  return true;
}

// ---- looping sounds (rain, heartbeat), one per slot ----
interface Loop {
  id: SoundId;
  vol: number;
  src: AudioBufferSourceNode | null;
  gain: GainNode | null;
}
const loops = new Map<string, Loop>();

function startLoop(slot: string, l: Loop): void {
  const list = buffers.get(l.id);
  if (!list || !ctx || !master) return;
  const src = ctx.createBufferSource();
  src.buffer = list[0];
  src.loop = true;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(SOUNDS[l.id].volume * l.vol, ctx.currentTime + 0.6);
  src.connect(g).connect(master);
  src.start(0, Math.random() * list[0].duration);
  l.src = src;
  l.gain = g;
  loops.set(slot, l);
}

function stopLoop(l: Loop): void {
  if (!ctx || !l.src || !l.gain) return;
  const t = ctx.currentTime;
  l.gain.gain.cancelScheduledValues(t);
  l.gain.gain.setValueAtTime(l.gain.gain.value, t);
  l.gain.gain.linearRampToValueAtTime(0, t + 0.5);
  l.src.stop(t + 0.55);
}

/** Keep a sound looping in a slot (null stops it). Calling it every frame with the same id is cheap. */
export function setLoop(slot: string, id: SoundId | null, vol = 1): void {
  const cur = loops.get(slot);
  if (cur && cur.id === id) {
    if (cur.vol !== vol && cur.gain && ctx) cur.gain.gain.setTargetAtTime(SOUNDS[cur.id].volume * vol, ctx.currentTime, 0.2);
    cur.vol = vol;
    return;
  }
  if (cur) {
    stopLoop(cur);
    loops.delete(slot);
  }
  if (!id) return;
  const l: Loop = { id, vol, src: null, gain: null };
  loops.set(slot, l);
  startLoop(slot, l); // if the sound has not loaded yet, loadSounds starts it when it arrives
}

export function stopAllLoops(): void {
  for (const l of loops.values()) stopLoop(l);
  loops.clear();
}

// ---- synthesised fallbacks ----
function burst(dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'lowpass'): void {
  if (!ctx || !master || !noise || vol <= 0.001) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5, dur + 0.05);
}

function tone(dur: number, from: number, to: number, vol: number, type: OscillatorType = 'square'): void {
  if (!ctx || !master || vol <= 0.001) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Volume falling off with distance from the listener (px). */
export const atDistance = (d: number, range = 900) => Math.max(0, 1 - d / range);

const warned = new Set<SoundId>();

export const sfx = {
  /**
   * A sound event by id. Recordings come from public/audio/manifest.json; one with no recording
   * logs a warning once (so missing assets show up) and plays a soft fallback tone.
   */
  event(id: SoundId, vol = 1): void {
    if (play(id, vol)) return;
    if (!warned.has(id)) {
      warned.add(id);
      console.warn(`Sound "${id}" has no recording in public/audio/manifest.json`);
    }
    if (ctx) tone(0.12, 520, 380, 0.08 * vol, 'sine');
  },
  /** A shot. `id` comes from shotSound(stats); noise (tiles) only shapes the synthesised fallback. */
  shot(id: SoundId, noiseTiles: number, vol = 1): void {
    if (play(id, vol)) return;
    const loud = Math.min(1, noiseTiles / 16);
    burst(0.06 + loud * 0.18, 900 + loud * 2600, 0.7, (0.25 + loud * 0.75) * vol);
    if (loud > 0.4) tone(0.12, 140, 50, 0.25 * loud * vol, 'triangle');
  },
  /** A bullet into a body. */
  hit(vol = 1): void {
    if (!play('hit_flesh', vol)) burst(0.08, 500, 1.5, 0.6 * vol, 'bandpass');
  },
  /** A bullet stopped by armor, or the taser wire. */
  blocked(vol = 1): void {
    if (!play('hit_armor', vol)) tone(0.09, 1800, 900, 0.18 * vol, 'square');
  },
  /** Someone hit and still standing. */
  hurt(vol = 1): void {
    play('hurt', vol);
  },
  empty(): void {
    if (!play('empty')) tone(0.03, 2400, 2000, 0.15, 'square');
  },
  reload(vol = 1): void {
    if (play('reload', vol)) return;
    tone(0.04, 900, 700, 0.12 * vol, 'square');
    setTimeout(() => tone(0.05, 600, 500, 0.12 * vol, 'square'), 120);
  },
  door(open: boolean, vol = 1): void {
    if (!play(open ? 'door_open' : 'door_close', vol)) burst(0.12, 300, 3, 0.35 * vol, 'bandpass');
  },
  step(vol = 1): void {
    if (!play('step', vol)) burst(0.03, 250, 1, 0.12 * vol);
  },
  alarm(vol = 1): void {
    tone(0.18, 700, 1000, 0.15 * vol, 'sawtooth');
  },
  /** A civilian panicking: a higher-pitched pained cry. */
  scream(vol = 1): void {
    if (!play('hurt', vol, 1.3)) tone(0.35, 900, 600, 0.12 * vol, 'sawtooth');
  },
  explosion(vol = 1): void {
    if (play('explosion', vol)) return;
    burst(0.9, 400, 0.6, 1.0 * vol);
    tone(0.6, 90, 30, 0.5 * vol, 'sine');
  },
  flashbang(vol = 1): void {
    if (!play('flashbang', vol)) burst(0.6, 2500, 0.6, 0.8 * vol);
  },
  /** Taking the intel (documents). */
  pickup(): void {
    if (!play('paper')) tone(0.06, 700, 1100, 0.15, 'triangle');
  },
  pickupGun(): void {
    if (!play('pickup_gun')) tone(0.06, 700, 1100, 0.15, 'triangle');
  },
  /** Money changing hands. */
  cash(): void {
    if (!play('cash')) tone(0.06, 900, 1400, 0.12, 'triangle');
  },
  /** A weapon part going on. */
  latch(vol = 1): void {
    if (!play('latch', vol)) tone(0.04, 500, 650, 0.1 * vol, 'triangle');
  },
  /** Armor or gear going on. */
  gear(): void {
    if (!play('gear')) tone(0.04, 500, 650, 0.1, 'triangle');
  },
  ui(): void {
    tone(0.04, 500, 650, 0.1, 'triangle');
  },
  death(): void {
    if (!play('death')) tone(0.6, 300, 60, 0.3, 'sawtooth');
  },
  slowmo(): void {
    tone(0.5, 400, 120, 0.2, 'sine');
  },
  /** A melee swing cutting the air (synthesized: no recording yet). */
  swing(vol = 1): void {
    burst(0.12, 1800, 1.2, 0.18 * vol, 'bandpass');
  },
};
