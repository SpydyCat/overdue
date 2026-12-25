// What the hands do through a reload, as a timeline from 0 to 1 whatever the gun's reload time: the
// free hand's place now, where the magazine is, and how hard the gun is being knocked about. The
// figure (figure.ts) turns the named places into points on the gun and the body. No three.js here.
import type { ReloadLook } from '../logic/firearm';

/**
 * Where the free hand can be: supporting the gun, on the magazine seated in it, on the magazine just
 * clear of it, letting the empty one fall, at the pouch on the belt, on the bolt or slide, with that
 * pulled back, or at the open cylinder.
 */
export type HandAt = 'grip' | 'mag' | 'magOut' | 'away' | 'pouch' | 'rack' | 'rackBack' | 'cylinder';

export interface ReloadPose {
  from: HandAt;
  to: HandAt;
  /** 0..1 on the way between them, eased. */
  u: number;
  /** The magazine: in the gun, in the hand, or nowhere (dropped, the new one still in its pouch). */
  mag: 'gun' | 'hand' | 'none';
  /** 0..1: a clamped pair turned round in the hand. */
  flip: number;
  /** 0..1: a cylinder swung open. */
  open: number;
  /** 0..1: the gun jerked by the magazine going home or the bolt coming back. */
  jolt: number;
}

/** From this moment on: the hand is there, the magazine is there; `jolt` is a knock as it happens. */
interface Key {
  t: number;
  at: HandAt;
  mag: ReloadPose['mag'];
  jolt?: true;
}

const MAG: Key[] = [
  { t: 0, at: 'grip', mag: 'gun' },
  { t: 0.12, at: 'mag', mag: 'gun' },
  { t: 0.15, at: 'mag', mag: 'hand' },
  { t: 0.22, at: 'magOut', mag: 'hand' },
  { t: 0.3, at: 'away', mag: 'none' },
  { t: 0.42, at: 'pouch', mag: 'none' },
  { t: 0.48, at: 'pouch', mag: 'hand' },
  { t: 0.62, at: 'magOut', mag: 'hand' },
  { t: 0.69, at: 'mag', mag: 'gun', jolt: true },
  { t: 0.74, at: 'mag', mag: 'gun' },
  { t: 0.82, at: 'rack', mag: 'gun' },
  { t: 0.87, at: 'rackBack', mag: 'gun', jolt: true },
  { t: 0.91, at: 'rack', mag: 'gun' },
  { t: 1, at: 'grip', mag: 'gun' },
];

const SWAP: Key[] = [
  { t: 0, at: 'grip', mag: 'gun' },
  { t: 0.2, at: 'mag', mag: 'gun' },
  { t: 0.24, at: 'mag', mag: 'hand' },
  { t: 0.38, at: 'magOut', mag: 'hand' },
  { t: 0.62, at: 'magOut', mag: 'hand' },
  { t: 0.76, at: 'mag', mag: 'gun', jolt: true },
  { t: 0.82, at: 'mag', mag: 'gun' },
  { t: 1, at: 'grip', mag: 'gun' },
];

/** When a cylinder is open, in shares of its reload. */
const OPEN = [0.12, 0.9] as const;

/** A cylinder: open it, a trip to the belt for each round, snap it shut. */
function cylinder(rounds: number): Key[] {
  const [a, b] = OPEN;
  const each = (b - a) / rounds;
  const keys: Key[] = [
    { t: 0, at: 'grip', mag: 'gun' },
    { t: a, at: 'cylinder', mag: 'gun', jolt: true },
  ];
  for (let i = 0; i < rounds; i++) {
    keys.push({ t: a + each * (i + 0.45), at: 'pouch', mag: 'gun' }, { t: a + each * (i + 0.92), at: 'cylinder', mag: 'gun' });
  }
  keys.push({ t: b + 0.02, at: 'cylinder', mag: 'gun', jolt: true }, { t: 1, at: 'grip', mag: 'gun' });
  return keys;
}

/** How long a knock shows, in shares of the reload. */
const JOLT = 0.06;
const ease = (u: number) => u * u * (3 - 2 * u);
const share = (v: number) => Math.max(0, Math.min(1, v));

export function reloadPose({ t, kind, rounds }: ReloadLook): ReloadPose {
  const keys = kind === 'swap' ? SWAP : kind === 'rounds' ? cylinder(Math.max(1, rounds)) : MAG;
  const at = Math.max(0, Math.min(1, t));
  let i = 0;
  while (i < keys.length - 2 && at >= keys[i + 1].t) i++;
  const [k, next] = [keys[i], keys[i + 1]];
  let jolt = 0;
  for (const j of keys) if (j.jolt && at >= j.t && at < j.t + JOLT) jolt = Math.max(jolt, 1 - (at - j.t) / JOLT);
  return {
    from: k.at,
    to: next.at,
    u: ease(Math.max(0, Math.min(1, (at - k.t) / (next.t - k.t)))),
    mag: at >= 1 ? 'gun' : k.mag,
    flip: kind === 'swap' ? ease(share((at - 0.38) / 0.24)) : 0,
    open: kind === 'rounds' ? ease(share((at - OPEN[0] + 0.04) / 0.05) * share((OPEN[1] + 0.03 - at) / 0.04)) : 0,
    jolt,
  };
}
