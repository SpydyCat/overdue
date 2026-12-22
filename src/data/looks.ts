// What each kind of person looks like in the cel-shaded art (src/art3d/people.ts): tones for skin,
// hair, clothes and kit (muted colours, art3d/tone.ts: each a grey from 0 black to 1 white, tinted),
// what they wear on their head, and a bright colour accent for the players (a band on each shoulder,
// so you can find yourself). Seen from straight above, so what reads is the top of the head, the
// shoulders, the arms and the feet.
import { HUE, tint, type Tone } from '../art3d/tone';

export type HairStyle = 'short' | 'buzz' | 'bald' | 'long' | 'messy' | 'slick';
export type Headgear = 'cap' | 'helmet' | 'fullHelmet' | 'boonie' | 'beanie' | 'riot';

export interface Look {
  id: string;
  skin: Tone;
  hair: Tone;
  hairStyle: HairStyle;
  head?: Headgear;
  headTone?: Tone;
  top: Tone; // shirt or jacket: torso and sleeves
  sleeves?: Tone; // bare arms: the skin
  vest?: Tone; // a vest or plate carrier over the chest
  pouches?: Tone; // pouches on the vest
  pack?: Tone; // a pack on the back
  collar?: Tone; // a shirt collar and tie (a suit)
  legs: Tone;
  boots: Tone;
  accent?: number; // a bright colour (0xRRGGBB): the shoulder bands
}

/** Skin and hair, by how light they are. */
const skin = (g: number) => tint(g, HUE.skin);
const hair = (g: number) => tint(g, HUE.hair);

/** You: an olive field jacket under a brown plate carrier, khaki trousers, cropped hair. */
const P = {
  skin: skin(0.78),
  hair: hair(0.18),
  hairStyle: 'short',
  top: tint(0.38, HUE.olivedrab),
  vest: tint(0.27, HUE.coyote),
  pouches: tint(0.36, HUE.coyote),
  legs: tint(0.46, HUE.khaki),
  boots: tint(0.13, HUE.darkWood),
} as const;

/** One row of the people sheet each, in this order. Players first (P1..P4), then everyone else. */
export const LOOKS: Look[] = [
  // The accents match the co-op HUD colours.
  { id: 'p0', ...P, accent: 0x5fc4ff },
  { id: 'p1', ...P, hair: hair(0.8), accent: 0xffa53d },
  { id: 'p2', ...P, skin: skin(0.5), hairStyle: 'buzz', hair: hair(0.12), accent: 0x8ee05a },
  { id: 'p3', ...P, hairStyle: 'long', hair: hair(0.1), accent: 0xd98cf0 },
  // Guards, by tier (config enemyTiers) and role (enemyRoles).
  // Rust fatigues under a dark vest.
  { id: 'grunt', skin: skin(0.72), hair: hair(0.2), hairStyle: 'buzz', head: 'cap', headTone: tint(0.32, HUE.fatigue), top: tint(0.5, HUE.fatigue), vest: tint(0.3, HUE.black), pouches: tint(0.42, HUE.black), legs: tint(0.42, HUE.fatigue), boots: 0.15 },
  // A grubby vest top, bare arms, jeans.
  { id: 'tweaker', skin: skin(0.76), hair: hair(0.3), hairStyle: 'messy', top: tint(0.8, HUE.khaki), sleeves: skin(0.76), legs: tint(0.38, HUE.denim), boots: tint(0.3, HUE.coyote) },
  // Security: a pale blue-grey shirt, dark trousers and tie.
  { id: 'wage', skin: skin(0.52), hair: hair(0.12), hairStyle: 'short', head: 'cap', headTone: tint(0.18, HUE.navy), top: tint(0.7, HUE.security), legs: tint(0.22, HUE.navy), boots: 0.1, collar: tint(0.2, HUE.navy) },
  // Mercenaries: dark green, helmet, pack.
  { id: 'merc', skin: skin(0.7), hair: hair(0.1), hairStyle: 'buzz', head: 'helmet', headTone: tint(0.28, HUE.forest), top: tint(0.24, HUE.forest), vest: tint(0.34, HUE.forest), pouches: tint(0.2, HUE.black), pack: tint(0.32, HUE.coyote), legs: tint(0.26, HUE.forest), boots: 0.08 },
  // Heavy armour in olive over dark clothes.
  { id: 'heavy', skin: skin(0.7), hair: hair(0.1), hairStyle: 'buzz', head: 'fullHelmet', headTone: tint(0.34, HUE.olive), top: tint(0.26, HUE.black), vest: tint(0.42, HUE.olive), pouches: tint(0.3, HUE.black), legs: tint(0.26, HUE.black), boots: 0.08 },
  // Marksman: desert tan.
  { id: 'marksman', skin: skin(0.76), hair: hair(0.3), hairStyle: 'short', head: 'boonie', headTone: tint(0.6, HUE.khaki), top: tint(0.62, HUE.khaki), vest: tint(0.48, HUE.coyote), legs: tint(0.56, HUE.khaki), boots: tint(0.2, HUE.darkWood), pack: tint(0.5, HUE.coyote) },
  // Riot police: dark navy.
  { id: 'riot', skin: skin(0.7), hair: hair(0.1), hairStyle: 'buzz', head: 'riot', headTone: tint(0.16, HUE.navy), top: tint(0.17, HUE.navy), vest: tint(0.27, HUE.navy), legs: tint(0.17, HUE.navy), boots: 0.06 },
  // People who are not fighting.
  { id: 'target', skin: skin(0.8), hair: hair(0.1), hairStyle: 'slick', top: tint(0.92, HUE.cream), legs: tint(0.88, HUE.cream), boots: 0.08, collar: tint(0.12, HUE.crimson) }, // a white suit
  { id: 'hostage', skin: skin(0.82), hair: hair(0.62), hairStyle: 'short', top: tint(0.76, HUE.sky), legs: tint(0.5, HUE.khaki), boots: tint(0.3, HUE.coyote) },
  { id: 'civ0', skin: skin(0.8), hair: hair(0.14), hairStyle: 'long', top: tint(0.56, HUE.crimson), legs: tint(0.3, HUE.denim), boots: 0.18 },
  { id: 'civ1', skin: skin(0.45), hair: hair(0.08), hairStyle: 'short', top: tint(0.3, HUE.navy), legs: tint(0.6, HUE.khaki), boots: tint(0.85, HUE.linen) },
  { id: 'civ2', skin: skin(0.84), hair: hair(0.9), hairStyle: 'bald', top: tint(0.56, HUE.mustard), legs: tint(0.36, HUE.denim), boots: tint(0.24, HUE.darkWood), pack: tint(0.6, HUE.sky) },
];

export const LOOK_ROW: Record<string, number> = Object.fromEntries(LOOKS.map((l, i) => [l.id, i]));

/** Civilians wear one of these, picked by who they are. */
export const CIVILIAN_LOOKS = ['civ0', 'civ1', 'civ2'] as const;

/** A guard dog: a brown coat with a dark saddle and a tan belly, a dark red collar. */
export const DOG_LOOK: Record<'coat' | 'saddle' | 'belly' | 'nose' | 'collar', Tone> = {
  coat: tint(0.42, HUE.coat),
  saddle: tint(0.2, HUE.coat),
  belly: tint(0.66, HUE.coat),
  nose: 0.06,
  collar: tint(0.18, HUE.crimson),
};
