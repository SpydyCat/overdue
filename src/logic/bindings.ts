// Rebindable controls: which key, mouse button or pad button does each action in a mission.
// No browser or Phaser in here. A keyboard/mouse input is a string: `key:<keyCode>` or
// `mouse:<button>` (0 left, 1 middle, 2 right, 3 back, 4 forward). A pad input is a button index
// in the standard mapping (see PAD in ui/controls.ts). null means unbound.

export type KbInput = string;

export const ACTIONS = [
  { id: 'moveUp', label: 'Move up', pad: false },
  { id: 'moveDown', label: 'Move down', pad: false },
  { id: 'moveLeft', label: 'Move left', pad: false },
  { id: 'moveRight', label: 'Move right', pad: false },
  { id: 'fire', label: 'Shoot', pad: true },
  { id: 'aim', label: 'Aim down sights', pad: true },
  { id: 'sprint', label: 'Sprint (hold)', pad: true },
  { id: 'sneak', label: 'Sneak (toggle)', pad: true },
  { id: 'reload', label: 'Reload', pad: true },
  { id: 'interact', label: 'Use / door (hold to plant, untie)', pad: true },
  { id: 'swap', label: 'Swap weapon', pad: true },
  { id: 'primary', label: 'Primary weapon', pad: true },
  { id: 'secondary', label: 'Secondary weapon', pad: true },
  { id: 'melee', label: 'Melee weapon', pad: true },
  { id: 'holster', label: 'Put weapons away (conceal)', pad: true },
  { id: 'fireMode', label: 'Fire mode', pad: true },
  { id: 'bayonet', label: 'Melee attack (quick)', pad: true },
  { id: 'gadget', label: 'Gadget (hold for medkit)', pad: true },
  { id: 'kick', label: 'Door kick (upgrade)', pad: true },
  { id: 'decoy', label: 'Decoy (upgrade)', pad: true },
  { id: 'pulse', label: 'Pulse (upgrade)', pad: true },
  { id: 'slowmo', label: 'Slow-mo (upgrade)', pad: true },
  { id: 'dressing', label: 'Field dressing (upgrade)', pad: true },
  { id: 'map', label: 'Floor plan', pad: true },
  { id: 'mute', label: 'Sound on / off', pad: true },
  { id: 'back', label: 'Back / walk away', pad: true },
  // Last, so that online messages (which number the actions) keep their numbers.
  { id: 'notes', label: 'Mission notes (hold)', pad: true },
] as const;
export type ActionId = (typeof ACTIONS)[number]['id'];

export interface Bindings {
  kb: Record<ActionId, KbInput | null>;
  pad: Record<ActionId, number | null>;
}

const key = (code: number): KbInput => `key:${code}`;
const mouse = (button: number): KbInput => `mouse:${button}`;

/** The layout the game shipped with. Pad numbers: A 0, B 1, X 2, Y 3, LB 4, RB 5, LT 6, RT 7,
 *  View 8, Menu 9, L3 10, R3 11, d-pad 12-15 (up, down, left, right). */
export function defaultBindings(): Bindings {
  return {
    kb: {
      moveUp: key(87), // W
      moveDown: key(83), // S
      moveLeft: key(65), // A
      moveRight: key(68), // D
      fire: mouse(0),
      aim: mouse(2),
      sprint: key(16), // Shift
      sneak: key(67), // C
      reload: key(82), // R
      interact: key(69), // E
      swap: key(81), // Q
      primary: key(49), // 1
      secondary: key(50), // 2
      melee: key(51), // 3
      holster: key(52), // 4
      fireMode: key(66), // B
      bayonet: key(86), // V
      gadget: key(71), // G
      kick: key(70), // F
      decoy: key(84), // T
      pulse: key(88), // X
      slowmo: key(90), // Z
      dressing: key(72), // H
      map: key(77), // M
      mute: key(75), // K
      back: key(27), // Esc
      notes: key(9), // Tab
    },
    pad: {
      moveUp: null,
      moveDown: null,
      moveLeft: null,
      moveRight: null,
      fire: 7,
      aim: 6,
      sprint: 4,
      sneak: 10,
      reload: 2,
      interact: 0,
      swap: 3,
      primary: null,
      secondary: null,
      melee: null, // the pad reaches it with swap (Y), which cycles through the melee slot too
      holster: null, // every button is taken: bind it in Controls
      fireMode: 11,
      bayonet: 1,
      gadget: 5,
      kick: 1, // shares B with the quick melee attack: a swing when there is no door to kick
      decoy: 12,
      pulse: 15,
      slowmo: 14,
      dressing: 13,
      map: 8,
      mute: null,
      back: 9,
      notes: null, // the floor plan button opens them when there are no plans to show
    },
  };
}

/** Pairs that may share an input on purpose: one acts, and the other only if the first did nothing. */
export const SHARED_OK: [ActionId, ActionId][] = [['bayonet', 'kick']];

const isKb = (v: unknown): v is KbInput => typeof v === 'string' && /^(key:\d{1,3}|mouse:[0-4])$/.test(v);
const isPad = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 16;

/** Read stored bindings, keeping the defaults for anything missing or malformed (new actions too). */
export function parseBindings(raw: unknown): Bindings {
  const out = defaultBindings();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { kb?: Record<string, unknown>; pad?: Record<string, unknown> };
  for (const a of ACTIONS) {
    const k = r.kb?.[a.id];
    if (k === null || isKb(k)) out.kb[a.id] = k;
    const p = r.pad?.[a.id];
    if (a.pad && (p === null || isPad(p))) out.pad[a.id] = p;
  }
  return out;
}

/** Bind `action` to `input` on one device. Any other action on that input is unbound, except
 *  a SHARED_OK partner. Returns the actions that lost their binding. */
export function rebind(b: Bindings, device: 'kb' | 'pad', action: ActionId, input: KbInput | number | null): ActionId[] {
  const table = b[device] as Record<ActionId, KbInput | number | null>;
  const lost: ActionId[] = [];
  if (input !== null) {
    for (const a of ACTIONS) {
      if (a.id === action || table[a.id] !== input) continue;
      const shared = SHARED_OK.some(([x, y]) => (x === action && y === a.id) || (y === action && x === a.id));
      if (shared) continue;
      table[a.id] = null;
      lost.push(a.id);
    }
  }
  table[action] = input;
  return lost;
}
