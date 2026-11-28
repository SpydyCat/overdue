// Shared state for anything that can be shot: the player and enemies. No Phaser here.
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
  wounds: Wounds;
  deathCause: string | null;
  swayPhase: number;
}

export function makeCharacter(
  id: string,
  team: Character['team'],
  pos: Vec2,
  facing: number,
  hitRadius: number,
  swayPhase: number,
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
    deathCause: null,
    swayPhase,
  };
}
