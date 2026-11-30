// The map format the game plays on. Buildings are generated into this format by
// logic/building.ts from the prefabs in data/prefabs.ts. Row legend:
//   #  wall or furniture
//   %  outdoor cover (cars, bins): blocks like a wall
//   ,  outdoor ground
//   D  door (starts closed)
//   P  player spawn (outdoors)
//   X  extraction point (outdoors)
//   anything else is indoor floor
// Guards are listed in tile coordinates (col, row). Facing is in degrees, 0 = east,
// 90 = south. A guard with a route walks it in a loop; without one it holds its post.
export interface GuardSpawn {
  tile: [number, number];
  facing: number;
  route?: [number, number][];
  tier?: string; // enemy tier id (data/enemyTiers.ts); unset = the plain guard
}

export interface RoomData {
  id: string;
  rows: string[];
  guards: GuardSpawn[];
  /** Where the mission objective sits (intel item, target, ...). */
  objective?: [number, number];
  /** Civilians standing about (tile coordinates). */
  civilians?: [number, number][];
}
