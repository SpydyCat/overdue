// People, dogs and the riot shield as cel-shaded models (toon.ts), seen from straight above: the top
// of the head, the shoulders, arms reaching forward, feet poking out when walking. Each is built to
// sit inside its hit zones (config body.zones, body.dogZones), facing +x, the body's middle at (0, 0).
// Standing bodies come in layers (legs, torso, arms, head) because the game stacks them with a red
// copy over each wounded zone; dead, downed, tied and surrendering are one picture each. Rendering only.
import { DOG_LOOK, type Look } from '../data/looks';
import type { Cell, Model, Tone } from './toon';

type P3 = [number, number, number];

/** Frames of a person, one row per look. Keep in step with HUMAN_RIG in scenes/personSprite.ts. */
export const HUMAN_FRAMES = [
  'legs', 'legs-w0', 'legs-w1', 'legs-w2', 'legs-w3', 'torso', 'arms', 'head',
  'hurt-legL', 'hurt-legR',
  'hurt-legL-w0', 'hurt-legL-w1', 'hurt-legL-w2', 'hurt-legL-w3',
  'hurt-legR-w0', 'hurt-legR-w1', 'hurt-legR-w2', 'hurt-legR-w3',
  'hurt-stomach', 'hurt-chest', 'hurt-armL', 'hurt-armR', 'hurt-head',
  'dead', 'down', 'tied', 'surrender',
] as const;

/** Frames of a guard dog. Keep in step with DOG_RIG in scenes/personSprite.ts. */
export const DOG_FRAMES = [
  'legs', 'legs-w0', 'legs-w1', 'legs-w2', 'legs-w3', 'body', 'head',
  'hurt-legFL', 'hurt-legFR', 'hurt-legBL', 'hurt-legBR', 'hurt-tail', 'hurt-stomach', 'hurt-chest', 'hurt-head', 'hurt-snout',
  'dead', 'down',
] as const;

/** Odds and ends: the riot shield held up and lying on the floor. */
export const GEAR_FRAMES = ['shield-up', 'shield-flat'] as const;

/** Side length of a person or dog frame, game px (big enough for someone lying down). */
export const BODY_FRAME = 64;
export const GEAR_FRAME = 48;

const BLOOD: Tone = { color: 0xb3181c };

// ---------------------------------------------------------------- people

type Part = 'legL' | 'legR' | 'torso' | 'chest' | 'armL' | 'armR' | 'head';
type Pose = 'stand' | 'dead' | 'down' | 'tied' | 'surrender';

/** Where the joints are, for one pose (L is -y, the character's left). */
interface Rig {
  hip: [P3, P3];
  foot: [P3, P3];
  footUp?: boolean; // toes pointing at the sky (lying on the back, sitting)
  torso: { c: P3; r: P3 };
  shoulder: [P3, P3];
  elbow: [P3, P3];
  hand: [P3, P3];
  head: { c: P3; crown: P3; face: P3 };
  hat: boolean; // still wearing the hat
  rope?: boolean;
}

const STRIDE = [1, 0, -1, 0]; // left foot forward, passing, back, passing

function standRig(walk: number | null): Pick<Rig, 'hip' | 'foot'> {
  if (walk === null) return { hip: [[1, -4.2, 26], [1, 4.2, 26]], foot: [[3.5, -4.6, 0], [3, 4.6, 0]] };
  const s = STRIDE[walk];
  const lift = (on: boolean) => (on ? 5 : 0);
  return {
    hip: [[1, -4.2, 26], [1, 4.2, 26]],
    foot: [
      [1 + 7.5 * s, -4.4, lift(walk === 1)],
      [1 - 7.5 * s, 4.4, lift(walk === 3)],
    ],
  };
}

const STAND_TOP: Omit<Rig, 'hip' | 'foot'> = {
  torso: { c: [0, 0, 36], r: [7, 11, 13] },
  shoulder: [[0.5, -9.2, 43], [0.5, 9.2, 43]],
  elbow: [[5.5, -9.8, 39.5], [5.5, 9.8, 39.5]],
  hand: [[10.6, -5.2, 40.5], [10.6, 5.2, 40.5]],
  head: { c: [0.5, 0, 51.5], crown: [0, 0, 1], face: [1, 0, 0] },
  hat: true,
};

function rig(pose: Pose, walk: number | null = null): Rig {
  switch (pose) {
    case 'stand':
      return { ...STAND_TOP, ...standRig(walk) };
    case 'surrender':
      return {
        ...STAND_TOP,
        ...standRig(null),
        elbow: [[2, -12.5, 49], [2, 12.5, 49]],
        hand: [[1.5, -7.2, 60], [1.5, 7.2, 60]],
      };
    case 'tied':
      return {
        hip: [[0, -4.5, 7], [0, 4.5, 7]],
        foot: [[16, -5, 2], [15, 5.5, 2]],
        footUp: true,
        torso: { c: [-2, 0, 21], r: [6.5, 10.5, 12.5] },
        shoulder: [[-2, -9.4, 29], [-2, 9.4, 29]],
        elbow: [[-7.5, -10, 23], [-7.5, 10, 23]],
        hand: [[-10.5, -2.6, 18], [-10.5, 2.6, 18]],
        head: { c: [-1.5, 0, 37], crown: [0, 0, 1], face: [1, 0, 0] },
        hat: true,
        rope: true,
      };
    case 'dead': // on the back, head where they stood (fell backwards), arms flung out
      return {
        hip: [[8, -4.5, 5], [8, 4.5, 5]],
        foot: [[23, -8, 3], [21, 9.5, 3]],
        footUp: true,
        torso: { c: [-1, 0, 6], r: [10.5, 10, 6] },
        shoulder: [[-9, -9.5, 6], [-9, 9.5, 6]],
        elbow: [[-14, -15, 3], [-4, 16, 3]],
        hand: [[-19.5, -19, 2.5], [1, 20, 2.5]],
        head: { c: [-15.5, 1, 4.5], crown: [-1, 0, 0], face: [0, 0.3, 1] },
        hat: false,
      };
    case 'down': // face down, arms up by the head
      return {
        hip: [[-9, -4.5, 5], [-9, 4.5, 5]],
        foot: [[-24, -7, 2.5], [-23, 5.5, 2.5]],
        torso: { c: [-1, 0, 6], r: [10.5, 10, 6] },
        shoulder: [[8, -9.5, 6], [8, 9.5, 6]],
        elbow: [[12, -14.5, 3], [12, 14.5, 3]],
        hand: [[18, -9, 2.5], [17, 9.5, 2.5]],
        head: { c: [14.5, 0, 4.5], crown: [1, 0, 0], face: [0, 0, -1] },
        hat: false,
      };
  }
}

const add3 = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp3 = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const norm3 = (a: P3): P3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross3 = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A person in `pose`, only the `parts` given (all of them if none). `hurt` paints them blood red
 * (the wound overlays).
 */
export function person(m: Model, look: Look, pose: Pose, o: { parts?: Part[]; walk?: number | null; hurt?: boolean } = {}): void {
  const r = rig(pose, o.walk ?? null);
  const want = (p: Part) => !o.parts || o.parts.includes(p);
  const t = (v: number | undefined, fallback: number): Tone => (o.hurt ? BLOOD : (v ?? fallback));
  const skin = t(look.skin, 0.8);
  const lying = pose === 'dead' || pose === 'down';

  // Legs: hip to ankle, and a shoe.
  for (const [i, part] of (['legL', 'legR'] as const).entries()) {
    if (!want(part)) continue;
    m.part();
    const hip = r.hip[i];
    const foot = r.foot[i];
    const ankle: P3 = [foot[0], foot[1], foot[2] + (r.footUp ? 2 : 3)];
    m.limb(hip, ankle, 2.7, t(look.legs, 0.4));
    m.part();
    if (r.footUp) m.box(foot[0] + 0.6, foot[1], foot[2], 3.6, 3.8, 7, t(look.boots, 0.1), { r: 1.2 });
    else {
      const dir = Math.atan2(foot[1] - hip[1], foot[0] - hip[0]);
      const forward = pose === 'down' ? Math.PI : 0;
      m.box(foot[0] + Math.cos(forward) * 1.6, foot[1], foot[2], 6.2, 3.8, 3.4, t(look.boots, 0.1), { r: 1.3, rot: lying ? dir : forward });
    }
  }

  // Torso, then what is worn over it.
  if (want('torso')) {
    m.part();
    const c = r.torso.c;
    m.ball(c[0], c[1], c[2], r.torso.r[0], r.torso.r[1], r.torso.r[2], t(look.top, 0.5));
    if (look.collar !== undefined && !lying) {
      m.part();
      const z = c[2] + r.torso.r[2] * 0.62;
      m.prism([[c[0] + 3.6, c[1] - 2.4], [c[0] + 6.6, c[1]], [c[0] + 3.6, c[1] + 2.4]], z, 2.5, t(look.top, 0.9));
      m.part();
      m.box(c[0] + 6.2, c[1], z, 2.6, 1.3, 2.9, t(look.collar, 0.1), { r: 0.4 });
    }
    if (look.pack !== undefined && pose !== 'dead') {
      m.part();
      const back = pose === 'down' ? [c[0], c[1], c[2] + 4] : [c[0] - 5.2, c[1], c[2] - 1];
      m.box(back[0], back[1], back[2], pose === 'down' ? 11 : 4, 9, pose === 'down' ? 4.5 : 13, t(look.pack, 0.5), { r: 1.4 });
    }
  }
  if (want('chest') || want('torso')) {
    if (look.vest !== undefined || o.parts?.includes('chest')) {
      m.part();
      const c = r.torso.c;
      const tr = r.torso.r;
      // A slightly taller, narrower shell: it shows over the middle of the torso.
      m.ball(c[0] - (lying ? 0 : 0.5), c[1], c[2], tr[0] * 0.88, tr[1] * 0.8, tr[2] * 1.06, t(look.vest, look.top));
      if (look.pouches !== undefined && pose !== 'dead' && pose !== 'down') {
        m.part();
        const z = c[2] + tr[2] * 0.62;
        for (const y of [-3.6, 0, 3.6]) m.box(c[0] + 3.6, c[1] + y, z, 2.6, 3, 5, t(look.pouches, 0.3), { r: 0.6 });
      }
    }
  }

  // Arms: upper arm, forearm, hand; the players' shoulder band.
  for (const [i, part] of (['armL', 'armR'] as const).entries()) {
    if (!want(part)) continue;
    m.part();
    const sleeve = t(look.top, 0.5);
    const fore = t(look.sleeves ?? look.top, 0.5);
    m.limb(r.shoulder[i], r.elbow[i], 2.35, sleeve);
    m.limb(r.elbow[i], r.hand[i], 2.05, fore);
    m.part();
    m.ball(r.hand[i][0], r.hand[i][1], r.hand[i][2], 1.9, 1.9, 1.9, skin);
    if (look.accent !== undefined && !o.hurt) {
      m.part();
      m.limb(lerp3(r.shoulder[i], r.elbow[i], 0.12), lerp3(r.shoulder[i], r.elbow[i], 0.5), 2.6, { color: look.accent });
    }
  }
  if (r.rope && (want('armL') || want('armR'))) {
    m.part();
    m.limb(add3(r.hand[0], [0, -0.6, 0]), add3(r.hand[1], [0, 0.6, 0]), 1.3, t(0.88, 0.88));
  }

  if (want('head')) head(m, look, r, o.hurt ?? false);
}

/** A head: skin, hair over the crown and back, nose and ears, and the hat if still on. */
function head(m: Model, look: Look, r: Rig, hurt: boolean): void {
  const { c, crown, face } = r.head;
  const u = norm3(crown);
  const f = norm3(face);
  const side = norm3(cross3(u, f));
  const skin: Tone = hurt ? BLOOD : look.skin;
  const hairT: Tone = hurt ? BLOOD : look.hair;
  m.part();
  m.ball(c[0], c[1], c[2], 4.5, 4.5, 4.5, skin);
  const nose = add3(add3(c, f, 4.3), u, -0.7);
  m.ball(nose[0], nose[1], nose[2], 1, 1, 1, skin);
  for (const s of [-1, 1]) {
    const ear = add3(add3(c, side, 4.3 * s), f, -0.3);
    m.ball(ear[0], ear[1], ear[2], 1.1, 1.1, 1.1, skin);
  }
  const hat = r.hat ? look.head : undefined;
  const hatT: Tone = hurt ? BLOOD : (look.headTone ?? 0.3);
  if (!hat || hat === 'cap' || hat === 'boonie' || hat === 'beanie') {
    m.part();
    const hc = add3(add3(c, u, 0.8), f, -0.9);
    switch (look.hairStyle) {
      case 'bald':
        break;
      case 'buzz':
        m.ball(hc[0], hc[1], hc[2], 4.4, 4.5, 4.3, hairT);
        break;
      case 'long': {
        m.ball(hc[0], hc[1], hc[2], 4.7, 4.8, 4.4, hairT);
        const tail = add3(add3(c, f, -5.8), u, -1.5);
        m.ball(tail[0], tail[1], tail[2], 2.6, 2.2, 2.4, hairT);
        break;
      }
      case 'messy':
        m.ball(hc[0], hc[1], hc[2], 4.6, 4.7, 4.4, hairT);
        for (const [a, b] of [[1.5, -2.5], [-1.5, 2.8], [-2.8, -1], [0.5, 1.5]]) {
          const tuft = add3(add3(add3(c, u, 3.6), f, a), side, b);
          m.ball(tuft[0], tuft[1], tuft[2], 1.5, 1.5, 1.4, hairT);
        }
        break;
      case 'slick': {
        // Combed back, with a parting: two halves meet in a seam.
        for (const s of [-1, 1]) {
          m.part();
          const half = add3(hc, side, 1.25 * s);
          m.ball(half[0], half[1], half[2], 4.3, 3.4, 4.3, hairT);
        }
        break;
      }
      default:
        m.ball(hc[0], hc[1], hc[2], 4.55, 4.65, 4.35, hairT);
    }
  }
  if (!hat) return;
  m.part();
  switch (hat) {
    case 'cap': {
      const top = add3(add3(c, u, 1.3), f, -0.4);
      m.ball(top[0], top[1], top[2], 4.6, 4.7, 4, hatT);
      m.part();
      const brim = add3(add3(c, f, 4.6), u, 2);
      m.box(brim[0], brim[1], brim[2], 3.6, 6.4, 0.8, hatT, { r: 0.35 });
      break;
    }
    case 'beanie': {
      const top = add3(c, u, 1.6);
      m.ball(top[0], top[1], top[2], 4.8, 4.8, 4.2, hatT);
      break;
    }
    case 'boonie': {
      const z = c[2] + 2.2;
      m.cyl(c[0] - 0.2, c[1], z, 6.4, 0.7, hatT, { seg: 28 });
      m.part();
      m.ball(c[0] - 0.2, c[1], z + 1.2, 4.2, 4.2, 3.6, hatT);
      break;
    }
    case 'helmet':
    case 'fullHelmet':
    case 'riot': {
      const top = add3(c, u, 1);
      m.ball(top[0], top[1], top[2], 5.1, 5.1, 4.7, hatT);
      m.part();
      m.cyl(c[0] + 0.1, c[1], c[2] - 0.6, 5.25, 1, hatT, { seg: 28 });
      if (hat !== 'helmet') {
        // A visor over the face.
        m.part();
        const vz = c[2] - 0.5;
        m.prism([[c[0] + 3.2, c[1] - 4], [c[0] + 5.6, c[1] - 2.5], [c[0] + 6, c[1]], [c[0] + 5.6, c[1] + 2.5], [c[0] + 3.2, c[1] + 4]], vz, 4.2, hat === 'riot' ? 0.62 : 0.16);
      }
      break;
    }
  }
}

/** The frames of one look, in HUMAN_FRAMES order. */
export function humanCells(look: Look): Cell[] {
  const cell = (build: (m: Model) => void): Cell => ({ build });
  return HUMAN_FRAMES.map((name) => {
    const walk = /-w(\d)$/.exec(name);
    const w = walk ? Number(walk[1]) : null;
    if (name === 'legs' || name.startsWith('legs-')) return cell((m) => person(m, look, 'stand', { parts: ['legL', 'legR'], walk: w }));
    if (name === 'torso') return cell((m) => person(m, look, 'stand', { parts: ['torso'] }));
    if (name === 'arms') return cell((m) => person(m, look, 'stand', { parts: ['armL', 'armR'] }));
    if (name === 'head') return cell((m) => person(m, look, 'stand', { parts: ['head'] }));
    if (name.startsWith('hurt-')) {
      const zone = name.slice(5).replace(/-w\d$/, '');
      const part = (zone === 'stomach' ? 'torso' : zone) as Part;
      return cell((m) => person(m, look, 'stand', { parts: [part], walk: w, hurt: true }));
    }
    return cell((m) => person(m, look, name as Pose));
  });
}

// ---------------------------------------------------------------- dogs

type DogPart = 'legFL' | 'legFR' | 'legBL' | 'legBR' | 'tail' | 'stomach' | 'chest' | 'head' | 'snout';
const DOG_LEGS: Record<'legFL' | 'legFR' | 'legBL' | 'legBR', { at: [number, number]; phase: number }> = {
  legFL: { at: [7, -5.2], phase: 1 },
  legFR: { at: [7, 5.2], phase: -1 },
  legBL: { at: [-9, -5.2], phase: -1 },
  legBR: { at: [-9, 5.2], phase: 1 },
};

/** A guard dog standing (or one of its walk frames), only the `parts` given. */
function dog(m: Model, o: { parts?: DogPart[]; walk?: number | null; hurt?: boolean; pose?: 'stand' | 'dead' | 'down' } = {}): void {
  const D = DOG_LOOK;
  const want = (p: DogPart) => !o.parts || o.parts.includes(p);
  const t = (v: number): Tone => (o.hurt ? BLOOD : v);
  const pose = o.pose ?? 'stand';
  if (pose !== 'stand') {
    // On its side: legs out to one side, head down.
    m.part();
    m.ball(-3, -1, 5.5, 10.5, 5.5, 5, t(D.coat));
    m.part();
    m.ball(-4, -2.5, 8.2, 7, 2.6, 2.6, t(D.saddle));
    m.part();
    m.ball(4, -0.5, 5.5, 4.8, 5, 4.6, t(D.belly));
    for (const [x, spread] of [[7, 1], [-9, -1]] as const) {
      m.part();
      const tuck = pose === 'down' ? 0.5 : 1;
      m.limb([x, 3, 4], [x + 3 * spread * tuck, 3 + 9 * tuck, 2], 1.6, t(D.coat));
      m.limb([x - 2, 3, 3], [x - 2 + 2 * spread * tuck, 3 + 8 * tuck, 1.5], 1.6, t(D.coat));
    }
    m.part();
    m.limb([-13, 0, 5], [-19, 3, 2], 1.1, t(D.coat));
    m.part();
    m.ball(11, 1.5, 4.2, 4, 4, 3.8, t(D.coat));
    m.limb([13, 1.5, 4], [17.5, 2, 3.5], 1.6, t(D.coat));
    m.ball(18.3, 2, 3.8, 0.9, 0.9, 0.9, t(D.nose));
    return;
  }
  const s = o.walk === null || o.walk === undefined ? 0 : STRIDE[o.walk];
  for (const [part, leg] of Object.entries(DOG_LEGS) as [keyof typeof DOG_LEGS, (typeof DOG_LEGS)[keyof typeof DOG_LEGS]][]) {
    if (!want(part)) continue;
    m.part();
    const [x, y] = leg.at;
    const swing = 2.3 * s * leg.phase;
    m.limb([x, y * 0.75, 12], [x + swing, y, 1.2], 1.7, t(D.coat));
    m.part();
    m.ball(x + swing + 0.8, y, 1, 1.9, 1.6, 1.1, t(D.coat));
  }
  if (want('tail')) {
    m.part();
    m.limb([-12, 0, 15], [-18.5, 0, 16.5], 1, t(D.coat));
  }
  if (want('stomach')) {
    m.part();
    m.ball(-3, 0, 13.5, 10, 5.5, 5.5, t(D.coat));
    m.part();
    m.ball(-4.5, 0, 15.2, 6.5, 3.2, 4.4, t(D.saddle));
  }
  if (want('chest')) {
    m.part();
    m.ball(4, 0, 14.5, 4.6, 5, 5.2, t(D.coat));
    m.part();
    m.cyl(6.6, 0, 13.5, 3.2, 2, t(D.collar), { sx: 0.8, seg: 20 });
  }
  if (want('head')) {
    m.part();
    m.ball(11, 0, 18, 4, 4, 3.8, t(D.coat));
    for (const sy of [-1, 1]) m.ball(9.2, 2.9 * sy, 21.2, 1.6, 1.2, 2.2, t(D.saddle));
  }
  if (want('snout')) {
    m.part();
    m.limb([13.2, 0, 17], [17.6, 0, 16.2], 1.7, t(D.coat));
    m.part();
    m.ball(18.4, 0, 16.6, 0.95, 0.95, 0.95, t(D.nose));
  }
}

/** The dog's frames, in DOG_FRAMES order. */
export function dogCells(): Cell[] {
  return DOG_FRAMES.map((name): Cell => {
    const walk = /-w(\d)$/.exec(name);
    const w = walk ? Number(walk[1]) : null;
    if (name === 'legs' || name.startsWith('legs-')) return { build: (m) => dog(m, { parts: ['legFL', 'legFR', 'legBL', 'legBR', 'tail'], walk: w }) };
    if (name === 'body') return { build: (m) => dog(m, { parts: ['stomach', 'chest'] }) };
    if (name === 'head') return { build: (m) => dog(m, { parts: ['head', 'snout'] }) };
    if (name.startsWith('hurt-')) return { build: (m) => dog(m, { parts: [name.slice(5) as DogPart], hurt: true }) };
    return { build: (m) => dog(m, { pose: name as 'dead' | 'down' }) };
  });
}

// ---------------------------------------------------------------- gear

/** A curved slab: the riot shield's footprint from above, `arc` radians across, at radius r0..r1. */
function arcPts(arc: number, r0: number, r1: number): [number, number][] {
  const pts: [number, number][] = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const a = -arc / 2 + (arc * i) / n;
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
  }
  for (let i = n; i >= 0; i--) {
    const a = -arc / 2 + (arc * i) / n;
    pts.push([Math.cos(a) * r0, Math.sin(a) * r0]);
  }
  return pts;
}

export function gearCells(shieldArc: number): Cell[] {
  const face = 0.82;
  const rim = 0.22;
  return [
    {
      build: (m) => {
        m.prism(arcPts(shieldArc, 13.6, 17.4), 18, 36, face);
        m.part();
        m.prism(arcPts(shieldArc, 17.4, 18.8), 18, 37, rim);
        m.part();
        m.prism(arcPts(shieldArc * 0.3, 15, 16.2), 18, 36.8, 0.5); // the viewing strip
      },
      light: 'tilt',
    },
    {
      build: (m) => {
        m.box(0, 0, 0, 24, 9, 1.6, rim, { r: 0.6 });
        m.part();
        m.box(0, 0, 1.2, 22, 7, 1, face, { r: 0.4 });
      },
      light: 'tilt',
    },
  ];
}
