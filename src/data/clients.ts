// Who offers contracts. Every client belongs to one of three factions (data/factions.ts).
export interface ClientData {
  name: string;
  kind: 'fixer' | 'security' | 'gang';
  faction: string;
}

export const CLIENTS: ClientData[] = [
  { name: 'Marlow (fixer)', kind: 'fixer', faction: 'exchange' },
  { name: 'Ivy Tran (fixer)', kind: 'fixer', faction: 'exchange' },
  { name: 'Saint Agnes Boys', kind: 'gang', faction: 'exchange' },
  { name: 'Halberd Security', kind: 'security', faction: 'halberd' },
  { name: 'Cordon Group', kind: 'security', faction: 'halberd' },
  { name: 'Northline Risk', kind: 'security', faction: 'halberd' },
  { name: 'The Dentist (fixer)', kind: 'fixer', faction: 'lantern' },
  { name: 'The Ninth Street Crew', kind: 'gang', faction: 'lantern' },
  { name: 'Red Lantern', kind: 'gang', faction: 'lantern' },
];
