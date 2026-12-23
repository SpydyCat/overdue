// Surface tones for the cel-shaded art, and the muted colours it is painted in. Kept apart from
// toon.ts (three.js) so data files (data/looks.ts) can use them. Rendering only.

/**
 * A surface: a grey (0 black .. 1 white), or a colour. `glow` ignores the light (screens, LEDs).
 * Levels are drawn in grey (CONFIG.look.levelGrey): only glowing tones and `accent` ones (a keycard,
 * a security door's plate) keep their colour there, as blood does.
 */
export type Tone = number | { color: number; glow?: boolean; accent?: boolean };

/** True if the tone keeps its colour in a level drawn in grey (it glows, or is an accent). */
export const keepsColor = (t: Tone): boolean => typeof t !== 'number' && (!!t.glow || !!t.accent);

/** How light a colour (0xRRGGBB) is, 0..1, by the same luma as tint(). */
export function luma(color: number): number {
  return (0.299 * ((color >> 16) & 255) + 0.587 * ((color >> 8) & 255) + 0.114 * (color & 255)) / 255;
}

/** A colour as the grey of the same lightness (0xRRGGBB): tint()'s colour taken out again. */
export function greyOf(color: number): number {
  const v = Math.round(luma(color) * 255);
  return (v << 16) | (v << 8) | v;
}

/**
 * A grey in a muted colour: `hue`'s colour made as light as `grey` (0 black .. 1 white, by luma), so
 * a model keeps the light and dark it was drawn with and only takes on the colour. How strong the
 * colour is comes from the hue: the palette below is all low-saturation. In a level drawn in grey
 * (CONFIG.look.levelGrey) the colour is taken out again (greyOf), leaving exactly `grey`.
 */
export function tint(grey: number, hue: number): { color: number } {
  const r = (hue >> 16) & 255;
  const g = (hue >> 8) & 255;
  const b = hue & 255;
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255 || 1;
  const k = grey / luma;
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v * k)));
  return { color: (c(r) << 16) | (c(g) << 8) | c(b) };
}

/** A tone made lighter (or darker, d < 0) by d on the 0..1 grey scale, keeping its colour. */
export function shade(t: Tone, d: number): Tone {
  if (typeof t === 'number') return Math.min(1, Math.max(0, t + d));
  const c = t.color;
  const l = luma(c);
  return { ...t, ...tint(Math.min(1, Math.max(0, l + d)), l > 0 ? c : 0x808080) };
}

/** Muted hues for tint(): only their colour counts, not how light they are. */
export const HUE = {
  // Floors and ground.
  concrete: 0xa39d92, // warm grey
  carpet: 0x7d8aa0, // dusty blue
  wood: 0xa3876a, // honey brown
  tile: 0xc4bea8, // cream
  plate: 0x8e9aa4, // cold steel
  asphalt: 0x8c9096, // nearly grey
  dirt: 0x957a5c, // earth brown
  grass: 0x7d9460, // faded green
  sand: 0xc4ae86, // tan
  snow: 0xdfe6ec, // a cold white
  water: 0x5f7f96, // grey-blue
  // Furniture and things.
  laminate: 0xb3a083, // desk and counter tops
  timber: 0xa38762, // crates, tables, doors
  darkWood: 0x7a5a42, // bed frames
  steel: 0x7c8894, // shelves, lockers, sinks
  olive: 0x8a8f72, // filing cabinets, bins
  navy: 0x5c6a86, // chairs, terminals
  linen: 0xd6cfbd, // sheets, pillows, paper
  blanket: 0x8a6a6a, // dusty rose
  stripe: 0xb3a68c, // a ticking mattress
  terracotta: 0xb07a5e, // plant pots
  leaf: 0x6f8c5c, // plants, bushes
  drum: 0x5f7896, // barrels: faded blue paint
  rust: 0x9a6a55, // the slot machine, the fuel pumps
  stone: 0x948c80, // rocks, pillars, planters
  cardboard: 0xb39a74,
  // Clothes and people.
  skin: 0xc9a084,
  hair: 0x7a5e46, // dark hair stays nearly black, light hair goes blond
  olivedrab: 0x7f8460, // the field jacket
  coyote: 0x9a8668, // plate carriers and packs
  khaki: 0xa39a7c,
  denim: 0x6a7a96,
  security: 0x6f7a92, // the security guard's shirt
  fatigue: 0x9a6a5c, // the guards' rust fatigues
  black: 0x5a5c66, // dark kit: a hint of blue
  forest: 0x667a62, // the mercenaries' dark green
  crimson: 0x9a5e64, // a civilian's top
  mustard: 0xb3a064,
  cream: 0xd8d0bc, // the white suit
  sky: 0x8fa6c0, // the hostage's shirt
  coat: 0x8f7058, // the dog's brown coat
} as const;
