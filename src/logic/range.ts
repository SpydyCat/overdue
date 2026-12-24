// The firing range: its map, the sandbox kit (every part free), and the hit readout. No Phaser here.
import { MELEE } from '../data/melee';
import { RANGE_LAYOUT, RANGE_TARGETS } from '../data/range';
import { COSMETICS, PARTS } from '../data/weaponParts';
import type { Building } from './building';
import { newKit, type Kit, type ShopConfig } from './kit';
import { WEAPON_SLOTS, migrateBuild, starterBuild, type Build, type WeaponSlot } from './weapons';

/** The range as a building: outdoor ground inside a wall, the player spawn on the firing line. */
export function rangeBuilding(): Building {
  const { cols, rows, spawn } = RANGE_LAYOUT;
  const lines = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) return '#';
      if (c === spawn[0] && r === spawn[1]) return 'P';
      return ',';
    }).join(''),
  );
  return {
    data: { id: 'range', rows: lines, guards: [] },
    cols: 0,
    rows: 0,
    rooms: [],
    links: [],
    doors: [],
    entrances: [],
    objectiveRoom: -1,
    hideSpots: [],
    type: 'range',
    typeName: 'Firing range',
    size: 'Small',
    objective: spawn,
    depth: new Map(),
    spawn,
    exit: spawn,
  };
}

/** Tile each target stands on at the start. */
export function targetTiles(): [number, number][] {
  return RANGE_TARGETS.map((t) => [RANGE_LAYOUT.spawn[0] + t.distance, t.row]);
}

/**
 * The range kit: every part and cosmetic owned, both slots open (the starter rifle and pistol
 * unless saved builds say otherwise), the given builds where they are still valid.
 */
export function rangeKit(cfg: ShopConfig, saved?: Partial<Record<WeaponSlot | 'rifle' | 'pistol', Build>> | null): Kit {
  const kit = newKit(cfg);
  kit.secondarySlot = true;
  kit.builds = { primary: starterBuild('rifle'), secondary: starterBuild('pistol') };
  kit.owned = PARTS.filter((p) => p.cost !== null || p.starter).map((p) => p.id); // all that is sold
  kit.cosmetics = COSMETICS.map((c) => c.id);
  kit.meleeOwned = MELEE.map((m) => m.id);
  kit.ammo = {};
  // Saves from before the rifle and pistol became one gun kept them under those names.
  const old: Record<WeaponSlot, 'rifle' | 'pistol'> = { primary: 'rifle', secondary: 'pistol' };
  for (const slot of WEAPON_SLOTS) {
    const b = saved?.[slot] ?? saved?.[old[slot]];
    if (!b || typeof b !== 'object') continue;
    try {
      kit.builds[slot] = migrateBuild(b, old[slot]);
    } catch {
      // A broken save: keep the starter gun.
    }
  }
  return kit;
}

export interface RangeHit {
  distance: number; // tiles
  zone: string; // HEAD, CHEST, ...
  damage: number; // what got through the armor (0 when blocked)
  outcome: 'kill' | 'wound' | 'down' | 'dart' | 'blocked';
}

/** One line of the range's hit log. */
export function describeHit(h: RangeHit): string {
  const what = { kill: 'KILL', wound: 'wound', down: 'knocked down', dart: 'dart', blocked: 'stopped by armor' }[h.outcome];
  const dmg = h.outcome === 'blocked' ? '' : `  ${Math.round(h.damage)} dmg`;
  return `${h.distance.toFixed(1).padStart(4)} t  ${h.zone.padEnd(5)}${dmg}  ${what}`;
}

/** Shots, hits and kills since the range was opened (or reset). */
export interface RangeTally {
  shots: number;
  hits: number; // hits on a target, armor or not
  kills: number;
  log: string[]; // newest first
}

export const newTally = (): RangeTally => ({ shots: 0, hits: 0, kills: 0, log: [] });

export function tallyHit(t: RangeTally, h: RangeHit, keep: number): void {
  t.hits++;
  if (h.outcome === 'kill') t.kills++;
  t.log = [describeHit(h), ...t.log].slice(0, keep);
}

export const accuracy = (t: RangeTally): number => (t.shots ? t.hits / t.shots : 0);
