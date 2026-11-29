// Calibers and ammo variants, from WEAPONS_AND_ARMOR.md. Distances are in tiles.
export type WeaponKind = 'rifle' | 'pistol';
export type CaliberClass = 'intermediate' | 'full-power' | 'standard' | 'heavy';

export interface CaliberData {
  id: string;
  name: string;
  weapon: WeaponKind;
  class: CaliberClass;
  power: number; // bullet weight and build: hit damage = power x velocity / 100
  velocity: number; // m/s from the reference barrel (16 in rifle, 4.5 in pistol)
  speed: number; // tiles per second the bullet travels on screen, at the reference velocity
  range: number; // tiles
  noise: number; // tiles
  recoil: number; // multiplier on the weapon's recoil
  price: number; // per round, FMJ
  nativeSubsonic?: boolean; // suppressors work as if every round were subsonic
}

export const CALIBERS: Record<string, CaliberData> = {
  '556': { id: '556', name: '5.56x45mm', weapon: 'rifle', class: 'intermediate', power: 40, velocity: 900, speed: 95, range: 24, noise: 16, recoil: 1.0, price: 1.2 },
  '762x39': { id: '762x39', name: '7.62x39mm', weapon: 'rifle', class: 'intermediate', power: 60, velocity: 730, speed: 78, range: 22, noise: 17, recoil: 1.25, price: 1.4 },
  '300blk': { id: '300blk', name: '.300 Blackout', weapon: 'rifle', class: 'intermediate', power: 50, velocity: 670, speed: 85, range: 20, noise: 14, recoil: 0.95, price: 1.8 },
  '762x51': { id: '762x51', name: '7.62x51mm', weapon: 'rifle', class: 'full-power', power: 75, velocity: 830, speed: 105, range: 34, noise: 20, recoil: 1.7, price: 2.6 },
  '9mm': { id: '9mm', name: '9mm Luger', weapon: 'pistol', class: 'standard', power: 50, velocity: 360, speed: 55, range: 14, noise: 9, recoil: 1.0, price: 0.8 },
  '45acp': { id: '45acp', name: '.45 ACP', weapon: 'pistol', class: 'standard', power: 80, velocity: 255, speed: 40, range: 12, noise: 8, recoil: 1.2, price: 1.2, nativeSubsonic: true },
  '57': { id: '57', name: '5.7x28mm', weapon: 'pistol', class: 'standard', power: 25, velocity: 600, speed: 85, range: 16, noise: 10, recoil: 0.7, price: 1.8 },
  '10mm': { id: '10mm', name: '10mm Auto', weapon: 'pistol', class: 'heavy', power: 60, velocity: 400, speed: 60, range: 15, noise: 11, recoil: 1.5, price: 1.5 },
  '44mag': { id: '44mag', name: '.44 Magnum', weapon: 'pistol', class: 'heavy', power: 100, velocity: 420, speed: 70, range: 17, noise: 14, recoil: 2.2, price: 2.5 },
};

/** Full-power and heavy magazines hold this share of the listed capacity, rounded down. */
export const BIG_CLASS_MAG_SHARE = 2 / 3;
export const BIG_CLASSES: CaliberClass[] = ['full-power', 'heavy'];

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

/** Which variants are sold for which caliber. */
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
};

/** Rounds in a box. */
export const BOX_SIZE: Record<WeaponKind, number> = { rifle: 30, pistol: 50 };

export const ammoKey = (caliber: string, variant: string) => `${caliber}:${variant}`;

export function pricePerRound(caliber: string, variant: string): number {
  return CALIBERS[caliber].price * AMMO_VARIANTS[variant].priceMul;
}
