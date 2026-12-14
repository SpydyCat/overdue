import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import type { DifficultyCode } from '../src/data/missionTags';
import { buildingFor } from '../src/buildingFor';
import { LEVEL_BY_CODE } from '../src/data/levels';
import { BEAT_BY_ID, CAMPAIGN_START, CHAPTERS, ENDINGS, ENDING_IDS, JOB_BY_ID, SPEAKERS, STORY_JOBS, STORY_STEPS } from '../src/data/campaign';
import {
  bandOf,
  beatPages,
  chapterBeats,
  chapterOf,
  endingPages,
  fillName,
  finaleDecider,
  isCampaignState,
  jobBrief,
  newCampaign,
  readBeat,
  repairCampaign,
  stepJob,
  storyResult,
  storyStatus,
  type CampaignConfig,
  type StoryOutcome,
} from '../src/logic/campaign';
import { acceptContract, finishMission, newCampaignRun, splitPay, storyBoard, type MissionOutcome, type RunConfig, type RunState } from '../src/logic/run';
import { carriedSlots, loadedKey, loadoutRounds, newKit, supplyAmmo } from '../src/logic/kit';
import { boxSize } from '../src/data/calibers';
import { noConduct } from '../src/logic/morale';

const SCALE: CampaignConfig = { bandAt: CONFIG.campaign.bandAt, renameAt: CONFIG.campaign.renameAt, finaleAt: CONFIG.campaign.finaleAt };
const CFG: RunConfig = {
  ...CONFIG.run,
  factions: CONFIG.factions,
  campaign: { storyPayMul: CONFIG.campaign.storyPayMul, rentShare: CONFIG.campaign.rentShare, ...SCALE },
};
const payMul = (d: DifficultyCode) => CONFIG.difficulty[d].payMul;
const win: MissionOutcome = { success: true, payout: 1000, died: false, reason: null };
const lose: MissionOutcome = { success: false, payout: 0, died: false, reason: 'The hostage was killed' };

const campaign = (): RunState => newCampaignRun('CAMP01', CFG, payMul, CONFIG.shop);

/** Take the story job on today's board and play it. */
function playStory(run: RunState, outcome: MissionOutcome): void {
  expect(run.board).toHaveLength(1);
  acceptContract(run, 0);
  finishMission(run, outcome, CFG, payMul);
}

const ok = (morality = 0, extra: Partial<StoryOutcome> = {}): StoryOutcome => ({ success: true, morality, how: 'quiet', ...extra });

/** Play the story jobs up to (not including) the finale. */
function toFinale(morality = 0) {
  const c = newCampaign();
  while (!stepJob(c)!.finale) storyResult(c, stepJob(c)!.id, ok(morality), SCALE);
  return c;
}

describe('story data', () => {
  it('ten jobs and an epilogue, in order, each on its own hand-built level', () => {
    expect(STORY_STEPS).toHaveLength(11);
    expect(STORY_STEPS.map((id) => JOB_BY_ID[id].n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const codes = new Set<string>();
    for (const j of STORY_JOBS) {
      expect(LEVEL_BY_CODE[j.seed.base], j.id).toBeDefined();
      codes.add(j.seed.base);
      const b = buildingFor(j.seed);
      expect(b.story?.level, j.id).toBe(LEVEL_BY_CODE[j.seed.base].plan);
    }
    expect(codes.size).toBe(STORY_JOBS.length);
  });

  it('every beat a job, the start or a page points at exists, with a speaker we know', () => {
    for (const id of CAMPAIGN_START) expect(BEAT_BY_ID[id], id).toBeDefined();
    for (const j of STORY_JOBS) {
      for (const id of j.after) expect(BEAT_BY_ID[id], `${j.id} → ${id}`).toBeDefined();
      expect(SPEAKERS[j.client]).toBeDefined();
      expect(j.fail.length).toBeGreaterThan(0);
    }
    for (const b of Object.values(BEAT_BY_ID)) for (const p of b.pages) expect(SPEAKERS[p.who], `${b.id}`).toBeDefined();
    for (const n of CHAPTERS.map((c) => c.n)) expect(BEAT_BY_ID[`ch${n}`]).toBeDefined();
  });

  it('chapters only go forward; only the last two jobs are unpaid, and only Jericho is the finale', () => {
    let ch = 1;
    for (const id of STORY_STEPS) {
      expect(JOB_BY_ID[id].chapter).toBeGreaterThanOrEqual(ch);
      ch = JOB_BY_ID[id].chapter;
    }
    expect(STORY_JOBS.filter((j) => j.unpaid).map((j) => j.id)).toEqual(['jericho', 'letnone']);
    expect(STORY_JOBS.filter((j) => j.finale).map((j) => j.id)).toEqual(['jericho']);
    expect(STORY_JOBS.filter((j) => j.epilogue).map((j) => j.id)).toEqual(['letnone']);
  });

  it('two endings, each with pages and an end card', () => {
    expect([...ENDING_IDS].sort()).toEqual(Object.keys(ENDINGS).sort());
    for (const id of ENDING_IDS) {
      const e = endingPages(id, false);
      expect(e.pages.length).toBeGreaterThan(0);
      expect(e.verse.ref).toMatch(/\d+:\d+/);
    }
    // The spared ending reads differently if he was Joshua, and so does its card.
    expect(endingPages('hoshea', true).verse.ref).not.toBe(endingPages('hoshea', false).verse.ref);
    expect(endingPages('hoshea', true).pages.map((p) => p.text)).not.toEqual(endingPages('hoshea', false).pages.map((p) => p.text));
  });
});

describe('the scale and the name', () => {
  it('bands at 20 and the finale decider at 60, both ways', () => {
    expect(bandOf(-20, SCALE)).toBe('fear');
    expect(bandOf(-19, SCALE)).toBe('neither');
    expect(bandOf(20, SCALE)).toBe('mercy');
    expect(finaleDecider(-60, SCALE)).toBe('joshua');
    expect(finaleDecider(59, SCALE)).toBe('you');
    expect(finaleDecider(60, SCALE)).toBe('hoshea');
  });

  it('fills his name: Hoshea, Hosh to Ru, Mr. Nunn to Baal; Joshua to all once renamed', () => {
    expect(fillName('{name}/{hosh}/{mr}', false)).toBe('Hoshea/Hosh/Mr. Nunn');
    expect(fillName('{name}/{hosh}/{mr}', true)).toBe('Joshua/Joshua/Joshua');
  });

  it('the first job done at Fear 60 renames him, with Baal\'s letter first; once only', () => {
    const c = newCampaign();
    c.inbox = [];
    storyResult(c, 'pledge', ok(-30), SCALE);
    expect(c.joshua).toBe(false);
    for (const id of [...c.inbox]) readBeat(c, id);
    storyResult(c, 'spoilage', ok(-60), SCALE);
    expect(c.joshua).toBe(true);
    expect(c.inbox[0]).toBe('new-name');
    expect(c.ctx['new-name'].joshua).toBe(false); // the letter itself still arrives for Hoshea
    expect(c.ctx[c.inbox[1]].joshua).toBe(true); // everything after calls him Joshua
    for (const id of [...c.inbox]) readBeat(c, id);
    storyResult(c, 'eshcol', ok(-80), SCALE);
    expect(c.inbox).not.toContain('new-name');
  });

  it('a message keeps the band it arrived in, whatever the scale does after', () => {
    const c = newCampaign();
    // Play to Achan's call, and arrive at it in Mercy.
    while (!stepJob(c)!.after.includes('achan')) storyResult(c, stepJob(c)!.id, ok(0), SCALE);
    storyResult(c, stepJob(c)!.id, ok(40), SCALE);
    expect(c.ctx.achan.band).toBe('mercy');
    const mercy = beatPages(c, 'achan')!.pages.map((p) => p.text);
    c.ctx.achan = { ...c.ctx.achan, band: 'fear' };
    expect(beatPages(c, 'achan')!.pages.map((p) => p.text)).not.toEqual(mercy);
  });
});

describe('story progress', () => {
  it('starts with the letters and the first job alone on the board', () => {
    const run = campaign();
    expect(run.campaign!.inbox).toEqual(CAMPAIGN_START);
    expect(run.board.map((c) => c.story)).toEqual(['pledge']);
    expect(run.board[0].seed.base).toBe('CARMEL');
    expect(run.board[0].fee).toBeGreaterThan(0);
    expect(storyStatus(run.campaign!)).toContain('First of the Month');
  });

  it('a done job moves on to the next one, the next day; a failed one comes back with a word', () => {
    const run = campaign();
    playStory(run, lose);
    expect(run.day).toBe(2);
    expect(run.board.map((c) => c.story)).toEqual(['pledge']);
    expect(run.campaign!.inbox).toContain('fail-pledge');
    expect(beatPages(run.campaign!, 'fail-pledge')!.pages[0].text).toBe(JOB_BY_ID.pledge.fail);
    playStory(run, win);
    expect(run.day).toBe(3);
    expect(run.board.map((c) => c.story)).toEqual(['spoilage']);
    expect(run.campaign!.inbox).toContain('pledge-done');
  });

  it('Jericho pays nothing', () => {
    const run = campaign();
    run.campaign = toFinale();
    expect(storyBoard(run, CFG, payMul).map((c) => [c.story, c.fee])).toEqual([['jericho', 0]]);
  });

  it('a result for a job that is not the current one changes nothing', () => {
    const c = newCampaign();
    expect(storyResult(c, 'nebo', ok(), SCALE)).toBeNull();
    expect(c.step).toBe(0);
  });

  it('the finale spared: the story ends as Hoshea, and he gets his name back if he lost it', () => {
    const c = toFinale(-70);
    expect(c.joshua).toBe(true);
    storyResult(c, 'jericho', ok(-70, { baal: 'spared' }), SCALE);
    expect(c.ending).toBe('hoshea');
    expect(c.joshua).toBe(false);
    expect(c.wasJoshua).toBe(true);
    expect(stepJob(c)).toBeNull();
  });

  it('the finale killed: he is Joshua, and the epilogue starts the same day with no evening', () => {
    const run = campaign();
    run.campaign = toFinale(0);
    run.board = storyBoard(run, CFG, payMul);
    const day = run.day;
    acceptContract(run, 0);
    finishMission(run, { ...win, payout: 0, storyEnd: 'killed' }, CFG, payMul);
    expect(run.campaign!.joshua).toBe(true);
    expect(run.campaign!.baal).toBe('killed');
    expect(run.campaign!.ending).toBeNull();
    expect(run.day).toBe(day);
    expect(run.board.map((c) => c.story)).toEqual(['letnone']);
    expect(run.board[0].fee).toBe(0);
    // Through the epilogue: the Joshua ending, and still the same day.
    const scale = run.morality;
    acceptContract(run, 0);
    finishMission(run, { ...win, payout: 0, conduct: { ...noConduct(), combatantKills: 9 } }, CFG, payMul, CONFIG.morality);
    expect(run.morality).toBe(scale); // the epilogue does not move the scale
    expect(run.campaign!.ending).toBe('joshua');
    expect(run.day).toBe(day);
  });

  it('the whole story, with a failure in it, ends on the right ending both ways', () => {
    for (const end of ['spared', 'killed'] as const) {
      const run = campaign();
      let fails = 0;
      while (!run.campaign!.ending) {
        expect(run.board).toHaveLength(1);
        const j = stepJob(run.campaign!)!;
        expect(run.board[0].story).toBe(j.id);
        if (j.unpaid) expect(run.board[0].fee).toBe(0);
        const fail = !j.finale && !j.epilogue && fails++ % 4 === 3;
        playStory(run, fail ? lose : { ...win, ...(j.finale ? { storyEnd: end } : {}) });
      }
      expect(run.campaign!.ending).toBe(end === 'spared' ? 'hoshea' : 'joshua');
      expect(run.over).toBeNull();
    }
  });

  it('has no rent day or living costs: broke and failing, the days still go on', () => {
    const run = campaign();
    run.cash = 0;
    for (let d = 1; d <= 3 * CONFIG.run.rentEvery + 1; d++) {
      expect(run.day).toBe(d);
      playStory(run, lose);
      expect(run.reckoning ?? null).toBeNull();
      expect(run.over).toBeNull();
      expect(run.cash).toBe(0);
    }
  });

  it("most of a job's pay goes to the rent; the rest is yours to spend", () => {
    const run = campaign();
    const start = run.cash;
    const { rent, keep } = splitPay(win.payout, CFG);
    expect(rent).toBe(Math.round(win.payout * CONFIG.campaign.rentShare));
    expect(rent).toBeGreaterThan(keep);
    playStory(run, win);
    expect(run.cash).toBe(start + keep);
    expect(run.rentPaid).toBe(rent);
    expect(splitPay(1000, { ...CFG, campaign: undefined })).toEqual({ rent: 0, keep: 1000 });
  });

  it('puts no shark job on the board, in debt or not', () => {
    const run = campaign();
    run.debt = { owed: 900, dueDay: 2 };
    for (let d = 0; d < 3; d++) {
      playStory(run, lose);
      expect(run.board.some((c) => c.shark)).toBe(false);
    }
  });

  it('supplies ammo: every gun you carry starts a job with its boxes, shared when they load the same', () => {
    const kit = newKit(CONFIG.shop);
    const boxes = CONFIG.campaign.ammoBoxes;
    const key = loadedKey(kit.builds.primary);
    kit.ammo[key] = 3;
    supplyAmmo(kit, boxes);
    expect(loadoutRounds(kit).primary).toBe(boxes * boxSize('9mm'));
    kit.secondarySlot = true;
    expect(carriedSlots(kit)).toHaveLength(2);
    supplyAmmo(kit, boxes);
    expect(loadoutRounds(kit)).toEqual({ primary: boxes * boxSize('9mm'), secondary: boxes * boxSize('9mm') });
    kit.ammo[key] = 10000;
    supplyAmmo(kit, boxes);
    expect(kit.ammo[key]).toBe(10000);
  });

  it('the brief has his name in it', () => {
    const j = STORY_JOBS.find((x) => x.brief.includes('{'));
    if (!j) return;
    const c = newCampaign();
    expect(jobBrief(c, j)).not.toMatch(/\{(name|hosh|mr)\}/);
  });

  it("a chapter's messages are read again from its card to the next (chapter 1 with the letters)", () => {
    const c = newCampaign();
    for (const id of [...c.inbox]) readBeat(c, id);
    storyResult(c, 'pledge', ok(), SCALE);
    storyResult(c, 'spoilage', ok(), SCALE);
    for (const id of [...c.inbox]) readBeat(c, id);
    expect(chapterBeats(c, 1)[0]).toBe('opening');
    expect(chapterBeats(c, 1)).not.toContain('ch2');
    expect(chapterBeats(c, 2)[0]).toBe('ch2');
    expect(chapterOf(c)).toBe(2);
  });

  it('an old Final Notice campaign is not one of ours; an edited one is tidied', () => {
    expect(isCampaignState({ step: 3, inbox: [], read: [], path: 'lantern', ending: null })).toBe(false);
    const c = newCampaign();
    c.inbox.push('three-calls', 'fail-nosuchjob');
    c.read.push('felix-done');
    c.ending = 'lantern' as never;
    repairCampaign(c);
    expect(c.inbox).toEqual(CAMPAIGN_START);
    expect(c.read).toEqual([]);
    expect(c.ending).toBeNull();
  });
});
