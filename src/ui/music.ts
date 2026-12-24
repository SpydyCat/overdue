// The soundtrack (data/music.ts). Tracks stream from public/music through plain audio elements, so
// none of them is held in memory decoded. One plays at a time and they fade into each other; a
// scene only says which one it wants. Kept apart from the sound effects (ui/sfx.ts), whose loops
// stop with the scene: the music carries on through a scene change if the next one wants the same.
import { CONFIG } from '../config';
import { MUSIC, trackDef, type MusicId } from '../data/music';
import { onSavesReplaced } from './account';
import { isMuted, onMuteChange } from './sfx';

const OFF_KEY = 'overdue.music.off';

interface Deck {
  el: HTMLAudioElement;
  /** Where the fade is (0 to 1), and which way it goes. */
  level: number;
  target: number;
  fade: number;
  usedAt: number;
}

const decks = new Map<MusicId, Deck>();
let wanted: MusicId | null = null;
let wantedVol = 1;
let timer: number | null = null;
let clock = 0;

const readOff = (): boolean => {
  try {
    return window.localStorage.getItem(OFF_KEY) === '1';
  } catch {
    return false;
  }
};
let off = readOff();

/** How loud a track is played so that they all sound equally loud (before the fade). */
export function trackGain(id: MusicId): number {
  return Math.min(1, CONFIG.music.volume * 10 ** ((CONFIG.music.targetLufs - trackDef(id).lufs) / 20));
}

const silent = () => off || isMuted() || document.hidden;

function apply(id: MusicId, d: Deck): void {
  d.el.volume = Math.max(0, Math.min(1, trackGain(id) * d.level * (id === wanted ? wantedVol : 1)));
}

/** Start or stop every deck to match what is wanted. Safe to call as often as you like. */
function sync(): void {
  for (const [id, d] of decks) {
    apply(id, d);
    const on = !silent() && (d.level > 0 || d.target > 0);
    // play() is refused until the first key or click; unlockMusic tries again then.
    if (on && d.el.paused && !d.el.ended) void d.el.play().catch(() => undefined);
    else if (!on && !d.el.paused) d.el.pause();
  }
}

function step(): void {
  const dt = CONFIG.music.stepMs / 1000;
  let moving = false;
  for (const [id, d] of decks) {
    if (d.level === d.target) continue;
    const by = d.fade > 0 ? dt / d.fade : 1;
    d.level = d.target > d.level ? Math.min(d.target, d.level + by) : Math.max(d.target, d.level - by);
    apply(id, d);
    if (d.level === 0) d.el.pause();
    if (d.level !== d.target) moving = true;
  }
  if (!moving && timer !== null) {
    window.clearInterval(timer);
    timer = null;
    forgetOld();
  }
}

/** Keep the last few tracks loaded (calm and fight swap often) and let the others go. */
function forgetOld(): void {
  const idle = [...decks].filter(([id, d]) => id !== wanted && d.level === 0).sort((a, b) => b[1].usedAt - a[1].usedAt);
  for (const [id, d] of idle.slice(CONFIG.music.keepLoaded)) {
    d.el.removeAttribute('src');
    d.el.load();
    decks.delete(id);
  }
}

/**
 * Play a track (null fades to silence). Asking for the one already playing only sets its volume,
 * so a scene can call this every frame. `restart` starts it from the beginning.
 */
export function playMusic(id: MusicId | null, opts: { vol?: number; fade?: number; restart?: boolean } = {}): void {
  const vol = opts.vol ?? 1;
  if (id === wanted && !opts.restart) {
    if (vol !== wantedVol) {
      wantedVol = vol;
      sync();
    }
    return;
  }
  const fade = opts.fade ?? CONFIG.music.fade;
  wanted = id;
  wantedVol = vol;
  for (const [other, d] of decks) {
    if (other === id) continue;
    d.target = 0;
    d.fade = fade;
  }
  if (id) {
    let d = decks.get(id);
    if (!d) {
      const el = new Audio(`${import.meta.env.BASE_URL}music/${id}.mp3`);
      el.loop = !trackDef(id).once;
      el.preload = 'auto';
      d = { el, level: 0, target: 1, fade, usedAt: 0 };
      decks.set(id, d);
    }
    if (opts.restart || trackDef(id).once) d.el.currentTime = 0;
    d.usedAt = ++clock;
    d.target = 1;
    d.fade = trackDef(id).once ? 0 : fade;
  }
  if (timer === null) timer = window.setInterval(step, CONFIG.music.stepMs);
  sync();
}

/** The track asked for last, and whether it can be heard (for the debug overlay and tests). */
export const musicNow = (): { id: MusicId | null; title: string; playing: boolean } => ({
  id: wanted,
  title: wanted ? `${MUSIC[wanted].title}, ${MUSIC[wanted].artist}` : 'none',
  playing: !!wanted && !!decks.get(wanted) && !decks.get(wanted)!.el.paused,
});

/** Turn only the music off or on; K still mutes everything. Returns true when it is now off. */
export function toggleMusicOff(): boolean {
  off = !off;
  try {
    window.localStorage.setItem(OFF_KEY, off ? '1' : '0');
  } catch {
    // ignore
  }
  sync();
  return off;
}
export const isMusicOff = () => off;

/** Browsers refuse to start music before the first key or click: main.ts calls this on each one. */
export function unlockMusic(): void {
  if (wanted && !silent() && decks.get(wanted)?.el.paused) sync();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', sync);
  onMuteChange(sync);
  onSavesReplaced(sync);
}
