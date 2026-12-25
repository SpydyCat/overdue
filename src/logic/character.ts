// Shared state for anything that can be shot: the player, enemies and hostages. No Phaser here.
import type { ArmorSet } from './armor';
import type { ZoneDef } from './body';
import type { Vec2 } from './movement';
import { noWounds, type Wounds } from './wounds';

export interface Character {
  id: string;
  team: 'player' | 'enemy' | 'civilian';
  pos: Vec2;
  facing: number; // rad
  hitRadius: number;
  alive: boolean;
  armed: boolean;
  /** Weapons put away and small enough to hide: looks like nobody worth shooting (GameScene). */
  concealed?: boolean;
  wounds: Wounds;
  armor: ArmorSet;
  downFor: number; // s left knocked down by a less-lethal hit
  sedate: number; // s until a tranquilizer dart puts them to sleep (0: not darted)
  deathCause: string | null;
  swayPhase: number;
  stomachHits?: number; // gut shots that kill this one (default: config wounds.stomach.lethalHits)
  /** Torso points a chest shot costs this one instead of killing, while there is room for them (default: it kills). */
  chestWound?: number;
  /** A body other than the usual human one (a dog): its zones. */
  zones?: { defs: readonly ZoneDef[] };
  /** A riot shield over the front (logic/specialists.ts): stops rounds from inside `arc` while up. */
  shield?: { arc: number; up: boolean };
}

export function makeCharacter(
  id: string,
  team: Character['team'],
  pos: Vec2,
  facing: number,
  hitRadius: number,
  swayPhase: number,
  armor: ArmorSet = {},
): Character {
  return {
    id,
    team,
    pos: { ...pos },
    facing,
    hitRadius,
    alive: true,
    armed: true,
    wounds: noWounds(),
    armor,
    downFor: 0,
    sedate: 0,
    deathCause: null,
    swayPhase,
  };
}
