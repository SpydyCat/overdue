// Gamepads. A PadReader polls one pad each frame and tracks presses. The menu bridge lets menus,
// the hub and the game-over screen be driven with a pad by turning pad buttons into the keys
// those screens already listen for, so no screen needs its own pad code.
import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { applyDeadzone, menuDirection, repeatFires } from '../logic/input';
import type { Vec2 } from '../logic/movement';

/** Button indices in the browser's "standard" gamepad mapping (Xbox names). */
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  VIEW: 8,
  MENU: 9,
  L3: 10,
  R3: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;
export type PadButton = (typeof PAD)[keyof typeof PAD];

function pads(): (Gamepad | null)[] {
  return typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
}

/** One pad, read once per frame with poll(). */
export class PadReader {
  private prev: boolean[] = [];
  private now: boolean[] = [];
  private axes: number[] = [];
  private values: number[] = [];
  /** While true the pad reads as untouched (a text prompt or overlay has the controls). */
  muted = false;
  /** Index of the pad to read, or null for the first one connected. */
  constructor(public index: number | null = null) {}

  get connected(): boolean {
    return this.pad() !== null;
  }

  private pad(): Gamepad | null {
    const list = pads();
    if (this.index !== null) return list[this.index] ?? null;
    return list.find((p) => p && p.connected) ?? null;
  }

  poll(): void {
    this.prev = this.now;
    const p = this.pad();
    if (!p) {
      this.now = [];
      this.axes = [];
      this.values = [];
      return;
    }
    const t = CONFIG.input.triggerThreshold;
    this.values = p.buttons.map((b) => b.value);
    this.now = p.buttons.map((b, i) => (i === PAD.LT || i === PAD.RT ? b.value > t : b.pressed));
    this.axes = [...p.axes];
  }

  held(b: PadButton): boolean {
    return !this.muted && !!this.now[b];
  }
  pressed(b: PadButton): boolean {
    return !this.muted && !!this.now[b] && !this.prev[b];
  }
  released(b: PadButton): boolean {
    return !this.now[b] && !!this.prev[b];
  }
  value(b: PadButton): number {
    return this.values[b] ?? 0;
  }
  /** Left stick, deadzoned, y down. */
  left(): Vec2 {
    if (this.muted) return { x: 0, y: 0 };
    return applyDeadzone(this.axes[0] ?? 0, this.axes[1] ?? 0, CONFIG.input.stickDeadzone);
  }
  /** Right stick, deadzoned, y down. */
  right(): Vec2 {
    if (this.muted) return { x: 0, y: 0 };
    return applyDeadzone(this.axes[2] ?? 0, this.axes[3] ?? 0, CONFIG.input.stickDeadzone);
  }
  /** Was anything pushed or pressed this frame (used to switch the aim over to the pad)? */
  active(): boolean {
    const l = this.left();
    const r = this.right();
    return this.now.some(Boolean) || l.x !== 0 || l.y !== 0 || r.x !== 0 || r.y !== 0;
  }
}

// ---------------------------------------------------------------- the menu bridge

/** A key the bridge can send: what the browser would report for it. */
interface KeyInfo {
  key: string;
  code: string;
  keyCode: number;
}
const KEYS = {
  up: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  down: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  left: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  right: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  enter: { key: 'Enter', code: 'Enter', keyCode: 13 },
  escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  space: { key: ' ', code: 'Space', keyCode: 32 },
  e: { key: 'e', code: 'KeyE', keyCode: 69 },
} satisfies Record<string, KeyInfo>;
export type BridgeKey = keyof typeof KEYS;

/**
 * What a screen wants from the pad. A scene can define `padKeys()` to change this; a scene that
 * reads the pad itself (a mission) returns null to switch the bridge off.
 */
export interface PadKeyMap {
  /** D-pad and left stick send arrow keys (off while walking, which reads the stick itself). */
  directions: boolean;
  a: BridgeKey | null;
  b: BridgeKey | null;
  start: BridgeKey | null;
}
const DEFAULT_KEYS: PadKeyMap = { directions: true, a: 'enter', b: 'escape', start: 'enter' };

interface PadAware {
  padKeys?: () => PadKeyMap | null;
}

function sendKey(type: 'keydown' | 'keyup', k: KeyInfo): void {
  const ev = new KeyboardEvent(type, { key: k.key, code: k.code, bubbles: true, cancelable: true });
  // Phaser reads the old keyCode field, which a script-made event cannot set the normal way.
  Object.defineProperty(ev, 'keyCode', { get: () => k.keyCode });
  Object.defineProperty(ev, 'which', { get: () => k.keyCode });
  (document.activeElement ?? document.body).dispatchEvent(ev);
}
function tap(k: BridgeKey): void {
  sendKey('keydown', KEYS[k]);
  // Released a moment later, so Phaser sees it down for at least one frame.
  setTimeout(() => sendKey('keyup', KEYS[k]), 30);
}

let bridgeSuspended = false;
/** Stop the bridge sending keys (while a screen listens to the pad itself, e.g. to rebind it). */
export function suspendPadBridge(on: boolean): void {
  bridgeSuspended = on;
}

/** Start the menu bridge once for the whole game. Any connected pad drives it. */
export function startPadMenuBridge(game: Phaser.Game): void {
  const readers = [0, 1, 2, 3].map((i) => new PadReader(i));
  let dirHeld = 0;
  let lastDir = { x: 0, y: 0 };
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    requestAnimationFrame(frame);
    if (!pads().some((p) => p && p.connected)) return;
    for (const r of readers) r.poll();
    if (bridgeSuspended) return;
    const scenes = game.scene.getScenes(true) as unknown as PadAware[];
    const own = scenes.find((s) => typeof s.padKeys === 'function');
    const map = own ? own.padKeys!() : DEFAULT_KEYS;
    if (!map) {
      dirHeld = 0;
      return;
    }
    const any = (b: PadButton) => readers.some((r) => r.pressed(b));
    if (map.a && any(PAD.A)) tap(map.a);
    if (map.b && any(PAD.B)) tap(map.b);
    if (map.start && any(PAD.MENU)) tap(map.start);

    // Directions: the d-pad or a stick pushed most of the way, with key repeat while held.
    let dir = { x: 0, y: 0 };
    if (map.directions) {
      for (const r of readers) {
        const d = r.held(PAD.UP) ? { x: 0, y: -1 } : r.held(PAD.DOWN) ? { x: 0, y: 1 } : r.held(PAD.LEFT) ? { x: -1, y: 0 } : r.held(PAD.RIGHT) ? { x: 1, y: 0 } : menuDirection(r.left());
        if (d.x || d.y) {
          dir = d;
          break;
        }
      }
    }
    if (dir.x !== lastDir.x || dir.y !== lastDir.y) dirHeld = 0;
    lastDir = dir;
    if (!dir.x && !dir.y) return;
    dirHeld += dt;
    if (repeatFires(dirHeld, dt, CONFIG.input.menuRepeatDelay, CONFIG.input.menuRepeatEvery)) {
      tap(dir.y < 0 ? 'up' : dir.y > 0 ? 'down' : dir.x < 0 ? 'left' : 'right');
    }
  };
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- keyboard and mouse, by binding

/**
 * Keyboard and mouse state for one scene, keyed the way bindings are written (`key:87`,
 * `mouse:0`), so any action can sit on any key or mouse button. Call poll() once per frame
 * before asking what was pressed.
 */
export class KbMouse {
  private down = new Set<string>();
  private fresh = new Set<string>();
  private now = new Set<string>();

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard!;
    const press = (k: string) => {
      if (!this.down.has(k)) this.fresh.add(k);
      this.down.add(k);
    };
    kb.on('keydown', (e: KeyboardEvent) => !e.repeat && press(`key:${e.keyCode}`));
    kb.on('keyup', (e: KeyboardEvent) => this.down.delete(`key:${e.keyCode}`));
    const button = (p: Phaser.Input.Pointer) => `mouse:${(p.event as MouseEvent | undefined)?.button ?? 0}`;
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => press(button(p)));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.down.delete(button(p)));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.down.delete(button(p)));
    // The side buttons would otherwise go back or forward a page.
    const stopNav = (e: MouseEvent) => e.button >= 3 && e.preventDefault();
    const canvas = scene.game.canvas;
    canvas.addEventListener('mousedown', stopNav);
    canvas.addEventListener('mouseup', stopNav);
    const clear = () => this.down.clear();
    window.addEventListener('blur', clear);
    scene.events.once('shutdown', () => {
      canvas.removeEventListener('mousedown', stopNav);
      canvas.removeEventListener('mouseup', stopNav);
      window.removeEventListener('blur', clear);
    });
  }

  /** Start a frame. While `enabled` is false (a prompt has the keyboard) nothing reads as held. */
  poll(enabled: boolean): void {
    this.now = this.fresh;
    this.fresh = new Set();
    if (!enabled) {
      this.down.clear();
      this.now.clear();
    }
  }
  held(input: string | null): boolean {
    return !!input && this.down.has(input);
  }
  pressed(input: string | null): boolean {
    return !!input && this.now.has(input);
  }
}
