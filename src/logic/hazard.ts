// Hazard pay: a building can be harder than its difficulty tag says. Specialist guards, cameras,
// guard dogs and a security door around the objective each add a share to the contract fee, up to
// a cap. Worked out from the building's data when the board is drawn, and shown on the contract.
// No Phaser here.
import type { RoomData } from '../data/rooms';

export interface HazardConfig {
  perRole: Record<string, number>; // per specialist guard, by role id
  perCamera: number;
  perDog: number;
  securityDoor: number; // once, when the objective room is behind security doors
  max: number; // the most it adds, as a share of the fee
}

export interface Hazard {
  roles: Record<string, number>; // specialists by role id
  cameras: number;
  dogs: number;
  security: boolean;
}

export function hazardOf(data: RoomData): Hazard {
  const roles: Record<string, number> = {};
  let dogs = 0;
  for (const g of data.guards) {
    if (g.tier === 'dog') dogs++;
    else if (g.role) roles[g.role] = (roles[g.role] ?? 0) + 1;
  }
  return { roles, cameras: data.cameras?.length ?? 0, dogs, security: !!data.locks?.some((l) => l.security) };
}

/** The share added to the fee, rounded to whole percent. */
export function hazardBonus(h: Hazard, cfg: HazardConfig): number {
  let b = h.cameras * cfg.perCamera + h.dogs * cfg.perDog + (h.security ? cfg.securityDoor : 0);
  for (const [role, n] of Object.entries(h.roles)) b += (cfg.perRole[role] ?? 0) * n;
  return Math.round(Math.min(cfg.max, b) * 100) / 100;
}

/** What it is paying for, e.g. "a security door, 2 cameras, a marksman". */
export function hazardLine(h: Hazard, roleNames: Record<string, string>): string {
  const plural = (w: string) => (w.endsWith('man') ? `${w.slice(0, -3)}men` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);
  const count = (n: number, one: string) => (n === 1 ? `a ${one}` : `${n} ${plural(one)}`);
  const parts = [
    ...(h.security ? ['a security door'] : []),
    ...Object.entries(h.roles)
      .filter(([, n]) => n > 0)
      .map(([role, n]) => count(n, (roleNames[role] ?? role).toLowerCase())),
    ...(h.cameras ? [count(h.cameras, 'camera')] : []),
    ...(h.dogs ? [count(h.dogs, 'dog')] : []),
  ];
  return parts.join(', ');
}
