// The story's hand-built levels: what each floor plan in LEVELS.md cannot show. The plans
// themselves are read from LEVELS.md (logic/plan.ts turns them into maps); the write-up under each
// plan is where these notes come from. Guard notes are keyed by the guard's plan tile, "x,y".
// Each level has a fixed seed code, so a story job's seed always gives its hand-built building.
import type { LevelSpec } from '../logic/plan';

export const LEVELS: LevelSpec[] = [
  {
    plan: 'job1',
    code: 'CARMEL',
    name: 'Carmel Loans',
    tiers: ['wage', 'tweaker'],
    lit: '135',
    lamps: [[8, 21], [24, 21], [40, 22]],
    guards: {
      '14,15': { facing: 90, tier: 'wage' }, // the counter man, looking out through the shop windows
      '12,6': { route: [[21, 5]] }, // the smoker: back door to the dumpster and back
      '25,11': { route: [[26, 15], [26, 18], [26, 15]] }, // office, corridor, back office door
      '31,15': { facing: 270 }, // by the book
    },
    moments: { camera: 'A camera. Stay out of the cone.' },
  },
  {
    plan: 'job2',
    code: 'SPLAGE',
    name: 'The cold store, rail yard',
    tiers: ['tweaker'],
    lit: '13',
    lamps: [[25, 20], [31, 20]],
    guards: {
      '23,21': { facing: 90 },
      '27,21': { facing: 90 },
      '19,8': { facing: 0 }, // facing the door to the warehouse
      '34,10': { facing: 180 }, // the cold room door, facing the warehouse floor
      '29,10': { route: [[29, 17], [18, 17], [18, 10]] }, // between the pallet stacks
      '40,24': { route: [[10, 24]] }, // the flashlight, between the dock and the boxcars
    },
  },
  {
    plan: 'job3',
    code: 'ESHCLB',
    name: 'Club Eshcol',
    tiers: ['wage', 'grunt'],
    lit: '123458',
    lamps: [[14, 30], [28, 31], [44, 31]],
    publicRooms: 'out679',
    guards: {
      '25,29': { passive: true, facing: 90 }, // bouncers
      '30,29': { passive: true, facing: 90 },
      '31,24': { passive: true }, // the foyer
      '17,21': { passive: true }, // the edge of the dance floor
      '40,18': { passive: true, facing: 180 }, // the VIP door
      '50,7': { facing: 180 }, // Jael's bodyguards face the room
      '51,12': { facing: 180 },
      '33,12': { route: [[40, 12], [28, 12]] }, // the VIP host: lounge door, corridor, toilets
    },
    cameras: { '40,13': 180 },
    moments: { enter: { room: '8', text: "Jael doesn't look up.", unseen: true } },
  },
  {
    plan: 'job4',
    code: 'SCARLT',
    name: 'The Scarlet Motor Inn',
    tiers: ['tweaker', 'wage'],
    lit: '124',
    lamps: [[20, 24], [34, 26], [50, 24]],
    guards: {
      '24,24': { route: [[24, 26], [52, 26]] }, // walks the car park
      '42,25': { facing: 220 }, // leans on a car, watching room 5's door
    },
    moments: { free: '"You\'re not with them."', extract: '"I owe you."' },
  },
  {
    plan: 'job5',
    code: 'NEBHSE',
    name: "The Clerk's house",
    tiers: ['grunt'],
    lit: '6',
    lamps: [[26, 36], [20, 30], [36, 30], [50, 30], [32, 34]],
    guards: {
      '20,29': { route: [[50, 29]] }, // walks the terrace
      '22,15': { facing: 0 }, // at the console
      '46,20': { facing: 180 }, // outside the study, facing the corridor
      '22,6': { route: [[8, 6], [22, 10]] }, // dogs walk the garden
      '50,6': { route: [[56, 10], [50, 11]] },
    },
  },
  {
    plan: 'job6',
    code: 'PYER4A',
    name: "Baal's counting house, Pier 4",
    tiers: ['grunt'],
    lit: '456',
    lamps: [[8, 21], [16, 21], [26, 21], [36, 21]],
    guards: {
      '30,18': { facing: 180 }, // the marksman, his laser down the road
      '20,21': { facing: 180 }, // the heavy behind the sandbags
      '10,19': { facing: 180 },
      '10,23': { facing: 180 },
      '14,16': { facing: 180 },
      '15,24': { facing: 180 },
      '60,27': { facing: 0 }, // the smoker looks at the water
      '28,16': { route: [[42, 16], [8, 16]] }, // two walking the lanes
      '42,27': { route: [[42, 15]] },
    },
    moments: { near: '"That\'s not two old men."', detonate: 'Radio: "They came in from the water."' },
  },
  {
    plan: 'job7',
    code: 'ACHRCT',
    name: 'Achor Court',
    tiers: ['wage', 'grunt'],
    lit: '7',
    lamps: [[8, 22], [20, 22], [32, 22], [44, 22], [56, 22], [34, 38], [50, 42]],
    guards: {
      '20,21': { facing: 180 }, // watching the tenants lined up against the wall
    },
    moments: { enter: { room: '3', text: 'Somebody has been through your things.' } },
  },
  {
    plan: 'job8',
    code: 'HAZRDP',
    name: "Halberd's depot, Hazor Road",
    tiers: ['grunt', 'grunt', 'merc'],
    roleTier: 'merc',
    lit: '48',
    lamps: [[30, 25], [46, 25], [30, 33], [46, 33], [38, 45]],
    guards: {
      '30,28': { route: [[46, 28]] }, // walking the parade ground
      '46,31': { route: [[30, 31]] },
      '32,44': { facing: 0 }, // the watchtower, windows on the gate
      '37,45': { facing: 90 },
      '39,45': { facing: 90 },
      '61,18': { route: [[56, 18], [66, 19]] }, // the loose dog
    },
  },
  {
    plan: 'job9',
    code: 'GBEN9S',
    name: 'Gibeon Street precinct',
    tiers: ['wage', 'grunt'],
    lit: '236789',
    lamps: [[15, 38], [33, 38], [50, 38]],
    guards: {
      '29,5': { route: [[50, 5], [10, 5]] }, // walks the impound lot
    },
    moments: { free: '"{hosh}?"' },
  },
  {
    plan: 'job10',
    code: 'JERCHT',
    name: 'Jericho Tower, the top floor',
    tiers: ['merc'],
    lit: '156',
    finale: true,
    lockersShut: true, // Baal's armory stays locked until the epilogue
    guards: {
      '14,17': { facing: 180 }, // the lobby, facing the elevator
      '14,26': { facing: 180 },
      '15,21': { facing: 180 },
      '16,23': { facing: 180 },
      '47,28': { facing: 180 }, // the marksman across the gallery
      '66,34': { route: [[66, 40], [12, 40]] }, // walks the terrace
    },
  },
  {
    plan: 'epilogue',
    code: 'LETNNE',
    name: 'Jericho in lockdown',
    tiers: ['merc'],
    lit: '156',
    lockdown: true,
    guards: {
      '52,24': { tier: 'tweaker' }, // the household, armed from the ready room
      '52,29': { tier: 'tweaker' },
      '14,29': { tier: 'tweaker' },
    },
    moments: { start: 'Jericho locks down. Let none escape.' },
  },
];

export const LEVEL_BY_CODE: Record<string, LevelSpec> = Object.fromEntries(LEVELS.map((l) => [l.code, l]));
export const LEVEL_BY_PLAN: Record<string, LevelSpec> = Object.fromEntries(LEVELS.map((l) => [l.plan, l]));
