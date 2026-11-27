// The room format the game plays on. Buildings are generated into this format by
// logic/building.ts from the prefabs in data/prefabs.ts. Row legend:
//   #  wall
//   D  door (starts closed)
//   P  player spawn
//   X  extraction point
//   anything else is floor
// Guards and loot are listed in tile coordinates (col, row). Facing is in degrees, 0 = east,
// 90 = south. A guard with a route walks it in a loop; without one it holds its post.
export interface GuardSpawn {
  tile: [number, number];
  facing: number;
  route?: [number, number][];
}

export interface LootSpawn {
  tile: [number, number];
  item: string; // id in data/loot.ts
}

export interface RoomData {
  id: string;
  rows: string[];
  guards: GuardSpawn[];
  loot?: LootSpawn[];
}
