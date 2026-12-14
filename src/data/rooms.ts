// The map format the game plays on. Buildings are generated into this format by
// logic/building.ts from the prefabs in data/prefabs.ts. Row legend:
//   #  wall or furniture
//   =  furniture on a hand-built map (blocks like a wall)
//   %  outdoor cover (cars, bins): blocks like a wall
//   ,  outdoor ground
//   _  paving on a hand-built map (outdoor ground)
//   ~  water, :  glass or fence outdoors, ;  glass or bars indoors: block movement, not sight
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
  role?: string; // specialist role id (data/specialists.ts); unset = none
  keycard?: boolean; // carries the keycard to the security door
  asleep?: boolean; // starts asleep in a bunk, and wakes to loud noise (story maps)
  passive?: boolean; // lets you be while you look like a customer (story maps)
}

/** A locked door (its tile). A security door opens only with the keycard or a door charge. */
export interface LockSpawn {
  tile: [number, number];
  security?: boolean;
}

/** A security camera on a wall (logic/cameras.ts): its tile and where it points (degrees). */
export interface CameraSpawn {
  tile: [number, number];
  facing: number;
}

export interface RoomData {
  id: string;
  rows: string[];
  guards: GuardSpawn[];
  /** Where the mission objective sits (intel item, target, ...). */
  objective?: [number, number];
  /** Civilians standing about (tile coordinates). */
  civilians?: [number, number][];
  /** Security cameras, and the console that loops them. */
  cameras?: CameraSpawn[];
  console?: [number, number];
  locks?: LockSpawn[];
}
