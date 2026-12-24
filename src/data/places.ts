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

/** Where the sleigh came down (Santa Vs the IDF): a street, a bakery door, and a grave. */
export const CRASH_STATIONS: StationDef[] = [
  { char: 'R', id: 'radio', label: 'Radio: next job', color: 0x8a6a3e },
  { char: 'W', id: 'workbench', label: "Yusuf's workbench", color: 0x5b6f7f },
  { char: 'G', id: 'grave', label: 'Rudolph', color: 0x4a4f58 },
  { char: 'S', id: 'sleigh', label: 'The sleigh', color: 0x7c1a1a },
  { char: 'Y', id: 'yusuf', label: 'Yusuf', color: 0x5a5f6b },
  { char: 'A', id: 'salma', label: 'Salma', color: 0x5a5f6b },
  { char: 'H', id: 'hana', label: 'Dr. Hana', color: 0x5a5f6b },
  { char: 'L', id: 'lina', label: 'Lina', color: 0x5a5f6b },
  { char: 'D', id: 'door', label: 'Bakery door (main menu)', color: 0x3e3a36 },
];

export const CRASH_LAYOUT = [
  '############################',
  '#######....####,,,,#########',
  '#=.A.==....DD,,,,,,,,~~#####',
  '#..........##,,,,,,,,,,,,~##',
  '#..RR......##,,SSSS,,,,,,,~#',
  '#..........,,,,SSSS,,,,,,,,#',
  '#=.....WWW.,,,,SSSS,,,,GG,,#',
  '#=..P......##,,,,,,,,,,GG,,#',
  '######.Y.####,,,,,,,,,,,,,~#',
  '#####~,,,~~,,,,,,,,L,,,,,~~#',
  '####~,,H,,,,,,,,,,,,,,,~~###',
  '####~~,,,,,,~~~,,,,,~~~#####',
  '############################',
];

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
