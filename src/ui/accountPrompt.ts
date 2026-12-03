// Log in, sign up and delete account: a small DOM form over the canvas, so password managers,
// paste and typing work normally (same pattern as the seed prompt).
import { UI_CURSOR } from '../data/art';
import { CONFIG } from '../config';
import { deleteAccount, logIn, signUp } from './account';

export type AccountMode = 'login' | 'signup' | 'delete';

const BTN = 'font:13px monospace;padding:6px 10px;background:#2a2e36;color:#d8dde6;border:1px solid #5a5f6b;cursor:inherit';
const INPUT = 'width:100%;box-sizing:border-box;font:15px monospace;padding:6px 8px;background:#111;color:#fff;border:1px solid #888';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

const TITLES: Record<AccountMode, string> = { login: 'Log in', signup: 'Sign up', delete: 'Delete account' };

/** Open the form. `done(true)` after success, `done(false)` when closed without one. */
export function openAccountPrompt(mode: AccountMode, done: (ok: boolean) => void, accountName = ''): void {
  const cfg = CONFIG.accounts;
  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  const form = el('form', 'background:#1b1d22;border:1px solid #5a5f6b;padding:18px 20px;color:#d8dde6;width:340px;max-width:calc(100vw - 32px);box-sizing:border-box');
  form.append(el('div', 'font-size:18px;margin-bottom:12px;color:#fff', TITLES[mode]));

  const field = (label: string, input: HTMLInputElement) => {
    const wrap = el('label', 'display:block;margin-top:10px;font-size:12px;color:#8b93a1', label);
    input.style.cssText = `${INPUT};margin-top:4px`;
    wrap.append(input);
    form.append(wrap);
    return input;
  };

  const name = el('input');
  name.autocomplete = 'username';
  name.spellcheck = false;
  name.maxLength = cfg.nameMax;
  const password = el('input');
  password.type = 'password';
  password.maxLength = cfg.passwordMax;
  password.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  const confirm = el('input');
  confirm.type = 'password';
  confirm.autocomplete = 'new-password';

  if (mode === 'delete') {
    form.append(
      el(
        'div',
        'font-size:13px;color:#ffb3a3;line-height:1.4',
        `This permanently deletes "${accountName}" and its cloud save, and removes its saves from this device. It cannot be undone.`,
      ),
    );
    field('Password', password);
  } else {
    field(`Name (${cfg.nameMin} to ${cfg.nameMax} letters, digits, - or _)`, name);
    field(mode === 'signup' ? `Password (at least ${cfg.passwordMin} characters)` : 'Password', password);
    if (mode === 'signup') field('Password again', confirm);
  }

  const note = el(
    'div',
    'margin-top:10px;font-size:11px;color:#6b7280;line-height:1.4',
    mode === 'signup'
      ? 'Your saves on this device become the account\'s saves. Accounts unused for ' + cfg.inactiveDays + ' days are deleted.'
      : mode === 'login'
        ? 'Logging in loads the account\'s saves in place of the ones on this device.'
        : '',
  );
  const error = el('div', 'margin-top:8px;color:#ff6b6b;min-height:1em;font-size:12px');
  const actions = el('div', 'display:flex;justify-content:flex-end;gap:8px;margin-top:12px');
  const cancel = el('button', BTN, 'Cancel (Esc)');
  cancel.type = 'button';
  const submit = el(
    'button',
    mode === 'delete' ? `${BTN};background:#5a2f2f;border-color:#ff6b6b;color:#fff` : `${BTN};background:#2f5a34;border-color:#6fdc6f;color:#fff`,
    TITLES[mode],
  );
  submit.type = 'submit';
  actions.append(cancel, submit);
  form.append(note, error, actions);
  overlay.append(form);
  document.body.append(overlay);

  let busy = false;
  const close = (ok: boolean) => {
    overlay.remove();
    done(ok);
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) return;
    if (mode === 'signup' && password.value !== confirm.value) {
      error.textContent = 'The passwords do not match.';
      return;
    }
    busy = true;
    submit.disabled = true;
    error.textContent = '';
    const work = mode === 'signup' ? signUp(name.value, password.value) : mode === 'login' ? logIn(name.value, password.value) : deleteAccount(password.value);
    work.then(
      () => close(true),
      (err: Error) => {
        busy = false;
        submit.disabled = false;
        error.textContent = err.message;
      },
    );
  });

  // Keep keys away from Phaser, which listens on window.
  overlay.addEventListener('keyup', (e) => e.stopPropagation());
  overlay.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape' && !busy) close(false);
  });
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay && !busy) close(false);
  });
  cancel.addEventListener('click', () => !busy && close(false));

  (mode === 'delete' ? password : name).focus();
}
