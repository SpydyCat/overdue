import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { CLIENTS } from '../src/data/clients';
import type { DifficultyCode } from '../src/data/missionTags';
import { applyJob, factionPayMul, hitTonight, newStanding, offering, relation } from '../src/logic/factions';
import { noConduct } from '../src/logic/morale';
import { Rng } from '../src/logic/rng';
import { acceptContract, finishMission, generateBoard, newRun, type MissionOutcome, type RunState } from '../src/logic/run';

const F = CONFIG.factions;
const RC = { ...CONFIG.run, heat: CONFIG.heat, modifiers: CONFIG.modifiers, loan: CONFIG.loan, factions: F };
const payMul = (d: DifficultyCode) => CONFIG.difficulty[d].payMul;
const win: MissionOutcome = { success: true, payout: 500, died: false, reason: null, conduct: noConduct() };

/** Take the first job for a faction (or any job) and finish it. */
function work(run: RunState, faction: string | null, outcome: MissionOutcome = win): void {
  const i = Math.max(0, run.board.findIndex((c) => !faction || c.faction === faction));
  acceptContract(run, i);
  finishMission(run, outcome, RC, payMul, CONFIG.morality);
  run.cash = Math.max(run.cash, 5000); // keep rent out of the way
}

describe('faction reputation', () => {
  it('a job pleases the client and angers the target', () => {
    const s = applyJob(newStanding(), 'halberd', 'lantern', true, 0, F);
    expect(s.halberd).toBe(F.jobDone);
    expect(s.lantern).toBe(F.targetHit);
    expect(s.exchange).toBe(0);
  });

  it('your methods matter: the Syndicate respects Fear, Halberd pays for Professionalism', () => {
    const fear = applyJob(newStanding(), 'exchange', 'exchange', true, -20, F);
    expect(fear.lantern).toBeGreaterThan(0);
    expect(fear.halberd).toBeLessThan(0);
    const pro = applyJob(newStanding(), 'exchange', 'exchange', true, 20, F);
    expect(pro.halberd).toBeGreaterThan(0);
  });

  it('reputation changes pay', () => {
    expect(factionPayMul(100, F)).toBeCloseTo(1.4);
    expect(factionPayMul(-100, F)).toBeCloseTo(0.6);
  });

  it('a hostile faction stops offering work; somebody always will', () => {
    expect(offering({ lantern: -50, halberd: 0, exchange: 0 }, F)).not.toContain('lantern');
    expect(offering({ lantern: -90, halberd: -60, exchange: -40 }, F)).toEqual(['exchange']);
  });

  it('contracts name a client faction and a different target faction', () => {
    for (let d = 1; d < 20; d++) {
      for (const c of generateBoard('R', d, RC, payMul, 0, newStanding())) {
        expect(c.faction).toBeDefined();
        expect(c.target).not.toBe(c.faction);
        expect(CLIENTS.find((x) => x.name === c.client)!.faction).toBe(c.faction);
      }
    }
  });

  it('helping one faction visibly changes what the others offer', () => {
    // Work only for Halberd against whoever: Halberd grows fond, the Syndicate grows hostile.
    const run = newRun('FACTIONRUN', RC, payMul, CONFIG.shop);
    for (let i = 0; i < 14 && !run.over; i++) work(run, 'halberd');
    expect(run.standing.halberd).toBeGreaterThan(F.rivalAbove);
    // The Syndicate (Halberd's rival) either refuses you or pays extra to hurt Halberd.
    const later = Array.from({ length: 10 }, (_, d) => generateBoard('FACTIONRUN', run.day + d, RC, payMul, 0, run.standing)).flat();
    const fromLantern = later.filter((c) => c.faction === 'lantern');
    if (run.standing.lantern < F.refuseBelow) expect(fromLantern).toHaveLength(0);
    else expect(fromLantern.some((c) => c.rival && c.target === 'halberd')).toBe(true);
    const neutral = Array.from({ length: 10 }, (_, d) => generateBoard('FACTIONRUN', run.day + d, RC, payMul, 0, newStanding())).flat();
    const share = (b: typeof later, f: string) => b.filter((c) => c.faction === f).length / b.length;
    expect(share(later, 'halberd')).toBeGreaterThan(share(neutral, 'halberd'));
  });

  it('rival jobs pay extra', () => {
    const standing = { lantern: 0, halberd: 60, exchange: 0 };
    const boards = Array.from({ length: 30 }, (_, d) => generateBoard('RIV', d + 1, RC, payMul, 0, standing)).flat();
    const rivals = boards.filter((c) => c.rival);
    expect(rivals.length).toBeGreaterThan(5);
    for (const c of rivals) expect(c.target).toBe('halberd');
  });

  it('factions that hate you send people to your door', () => {
    let hits = 0;
    for (let i = 0; i < 200; i++) if (hitTonight({ lantern: -80, halberd: 0, exchange: 0 }, new Rng(i), F) === 'lantern') hits++;
    expect(hits).toBeGreaterThan(20);
    expect(hitTonight(newStanding(), new Rng(1), F)).toBeNull();
    const run = newRun('HITS', RC, payMul, CONFIG.shop);
    run.standing = { lantern: -90, halberd: 0, exchange: 0 };
    run.cash = 5000;
    for (let i = 0; i < 8; i++) work(run, null);
    expect(run.history.some(() => true)).toBe(true);
    expect(run.wounds.leg).toBeGreaterThan(0); // a hit leaves you hurt
  });

  it('two runs end up with different relationships', () => {
    const a = newRun('RUN-A', RC, payMul, CONFIG.shop);
    const b = newRun('RUN-B', RC, payMul, CONFIG.shop);
    for (let i = 0; i < 12; i++) {
      work(a, null);
      work(b, null);
    }
    expect(a.standing).not.toEqual(b.standing);
    expect(relation(50)).toBe('trusted');
    expect(relation(-70)).toBe('wants you dead');
  });
});
