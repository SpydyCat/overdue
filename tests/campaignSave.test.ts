// The campaign's save slot and chapter checkpoint (ui/runStore.ts), on an in-memory localStorage.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Contract, RunState } from '../src/logic/run';

const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

let rs: typeof import('../src/ui/runStore');
let run: typeof import('../src/logic/run');
let campaign: typeof import('../src/logic/campaign');

beforeAll(async () => {
  (globalThis as { window?: unknown }).window = { localStorage };
  rs = await import('../src/ui/runStore');
  run = await import('../src/logic/run');
  campaign = await import('../src/logic/campaign');
});

beforeEach(() => {
  store.clear();
  rs.useSlot('survival'); // forget the campaign held in memory
});

const reload = (): RunState => {
  rs.useSlot('survival');
  rs.useSlot('campaign');
  return rs.loadRun()!;
};

const job = (base: string): Contract => ({ seed: { base, difficulty: 'ESY', mission: 'DSTYR', params: [] }, client: 'Someone', fee: 300 });

describe('campaign saves', () => {
  it('a campaign saved when the board had three jobs comes back with only the story job, and its recon', () => {
    const r = rs.startCampaign();
    const story = r.board[0];
    r.board = [job('AAAAAA'), job('BBBBBB'), story];
    r.recon = { 0: ['guards'], 2: ['layout'] };
    store.set('overdue.campaign', JSON.stringify(r));
    const back = reload();
    expect(back.board.map((c) => c.story)).toEqual(['drive']);
    expect(back.recon).toEqual({ 0: ['layout'] });
  });

  it('an old save waiting for a later day gets its story job at once', () => {
    const r = rs.startCampaign();
    r.campaign!.step = 2; // Voss's job used to wait until day 4
    r.day = 3;
    r.board = [job('AAAAAA'), job('BBBBBB'), job('CCCCCC')];
    store.set('overdue.campaign', JSON.stringify(r));
    expect(reload().board.map((c) => c.story)).toEqual(['felix']);
  });

  it('the chapter 4 checkpoint is taken after the call, so a retry never undoes it', () => {
    const r = rs.startCampaign();
    const c = r.campaign!;
    c.step = 6; // the ledger is done: three calls waiting
    c.inbox = ['three-calls'];
    r.board = run.storyBoard(r, rs.CAMPAIGN_CFG, rs.payMul);
    rs.saveRun(r);
    expect(campaign.chapterOf(rs.loadCheckpoint()!.campaign!)).toBe(3);
    expect(campaign.choosePath(c, 'lantern')).toBe(true);
    r.board = run.storyBoard(r, rs.CAMPAIGN_CFG, rs.payMul);
    rs.saveRun(r);
    const cp = rs.loadCheckpoint()!;
    expect(cp.campaign!.path).toBe('lantern');
    expect(cp.board.map((k) => k.story)).toEqual(['armory']);
  });

  it('retrying a chapter after a death brings back its morning, ready to play', () => {
    const r = rs.startCampaign();
    const day1 = r.day;
    run.acceptContract(r, 0);
    rs.saveRun(r);
    run.finishMission(r, { success: false, payout: 0, died: true, reason: 'Shot' }, rs.CAMPAIGN_CFG, rs.payMul);
    rs.saveRun(r);
    expect(store.has('overdue.campaign')).toBe(false); // a dead run cannot be continued
    const back = rs.retryChapter()!;
    expect(back.over).toBeNull();
    expect(back.active).toBeNull();
    expect(back.day).toBe(day1);
    expect(back.board.map((c) => c.story)).toEqual(['drive']);
    expect(rs.loadRun()).toBe(back);
  });

  it('a campaign saved on rent night, in debt to the shark, moves on: the night passes and the debt is gone', () => {
    const r = rs.startCampaign();
    r.cash = 640;
    r.reckoning = { rent: 800, day: 3 };
    r.day = 3;
    r.debt = { owed: 650, dueDay: 4 };
    delete r.rentPaid;
    store.set('overdue.campaign', JSON.stringify(r));
    const back = reload();
    expect(back.reckoning).toBeNull();
    expect(back.day).toBe(4);
    expect(back.debt).toBeNull();
    expect(back.cash).toBe(640); // kept, as spending money
    expect(back.rentPaid).toBe(0);
    expect(back.over).toBeNull();
    expect(back.board.map((c) => c.story)).toEqual(['drive']);
  });

  it('the campaign has no loan shark', () => {
    expect(rs.CAMPAIGN_CFG.loan).toBeUndefined();
    expect(rs.CAMPAIGN_CFG.campaign?.rentShare).toBeGreaterThan(0.5); // most of the pay
  });

  it('the campaign has no heat', () => {
    const r = rs.startCampaign();
    run.acceptContract(r, 0);
    run.finishMission(r, { success: true, payout: 500, died: false, reason: null, heat: 30 }, rs.CAMPAIGN_CFG, rs.payMul);
    expect(r.heat).toBe(0);
  });
});
