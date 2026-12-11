// Mission objectives as data. Each mission kind is a list of steps done in order; the last step is
// always "extract" (reach the extraction point). The game code reports steps as they happen
// (target killed, item taken, charge planted, ...). Hints may use {item} for the intel item name.
// Pay is scaled by the difficulty's payMul in config.ts. Early contracts pay about $300 to $700
// (see the economy assumptions in WEAPONS_AND_ARMOR.md).
import type { MissionKind } from './missionTags';

export interface ObjectiveStep {
  id: string;
  hint: string;
}

export interface ObjectiveData {
  kind: MissionKind;
  brief: string; // shown when the mission starts
  basePay: number;
  steps: ObjectiveStep[];
}

export const OBJECTIVES: Record<MissionKind, ObjectiveData> = {
  assassinate: {
    kind: 'assassinate',
    brief: 'Kill the marked target, then get to the extraction.',
    basePay: 500,
    steps: [
      { id: 'kill', hint: 'Find and kill the target' },
      { id: 'extract', hint: 'Target down: get to the extraction' },
    ],
  },
  intel: {
    kind: 'intel',
    brief: 'Find the {item}, then get to the extraction.',
    basePay: 400,
    steps: [
      { id: 'take', hint: 'Find the {item}' },
      { id: 'extract', hint: '{item} secured: get to the extraction' },
    ],
  },
  destroy: {
    kind: 'destroy',
    brief: 'Plant a charge on the equipment, get clear, then get to the extraction.',
    basePay: 460,
    steps: [
      { id: 'plant', hint: 'Find the equipment and plant a charge (hold E)' },
      { id: 'detonate', hint: 'Charge planted: get clear!' },
      { id: 'extract', hint: 'Equipment destroyed: get to the extraction' },
    ],
  },
  rescue: {
    kind: 'rescue',
    brief: 'Free the hostage and get them to the extraction alive. Once they see it, they run for it.',
    basePay: 520,
    steps: [
      { id: 'free', hint: 'Find the hostage and untie them (hold E)' },
      { id: 'extract', hint: 'Lead the hostage out: once they see the extraction, they run for it' },
    ],
  },
  wipeout: {
    kind: 'wipeout',
    brief: 'Take out every hostile in the building (dead, tied up or run off), then get to the extraction.',
    basePay: 540,
    steps: [
      { id: 'clear', hint: 'Take out every hostile' },
      { id: 'extract', hint: 'Building clear: get to the extraction' },
    ],
  },
  plant: {
    kind: 'plant',
    brief: 'Plant a listening device in the marked spot (hold E), then get out.',
    basePay: 430,
    steps: [
      { id: 'bug', hint: 'Find the spot and plant the bug (hold E)' },
      { id: 'extract', hint: 'Bug planted: get to the extraction' },
    ],
  },
};
