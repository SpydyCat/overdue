// Weapon content. Tunable per-weapon numbers live here as data.
export interface WeaponData {
  id: string;
  name: string;
  fireInterval: number; // s between shots
  bulletSpeed: number; // px/s
  spread: number; // rad, max random deviation either side
  automatic: boolean; // false: one shot per click
  noiseRadius: number; // px, guards inside this radius hear the shot
  impactNoiseRadius: number; // px, noise where the bullet hits a wall (lets you lure guards)
}

export const WEAPONS: Record<string, WeaponData> = {
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    fireInterval: 0.16,
    bulletSpeed: 1600,
    spread: 0.025,
    automatic: false,
    noiseRadius: 650,
    impactNoiseRadius: 150,
  },
  silenced: {
    id: 'silenced',
    name: 'Silenced pistol',
    fireInterval: 0.22,
    bulletSpeed: 1400,
    spread: 0.03,
    automatic: false,
    noiseRadius: 100,
    impactNoiseRadius: 150,
  },
};
