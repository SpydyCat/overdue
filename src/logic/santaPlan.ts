// The extra marks on the floor plans in SANTA_LEVELS.md: machines, pickups, bosses and where help
// arrives. They are lifted off the plan (leaving the floor they stood on), and what is left is an
// ordinary plan for logic/plan.ts. No Phaser here.
import { MACHINES, type MachineKind } from '../data/santaMachines';
import type { Plan, Tile } from './plan';

const MACHINE_MARK: Record<string, MachineKind> = {
  r: 'radar', l: 'launcher', o: 'core', e: 'emitter', y: 'pylon', s: 'spotter', u: 'uplink', p: 'sprayer', j: 'projector',
  n: 'node', V: 'vending', b: 'belt', B: 'booth', t: 'scanner', q: 'podium', i: 'claim', m: 'mecha', T: 'truck',
};
const PICKUP_MARK = { G: 'sack', E: 'evidence', Y: 'cookies', N: 'memory' } as const;
export type PickupKind = (typeof PICKUP_MARK)[keyof typeof PICKUP_MARK];

export interface SantaProps {
  machines: { kind: MachineKind; tile: Tile }[];
  pickups: { kind: PickupKind; tile: Tile }[];
  /** Where a boss stands first, and the other places he comes up. */
  boss: Tile[];
  waves: Tile[];
  sleigh: Tile | null;
}

/** A plan with Santa's marks taken off, and the list of what they were. */
export function santaPlan(plan: Plan): { plan: Plan; props: SantaProps } {
  const src = plan.rows;
  const props: SantaProps = { machines: [], pickups: [], boss: [], waves: [], sleigh: null };
  const floorAt = (x: number, y: number): string => {
    for (let r = 1; r <= 3; r++) {
      const n: Record<string, number> = {};
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const c = src[y + dy]?.[x + dx];
        if (c === ',' || c === '_' || c === '.') n[c] = (n[c] ?? 0) + 1;
      }
      const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      if (best) return best[0];
    }
    return ',';
  };
  const rows = src.map((row, y) =>
    [...row]
      .map((c, x) => {
        const tile: Tile = [x, y];
        if (MACHINE_MARK[c]) props.machines.push({ kind: MACHINE_MARK[c], tile });
        else if (c in PICKUP_MARK) props.pickups.push({ kind: PICKUP_MARK[c as keyof typeof PICKUP_MARK], tile });
        else if (c === 'a') props.boss.push(tile);
        else if (c === 'w') props.waves.push(tile);
        else if (c === 'J') props.sleigh = tile;
        else return c;
        return floorAt(x, y);
      })
      .join(''),
  );
  return { plan: { ...plan, rows }, props };
}

/** The tiles a machine blocks: its own, or three by three. */
export function footprint(kind: MachineKind, [x, y]: Tile): Tile[] {
  const r = MACHINES[kind].size === 3 ? 1 : 0;
  const out: Tile[] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) out.push([x + dx, y + dy]);
  return out;
}
