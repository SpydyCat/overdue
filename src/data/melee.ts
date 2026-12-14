// Melee weapons: one in the melee slot. Hold it with 3 and swing with the shoot button, or swing it
// any time with V. No ammo. Rules in logic/melee.ts.
//
// From behind, or on someone already down, stunned, asleep or giving up:
//   lethal: a kill.        not lethal: out cold for `knockout` s (they can be tied up, or woken by a colleague).
// From the front:
//   lethal: a wound in a random body zone (head and chest kill); armor that slows a round by at least
//           `pierce` m/s stops it.
//   not lethal: down for `stun` s; hit them again while they are down to knock them out.
// A raised riot shield stops any swing from the front.
export interface MeleeData {
  id: 'knife' | 'machete' | 'baton' | 'sap';
  name: string;
  price: number;
  lethal: boolean;
  reach: number; // px beyond the target's edge
  cone: number; // rad, the arc in front of you that a swing covers
  cooldown: number; // s between swings
  noise: number; // tiles, heard where the swing lands
  severity: number; // lethal: wound severity from the front (1..3)
  bleed: number; // lethal: bleeding multiplier
  pierce: number; // lethal: armor slowing a round by at least this much (m/s) stops it from the front
  stun: number; // not lethal: s down from a front hit
  knockout: number; // not lethal: s out cold from behind, or on someone already down
  color: number; // drawn in hand
  length: number; // px drawn in hand
  concealable: boolean; // fits under a jacket (concealment: put your weapons away)
  effect: string;
}

export const MELEE: MeleeData[] = [
  {
    id: 'knife',
    name: 'Knife',
    price: 40,
    lethal: true,
    reach: 30,
    cone: 1.3,
    cooldown: 0.55,
    noise: 0.5,
    severity: 2,
    bleed: 1,
    pierce: 400,
    stun: 0,
    knockout: 0,
    color: 0xb8bec6,
    length: 8,
    concealable: true,
    effect: 'You start every run with one. Silent. A kill from behind; from the front a deep cut that kills if it finds the head or chest. Tier 2 armor and up stops it.',
  },
  {
    id: 'machete',
    name: 'Machete',
    price: 160,
    lethal: true,
    reach: 42,
    cone: 1.6,
    cooldown: 0.9,
    noise: 1.5,
    severity: 3,
    bleed: 2,
    pierce: 600,
    stun: 0,
    knockout: 0,
    color: 0x9aa3a8,
    length: 15,
    concealable: false,
    effect: 'Longer reach and a heavier blow: from the front it cuts through tier 2 armor and leaves deep wounds. Slower, and not quite silent.',
  },
  {
    id: 'baton',
    name: 'Baton',
    price: 90,
    lethal: false,
    reach: 38,
    cone: 1.4,
    cooldown: 0.75,
    noise: 1.5,
    severity: 0,
    bleed: 0,
    pierce: 0,
    stun: 2.5,
    knockout: 60,
    color: 0x2a2a2e,
    length: 13,
    concealable: true,
    effect: 'Non-lethal. From behind they are out cold for a minute; from the front they go down for 2.5 s, and a second blow while they are down knocks them out.',
  },
  {
    id: 'sap',
    name: 'Sap',
    price: 140,
    lethal: false,
    reach: 26,
    cone: 1.1,
    cooldown: 0.5,
    noise: 0.5,
    severity: 0,
    bleed: 0,
    pierce: 0,
    stun: 0.8,
    knockout: 90,
    color: 0x4a3a2e,
    length: 7,
    concealable: true,
    effect: 'Non-lethal and quiet. Made for coming up behind someone: out cold for a minute and a half. Short reach, and from the front it barely staggers them.',
  },
];

export const MELEE_BY_ID: Record<string, MeleeData> = Object.fromEntries(MELEE.map((m) => [m.id, m]));

/** What every new run, and every single map, carries. */
export const STARTING_MELEE = 'knife';
