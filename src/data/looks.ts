// What each kind of person looks like in the cel-shaded art (src/art3d/people.ts): greys from 0 (black)
// to 1 (white) for skin, hair, clothes and kit, what they wear on their head, and a colour accent
// for the players (a band on each shoulder, so you can find yourself). Seen from straight above, so
// what reads is the top of the head, the shoulders, the arms and the feet.

export type HairStyle = 'short' | 'buzz' | 'bald' | 'long' | 'messy' | 'slick';
export type Headgear = 'cap' | 'helmet' | 'fullHelmet' | 'boonie' | 'beanie' | 'riot';

export interface Look {
  id: string;
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  head?: Headgear;
  headTone?: number;
  top: number; // shirt or jacket: torso and sleeves
  sleeves?: number; // bare arms: the skin grey
  vest?: number; // a vest or plate carrier over the chest
  pouches?: number; // pouches on the vest
  pack?: number; // a pack on the back
  collar?: number; // a shirt collar and tie (a suit)
  legs: number;
  boots: number;
  accent?: number; // colour (0xRRGGBB): the shoulder bands
}

const P = { skin: 0.8, hair: 0.18, hairStyle: 'short', top: 0.34, vest: 0.22, pouches: 0.3, legs: 0.46, boots: 0.12 } as const;

/** One row of the people sheet each, in this order. Players first (P1..P4), then everyone else. */
export const LOOKS: Look[] = [
  // You: a field jacket under a plate carrier, cropped hair. The accents match the co-op HUD colours.
  { id: 'p0', ...P, accent: 0x5fc4ff },
  { id: 'p1', ...P, hair: 0.85, accent: 0xffa53d },
  { id: 'p2', ...P, hairStyle: 'buzz', hair: 0.3, accent: 0x8ee05a },
  { id: 'p3', ...P, hairStyle: 'long', hair: 0.1, accent: 0xd98cf0 },
  // Guards, by tier (config enemyTiers) and role (enemyRoles).
  { id: 'grunt', skin: 0.72, hair: 0.2, hairStyle: 'buzz', head: 'cap', headTone: 0.3, top: 0.58, vest: 0.4, pouches: 0.5, legs: 0.5, boots: 0.15 },
  { id: 'tweaker', skin: 0.78, hair: 0.25, hairStyle: 'messy', top: 0.86, sleeves: 0.78, legs: 0.38, boots: 0.3 },
  { id: 'wage', skin: 0.74, hair: 0.15, hairStyle: 'short', head: 'cap', headTone: 0.16, top: 0.78, legs: 0.2, boots: 0.1, collar: 0.2 },
  { id: 'merc', skin: 0.7, hair: 0.1, hairStyle: 'buzz', head: 'helmet', headTone: 0.24, top: 0.2, vest: 0.3, pouches: 0.16, pack: 0.26, legs: 0.24, boots: 0.08 },
  { id: 'heavy', skin: 0.7, hair: 0.1, hairStyle: 'buzz', head: 'fullHelmet', headTone: 0.3, top: 0.26, vest: 0.42, pouches: 0.3, legs: 0.26, boots: 0.08 },
  { id: 'marksman', skin: 0.76, hair: 0.3, hairStyle: 'short', head: 'boonie', headTone: 0.62, top: 0.66, vest: 0.5, legs: 0.6, boots: 0.2, pack: 0.52 },
  { id: 'riot', skin: 0.7, hair: 0.1, hairStyle: 'buzz', head: 'riot', headTone: 0.14, top: 0.16, vest: 0.26, legs: 0.16, boots: 0.06 },
  // People who are not fighting.
  { id: 'target', skin: 0.8, hair: 0.1, hairStyle: 'slick', top: 0.94, legs: 0.9, boots: 0.08, collar: 0.08 }, // a white suit
  { id: 'hostage', skin: 0.82, hair: 0.62, hairStyle: 'short', top: 0.9, legs: 0.52, boots: 0.3 },
  { id: 'civ0', skin: 0.8, hair: 0.14, hairStyle: 'long', top: 0.7, legs: 0.3, boots: 0.18 },
  { id: 'civ1', skin: 0.66, hair: 0.08, hairStyle: 'short', top: 0.3, legs: 0.62, boots: 0.85 },
  { id: 'civ2', skin: 0.84, hair: 0.9, hairStyle: 'bald', top: 0.52, legs: 0.36, boots: 0.24, pack: 0.7 },
];

export const LOOK_ROW: Record<string, number> = Object.fromEntries(LOOKS.map((l, i) => [l.id, i]));

/** Civilians wear one of these, picked by who they are. */
export const CIVILIAN_LOOKS = ['civ0', 'civ1', 'civ2'] as const;

/** A guard dog's coat, greys like the people. */
export const DOG_LOOK = { coat: 0.42, saddle: 0.2, belly: 0.66, nose: 0.06, collar: 0.15 };
