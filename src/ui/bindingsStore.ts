// Your control bindings, kept on this device (not in the cloud save: they belong to the keyboard
// and pad in front of you), and the names shown for keys and buttons.
import Phaser from 'phaser';
import { defaultBindings, parseBindings, type Bindings, type KbInput } from '../logic/bindings';

const STORE = 'overdue.controls';
let current: Bindings | null = null;
const listeners = new Set<() => void>();

export function loadBindings(): Bindings {
  if (current) return current;
  try {
    current = parseBindings(JSON.parse(window.localStorage.getItem(STORE) ?? 'null'));
  } catch {
    current = defaultBindings();
  }
  return current;
}

export function saveBindings(b: Bindings): void {
  current = b;
  try {
    window.localStorage.setItem(STORE, JSON.stringify(b));
  } catch {
    // Storage full or blocked: the bindings still last until the page closes.
  }
  for (const f of listeners) f();
}

export function onBindingsChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

// ---------------------------------------------------------------- names

const KEY_NAMES: Record<number, string> = {
  8: 'Backspace', 9: 'Tab', 13: 'Enter', 16: 'Shift', 17: 'Ctrl', 18: 'Alt', 20: 'Caps', 27: 'Esc', 32: 'Space',
  33: 'PgUp', 34: 'PgDn', 35: 'End', 36: 'Home', 37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down', 45: 'Insert', 46: 'Delete',
  186: ';', 187: '=', 188: ',', 189: '-', 190: '.', 191: '/', 192: '`', 219: '[', 220: '\\', 221: ']', 222: "'",
};
let reverse: Record<number, string> | null = null;

export function keyName(code: number): string {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90)) return String.fromCharCode(code);
  if (code >= 112 && code <= 123) return `F${code - 111}`;
  if (code >= 96 && code <= 105) return `Num ${code - 96}`;
  reverse ??= Object.fromEntries(Object.entries(Phaser.Input.Keyboard.KeyCodes).map(([k, v]) => [v, k]));
  return reverse[code] ?? `Key ${code}`;
}

const MOUSE_NAMES = ['LMB', 'MMB', 'RMB', 'Mouse 4', 'Mouse 5'];

export function kbName(input: KbInput | null): string {
  if (!input) return '-';
  const [kind, n] = input.split(':');
  return kind === 'mouse' ? MOUSE_NAMES[Number(n)] ?? `Mouse ${n}` : keyName(Number(n));
}

const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-up', 'D-down', 'D-left', 'D-right', 'Home'];

export function padName(button: number | null): string {
  return button === null ? '-' : PAD_NAMES[button] ?? `Button ${button}`;
}
