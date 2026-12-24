// The credits: a DOM overlay like the controls screen. Any key, a click outside or Close ends it.
import { UI_CURSOR } from '../data/art';
import { CREDITS } from '../data/credits';

function el(tag: keyof HTMLElementTagNameMap, css = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

export function openCreditsScreen(close: () => void): void {
  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  overlay.id = 'credits';
  const box = el(
    'div',
    'background:#1b1d22;border:1px solid #5a5f6b;padding:20px 28px;color:#d8dde6;width:600px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);box-sizing:border-box;display:flex;flex-direction:column;text-align:center;outline:none',
  );
  box.tabIndex = 0;
  box.append(el('div', 'font:26px "Kenney Future",monospace;color:#fff;margin-bottom:6px', 'CREDITS'));
  const list = el('div', 'overflow-y:auto;flex:1;min-height:0;padding:0 8px');
  for (const s of CREDITS) {
    list.append(el('div', 'font-size:12px;color:#8b93a1;margin:18px 0 6px;text-transform:uppercase;letter-spacing:2px', s.title));
    for (const e of s.entries) {
      list.append(el('div', `font-size:${e.detail ? 19 : 14}px;color:#fff;margin-top:8px`, e.name));
      if (e.detail) list.append(el('div', 'font-size:12px;color:#8b93a1;line-height:1.5;margin-top:2px', e.detail));
    }
  }
  const button = el('button', 'font:14px monospace;padding:7px 22px;background:#2a2e36;color:#d8dde6;border:1px solid #5a5f6b;cursor:inherit;margin:16px auto 0', 'Close');
  box.append(list, button);
  overlay.append(box);

  const done = () => {
    window.removeEventListener('keydown', onKey, true);
    overlay.remove();
    close();
  };
  const onKey = (e: KeyboardEvent) => {
    // The arrows and Page keys scroll the list; anything else that means "done" closes it.
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(e.key)) {
      list.scrollBy({ top: (e.key.endsWith('Down') ? 1 : -1) * (e.key.startsWith('Page') ? 300 : 60) });
      e.preventDefault();
    } else if (['Escape', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      done();
    }
    e.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  button.addEventListener('click', done);
  overlay.addEventListener('pointerdown', (e) => e.target === overlay && done());
  document.body.append(overlay);
  box.focus();
}
