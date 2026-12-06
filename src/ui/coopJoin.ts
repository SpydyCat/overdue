// Co-op join screen: each player presses something on the device they will play with. A key or a
// click joins the keyboard and mouse; A joins a controller. The first to join is player 1.
import { UI_CURSOR } from '../data/art';
import type { CoopPlayer } from '../scenes/playerSlot';
import { PAD, PadReader, suspendPadBridge } from './controls';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

const SEATS = 2;
const COLORS = ['#7fd3ff', '#ffb74d'];

/** Calls `done` with the players in order, or null if they backed out. */
export function openCoopJoin(done: (players: CoopPlayer[] | null) => void): void {
  const joined: CoopPlayer[] = [];
  const readers = [0, 1, 2, 3].map((i) => new PadReader(i));
  for (const r of readers) r.poll(); // a button held right now (the A that opened this) does not count
  suspendPadBridge(true);

  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  const box = el('div', 'background:#1b1d22;border:1px solid #5a5f6b;padding:18px 20px;color:#d8dde6;width:560px;max-width:calc(100vw - 32px);box-sizing:border-box');
  box.append(el('div', 'font-size:18px;margin-bottom:4px;color:#fff', 'Co-op: two players, one screen'));
  box.append(el('div', 'font-size:12px;color:#8b93a1;margin-bottom:14px', 'Each player presses something on the device they will play with.'));
  const seats = el('div', 'display:flex;gap:12px');
  const cards = Array.from({ length: SEATS }, (_, i) => {
    const card = el('div', `flex:1;border:2px dashed #5a5f6b;padding:14px;min-height:84px`);
    const title = el('div', `font-size:16px;color:${COLORS[i]}`, `Player ${i + 1}`);
    const body = el('div', 'font-size:12px;margin-top:8px;line-height:1.5');
    card.append(title, body);
    seats.append(card);
    return { card, body };
  });
  const footer = el('div', 'font-size:12px;margin-top:14px;min-height:1.4em');
  box.append(seats, footer);
  overlay.append(box);
  document.body.append(overlay);

  const padName = (i: number) => {
    const id = navigator.getGamepads?.()[i]?.id ?? '';
    const short = id.replace(/\s*\(.*$/, '').trim();
    return `Controller ${i + 1}${short ? ` (${short.slice(0, 28)})` : ''}`;
  };
  function render(): void {
    cards.forEach(({ card, body }, i) => {
      const p = joined[i];
      card.style.borderStyle = p ? 'solid' : 'dashed';
      card.style.borderColor = p ? COLORS[i] : '#5a5f6b';
      body.innerHTML = '';
      if (p) {
        body.append(el('div', 'color:#fff', p.keyboard ? 'Keyboard and mouse' : padName(p.pad!)));
        body.append(el('div', 'color:#8b93a1', p.keyboard ? 'Backspace to leave' : 'B to leave'));
      } else {
        body.append(el('div', '', 'Press a key or click: keyboard and mouse'));
        body.append(el('div', '', 'Press A: controller'));
      }
    });
    footer.style.color = joined.length === SEATS ? '#8fe388' : '#8b93a1';
    footer.textContent = joined.length === SEATS ? 'Ready. Enter or Start: choose a map  ·  Esc: back' : 'Esc (or B on a controller that has not joined): back';
  }

  const hasKeyboard = () => joined.some((p) => p.keyboard);
  const hasPad = (i: number) => joined.some((p) => p.pad === i);
  const join = (p: CoopPlayer) => {
    if (joined.length < SEATS) joined.push(p);
    render();
  };
  const leave = (match: (p: CoopPlayer) => boolean) => {
    const i = joined.findIndex(match);
    if (i >= 0) joined.splice(i, 1);
    render();
  };

  let raf = 0;
  function finish(players: CoopPlayer[] | null): void {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', stop, true);
    overlay.remove();
    // Let go of the bridge a moment later, so the button just pressed does not also act.
    setTimeout(() => suspendPadBridge(false), 150);
    done(players);
  }
  const start = (): void => {
    if (joined.length === SEATS) finish(joined.map((p) => ({ ...p })));
  };

  const stop = (e: Event) => e.stopPropagation();
  function onKey(e: KeyboardEvent): void {
    e.stopPropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (e.key === 'Escape') return finish(null);
    if (e.key === 'Enter' && joined.length === SEATS) return start();
    if (e.key === 'Backspace') return leave((p) => p.keyboard);
    if (!hasKeyboard()) join({ keyboard: true, pad: null });
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', stop, true);
  overlay.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (!hasKeyboard()) join({ keyboard: true, pad: null });
  });
  overlay.addEventListener('contextmenu', (e) => e.preventDefault());

  function frame(): void {
    raf = requestAnimationFrame(frame);
    readers.forEach((r, i) => {
      r.poll();
      if (!r.connected) {
        if (hasPad(i)) leave((p) => p.pad === i); // unplugged
        return;
      }
      if (r.pressed(PAD.A) && !hasPad(i)) join({ keyboard: false, pad: i });
      else if (r.pressed(PAD.MENU) && hasPad(i)) start();
      else if (r.pressed(PAD.B)) {
        if (hasPad(i)) leave((p) => p.pad === i);
        else finish(null);
      }
    });
  }
  raf = requestAnimationFrame(frame);
  render();
}
