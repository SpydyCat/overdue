// Mission progress, success / failure and payout. No Phaser here.
import { MISSION_TYPES, type MissionCode } from '../data/missionTags';
import { OBJECTIVES, type ObjectiveData, type ObjectiveStep } from '../data/objectives';

export interface Mission {
  code: MissionCode;
  objective: ObjectiveData;
  itemName: string | null; // intel missions
  step: number; // index into objective.steps
  status: 'active' | 'success' | 'failed';
  failReason: string | null;
  alarmRaised: boolean;
}

export function startMission(code: MissionCode): Mission {
  const type = MISSION_TYPES[code];
  return {
    code,
    objective: OBJECTIVES[type.kind],
    itemName: 'item' in type ? type.item.name : null,
    step: 0,
    status: 'active',
    failReason: null,
    alarmRaised: false,
  };
}

export function currentStep(m: Mission): ObjectiveStep {
  return m.objective.steps[m.step];
}

/** Report that something happened. Only advances if it is the step we are on. */
export function completeStep(m: Mission, id: string): boolean {
  if (m.status !== 'active' || currentStep(m).id !== id || id === 'extract') return false;
  m.step++;
  return true;
}

export function readyToExtract(m: Mission): boolean {
  return m.status === 'active' && currentStep(m).id === 'extract';
}

/** Reaching the extraction point. Fails silently (returns false) if the objective is not done. */
export function extract(m: Mission): boolean {
  if (!readyToExtract(m)) return false;
  m.status = 'success';
  return true;
}

export function failMission(m: Mission, reason: string): void {
  if (m.status !== 'active') return;
  m.status = 'failed';
  m.failReason = reason;
}

export function raiseAlarm(m: Mission): void {
  if (m.status === 'active') m.alarmRaised = true;
}

function fill(text: string, m: Mission): string {
  const item = m.itemName ?? 'item';
  return text.replace(/\{item\}/g, (_, offset: number) => (offset === 0 ? item : item.toLowerCase()));
}

export function hint(m: Mission): string {
  return fill(currentStep(m).hint, m);
}

export function brief(m: Mission): string {
  return fill(m.objective.brief, m);
}

export interface Payout {
  fee: number;
  total: number;
}

/** The fee a contract pays on success. Shown on the contract board. */
export function contractFee(code: MissionCode, payMul: number, bonus = 0): number {
  return Math.round(OBJECTIVES[MISSION_TYPES[code].kind].basePay * payMul * (1 + bonus));
}

/**
 * The contract fee, scaled by difficulty. Nothing on failure. There is deliberately no bonus for
 * staying quiet: loud play is a valid way to do the job.
 */
export function payout(m: Mission, payMul: number, bonus = 0): Payout {
  if (m.status !== 'success') return { fee: 0, total: 0 };
  const fee = contractFee(m.code, payMul, bonus);
  return { fee, total: fee };
}
