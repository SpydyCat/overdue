// Sound effects, synthesised with WebAudio (placeholder sound to go with the placeholder art).
// Browsers only allow audio after a user gesture, so the context starts on the first input.
import { CONFIG } from '../config';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = (() => {
  try {
    return window.localStorage.getItem('overdue.muted') === '1';
  } catch {
    return false;
  }
})();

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
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; // audio only, not gameplay
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute(): boolean {
  muted = !muted;
  try {
    window.localStorage.setItem('overdue.muted', muted ? '1' : '0');
  } catch {
    // ignore
  }
  if (master) master.gain.value = muted ? 0 : CONFIG.sound.volume;
  return muted;
}

export const isMuted = () => muted;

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

export const sfx = {
  /** A shot: louder, longer and deeper for loud guns; a suppressed shot is a short cough. */
  shot(noiseTiles: number, vol = 1): void {
    const loud = Math.min(1, noiseTiles / 16);
    burst(0.06 + loud * 0.18, 900 + loud * 2600, 0.7, (0.25 + loud * 0.75) * vol);
    if (loud > 0.4) tone(0.12, 140, 50, 0.25 * loud * vol, 'triangle');
  },
  hit(vol = 1): void {
    burst(0.08, 500, 1.5, 0.6 * vol, 'bandpass');
  },
  blocked(vol = 1): void {
    tone(0.09, 1800, 900, 0.18 * vol, 'square');
  },
  empty(): void {
    tone(0.03, 2400, 2000, 0.15, 'square');
  },
  reload(): void {
    tone(0.04, 900, 700, 0.12, 'square');
    setTimeout(() => tone(0.05, 600, 500, 0.12, 'square'), 120);
  },
  door(vol = 1): void {
    burst(0.12, 300, 3, 0.35 * vol, 'bandpass');
  },
  step(vol = 1): void {
    burst(0.03, 250, 1, 0.12 * vol);
  },
  alarm(vol = 1): void {
    tone(0.18, 700, 1000, 0.15 * vol, 'sawtooth');
  },
  scream(vol = 1): void {
    tone(0.35, 900, 600, 0.12 * vol, 'sawtooth');
  },
  explosion(vol = 1): void {
    burst(0.9, 400, 0.6, 1.0 * vol);
    tone(0.6, 90, 30, 0.5 * vol, 'sine');
  },
  pickup(): void {
    tone(0.06, 700, 1100, 0.15, 'triangle');
  },
  ui(): void {
    tone(0.04, 500, 650, 0.1, 'triangle');
  },
  death(): void {
    tone(0.6, 300, 60, 0.3, 'sawtooth');
  },
  slowmo(): void {
    tone(0.5, 400, 120, 0.2, 'sine');
  },
};
