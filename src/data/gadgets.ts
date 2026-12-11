// Gadgets: one slot, used with G in a mission. Throwables and medkits are used up; the taser is
// bought once and recharges between missions. Tunables (ranges, timings) are in CONFIG.gadgets.
export interface GadgetData {
  id: 'frag' | 'flash' | 'taser' | 'medkit' | 'breach';
  name: string;
  price: number;
  carry: number; // most you take into one mission (consumables)
  consumable: boolean;
  lethal: boolean;
  effect: string;
}

export const GADGETS: GadgetData[] = [
  {
    id: 'frag',
    name: 'Frag grenade',
    price: 80,
    carry: 3,
    consumable: true,
    lethal: true,
    effect: 'Thrown at the cursor, bursts after a short fuse. Kills anyone close who is not behind a wall and wounds those further out. Very loud.',
  },
  {
    id: 'flash',
    name: 'Flashbang',
    price: 55,
    carry: 3,
    consumable: true,
    lethal: false,
    effect: 'Thrown at the cursor. Everyone who can see the bang is stunned for 5 s: tie them up or slip past. Non-lethal. Do not look at it yourself.',
  },
  {
    id: 'taser',
    name: 'Taser',
    price: 450,
    carry: 1,
    consumable: false,
    lethal: false,
    effect: 'Bought once. 3 shots a mission at up to 4.5 tiles. Drops whoever it hits for 10 s, through armor. Non-lethal and nearly silent.',
  },
  {
    id: 'medkit',
    name: 'Medkit',
    price: 90,
    carry: 2,
    consumable: true,
    lethal: false,
    effect: 'Hold G for 3 s: stops the bleeding and heals 3 wound points, gut shots first. Treats wounds you carry from earlier days too.',
  },
  {
    id: 'breach',
    name: 'Door charge',
    price: 70,
    carry: 3,
    consumable: true,
    lethal: false,
    effect: 'G at a closed door: blows it off its hinges after 2 s, locked and security doors too. Stuns everyone just behind it for 4 s. Stand clear. Very loud.',
  },
];

export const GADGET: Record<string, GadgetData> = Object.fromEntries(GADGETS.map((g) => [g.id, g]));
