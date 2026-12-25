// How finishes and furniture look on the 3D gun (render3d/gunMaterials.ts), by the last part of the
// cosmetic's id (data/weaponParts.ts COSMETICS). Appearance only.

export interface FinishLook {
  /** The metal; a two-tone finish leaves the lower half another colour. */
  color: number;
  low?: number;
  /** Camouflage over it: blotches, or squares. */
  camo?: { squares: boolean; a: number; b: number };
  /** How much more it shines than bare matte metal, 0..1. */
  shine?: number;
}

export const FINISH_LOOKS: Record<string, FinishLook> = {
  black: { color: 0x53575f }, // lighter than the paint: black on a dark bench shows no shape
  stainless: { color: 0xa9afb5, shine: 0.4 },
  tan: { color: 0xb59a6a },
  olive: { color: 0x5b6236 },
  gray: { color: 0x6e7378 },
  twotone: { color: 0x9ba0a5, low: 0x484c53, shine: 0.25 },
  white: { color: 0xd4dadd },
  woodland: { color: 0x4a5a32, camo: { squares: false, a: 0x272d1e, b: 0x6b5638 } },
  desertcamo: { color: 0xa88c5e, camo: { squares: false, a: 0x745c3a, b: 0xcbb78d } },
  digital: { color: 0x7d838a, camo: { squares: true, a: 0x4a4f56, b: 0xa9afb5 } },
  red: { color: 0xb3261e, shine: 0.4 },
  gold: { color: 0xc99f32, shine: 0.45 },
};

export interface FurnitureLook {
  color: number;
  /** 0 plain, 1 wood grain, 2 laminate layers, 3 carbon weave. */
  grain: 0 | 1 | 2 | 3;
}

export const FURNITURE_LOOKS: Record<string, FurnitureLook> = {
  polymer: { color: 0x464a52, grain: 0 },
  rubber: { color: 0x37393e, grain: 0 },
  walnut: { color: 0x744a2c, grain: 1 },
  laminate: { color: 0x8a6a45, grain: 2 },
  carbon: { color: 0x4a4f59, grain: 3 },
};

/** Grip tape, and the base plate of a magazine nobody painted. */
export const TAPE = 0x1d1e21;
export const PLAIN_PLATE = 0x4a4e55;
