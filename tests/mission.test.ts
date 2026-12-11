import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { MISSION_TYPES, type MissionCode } from '../src/data/missionTags';
import { OBJECTIVES } from '../src/data/objectives';
import { inRect, newEscort, seesRect, startRun, updateEscort, updateRun } from '../src/logic/escort';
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

  it('pays the fee scaled by difficulty, with no bonus or penalty for raising the alarm', () => {
    const quiet = payout(done('SSNT', false), CONFIG.difficulty.HRD.payMul);
    const loud = payout(done('SSNT', true), CONFIG.difficulty.HRD.payMul);
    expect(quiet.fee).toBe(Math.round(OBJECTIVES.assassinate.basePay * CONFIG.difficulty.HRD.payMul));
    expect(loud).toEqual(quiet);
    expect(quiet.total).toBe(quiet.fee);
  });

  it('harder difficulties pay more', () => {
    const pays = (Object.keys(CONFIG.difficulty) as (keyof typeof CONFIG.difficulty)[]).map(
      (d) => payout(done('NTLA', true), CONFIG.difficulty[d].payMul).total,
    );
    for (let i = 1; i < pays.length; i++) expect(pays[i]).toBeGreaterThan(pays[i - 1]);
  });

  it('pays nothing on failure', () => {
    const m = startMission('NTLA');
    failMission(m, 'You died');
    expect(payout(m, 1).total).toBe(0);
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

  const exit = { x: 400, y: 0, w: 32, h: 32 };
  const clear = () => true;

  it('spots the extraction only within sight range and with a clear line to it', () => {
    const range = cfg.sightRange * CONFIG.tileSize;
    expect(seesRect({ x: 300, y: 16 }, exit, range, clear)).toBe(true);
    expect(seesRect({ x: 400 - range - 40, y: 16 }, exit, range, clear)).toBe(false);
    expect(seesRect({ x: 300, y: 16 }, exit, range, () => false)).toBe(false);
    // A wall hides the centre but not a corner: still seen.
    expect(seesRect({ x: 300, y: 16 }, exit, range, (_a, b) => b.y < 16)).toBe(true);
  });

  it('once running, ignores the leader and runs to the extraction, faster than it follows, then stops on it', () => {
    const e = newEscort();
    let pos = { x: 100, y: 16 };
    startRun(e);
    expect(e.running).toBe(true);
    const first = updateRun(e, pos, exit, straight, { runSpeed: cfg.runSpeed, waypointReach: 6 });
    expect(Math.hypot(first.x, first.y)).toBeCloseTo(cfg.runSpeed);
    expect(cfg.runSpeed).toBeGreaterThan(cfg.speed);
    for (let i = 0; i < 240; i++) {
      const v = updateRun(e, pos, exit, straight, { runSpeed: cfg.runSpeed, waypointReach: 6 });
      pos = { x: pos.x + v.x / 60, y: pos.y + v.y / 60 };
    }
    expect(inRect(pos, exit)).toBe(true);
    expect(updateRun(e, pos, exit, straight, { runSpeed: cfg.runSpeed, waypointReach: 6 })).toEqual({ x: 0, y: 0 });
  });
});
