// Who offers contracts. Flavour for now; factions with reputation come in M10.
export interface ClientData {
  name: string;
  kind: 'fixer' | 'security' | 'gang';
}

export const CLIENTS: ClientData[] = [
  { name: 'Marlow (fixer)', kind: 'fixer' },
  { name: 'The Dentist (fixer)', kind: 'fixer' },
  { name: 'Ivy Tran (fixer)', kind: 'fixer' },
  { name: 'Halberd Security', kind: 'security' },
  { name: 'Cordon Group', kind: 'security' },
  { name: 'Northline Risk', kind: 'security' },
  { name: 'Saint Agnes Boys', kind: 'gang' },
  { name: 'The Ninth Street Crew', kind: 'gang' },
  { name: 'Red Lantern', kind: 'gang' },
];
