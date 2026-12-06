// Controls: rebind every mission action for keyboard/mouse and for a controller. A DOM overlay
// like the seed prompt. Pick a cell (click, or arrows/d-pad and Enter/A), then press the new key,
// mouse button or pad button. Anything already on that input is unbound and named, so nothing
// is ever silently doubled up.
import { UI_CURSOR } from '../data/art';
import { ACTIONS, defaultBindings, rebind, type ActionId, type Bindings } from '../logic/bindings';
import { kbName, loadBindings, padName, saveBindings } from './bindingsStore';
import { PadReader, suspendPadBridge } from './controls';

/** Keys with a fixed job everywhere (debug, prompts, the range bench); they cannot be bound. */
const RESERVED: Record<number, string> = { 112: 'F1 is the debug overlay', 13: 'Enter is used by menus', 9: 'Tab is used by the range bench', 8: 'Backspace restarts a map' };
const CAPTURE_SECONDS = 5;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

const BTN = 'font:13px monospace;padding:5px 9px;background:#2a2e36;color:#d8dde6;border:1px solid #5a5f6b;cursor:inherit;outline:none';
const CELL = 'font:13px monospace;width:128px;padding:4px 6px;background:#111;color:#fff;border:1px solid #5a5f6b;cursor:inherit;outline:none;text-align:center';
const label = (id: ActionId) => ACTIONS.find((a) => a.id === id)!.label;

export function openControlsScreen(close: () => void): void {
  // Work on a copy; saved as you go, so closing the page keeps what you set.
  const binds: Bindings = JSON.parse(JSON.stringify(loadBindings()));

  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  const box = el('div', 'background:#1b1d22;border:1px solid #5a5f6b;padding:16px 20px;color:#d8dde6;width:560px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);box-sizing:border-box;display:flex;flex-direction:column');
  box.append(el('div', 'font-size:18px;margin-bottom:4px;color:#fff', 'Controls'));
  box.append(el('div', 'font-size:11px;color:#8b93a1;margin-bottom:10px', 'Pick a box, then press the new key, mouse button or pad button. Esc cancels, Delete clears. Sticks: left moves, right aims.'));

  const list = el('div', 'overflow-y:auto;flex:1;min-height:0;padding-right:4px');
  const head = el('div', 'display:flex;gap:8px;font-size:11px;color:#8b93a1;margin-bottom:4px;position:sticky;top:0;background:#1b1d22');
  head.append(el('div', 'flex:1', 'Action'), el('div', 'width:128px;text-align:center', 'Keyboard / mouse'), el('div', 'width:128px;text-align:center', 'Controller'));
  list.append(head);

  // grid[row][col]: col 0 keyboard, col 1 pad (null when the action has no pad binding).
  const grid: (HTMLButtonElement | null)[][] = [];
  for (const a of ACTIONS) {
    const row = el('div', 'display:flex;gap:8px;align-items:center;margin-top:3px');
    row.append(el('div', 'flex:1;font-size:12px', a.label));
    const kb = el('button', CELL);
    kb.addEventListener('click', () => startCapture(a.id, 'kb', kb));
    row.append(kb);
    let pad: HTMLButtonElement | null = null;
    if (a.pad) {
      pad = el('button', CELL);
      pad.addEventListener('click', () => startCapture(a.id, 'pad', pad!));
    } else row.append(el('div', 'width:128px;text-align:center;font-size:11px;color:#5f6672', 'left stick'));
    if (pad) row.append(pad);
    grid.push([kb, pad]);
    list.append(row);
  }
  box.append(list);

  const message = el('div', 'margin-top:10px;min-height:1.3em;font-size:12px;color:#ffd34d');
  const buttons = el('div', 'display:flex;gap:8px;justify-content:flex-end;margin-top:8px');
  const resetKb = el('button', BTN, 'Reset keyboard');
  const resetPad = el('button', BTN, 'Reset controller');
  const done = el('button', `${BTN};background:#2f6b3a;border-color:#4caf50`, 'Done (Esc)');
  buttons.append(resetKb, resetPad, done);
  box.append(message, buttons);
  overlay.append(box);
  document.body.append(overlay);
  grid.push([resetKb, resetPad, done] as HTMLButtonElement[]);

  function render(): void {
    ACTIONS.forEach((a, i) => {
      const [kb, pad] = grid[i];
      kb!.textContent = kbName(binds.kb[a.id]);
      if (pad) pad.textContent = padName(binds.pad[a.id]);
    });
  }
  const say = (t: string, color = '#ffd34d') => {
    message.textContent = t;
    message.style.color = color;
  };
  function store(): void {
    saveBindings(JSON.parse(JSON.stringify(binds)));
    render();
  }
  resetKb.addEventListener('click', () => {
    binds.kb = defaultBindings().kb;
    store();
    say('Keyboard and mouse back to the defaults.');
  });
  resetPad.addEventListener('click', () => {
    binds.pad = defaultBindings().pad;
    store();
    say('Controller back to the defaults.');
  });

  // ---- focus with arrows (the pad's d-pad arrives as arrow keys from the menu bridge)
  let focus = { r: 0, c: 0 };
  const cellAt = (r: number, c: number) => grid[r]?.[c] ?? null;
  function setFocus(r: number, c: number): void {
    r = Math.max(0, Math.min(grid.length - 1, r));
    c = Math.max(0, Math.min(grid[r].length - 1, c));
    // Skip the gaps (actions with no pad box) by falling back to the keyboard column.
    while (!cellAt(r, c) && c > 0) c--;
    focus = { r, c };
    for (const row of grid) for (const b of row) if (b) b.style.borderColor = '#5a5f6b';
    const b = cellAt(r, c)!;
    b.style.borderColor = '#ffd34d';
    b.focus();
    b.scrollIntoView({ block: 'nearest' });
  }

  // ---- capturing a new binding
  let capture: { action: ActionId; device: 'kb' | 'pad'; cell: HTMLButtonElement; raf: number; until: number } | null = null;
  const reader = new PadReader();

  function startCapture(action: ActionId, device: 'kb' | 'pad', cell: HTMLButtonElement): void {
    if (capture) return;
    cell.textContent = device === 'kb' ? 'press a key…' : 'press a button…';
    cell.style.background = '#3a3320';
    say(device === 'kb' ? `${label(action)}: press a key or mouse button (Esc cancels, Delete clears)` : `${label(action)}: press a button on the controller (waits ${CAPTURE_SECONDS} s)`, '#d8dde6');
    suspendPadBridge(true);
    reader.poll(); // whatever is held now (the A that opened this) does not count
    capture = { action, device, cell, raf: 0, until: performance.now() + CAPTURE_SECONDS * 1000 };
    if (device === 'pad') capture.raf = requestAnimationFrame(padLoop);
    else capture.raf = requestAnimationFrame(kbTimeout);
  }
  function endCapture(): void {
    if (!capture) return;
    cancelAnimationFrame(capture.raf);
    capture.cell.style.background = '#111';
    capture = null;
    // Let go of the bridge a moment later, so the button just pressed does not also act.
    setTimeout(() => suspendPadBridge(false), 150);
    render();
  }
  function bind(input: string | number | null): void {
    if (!capture) return;
    const { action, device } = capture;
    const lost = rebind(binds, device, action, input);
    const name = device === 'kb' ? kbName(input as string | null) : padName(input as number | null);
    endCapture();
    store();
    if (input === null) say(`${label(action)} is now unbound.`);
    else if (lost.length) say(`${label(action)}: ${name}. ${lost.map(label).join(', ')} lost ${name} and is now unbound.`, '#ffa23d');
    else say(`${label(action)}: ${name}.`, '#8fe388');
  }
  function padLoop(now: number): void {
    if (!capture) return;
    reader.poll();
    for (let b = 0; b <= 16; b++) {
      if (reader.pressed(b as never)) return bind(b);
    }
    if (now > capture.until) {
      endCapture();
      return say('No button pressed: nothing changed.', '#8b93a1');
    }
    capture.raf = requestAnimationFrame(padLoop);
  }
  function kbTimeout(now: number): void {
    if (!capture) return;
    if (now > capture.until) {
      endCapture();
      return say('Nothing pressed: nothing changed.', '#8b93a1');
    }
    capture.raf = requestAnimationFrame(kbTimeout);
  }

  // ---- keys and mouse while the screen is open (kept away from the game, which listens on window)
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault(); // buttons would otherwise also click themselves on Enter/Space
    if (e.type === 'keyup') return;
    if (capture?.device === 'kb') {
      if (e.keyCode === 27) {
        endCapture();
        return say('Cancelled.', '#8b93a1');
      }
      if (e.keyCode === 46) return bind(null);
      if (RESERVED[e.keyCode]) return say(`${RESERVED[e.keyCode]}; pick another key.`, '#ff6b6b');
      return bind(`key:${e.keyCode}`);
    }
    if (capture) {
      if (e.keyCode === 27) {
        endCapture();
        say('Cancelled.', '#8b93a1');
      }
      return;
    }
    if (e.keyCode === 27) return finish();
    if (e.keyCode === 38) setFocus(focus.r - 1, focus.c);
    else if (e.keyCode === 40) setFocus(focus.r + 1, focus.c);
    else if (e.keyCode === 37) setFocus(focus.r, focus.c - 1);
    else if (e.keyCode === 39) setFocus(focus.r, focus.c + 1);
    else if (e.keyCode === 13 || e.keyCode === 32) cellAt(focus.r, focus.c)?.click();
  };
  const onMouse = (e: MouseEvent) => {
    if (capture?.device !== 'kb') return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true; // the click that follows this press is not a new pick
    bind(`mouse:${e.button}`);
  };
  let swallowClick = false;
  const noMenu = (e: Event) => e.preventDefault();
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
  // The click that picked a box would otherwise trigger the button again.
  const onClick = (e: MouseEvent) => {
    if (capture?.device !== 'kb' && !swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', onClick, true);
  window.addEventListener('auxclick', onClick, true);
  overlay.addEventListener('contextmenu', noMenu);

  function finish(): void {
    endCapture();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    window.removeEventListener('mousedown', onMouse, true);
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('auxclick', onClick, true);
    overlay.remove();
    suspendPadBridge(false);
    close();
  }
  done.addEventListener('click', finish);
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay && !capture) finish();
  });

  render();
  setFocus(0, 0);
}
