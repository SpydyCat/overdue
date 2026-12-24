// The machines of Santa Vs the IDF. Machines have armour and health, no body zones: bullets do
// their damage times `bulletMul`, and a present's blast does the work. Hit points are on the same
// scale as bullet damage (a 9mm does about 180, a 5.56 about 360).
import type { ThingName } from '../art3d/things';

export type MachineKind =
  | 'radar' | 'launcher' | 'core' | 'emitter' | 'pylon' | 'spotter' | 'uplink' | 'sprayer' | 'projector'
  | 'node' | 'vending' | 'belt' | 'booth' | 'scanner' | 'podium' | 'claim' | 'mecha' | 'truck';

/** How a machine attacks. Every attack shows itself first (config `santa`). */
export type MachineAttack = 'rocket' | 'volley' | 'beam' | 'drones' | 'soldiers' | 'mecha';

export interface MachineData {
  id: MachineKind;
  name: string;
  art: ThingName;
  /** Tiles across: 1, or 3 for the big ones. It blocks that much ground. */
  size: 1 | 3;
  hp: number;
  /** Bullet damage counts this much. 0: only presents hurt it. */
  bulletMul: number;
  attack?: MachineAttack;
  /** Seconds between attacks, and how far it reaches (tiles). */
  every?: number;
  range?: number;
  /** Yours: guards shoot at it and you lose if it goes. */
  friendly?: true;
}

const list: MachineData[] = [
  { id: 'radar', name: 'Radar', art: 'radar', size: 1, hp: 2200, bulletMul: 0.7, attack: 'drones', every: 8, range: 26 },
  { id: 'launcher', name: 'Launcher', art: 'launcher', size: 1, hp: 2600, bulletMul: 0.35, attack: 'rocket', every: 5.5, range: 24 },
  { id: 'core', name: 'The Iron Dome', art: 'core', size: 3, hp: 5400, bulletMul: 0.15, attack: 'volley', every: 6, range: 26 },
  { id: 'emitter', name: 'Silence tower', art: 'emitter', size: 1, hp: 2200, bulletMul: 0.5 },
  { id: 'pylon', name: 'EMP pylon', art: 'emitter', size: 1, hp: 1800, bulletMul: 0.6 },
  { id: 'spotter', name: 'Ground spotter', art: 'spotter', size: 1, hp: 1500, bulletMul: 0.9, attack: 'beam', every: 4.6, range: 20 },
  { id: 'uplink', name: 'Orbital uplink', art: 'uplink', size: 3, hp: 5400, bulletMul: 0.15, attack: 'drones', every: 11, range: 40 },
  { id: 'sprayer', name: 'Rebranding rig', art: 'sprayer', size: 1, hp: 1600, bulletMul: 0.7 },
  { id: 'projector', name: 'Projector', art: 'projector', size: 1, hp: 700, bulletMul: 1 },
  { id: 'node', name: 'Supply node', art: 'node', size: 1, hp: 2400, bulletMul: 0.4 },
  { id: 'vending', name: '[FOREIGN_PATRON]', art: 'vending', size: 3, hp: 9000, bulletMul: 0.25, attack: 'soldiers', every: 13, range: 40 },
  { id: 'belt', name: 'Supply line', art: 'belt', size: 1, hp: 1800, bulletMul: 0.5 },
  { id: 'booth', name: 'Expo booth', art: 'booth', size: 1, hp: 1500, bulletMul: 0.8 },
  { id: 'scanner', name: 'Present scanner', art: 'scanner', size: 1, hp: 1400, bulletMul: 1 },
  { id: 'podium', name: 'Podium', art: 'podium', size: 1, hp: 900, bulletMul: 1 },
  { id: 'claim', name: 'Claim post', art: 'claim', size: 1, hp: 500, bulletMul: 1 },
  { id: 'mecha', name: '[MECHA_PREMIER]', art: 'mecha', size: 3, hp: 11000, bulletMul: 0.3, attack: 'mecha', every: 4.2, range: 40 },
  { id: 'truck', name: 'The present truck', art: 'truck', size: 1, hp: 5200, bulletMul: 0.5, friendly: true },
];

export const MACHINES = Object.fromEntries(list.map((m) => [m.id, m])) as Record<MachineKind, MachineData>;
