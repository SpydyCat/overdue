import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import type { DifficultyCode } from '../src/data/missionTags';
import { buildingFor } from '../src/buildingFor';
import { coopGuardMul, coopPayMul, coopTierUpChance } from '../src/logic/coop';
import { newKit } from '../src/logic/kit';
import {
  acceptContract,
  dailyUpkeep,
  finishMission,
  kitOf,
  newRun,
  treatWounds,
  woundsOf,
  type MissionOutcome,
  type RunConfig,
  type RunState,
} from '../src/logic/run';
import { parseSeedString } from '../src/logic/seed';

const R: RunConfig = { ...CONFIG.run, coop: { deathMedicalBill: 400, upkeepShare: 0.5, shop: CONFIG.shop } };
const payMul = (d: DifficultyCode) => CONFIG.difficulty[d].payMul;
const hurt = { arm: 1, leg: 0, torso: 0, stomach: 0 };
const out = (o: Partial<MissionOutcome>): MissionOutcome => ({ success: true, payout: 1000, died: false, reason: null, ...o });

function coopRun(): RunState {
  const run = newRun('COOPRN', R, payMul, CONFIG.shop, 2);
  run.cash = 5000;
  // Mark P1's kit so we can tell when it is replaced.
  run.kit.armor = { ...run.kit.armor };
  (run.kit as { marked?: boolean }).marked = true;
  return run;
}

function play(run: RunState, o: MissionOutcome) {
  acceptContract(run, 0);
  finishMission(run, o, R, payMul);
}

describe('co-op runs', () => {
  it('a solo run has no partner; a co-op run gives the partner a starter kit', () => {
    expect(newRun('SOLO01', R, payMul, CONFIG.shop).coop).toBeNull();
    const run = newRun('COOPRN', R, payMul, CONFIG.shop, 2);
    expect(run.coop?.partner.kit).toEqual(newKit(CONFIG.shop));
    expect(kitOf(run, 1)).toBe(run.coop!.partner.kit);
    expect(kitOf(run, 0)).toBe(run.kit);
  });

  it('the run goes on if one player bleeds out; they lose their kit and the pool pays the bill', () => {
    const run = coopRun();
    const before = run.cash;
    play(run, out({ died: true, partner: { died: false, wounds: hurt } }));
    expect(run.over).toBeNull();
    expect((run.kit as { marked?: boolean }).marked).toBeUndefined();
    expect(run.kit).toEqual(newKit(CONFIG.shop));
    expect(woundsOf(run, 0)).toEqual({ arm: 0, leg: 0, torso: 0, stomach: 0 });
    expect(woundsOf(run, 1)).toEqual(hurt);
    expect(run.cash).toBe(before + 1000 - 400 - dailyUpkeepAfter(run));
    expect(run.history[run.history.length - 1]?.result).toBe('done');
    expect(run.log.some((l) => l.includes('P1 bled out'))).toBe(true);
  });

  it('the partner dying costs their kit, not player 1s', () => {
    const run = coopRun();
    run.coop!.partner.kit.cosmetics = ['x'] as never;
    play(run, out({ partner: { died: true } }));
    expect(run.over).toBeNull();
    expect((run.kit as { marked?: boolean }).marked).toBe(true);
    expect(run.coop!.partner.kit).toEqual(newKit(CONFIG.shop));
  });

  it('ends the run only when both die', () => {
    const run = coopRun();
    play(run, out({ success: false, payout: 0, died: true, reason: 'Nobody left standing', partner: { died: true } }));
    expect(run.over?.kind).toBe('killed');
    expect(run.history[run.history.length - 1]?.result).toBe('died');
  });

  it('upkeep feeds two and charges for both players wounds; the clinic treats either', () => {
    const run = coopRun();
    const solo = dailyUpkeep(run, R);
    expect(solo).toBe(R.upkeep * 1.5);
    run.coop!.partner.wounds = { arm: 2, leg: 0, torso: 0, stomach: 0 };
    expect(dailyUpkeep(run, R)).toBe(R.upkeep * 1.5 + 2 * R.upkeepPerWound);
    expect(treatWounds(run, 'arm', 1, 10, 1).ok).toBe(true);
    expect(woundsOf(run, 1).arm).toBe(1);
    expect(woundsOf(run, 0).arm).toBe(0);
  });
});

/** The upkeep endDay charged, worked out from the state after it. */
function dailyUpkeepAfter(run: RunState): number {
  return dailyUpkeep(run, R);
}

describe('co-op scaling', () => {
  const s = { guardsPerPlayer: 0.5, tierUpPerPlayer: 0.3, payPerPlayer: 0.6 };
  it('is a no-op for one player and grows per extra player', () => {
    expect(coopGuardMul(1, s)).toBe(1);
    expect(coopPayMul(1, s)).toBe(1);
    expect(coopTierUpChance(1, s)).toBe(0);
    expect(coopGuardMul(2, s)).toBe(1.5);
    expect(coopPayMul(2, s)).toBeCloseTo(1.6);
    expect(coopTierUpChance(5, s)).toBe(1);
  });

  it('a co-op building keeps the layout but has more guards', () => {
    const parsed = parseSeedString('K7Q2XM-MDM-SSNT');
    if (!parsed.ok) throw new Error('bad seed');
    const seed = parsed.seed;
    const solo = buildingFor(seed);
    const duo = buildingFor(seed, 2);
    expect(duo.data.rows).toEqual(solo.data.rows);
    expect(duo.data.guards.length).toBeGreaterThan(solo.data.guards.length);
    expect(buildingFor(seed).data).toEqual(solo.data);
  });
});
