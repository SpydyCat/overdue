// Loot that can be found lying around buildings.
export interface LootData {
  id: string;
  name: string;
  value: number; // cash
  weight: number; // relative chance when placing loot
}

export const LOOT: LootData[] = [
  { id: 'cash-small', name: 'Loose cash', value: 40, weight: 6 },
  { id: 'watch', name: 'Watch', value: 120, weight: 3 },
  { id: 'cash-stack', name: 'Cash stack', value: 300, weight: 1 },
];
