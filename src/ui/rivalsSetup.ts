// Rivals setup: the match rules (free-for-all or teams, guards in or out, how tough they are, rounds
// to win). A DOM overlay before players join on this computer, and the same rows inside the online
// lobby. Keyboard, mouse or a controller's d-pad. The last choice is remembered.
import { UI_CURSOR } from '../data/art';
import { DIFFICULTIES, type DifficultyCode } from '../data/missionTags';
import { DEFAULT_RIVALS, TO_WIN_CHOICES, type RivalsSettings } from '../logic/pvp';
import { PAD, PadReader, suspendPadBridge } from './controls';

const STORE = 'overdue.rivals';

export function loadRivalsSettings(): RivalsSettings {
  try {
    const d = JSON.parse(window.localStorage.getItem(STORE) ?? 'null') as Partial<RivalsSettings> | null;
    if (!d || typeof d !== 'object') return { ...DEFAULT_RIVALS };
    return {
      teams: d.teams === true,
      guards: d.guards === true,
      toWin: TO_WIN_CHOICES.includes(d.toWin as (typeof TO_WIN_CHOICES)[number]) ? (d.toWin as number) : DEFAULT_RIVALS.toWin,
      difficulty: typeof d.difficulty === 'string' && d.difficulty in DIFFICULTIES ? (d.difficulty as DifficultyCode) : DEFAULT_RIVALS.difficulty,
    };
  } catch {
    return { ...DEFAULT_RIVALS };
  }
}

export function saveRivalsSettings(s: RivalsSettings): void {
  try {
    window.localStorage.setItem(STORE, JSON.stringify(s));
  } catch {
    // private browsing: forget it
  }
}

interface Option {
  label: string;
  on: (s: RivalsSettings) => boolean;
  set: (s: RivalsSettings) => RivalsSettings;
}
interface Row {
  label: string;
  options: Option[];
  dim?: (s: RivalsSettings) => boolean;
}

const GUARD_LEVELS: DifficultyCode[] = ['ESY', 'MDM', 'HRD', 'VTR'];

const ROWS: Row[] = [
  {
    label: 'Mode',
    options: [
      { label: 'Free-for-all', on: (s) => !s.teams, set: (s) => ({ ...s, teams: false }) },
      { label: 'Teams', on: (s) => s.teams, set: (s) => ({ ...s, teams: true }) },
    ],
  },
  {
    label: 'Guards',
    options: [
      { label: 'Off', on: (s) => !s.guards, set: (s) => ({ ...s, guards: false }) },
      { label: 'On: they shoot everyone', on: (s) => s.guards, set: (s) => ({ ...s, guards: true }) },
    ],
  },
  {
    label: 'Guard level',
    dim: (s) => !s.guards,
    options: GUARD_LEVELS.map((d) => ({ label: DIFFICULTIES[d], on: (s: RivalsSettings) => s.difficulty === d, set: (s: RivalsSettings) => ({ ...s, difficulty: d }) })),
  },
  {
    label: 'First to',
    options: TO_WIN_CHOICES.map((n) => ({ label: `${n} rounds`, on: (s: RivalsSettings) => s.toWin === n, set: (s: RivalsSettings) => ({ ...s, toWin: n }) })),
  },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

const BUTTON = 'font:inherit;font-size:13px;padding:5px 10px;background:#2a2e36;color:#e8ecf1;border:1px solid #5a5f6b;cursor:pointer';
const PICKED = 'background:#2f5a3a;border-color:#8fe388';

/** The option rows into `into`; `change` gets the new settings. `focus` outlines a row (keyboard). */
export function renderRivalsRows(into: HTMLElement, s: RivalsSettings, change: (s: RivalsSettings) => void, focus = -1): void {
  into.innerHTML = '';
  ROWS.forEach((row, i) => {
    const line = el('div', `display:flex;gap:8px;align-items:center;margin:6px 0;padding:3px 4px;border:1px solid ${i === focus ? '#8b93a1' : 'transparent'}`);
    if (row.dim?.(s)) line.style.opacity = '0.45';
    line.append(el('span', 'width:96px;color:#8b93a1', row.label));
    for (const o of row.options) {
      const b = el('button', `${BUTTON};${o.on(s) ? PICKED : ''}`, o.label);
      b.onclick = () => change(o.set(s));
      line.append(b);
    }
    into.append(line);
  });
  const teams = el('div', 'font-size:12px;color:#8b93a1;margin-top:6px;min-height:1.3em', s.teams ? 'Teams: P1 and P3 (blue) against P2 and P4 (orange). A downed teammate can be helped up.' : 'Every player for themselves. A lethal hit kills.');
  into.append(teams);
}

/** Step the option in row `row` left or right (wraps). */
function step(s: RivalsSettings, row: number, d: number): RivalsSettings {
  const opts = ROWS[row].options;
  const at = Math.max(0, opts.findIndex((o) => o.on(s)));
  return opts[(at + d + opts.length) % opts.length].set(s);
}

/** The setup overlay for this computer. `done` gets the settings, or null if they backed out. */
export function openRivalsSetup(done: (s: RivalsSettings | null) => void): void {
  let s = loadRivalsSettings();
  let row = 0;
  const readers = [0, 1, 2, 3].map((i) => new PadReader(i));
  for (const r of readers) r.poll(); // the button that opened this does not count
  suspendPadBridge(true);

  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  const box = el('div', 'background:#1b1d22;border:1px solid #5a5f6b;padding:18px 20px;color:#d8dde6;width:620px;max-width:calc(100vw - 32px);box-sizing:border-box');
  box.append(el('div', 'font-size:18px;margin-bottom:4px;color:#fff', 'Rivals: players against each other'));
  box.append(el('div', 'font-size:12px;color:#8b93a1;margin-bottom:10px', 'Two to four players, split screen: each sees only what they can see. Each round is a new building; the last one standing takes it.'));
  const rows = el('div');
  const footer = el('div', 'display:flex;gap:10px;margin-top:14px;align-items:center');
  const go = el('button', `${BUTTON};${PICKED};font-size:14px;padding:7px 14px`, 'Next: players join');
  const back = el('button', `${BUTTON};font-size:14px;padding:7px 14px`, 'Back');
  footer.append(go, back, el('span', 'font-size:12px;color:#8b93a1', 'Arrows or d-pad  ·  Enter / A: next  ·  Esc / B: back'));
  box.append(rows, footer);
  overlay.append(box);
  document.body.append(overlay);

  const render = () => renderRivalsRows(rows, s, (n) => ((s = n), render()), row);
  let raf = 0;
  const finish = (out: RivalsSettings | null) => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', stop, true);
    overlay.remove();
    setTimeout(() => suspendPadBridge(false), 150);
    if (out) saveRivalsSettings(out);
    done(out);
  };
  go.onclick = () => finish(s);
  back.onclick = () => finish(null);
  const move = (d: number) => ((row = (row + d + ROWS.length) % ROWS.length), render());
  const turn = (d: number) => ((s = step(s, row, d)), render());
  const stop = (e: Event) => e.stopPropagation();
  function onKey(e: KeyboardEvent): void {
    e.stopPropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (e.key === 'Escape') return finish(null);
    if (e.key === 'Enter') return finish(s);
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move(-1);
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move(1);
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') turn(-1);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') turn(1);
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', stop, true);
  function frame(): void {
    raf = requestAnimationFrame(frame);
    for (const r of readers) {
      r.poll();
      if (!r.connected) continue;
      if (r.pressed(PAD.A) || r.pressed(PAD.MENU)) return finish(s);
      if (r.pressed(PAD.B)) return finish(null);
      if (r.pressed(PAD.UP)) move(-1);
      else if (r.pressed(PAD.DOWN)) move(1);
      else if (r.pressed(PAD.LEFT)) turn(-1);
      else if (r.pressed(PAD.RIGHT)) turn(1);
    }
  }
  raf = requestAnimationFrame(frame);
  render();
}
