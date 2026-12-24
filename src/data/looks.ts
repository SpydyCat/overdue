// What each kind of person looks like in the cel-shaded art (src/render3d/figure.ts, art3d/people.ts):
// tones for skin, hair, clothes and kit (muted colours, art3d/tone.ts: each a grey from 0 black to 1
// white, tinted), what they wear on their head, and for the players a neon colour in their eyes
// (light leaks out of them, so you can find yourself; render3d/eyes.ts). Seen from straight above,
// so what reads is the top of the head, the shoulders, the arms and the feet.
import { HUE, tint, type Tone } from '../art3d/tone';

export type HairStyle = 'short' | 'buzz' | 'bald' | 'long' | 'messy' | 'slick';
export type Headgear = 'cap' | 'helmet' | 'fullHelmet' | 'boonie' | 'beanie' | 'riot' | 'santa';

export interface Look {
  id: string;
  skin: Tone;
  hair: Tone;
  hairStyle: HairStyle;
  head?: Headgear;
  headTone?: Tone;
  brim?: Tone; // the fur round a Santa hat, its bobble and the coat's trim
  beard?: Tone;
  top: Tone; // shirt or jacket: torso and sleeves
  sleeves?: Tone; // bare arms (the skin): a vest top
  hands?: Tone; // gloves (the skin if not given)
  jacket?: boolean; // the top hangs past the waist, over the hips (a jacket, not a tucked-in shirt)
  collarUp?: boolean; // a stand-up collar, turned up round the neck
  belt?: Tone; // a belt at the waist (hidden under a jacket)
  vest?: Tone; // a vest or plate carrier over the chest
  pouches?: Tone; // pouches on the vest
  pack?: Tone; // a pack on the back
  collar?: Tone; // a shirt collar and tie (a suit)
  legs: Tone;
  boots: Tone;
  eyes?: number; // a neon colour (0xRRGGBB) the eyes glow with: the players, told apart by it
}

/** Skin and hair, by how light they are. */
const skin = (g: number) => tint(g, HUE.skin);
const hair = (g: number) => tint(g, HUE.hair);

/**
 * You, in every mode: Hoshea Nunn, a sergeant home from the war, doing ugly work to make the rent.
 * A worn, dark field jacket with the collar turned up, a black plate carrier over it, charcoal
 * trousers, black gloves and boots, cropped hair. Nothing bright on him but his eyes.
 */
const P = {
  skin: skin(0.7),
  hair: hair(0.12),
  hairStyle: 'short',
  top: tint(0.3, HUE.olivedrab),
  jacket: true,
  collarUp: true,
  hands: 0.11,
  vest: tint(0.17, HUE.black),
  pouches: tint(0.24, HUE.black),
  legs: tint(0.22, HUE.black),
  boots: 0.08,
} as const;

/** Santa's red, faded and sooty; an accent, so it keeps its colour in a grey level. */
const SANTA_RED: Tone = { color: 0xa3211e, accent: true };

/** One row of the people sheet each, in this order. Players first (P1..P4), then everyone else. */
export const LOOKS: Look[] = [
  // Every player is Hoshea, the same man down to the boots: only the light in his eyes tells them
  // apart, in the co-op HUD colours.
  { id: 'p0', ...P, eyes: 0x5fc4ff },
  { id: 'p1', ...P, eyes: 0xffa53d },
  { id: 'p2', ...P, eyes: 0x8ee05a },
  { id: 'p3', ...P, eyes: 0xd98cf0 },
  // Guards, by tier (config enemyTiers) and role (enemyRoles).
  // Rust fatigues under a dark vest.
  { id: 'grunt', skin: skin(0.72), hair: hair(0.2), hairStyle: 'buzz', head: 'cap', headTone: tint(0.32, HUE.fatigue), top: tint(0.5, HUE.fatigue), vest: tint(0.3, HUE.black), pouches: tint(0.42, HUE.black), belt: 0.14, legs: tint(0.42, HUE.fatigue), boots: 0.15 },
  // A grubby vest top, bare arms, jeans.
  { id: 'tweaker', skin: skin(0.76), hair: hair(0.3), hairStyle: 'messy', top: tint(0.8, HUE.khaki), sleeves: skin(0.76), belt: tint(0.22, HUE.darkWood), legs: tint(0.38, HUE.denim), boots: tint(0.3, HUE.coyote) },
  // Security: a pale blue-grey shirt, dark trousers and tie.
  { id: 'wage', skin: skin(0.52), hair: hair(0.12), hairStyle: 'short', head: 'cap', headTone: tint(0.18, HUE.navy), top: tint(0.7, HUE.security), belt: 0.1, legs: tint(0.22, HUE.navy), boots: 0.1, collar: tint(0.2, HUE.navy) },
  // Mercenaries: dark green, helmet, pack.
  { id: 'merc', skin: skin(0.7), hair: hair(0.1), hairStyle: 'buzz', head: 'helmet', headTone: tint(0.28, HUE.forest), top: tint(0.24, HUE.forest), vest: tint(0.34, HUE.forest), pouches: tint(0.2, HUE.black), pack: tint(0.32, HUE.coyote), hands: 0.14, belt: tint(0.2, HUE.coyote), legs: tint(0.26, HUE.forest), boots: 0.08 },
  // Heavy armour in olive over dark clothes.
  { id: 'heavy', skin: skin(0.7), hair: hair(0.1), hairStyle: 'buzz', head: 'fullHelmet', headTone: tint(0.34, HUE.olive), top: tint(0.26, HUE.black), vest: tint(0.42, HUE.olive), pouches: tint(0.3, HUE.black), hands: 0.14, legs: tint(0.26, HUE.black), boots: 0.08 },
  // Marksman: desert tan.
  { id: 'marksman', skin: skin(0.76), hair: hair(0.3), hairStyle: 'short', head: 'boonie', headTone: tint(0.6, HUE.khaki), top: tint(0.62, HUE.khaki), vest: tint(0.48, HUE.coyote), belt: tint(0.3, HUE.coyote), legs: tint(0.56, HUE.khaki), boots: tint(0.2, HUE.darkWood), pack: tint(0.5, HUE.coyote) },
  // Riot police: dark navy.
  { id: 'riot', skin: skin(0.7), hair: hair(0.1), hairStyle: 'buzz', head: 'riot', headTone: tint(0.16, HUE.navy), top: tint(0.17, HUE.navy), vest: tint(0.27, HUE.navy), hands: 0.08, legs: tint(0.17, HUE.navy), boots: 0.06 },
  // People who are not fighting.
  { id: 'target', skin: skin(0.8), hair: hair(0.1), hairStyle: 'slick', top: tint(0.92, HUE.cream), jacket: true, legs: tint(0.88, HUE.cream), boots: 0.08, collar: tint(0.12, HUE.crimson) }, // a white suit
  { id: 'hostage', skin: skin(0.82), hair: hair(0.42), hairStyle: 'short', top: tint(0.76, HUE.sky), belt: tint(0.2, HUE.darkWood), legs: tint(0.5, HUE.khaki), boots: tint(0.3, HUE.coyote) },
  { id: 'civ0', skin: skin(0.8), hair: hair(0.14), hairStyle: 'long', top: tint(0.56, HUE.crimson), legs: tint(0.3, HUE.denim), boots: 0.18 },
  { id: 'civ1', skin: skin(0.45), hair: hair(0.08), hairStyle: 'short', top: tint(0.3, HUE.navy), jacket: true, legs: tint(0.6, HUE.khaki), boots: tint(0.85, HUE.linen) },
  { id: 'civ2', skin: skin(0.84), hair: hair(0.9), hairStyle: 'bald', top: tint(0.56, HUE.mustard), belt: tint(0.24, HUE.darkWood), legs: tint(0.36, HUE.denim), boots: tint(0.24, HUE.darkWood), pack: tint(0.6, HUE.sky) },
  // ---- Santa Vs the IDF
  // Santa: the red coat, white fur and beard, scorched and worn. The red is his accent: it stays
  // when the level goes grey, so he is never lost in it.
  {
    id: 'santa',
    skin: skin(0.74),
    hair: hair(0.94),
    hairStyle: 'long',
    head: 'santa',
    headTone: SANTA_RED,
    brim: { color: 0xe9e4da, accent: true },
    beard: { color: 0xe9e4da, accent: true },
    top: SANTA_RED,
    jacket: true,
    collarUp: true,
    belt: 0.06,
    hands: 0.09,
    pouches: tint(0.24, HUE.darkWood),
    pack: tint(0.36, HUE.darkWood),
    legs: { color: 0x7c1a1a, accent: true },
    boots: 0.07,
  },
  // The workshop's version: the same man, the suit painted black, a logo where the fur was.
  {
    id: 'rebrand',
    skin: skin(0.74),
    hair: hair(0.94),
    hairStyle: 'long',
    head: 'santa',
    headTone: 0.1,
    brim: 0.3,
    beard: { color: 0xe9e4da, accent: true },
    top: 0.12,
    jacket: true,
    collarUp: true,
    hands: 0.09,
    vest: 0.2,
    pouches: 0.26,
    pack: 0.18,
    legs: 0.14,
    boots: 0.07,
  },
  // The street the sleigh came down in: a repairman, a baker, a doctor and a girl with a bell.
  { id: 'yusuf', skin: skin(0.52), hair: hair(0.1), hairStyle: 'short', top: tint(0.42, HUE.denim), belt: tint(0.24, HUE.darkWood), pouches: tint(0.3, HUE.darkWood), legs: tint(0.34, HUE.khaki), boots: 0.14 },
  { id: 'salma', skin: skin(0.56), hair: tint(0.62, HUE.linen), hairStyle: 'long', top: tint(0.32, HUE.navy), vest: tint(0.8, HUE.linen), legs: tint(0.26, HUE.navy), boots: 0.14 },
  { id: 'hana', skin: skin(0.54), hair: hair(0.12), hairStyle: 'long', top: tint(0.86, HUE.linen), jacket: true, legs: tint(0.4, HUE.sky), boots: 0.7 },
  { id: 'lina', skin: skin(0.56), hair: hair(0.1), hairStyle: 'long', top: tint(0.56, HUE.mustard), legs: tint(0.36, HUE.denim), boots: tint(0.6, HUE.crimson) },
  // ATNAS: the same man in coal, with embers for eyes.
  {
    id: 'atnas',
    skin: skin(0.5),
    hair: hair(0.14),
    hairStyle: 'long',
    head: 'santa',
    headTone: 0.05,
    brim: 0.34,
    beard: 0.16,
    top: 0.07,
    jacket: true,
    collarUp: true,
    hands: { color: 0x8a1410, accent: true },
    pack: 0.12,
    legs: 0.09,
    boots: 0.03,
    eyes: 0xff4a26,
  },
  // Soldiers: tired conscripts in olive, no two kitted out alike.
  { id: 'idf0', skin: skin(0.72), hair: hair(0.18), hairStyle: 'buzz', head: 'helmet', headTone: tint(0.44, HUE.olive), top: tint(0.4, HUE.olive), vest: tint(0.3, HUE.olive), pouches: tint(0.24, HUE.olive), legs: tint(0.38, HUE.olive), boots: tint(0.2, HUE.darkWood) },
  { id: 'idf1', skin: skin(0.56), hair: hair(0.1), hairStyle: 'messy', top: tint(0.46, HUE.olive), belt: tint(0.2, HUE.black), vest: tint(0.22, HUE.black), legs: tint(0.42, HUE.olive), boots: 0.1 },
  { id: 'idf2', skin: skin(0.8), hair: hair(0.44), hairStyle: 'long', head: 'boonie', headTone: tint(0.5, HUE.olive), top: tint(0.42, HUE.olive), pack: tint(0.3, HUE.olive), pouches: tint(0.26, HUE.olive), legs: tint(0.36, HUE.olive), boots: tint(0.24, HUE.darkWood) },
  { id: 'idf3', skin: skin(0.66), hair: hair(0.12), hairStyle: 'short', head: 'beanie', headTone: tint(0.2, HUE.olive), top: tint(0.36, HUE.olive), vest: tint(0.4, HUE.coyote), pouches: tint(0.3, HUE.coyote), legs: tint(0.34, HUE.olive), boots: 0.08 },
  // People in charge: a dark suit, never within reach of the shooting if they can help it.
  { id: 'suit', skin: skin(0.72), hair: hair(0.5), hairStyle: 'slick', top: tint(0.16, HUE.navy), jacket: true, legs: tint(0.14, HUE.navy), boots: 0.05, collar: tint(0.86, HUE.sky) },
];

export const LOOK_ROW: Record<string, number> = Object.fromEntries(LOOKS.map((l, i) => [l.id, i]));

/** Civilians wear one of these, picked by who they are. */
export const CIVILIAN_LOOKS = ['civ0', 'civ1', 'civ2'] as const;

/** A guard dog: a tan coat with a black saddle and mask (a working dog), a dark red collar. */
export const DOG_LOOK: Record<'coat' | 'saddle' | 'belly' | 'nose' | 'collar', Tone> = {
  coat: tint(0.44, HUE.coat),
  saddle: tint(0.11, HUE.coat),
  belly: tint(0.66, HUE.coat),
  nose: 0.06,
  collar: tint(0.18, HUE.crimson),
};
