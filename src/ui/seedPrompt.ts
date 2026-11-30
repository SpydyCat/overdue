import { UI_CURSOR } from '../data/art';
import { DIFFICULTIES, MISSION_TYPES, NO_PARAMS } from '../data/missionTags';

// A small DOM overlay for typing a seed. Lives outside the canvas so normal text editing,
// copy and paste all work.

export interface SeedPromptOptions {
  current: string;
  /** Return an error message to keep the prompt open, or null to accept. */
  submit(text: string): string | null;
  close(): void;
}

export function openSeedPrompt(opts: SeedPromptOptions): void {
  const overlay = document.createElement('div');
  overlay.style.cssText =
    'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:' + UI_CURSOR;
  const box = document.createElement('div');
  box.style.cssText = 'background:#1b1d22;border:1px solid #5a5f6b;padding:18px 20px;color:#d8dde6;min-width:420px';
  const label = document.createElement('div');
  label.textContent = 'Seed (code-DIFFICULTY-MISSION-PARAMS)';
  label.style.marginBottom = '8px';
  const input = document.createElement('input');
  input.value = opts.current;
  input.spellcheck = false;
  input.style.cssText =
    'width:100%;box-sizing:border-box;font:16px monospace;padding:6px 8px;background:#111;color:#fff;border:1px solid #888;text-transform:uppercase';
  const hint = document.createElement('div');
  hint.style.cssText = 'margin-top:8px;font-size:12px;color:#888;white-space:pre';
  hint.textContent =
    `Difficulty: ${Object.keys(DIFFICULTIES).join(' ')}   Params: ${NO_PARAMS}\n` +
    `Mission: ${Object.keys(MISSION_TYPES).join(' ')}\n` +
    'Enter to load, Esc to cancel. Missing tags default to MDM-SSNT-NLL.';
  const error = document.createElement('div');
  error.style.cssText = 'margin-top:8px;color:#ff6b6b;min-height:1em';
  box.append(label, input, error, hint);
  overlay.append(box);
  document.body.append(overlay);

  const done = () => {
    overlay.remove();
    opts.close();
  };
  // Stop keys reaching Phaser, which listens on window and would swallow WASD etc.
  const stop = (e: KeyboardEvent) => e.stopPropagation();
  input.addEventListener('keyup', stop);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') done();
    if (e.key === 'Enter') {
      const err = opts.submit(input.value);
      if (err) error.textContent = err;
      else done();
    }
  });
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) done();
  });
  input.focus();
  input.select();
}
