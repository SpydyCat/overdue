// The walkable places between missions: your flat (survival mode) and Redwell (extraction mode).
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

/** Redwell: a walled square with shopfronts ('~' is a pile of junk). The gate at the bottom leads out. */
export const TOWN_STATIONS: StationDef[] = [
  { char: 'A', id: 'apartment', label: 'Home', color: 0x7a5a3a },
  { char: 'S', id: 'stash', label: 'Stash & kit', color: 0x5d5a44 },
  { char: 'N', id: 'forecast', label: 'Notice board', color: 0x8a6a3e },
  { char: 'U', id: 'pump', label: 'Town pump', color: 0x4f7f8f },
  { char: 'T', id: 'trader', label: 'Trader', color: 0x8f7a3a },
  { char: 'F', id: 'fence', label: 'Fence stall', color: 0x6a4a6a },
  { char: 'G', id: 'gunsmith', label: 'Gunsmith', color: 0x5b6f7f },
  { char: 'C', id: 'clinic', label: 'Clinic', color: 0xb9c2c9 },
  { char: 'X', id: 'gate', label: 'Town gate', color: 0x6a4a2e },
];

export const TOWN_LAYOUT = [
  '##########################################',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,######,,,,######,,,,######,,,,######,,#',
  '#,,######,,,,######,,,,######,,,,######,,#',
  '#,S##AA##,,,,##TT##,,,,##GG##,,,,##CC##,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,P,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,NN,,,UU,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,FFF,,,,,,,,,,,,,,,,,~~,,,,,#',
  '#,,,,,~~,,,,,,,,,,,,,,,,,,,,,,,,,,~~,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '###################XXXX###################',
];
