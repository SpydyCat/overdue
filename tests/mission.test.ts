import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { MISSION_TYPES, type MissionCode } from '../src/data/missionTags';
import { OBJECTIVES } from '../src/data/objectives';
import { newEscort, updateEscort } from '../src/logic/escort';
import {
  brief,
  completeStep,
  currentStep,
  extract,
  failMission,
  hint,
  payout,
  raiseAlarm,
  readyToExtract,
  startMission,
} from '../src/logic/mission';

const CODES = Object.keys(MISSION_TYPES) as MissionCode[];

/** Every step before "extract", in order. */
const stepsFor = (code: MissionCode) =>
  OBJECTIVES[MISSION_TYPES[code].kind].steps.map((s) => s.id).filter((id) => id !== 'extract');

describe('objective data', () => {
  it('every mission code has an objective ending in extract', () => {
    for (const code of CODES) {
      const steps = OBJECTIVES[MISSION_TYPES[code].kind].steps;
      expect(steps.length, code).toBeGreaterThanOrEqual(2);
      expect(steps[steps.length - 1].id, code).toBe('extract');
      expect(OBJECTIVES[MISSION_TYPES[code].kind].basePay, code).toBeGreaterThan(0);
    }
  });

  it('intel hints name the item', () => {
    const m = startMission('NTLB');
    expect(hint(m)).toBe('Find the documents');
    expect(brief(m)).toContain('documents');
    completeStep(m, 'take');
    expect(hint(m)).toMatch(/^Documents secured/);
  });
});

describe('mission flow', () => {
  for (const code of CODES) {
    it(`${code}: cannot extract until every step is done, then succeeds`, () => {
      const m = startMission(code);
      for (const id of stepsFor(code)) {
        expect(readyToExtract(m), `${code} before ${id}`).toBe(false);
        expect(extract(m)).toBe(false);
        expect(completeStep(m, id)).toBe(true);
      }
      expect(readyToExtract(m)).toBe(true);
      expect(extract(m)).toBe(true);
      expect(m.status).toBe('success');
    });
  }

  it('steps only advance in order', () => {
    const m = startMission('DSTYR');
    expect(completeStep(m, 'detonate')).toBe(false); // cannot blow it before planting
    expect(currentStep(m).id).toBe('plant');
    expect(completeStep(m, 'plant')).toBe(true);
    expect(completeStep(m, 'plant')).toBe(false);
    expect(currentStep(m).id).toBe('detonate');
  });

  it('failing ends the mission and later steps are ignored', () => {
    const m = startMission('RSCU');
    failMission(m, 'The hostage was killed');
    expect(m.status).toBe('failed');
    expect(m.failReason).toBe('The hostage was killed');
    expect(completeStep(m, 'free')).toBe(false);
    expect(extract(m)).toBe(false);
  });
});

describe('payout', () => {
  const done = (code: MissionCode, alarm: boolean) => {
    const m = startMission(code);
    for (const id of stepsFor(code)) completeStep(m, id);
    if (alarm) raiseAlarm(m);
    extract(m);
    return m;
  };

  it('pays the fee scaled by difficulty, plus a bonus when no alarm was raised', () => {
    const quiet = payout(done('SSNT', false), CONFIG.difficulty.HRD.payMul, CONFIG.mission.silentBonus);
    const loud = payout(done('SSNT', true), CONFIG.difficulty.HRD.payMul, CONFIG.mission.silentBonus);
    expect(quiet.fee).toBe(Math.round(OBJECTIVES.assassinate.basePay * CONFIG.difficulty.HRD.payMul));
    expect(quiet.silentBonus).toBeGreaterThan(0);
    expect(quiet.total).toBe(quiet.fee + quiet.silentBonus);
    expect(loud.silentBonus).toBe(0);
    expect(loud.total).toBe(loud.fee);
  });

  it('harder difficulties pay more', () => {
    const pays = (['ESY', 'MDM', 'HRD', 'PSB'] as const).map(
      (d) => payout(done('NTLA', true), CONFIG.difficulty[d].payMul, 0).total,
    );
    for (let i = 1; i < pays.length; i++) expect(pays[i]).toBeGreaterThan(pays[i - 1]);
  });

  it('pays nothing on failure', () => {
    const m = startMission('NTLA');
    failMission(m, 'You died');
    expect(payout(m, 1, 0.25).total).toBe(0);
  });
});

describe('escort', () => {
  const cfg = CONFIG.mission.hostage;
  const straight = (_from: { x: number; y: number }, to: { x: number; y: number }) => [to];

  it('follows the leader and stops close behind', () => {
    const e = newEscort();
    let pos = { x: 0, y: 0 };
    const leader = { x: 300, y: 0 };
    for (let i = 0; i < 240; i++) {
      const v = updateEscort(e, pos, leader, straight, { ...cfg, waypointReach: 6 });
      pos = { x: pos.x + v.x / 60, y: pos.y + v.y / 60 };
    }
    const gap = leader.x - pos.x;
    expect(gap).toBeLessThanOrEqual(cfg.followDistance + 1);
    expect(gap).toBeGreaterThan(cfg.followDistance - 6);
  });

  it('waits when there is no path', () => {
    const v = updateEscort(newEscort(), { x: 0, y: 0 }, { x: 300, y: 0 }, () => null, { ...cfg, waypointReach: 6 });
    expect(v).toEqual({ x: 0, y: 0 });
  });
});
