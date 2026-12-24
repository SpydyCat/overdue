// Calibers and ammo variants, from WEAPONS_AND_ARMOR.md. Distances are in tiles.
// There is one gun: any chambering fits any build. The family says which reference barrel the
// caliber's numbers are measured from and which box it is sold in.
export type CaliberFamily = 'rifle' | 'pistol' | 'shotgun';
export type CaliberClass = 'intermediate' | 'full-power' | 'standard' | 'heavy' | 'shell';

export interface CaliberData {
  id: string;
  name: string;
  family: CaliberFamily;
  class: CaliberClass;
  power: number; // bullet weight and build: hit damage = power x velocity / 100 (per pellet for shells)
  velocity: number; // m/s from the family's reference barrel (16 in rifle, 4.5 in pistol, 18 in shotgun)
  speed: number; // tiles per second the bullet travels on screen, at the reference velocity
  range: number; // tiles
  noise: number; // tiles
  recoil: number; // multiplier on the weapon's recoil
  price: number; // per round, FMJ
  nativeSubsonic?: boolean; // suppressors work as if every round were subsonic
}

export const CALIBERS: Record<string, CaliberData> = {
  '556': { id: '556', name: '5.56x45mm', family: 'rifle', class: 'intermediate', power: 40, velocity: 900, speed: 95, range: 24, noise: 16, recoil: 1.0, price: 1.2 },
  '762x39': { id: '762x39', name: '7.62x39mm', family: 'rifle', class: 'intermediate', power: 60, velocity: 730, speed: 78, range: 22, noise: 17, recoil: 1.25, price: 1.4 },
  '300blk': { id: '300blk', name: '.300 Blackout', family: 'rifle', class: 'intermediate', power: 50, velocity: 670, speed: 85, range: 20, noise: 14, recoil: 0.95, price: 1.8 },
  '762x51': { id: '762x51', name: '7.62x51mm', family: 'rifle', class: 'full-power', power: 75, velocity: 830, speed: 105, range: 34, noise: 20, recoil: 1.7, price: 2.6 },
  '9mm': { id: '9mm', name: '9mm Luger', family: 'pistol', class: 'standard', power: 50, velocity: 360, speed: 55, range: 14, noise: 9, recoil: 1.0, price: 0.8 },
  '45acp': { id: '45acp', name: '.45 ACP', family: 'pistol', class: 'standard', power: 80, velocity: 255, speed: 40, range: 12, noise: 8, recoil: 1.2, price: 1.2, nativeSubsonic: true },
  '57': { id: '57', name: '5.7x28mm', family: 'pistol', class: 'standard', power: 25, velocity: 600, speed: 85, range: 16, noise: 10, recoil: 0.7, price: 1.8 },
  '10mm': { id: '10mm', name: '10mm Auto', family: 'pistol', class: 'heavy', power: 60, velocity: 400, speed: 60, range: 15, noise: 11, recoil: 1.5, price: 1.5 },
  '44mag': { id: '44mag', name: '.44 Magnum', family: 'pistol', class: 'heavy', power: 100, velocity: 420, speed: 70, range: 17, noise: 14, recoil: 2.2, price: 2.5 },
  // Power is per buckshot pellet; each shell picks its own pellets and power (see the 12 gauge shells).
  '12ga': { id: '12ga', name: '12 gauge', family: 'shotgun', class: 'shell', power: 30, velocity: 400, speed: 60, range: 10, noise: 18, recoil: 1.9, price: 1.5 },
  // Santa Vs the IDF only: what the workshop bored the sleigh's launcher out to.
  present: { id: 'present', name: '40mm present', family: 'shotgun', class: 'shell', power: 45, velocity: 160, speed: 24, range: 15, noise: 13, recoil: 2.0, price: 4 },
};

/** Reference barrel length per family: a caliber's velocity and range are measured from it. */
export const REF_BARREL: Record<CaliberFamily, number> = { rifle: 16, pistol: 4.5, shotgun: 18 };

/** Share of a magazine's listed capacity each class of round fills (rounded down, at least 1). */
export const MAG_SHARE: Record<CaliberClass, number> = { intermediate: 1, standard: 1, 'full-power': 2 / 3, heavy: 2 / 3, shell: 1 / 4 };

export interface AmmoVariantData {
  id: string;
  name: string;
  short: string;
  priceMul: number;
  powerMul?: number; // multiplier on the caliber's power (damage to flesh)
  powerMulFor?: Record<string, number>; // per-caliber override of powerMul (heavy subsonic .300 Blackout)
  armorMul?: number; // how hard armor slows it: 0.6 = armor takes off 40% less speed
  maxVelocity?: number; // m/s cap (subsonic)
  /** Percentage modifiers, as fractions. Negative noise is a reduction (multiplies). Speed is muzzle velocity. */
  mods?: { range?: number; speed?: number; noise?: number; recoil?: number };
  bleed?: number; // multiplier on limb bleeding
  subsonic?: boolean; // suppressors use their subsonic numbers
  lessLethal?: boolean; // never lethal; any intact armor stops it
  tranq?: boolean; // a dart: no wound, the target falls asleep a moment later
  wear?: number; // multiplier on suppressor wear per shot
  pellets?: number; // shells: projectiles per shot (1 if unset)
  cone?: number; // shells: degrees the pellets spread over (full cone), on top of the aim spread
  breach?: boolean; // blows a closed door open when it hits one
  /** Goes off on whatever it hits: a frag's blast, tiles out (Santa's presents). */
  blast?: { lethal: number; wound: number; noise: number };
  /** Bursts into a flash and a jingle: stuns whoever sees it this close, in tiles. */
  jingle?: number;
  effect: string; // for the shop
}

export const AMMO_VARIANTS: Record<string, AmmoVariantData> = {
  fmj: { id: 'fmj', name: 'Full metal jacket', short: 'FMJ', priceMul: 1.0, effect: 'The baseline.' },
  hp: { id: 'hp', name: 'Hollow point', short: 'HP', priceMul: 1.3, powerMul: 1.2, armorMul: 1.5, bleed: 1.5, effect: 'Damage +20%, limb bleeding +50%. Armor slows it 50% more.' },
  ap: { id: 'ap', name: 'Armor piercing', short: 'AP', priceMul: 2.2, powerMul: 0.8, armorMul: 0.6, effect: 'Armor slows it 40% less. Damage -20%.' },
  subsonic: {
    id: 'subsonic',
    name: 'Subsonic',
    short: 'SUB',
    priceMul: 1.4,
    maxVelocity: 320,
    powerMulFor: { '300blk': 1.8 },
    subsonic: true,
    mods: { noise: -0.35, range: -0.25 },
    effect: 'Noise -35%, suppressors work much better. Range -25%. Velocity capped at 320 m/s (.300 Blackout fires a heavier bullet to make up for it).',
  },
  plusp: {
    id: 'plusp',
    name: 'Overpressure (+P)',
    short: '+P',
    priceMul: 1.5,
    mods: { speed: 0.12, range: 0.1, noise: 0.1, recoil: 0.15 },
    wear: 1.5,
    effect: 'Velocity +12%, range +10%, noise +10%, recoil +15%. Suppressors wear 50% faster.',
  },
  ll: {
    id: 'll',
    name: 'Rubber (less-lethal)',
    short: 'RUB',
    priceMul: 1.8,
    lessLethal: true,
    bleed: 0,
    mods: { range: -0.5 },
    effect: 'Never lethal, no bleeding; any armor stops it. Head, chest or stomach hits knock down for 4 s. Range -50%.',
  },
  tranq: {
    id: 'tranq',
    name: 'Tranquilizer dart',
    short: 'TRQ',
    priceMul: 2.5,
    lessLethal: true,
    tranq: true,
    bleed: 0,
    mods: { range: -0.45, speed: -0.55, noise: -0.6 },
    effect: 'Quiet. A hit on bare skin puts the target to sleep after a few seconds, for a long time. Any armor stops it: aim for bare limbs. Slow, short range.',
  },
};

/** 12 gauge shells. Power multiplies the caliber's per-pellet 30. */
const SHELLS: Record<string, AmmoVariantData> = {
  buck: {
    id: 'buck',
    name: 'Buckshot',
    short: 'BUCK',
    priceMul: 1.0,
    pellets: 8,
    cone: 9,
    armorMul: 1.4,
    effect: '8 pellets in a wide cone. Deadly up close, falls off fast, armor stops pellets easily.',
  },
  bird: {
    id: 'bird',
    name: 'Birdshot',
    short: 'BIRD',
    priceMul: 0.6,
    pellets: 20,
    cone: 13,
    powerMul: 0.2,
    armorMul: 2,
    bleed: 0.6,
    mods: { range: -0.3 },
    effect: '20 weak pellets. Rarely kills: wounds arms and legs and spoils aim. Any armor shrugs it off. Range -30%.',
  },
  slug: {
    id: 'slug',
    name: 'Slug',
    short: 'SLUG',
    priceMul: 1.6,
    powerMul: 3.7,
    armorMul: 0.9,
    mods: { range: 0.6, recoil: 0.15 },
    effect: 'One heavy lead slug: hits harder than any rifle round, goes into armor well. Range +60%, recoil +15%.',
  },
  flechette: {
    id: 'flechette',
    name: 'Flechette',
    short: 'FLCH',
    priceMul: 2.4,
    pellets: 10,
    cone: 6,
    powerMul: 0.97,
    armorMul: 0.5,
    mods: { range: 0.2 },
    effect: '10 steel darts in a tight cone. Armor slows them half as much. Range +20%. Expensive.',
  },
  rubberbuck: {
    id: 'rubberbuck',
    name: 'Rubber buckshot',
    short: 'RBUCK',
    priceMul: 1.5,
    pellets: 6,
    cone: 10,
    lessLethal: true,
    bleed: 0,
    mods: { range: -0.4 },
    effect: '6 rubber balls. Never lethal; head, chest or stomach hits knock down. Any armor stops them. Range -40%.',
  },
  breach: {
    id: 'breach',
    name: 'Breaching round',
    short: 'BRCH',
    priceMul: 2.0,
    powerMul: 0.67,
    armorMul: 3,
    breach: true,
    mods: { range: -0.85, noise: 0.2 },
    effect: 'Blows a closed door open. Crumbles to powder after a tile or so: weak against people, useless against armor. Loud.',
  },
};

/** What the present launcher is loaded with: one launcher, three wrappings. */
const PRESENTS: Record<string, AmmoVariantData> = {
  gift: {
    id: 'gift',
    name: 'Wrapped present',
    short: 'GIFT',
    priceMul: 1,
    powerMul: 0.4,
    armorMul: 3,
    breach: true,
    blast: { lethal: 1.7, wound: 3, noise: 22 },
    effect: 'Explodes on contact. The answer to armor, machines and closed doors. Mind your own toes.',
  },
  coal: {
    id: 'coal',
    name: 'Lump of coal',
    short: 'COAL',
    priceMul: 0.8,
    powerMul: 1.9,
    armorMul: 0.45,
    bleed: 1.2,
    mods: { range: 0.2, noise: -0.2 },
    effect: 'For the naughty list. No blast: one heavy lump that armor hardly slows.',
  },
  jingle: {
    id: 'jingle',
    name: 'Jingle bells',
    short: 'BELLS',
    priceMul: 1.2,
    powerMul: 0.2,
    armorMul: 3,
    lessLethal: true,
    bleed: 0,
    jingle: 3.6,
    effect: 'Bursts into light and noise: stuns everyone who sees it close up. Never lethal.',
  },
};
Object.assign(AMMO_VARIANTS, SHELLS, PRESENTS);

/** Which variants are sold for which caliber. The first is the default load. */
export const AMMO_AVAILABLE: Record<string, string[]> = {
  '556': ['fmj', 'hp', 'ap', 'subsonic', 'plusp', 'll', 'tranq'],
  '762x39': ['fmj', 'hp', 'ap', 'subsonic', 'plusp', 'll', 'tranq'],
  '300blk': ['fmj', 'hp', 'ap', 'subsonic', 'll', 'tranq'],
  '762x51': ['fmj', 'hp', 'ap', 'plusp', 'll'],
  '9mm': ['fmj', 'hp', 'ap', 'subsonic', 'plusp', 'll', 'tranq'],
  '45acp': ['fmj', 'hp', 'plusp', 'll', 'tranq'], // natively subsonic: no separate subsonic variant
  '57': ['fmj', 'hp', 'ap', 'll'],
  '10mm': ['fmj', 'hp', 'ap', 'subsonic', 'plusp', 'll', 'tranq'],
  '44mag': ['fmj', 'hp', 'ap', 'll'],
  '12ga': ['buck', 'bird', 'slug', 'flechette', 'rubberbuck', 'breach'],
  present: ['gift', 'coal', 'jingle'],
};

/** What a caliber loads by default (and falls back to when a variant is not made for it). */
export const defaultAmmo = (caliber: string): string => AMMO_AVAILABLE[caliber][0];

/** Rounds in a box, by family. */
export const BOX_SIZE: Record<CaliberFamily, number> = { rifle: 30, pistol: 50, shotgun: 25 };
export const boxSize = (caliber: string): number => (caliber === 'present' ? PRESENT_BOX : BOX_SIZE[CALIBERS[caliber].family]);
/** Presents are big: fewer to a box. */
const PRESENT_BOX = 8;

export const ammoKey = (caliber: string, variant: string) => `${caliber}:${variant}`;

export function pricePerRound(caliber: string, variant: string): number {
  return CALIBERS[caliber].price * AMMO_VARIANTS[variant].priceMul;
}
