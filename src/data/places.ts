// The walkable place between missions: your flat.
// Layout characters are explained in logic/place.ts. Each station letter opens one screen.
import type { StationDef } from '../logic/place';

/** Your flat. Walk to a station and press E. */
export const FLAT_STATIONS: StationDef[] = [
  { char: 'B', id: 'board', label: 'Contract board', color: 0x8a6a3e },
  { char: 'W', id: 'workbench', label: 'Workbench', color: 0x5b6f7f },
  { char: 'L', id: 'presets', label: 'Gun locker', color: 0x4f5a4a },
  { char: 'T', id: 'pawn', label: 'Phone: pawn & loans', color: 0x7a4f4f },
  { char: 'M', id: 'clinic', label: 'Medicine cabinet', color: 0xb9c2c9 },
  { char: 'N', id: 'notes', label: 'Desk: reputation', color: 0x6b5a48 },
  { char: 'D', id: 'door', label: 'Front door (main menu)', color: 0x3e3a36 },
];

/** The campaign's Army envelope, on the kitchen table (HubScene puts it on the layout). */
export const ENVELOPE_STATION: StationDef = { char: 'E', id: 'envelope', label: 'Army envelope', color: 0xc8b98a };

export const FLAT_LAYOUT = [
  '##########################',
  '#..BBB.....LL....WWWW..MM#',
  '#........................#',
  '#==......................#',
  '#==..........====......NN#',
  '#............====......NN#',
  '#........................#',
  'T........................#',
  '#........................#',
  '#===.....................#',
  '#===.........P...........#',
  '#........................#',
  '###########DD#############',
];
