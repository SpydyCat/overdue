// Weapon content. Tunable per-weapon numbers live here as data.
export interface WeaponData {
  id: string;
  name: string;
  fireInterval: number; // s between shots
  bulletSpeed: number; // px/s
  spread: number; // rad, max random deviation either side
  automatic: boolean; // false: one shot per click
}

export const WEAPONS: Record<string, WeaponData> = {
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    fireInterval: 0.16,
    bulletSpeed: 1600,
    spread: 0.025,
    automatic: false,
  },
};
