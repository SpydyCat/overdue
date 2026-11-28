// Paid services in the hub: recon for a contract and medical treatment.
export interface ReconData {
  id: 'guards' | 'plans';
  name: string;
  price: number;
  effect: string;
}

export const RECON: ReconData[] = [
  { id: 'guards', name: 'Guard count', price: 40, effect: 'How many guards, what they carry and what armor they wear.' },
  { id: 'plans', name: 'Floor plans', price: 90, effect: 'A map of the building (M in the mission) with the entrances and the objective room marked.' },
];

/** Cost to treat one wound point at the clinic. */
export const MEDICAL = {
  arm: { name: 'Arm wounds', perPoint: 70, effect: 'Aim sways and spreads' },
  leg: { name: 'Leg wounds', perPoint: 70, effect: 'Slow, stumbling' },
  torso: { name: 'Torso (bleeding)', perPoint: 110, effect: 'Bleeding: no sprinting' },
  stomach: { name: 'Gut shots', perPoint: 180, effect: 'Slow, no sprinting, and closer to a lethal gut shot' },
} as const;

export type MedicalZone = keyof typeof MEDICAL;
