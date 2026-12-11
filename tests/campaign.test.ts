import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { DIFFICULTIES, MISSION_TYPES, type DifficultyCode } from '../src/data/missionTags';
import { buildingFor } from '../src/buildingFor';
import { contractFee } from '../src/logic/mission';
import { BEAT_BY_ID, CHOICES, ENDINGS, EPILOGUE, JOB_BY_ID, PATHS, SPEAKERS, STORY_JOBS, STORY_STEPS } from '../src/data/campaign';
import {
  beatPages,
  chapterOf,
  choosePath,
  epilogueLine,
  needsChoice,
  newCampaign,
  readBeat,
  stepJob,
  storyJobToday,
  storyResult,
  storyStatus,
} from '../src/logic/campaign';
import { acceptContract, finishMission, newCampaignRun, newRun, withStoryJob, type MissionOutcome, type RunConfig, type RunState } from '../src/logic/run';

const CFG: RunConfig = { ...CONFIG.run, rentGrowth: CONFIG.campaign.rentGrowth, campaign: { storyPayMul: CONFIG.campaign.storyPayMul } };
const payMul = (d: DifficultyCode) => CONFIG.difficulty[d].payMul;
const win: MissionOutcome = { success: true, payout: 1000, died: false, reason: null };
const lose: MissionOutcome = { success: false, payout: 0, died: false, reason: 'The hostage was killed' };

const campaign = (): RunState => newCampaignRun('CAMP01', CFG, payMul, CONFIG.shop);

/** Take the story job on today's board and play it. */
function playStory(run: RunState, outcome: MissionOutcome): void {
  const i = run.board.findIndex((c) => c.story);
  expect(i).toBeGreaterThanOrEqual(0);
  acceptContract(run, i);
  finishMission(run, outcome, CFG, payMul);
}

/** Skip ahead to a day, rent paid, with nothing else changed. */
function toDay(run: RunState, day: number): void {
  run.day = day;
  run.rentDay = day + 1;
  run.cash = 100000;
  run.board = withStoryJob(run, run.board.filter((c) => !c.story).concat([]), CFG, payMul);
}

describe('campaign data', () => {
  it('every step, beat and choice points at something that exists', () => {
    for (const s of STORY_STEPS) {
      const ids = typeof s === 'string' ? [s] : PATHS.map((p) => s[p]);
      for (const id of ids) expect(JOB_BY_ID[id], id).toBeTruthy();
      if (typeof s !== 'string') for (const p of PATHS) expect(JOB_BY_ID[s[p]].path).toBe(p);
    }
    for (const j of STORY_JOBS) for (const b of j.after) expect(BEAT_BY_ID[b], `${j.id} -> ${b}`).toBeTruthy();
    for (const o of CHOICES) for (const b of o.after) expect(BEAT_BY_ID[b], b).toBeTruthy();
    expect(CHOICES.map((o) => o.path).sort()).toEqual([...PATHS].sort());
    for (const p of PATHS) expect(ENDINGS[p].pages.length).toBeGreaterThan(0);
    for (const b of Object.values(BEAT_BY_ID)) for (const p of b.pages) expect(SPEAKERS[p.who], `${b.id} speaker`).toBeTruthy();
  });

  it('chapters and first days only go forward, and only the last step ends the story', () => {
    let chapter = 0;
    let day = 0;
    STORY_STEPS.forEach((s, i) => {
      const jobs = typeof s === 'string' ? [JOB_BY_ID[s]] : PATHS.map((p) => JOB_BY_ID[s[p]]);
      for (const j of jobs) {
        expect(j.chapter).toBeGreaterThanOrEqual(chapter);
        expect(j.fromDay).toBeGreaterThanOrEqual(day);
        expect(!!j.finale).toBe(i === STORY_STEPS.length - 1);
      }
      chapter = jobs[0].chapter;
      day = jobs[0].fromDay;
    });
  });

  it('story jobs never come before the board allows their difficulty', () => {
    const order = Object.keys(DIFFICULTIES);
    for (const j of STORY_JOBS) {
      const caps = CONFIG.run.dayCaps.filter((c) => c.fromDay <= j.fromDay);
      const cap = caps[caps.length - 1];
      expect(order.indexOf(j.seed.difficulty), j.id).toBeLessThanOrEqual(order.indexOf(cap.maxDifficulty));
      expect(MISSION_TYPES[j.seed.mission], j.id).toBeTruthy();
    }
  });

  it('each story seed builds the place the story says it is', () => {
    const expected: Record<string, string> = {
      drive: 'Office',
      smoke: 'Warehouse',
      felix: 'Motel',
      rook: 'Nightclub',
      teo: 'Hospital',
      ledger: 'Casino',
      pier: 'Docks',
      armory: 'Compound',
      laptop: 'Office',
      kiln: 'Cartel headquarters',
      lodge: 'Ski lodge',
      rally: 'Political rally',
    };
    for (const j of STORY_JOBS) expect(buildingFor(j.seed).typeName, j.id).toBe(expected[j.id]);
  });
});

describe('campaign progress', () => {
  it('starts with the letter and the first job on the board, paying the story bonus', () => {
    const run = campaign();
    expect(run.campaign!.inbox).toEqual(['intro', 'ch1']);
    expect(run.coop).toBeNull();
    const story = run.board.filter((c) => c.story);
    expect(story).toHaveLength(1);
    expect(run.board).toHaveLength(CONFIG.run.boardSize);
    const job = JOB_BY_ID.drive;
    expect(story[0]).toMatchObject({ story: 'drive', client: 'Marlow', seed: job.seed, faction: 'exchange' });
    const base = contractFee(job.seed.mission, payMul(job.seed.difficulty), story[0].hazard ?? 0);
    expect(story[0].fee).toBe(Math.round(base * CONFIG.campaign.storyPayMul));
  });

  it('a done story job moves the story on; the next one waits for its day', () => {
    const run = campaign();
    playStory(run, win);
    expect(run.campaign!.step).toBe(1);
    expect(run.campaign!.inbox).toContain('drive-done');
    expect(run.day).toBe(2);
    expect(run.board.find((c) => c.story)?.story).toBe('smoke');
    playStory(run, win);
    expect(run.campaign!.inbox).toEqual(expect.arrayContaining(['smoke-done', 'voss-call', 'ch2']));
    // Day 3: Voss's job is not until day 4.
    expect(run.day).toBe(3);
    expect(stepJob(run.campaign!)?.id).toBe('felix');
    expect(run.board.some((c) => c.story)).toBe(false);
    expect(storyStatus(run.campaign!, run.day)).toContain('day 4');
  });

  it('a failed story job costs the day, and the job is back tomorrow with a word from the client', () => {
    const run = campaign();
    playStory(run, lose);
    expect(run.campaign!.step).toBe(0);
    expect(run.campaign!.inbox).toContain('fail-drive');
    expect(beatPages('fail-drive')!.pages[0]).toEqual({ who: 'marlow', text: JOB_BY_ID.drive.fail });
    expect(run.day).toBe(2);
    expect(run.board.find((c) => c.story)?.story).toBe('drive');
    readBeat(run.campaign!, 'fail-drive');
    expect(run.campaign!.inbox).not.toContain('fail-drive');
    expect(run.campaign!.read).not.toContain('fail-drive');
  });

  it('a normal job does not move the story', () => {
    const run = campaign();
    const i = run.board.findIndex((c) => !c.story);
    acceptContract(run, i);
    finishMission(run, win, CFG, payMul);
    expect(run.campaign!.step).toBe(0);
    expect(run.board.find((c) => c.story)?.story).toBe('drive');
  });

  it('the three calls wait for your choice, which sets the side for the rest of the story', () => {
    const c = newCampaign();
    c.step = 6;
    expect(needsChoice(c)).toBe(true);
    expect(stepJob(c)).toBeNull();
    expect(chapterOf(c)).toBe(4);
    c.inbox = ['three-calls'];
    readBeat(c, 'three-calls');
    expect(c.inbox).toEqual(['three-calls']); // stays until you call someone back
    expect(choosePath(c, 'lantern')).toBe(true);
    expect(c.path).toBe('lantern');
    expect(c.inbox).toEqual(['ch4', 'side-lantern']);
    expect(c.read).toContain('three-calls');
    expect(stepJob(c)?.id).toBe('armory');
    expect(choosePath(c, 'exchange')).toBe(false); // cannot be undone
    c.step = 7;
    expect(stepJob(c)?.id).toBe('lodge');
  });

  it('the story job never takes the loan shark\'s slot', () => {
    const run = newRun('SHARK1', CFG, payMul, CONFIG.shop);
    run.campaign = newCampaign();
    for (let at = 0; at < run.board.length; at++) {
      const board = run.board.map((c, i) => (i === at ? { ...c, shark: true } : c));
      const out = withStoryJob(run, board, CFG, payMul);
      expect(out[at].shark).toBe(true);
      expect(out.filter((c) => c.story)).toHaveLength(1);
    }
  });

  it('choosing a side puts its job on today\'s board, in the story slot', () => {
    const run = campaign();
    run.campaign!.step = 6;
    toDay(run, 11);
    expect(run.board.some((c) => c.story)).toBe(false);
    choosePath(run.campaign!, 'halberd');
    run.board = withStoryJob(run, run.board, CFG, payMul);
    expect(run.board.filter((c) => c.story).map((c) => c.story)).toEqual(['pier']);
    expect(storyJobToday(run.campaign!, 11)?.id).toBe('pier');
  });

  it('the finale ends the story at once: no evening and no rent', () => {
    const run = campaign();
    const c = run.campaign!;
    c.step = 7;
    c.path = 'exchange';
    toDay(run, 13);
    run.rentDay = 13; // rent would be due tonight
    run.cash = 0;
    expect(run.board.find((k) => k.story)?.story).toBe('rally');
    playStory(run, win);
    expect(c.ending).toBe('exchange');
    expect(run.day).toBe(13);
    expect(run.reckoning ?? null).toBeNull();
    expect(run.over).toBeNull();
    expect(run.cash).toBe(1000);
    expect(stepJob(c)).toBeNull();
  });

  it('a result for a job that is not the current one changes nothing', () => {
    const c = newCampaign();
    expect(storyResult(c, 'ledger', true)).toBeNull();
    expect(c.step).toBe(0);
  });

  it('the last line follows your reputation', () => {
    expect(epilogueLine(-EPILOGUE.at)).toBe(EPILOGUE.fear);
    expect(epilogueLine(EPILOGUE.at)).toBe(EPILOGUE.professional);
    expect(epilogueLine(0)).toBe(EPILOGUE.neither);
  });
});
