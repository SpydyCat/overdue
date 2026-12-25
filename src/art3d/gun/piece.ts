// One piece of a gun on the workbench: a model, where it goes, and how it comes off when the gun is
// taken apart. A part from data/weaponParts.ts is one or more of them (a slide and a frame, a
// barrel and its spring). Rendering only.
import type { Slot } from '../../data/weaponParts';
import type { GunPen } from './pen';

export type Vec = readonly [number, number, number];

export interface Piece {
  /** Unique on the gun: slot, then what it is. */
  id: string;
  slot: Slot;
  /** The part it belongs to: when this changes, the old piece flies off and the new one comes in. */
  part: string;
  /** What the model depends on: the same key is the same geometry. */
  key: string;
  draw: (p: GunPen) => void;
  /** Where the model's origin goes on the gun, and how it is turned there (radians). */
  at: Vec;
  rot?: Vec;
  /** The way it comes off (a magazine drops, a barrel slides forward), then where it comes to rest, both from `at`. */
  via: Vec;
  out: Vec;
  /** Turned this much on the way out (a muzzle device unscrews); how it is held once apart. */
  spin?: Vec;
  rest?: Vec;
  /** Drawn this much bigger when apart (a cartridge is small). */
  grow?: number;
  /** When it comes off, 0 first to 1 last. */
  order: number;
  /** The piece its part's label points at. */
  main?: boolean;
  /** Light it gives off: a laser from this point, or a lamp (piece axes, along +x). */
  beam?: { kind: 'laser' | 'lamp'; from: Vec }[];
}
