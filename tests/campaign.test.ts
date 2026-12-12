import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { DIFFICULTIES, MISSION_TYPES, type DifficultyCode } from '../src/data/missionTags';
import { buildingFor } from '../src/buildingFor';
import { contractFee } from '../src/logic/mission';
import { BEAT_BY_ID, CHOICES, ENDINGS, EPILOGUE, JOB_BY_ID, PATHS, SPEAKERS, STORY_JOBS, STORY_STEPS } from '../src/data/campaign';
import {
  beatPages,
  chapterBeats,
  chapterOf,
  choosePath,
  epilogueLine,
  needsChoice,
  newCampaign,
  readBeat,
  repairCampaign,
  stepJob,
  storyResult,
  storyStatus,
} from '../src/logic/campaign';
import { acceptContract, finishMission, newCampaignRun, splitPay, storyBoard, type MissionOutcome, type RunConfig, type RunState } from '../src/logic/run';
import { carriedSlots, loadedKey, loadoutRounds, newKit, supplyAmmo } from '../src/logic/kit';
import { boxSize } from '../src/data/calibers';

const CFG: RunConfig = {
  ...CONFIG.run,
  factions: CONFIG.factions,
  campaign: { storyPayMul: CONFIG.campaign.storyPayMul, rentShare: CONFIG.campaign.rentShare },
};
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

/** Skip ahead to a day, with nothing else changed. */
function toDay(run: RunState, day: number): void {
  run.day = day;
  run.board = storyBoard(run, CFG, payMul);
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

  it('chapters only go forward, and only the last step ends the story', () => {
    let chapter = 0;
    STORY_STEPS.forEach((s, i) => {
      const jobs = typeof s === 'string' ? [JOB_BY_ID[s]] : PATHS.map((p) => JOB_BY_ID[s[p]]);
      for (const j of jobs) {
        expect(j.chapter).toBeGreaterThanOrEqual(chapter);
        expect(!!j.finale).toBe(i === STORY_STEPS.length - 1);
      }
      chapter = jobs[0].chapter;
    });
  });

  it('no story job is harder than the survival board allows on the earliest day it can come up', () => {
    // One job a day and nothing else on the board: step i comes up on day i + 1 at the earliest.
    const order = Object.keys(DIFFICULTIES);
    STORY_STEPS.forEach((s, i) => {
      const caps = CONFIG.run.dayCaps.filter((c) => c.fromDay <= i + 1);
      const cap = caps[caps.length - 1];
      for (const id of typeof s === 'string' ? [s] : PATHS.map((p) => s[p])) {
        const j = JOB_BY_ID[id];
        expect(order.indexOf(j.seed.difficulty), j.id).toBeLessThanOrEqual(order.indexOf(cap.maxDifficulty));
        expect(MISSION_TYPES[j.seed.mission], j.id).toBeTruthy();
      }
    });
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
  it('starts with the letter and the first job alone on the board, paying the story bonus', () => {
    const run = campaign();
    expect(run.campaign!.inbox).toEqual(['intro', 'ch1']);
    expect(run.coop).toBeNull();
    const story = run.board.filter((c) => c.story);
    expect(story).toHaveLength(1);
    expect(run.board).toHaveLength(1);
    const job = JOB_BY_ID.drive;
    expect(story[0]).toMatchObject({ story: 'drive', client: 'Marlow', seed: job.seed, faction: 'exchange' });
    const base = contractFee(job.seed.mission, payMul(job.seed.difficulty), story[0].hazard ?? 0);
    expect(story[0].fee).toBe(Math.round(base * CONFIG.campaign.storyPayMul));
  });

  it('a done story job moves the story on, and the next one is alone on the next day\'s board', () => {
    const run = campaign();
    playStory(run, win);
    expect(run.campaign!.step).toBe(1);
    expect(run.campaign!.inbox).toContain('drive-done');
    expect(run.history[0].story).toBe('drive'); // the game-over recap names the story job
    expect(run.day).toBe(2);
    expect(run.board.map((c) => c.story)).toEqual(['smoke']);
    playStory(run, win);
    expect(run.campaign!.inbox).toEqual(expect.arrayContaining(['smoke-done', 'voss-call', 'ch2']));
    expect(run.day).toBe(3);
    expect(stepJob(run.campaign!)?.id).toBe('felix');
    expect(run.board.map((c) => c.story)).toEqual(['felix']);
    expect(storyStatus(run.campaign!)).toContain('Recovery');
  });

  it('a failed story job costs the day, and the job is back tomorrow with a word from the client', () => {
    const run = campaign();
    playStory(run, lose);
    expect(run.campaign!.step).toBe(0);
    expect(run.campaign!.inbox).toContain('fail-drive');
    expect(beatPages('fail-drive')!.pages[0]).toEqual({ who: 'marlow', text: JOB_BY_ID.drive.fail });
    expect(run.day).toBe(2);
    expect(run.board.map((c) => c.story)).toEqual(['drive']);
    readBeat(run.campaign!, 'fail-drive');
    expect(run.campaign!.inbox).not.toContain('fail-drive');
    expect(run.campaign!.read).not.toContain('fail-drive');
  });

  it('the board never offers anything but the story job, all the way to the end', () => {
    for (const path of PATHS) {
      const run = campaign();
      let fails = 0;
      while (!run.campaign!.ending) {
        expect(run.over).toBeNull();
        if (needsChoice(run.campaign!)) {
          expect(run.board).toEqual([]); // no work until you call someone back
          choosePath(run.campaign!, path);
          run.board = storyBoard(run, CFG, payMul);
        }
        expect(run.board).toHaveLength(1);
        expect(run.board[0].story).toBe(stepJob(run.campaign!)!.id);
        // Fail one job in three, to see the failed job come back alone.
        playStory(run, fails++ % 3 === 2 ? lose : win);
      }
      expect(run.campaign!.ending).toBe(path);
    }
  });

  it('has no rent day, rent night or living costs: broke and failing, the days still go on', () => {
    const run = campaign();
    run.cash = 0;
    for (let d = 1; d <= 3 * CONFIG.run.rentEvery + 1; d++) {
      expect(run.day).toBe(d);
      playStory(run, lose);
      expect(run.reckoning ?? null).toBeNull();
      expect(run.over).toBeNull();
      expect(run.cash).toBe(0);
      expect(run.board.map((c) => c.story)).toEqual(['drive']);
    }
  });

  it("most of a job's pay goes to the rent; the rest is yours to spend", () => {
    const run = campaign();
    const start = run.cash;
    const { rent, keep } = splitPay(win.payout, CFG);
    expect(rent).toBe(Math.round(win.payout * CONFIG.campaign.rentShare));
    expect(rent).toBeGreaterThan(keep);
    expect(rent + keep).toBe(win.payout);
    playStory(run, win);
    expect(run.cash).toBe(start + keep);
    expect(run.rentPaid).toBe(rent);
    // Aborting at the exit: the part pay splits the same way.
    const { rent: r2, keep: k2 } = splitPay(250, CFG);
    playStory(run, { success: false, aborted: true, payout: 250, died: false, reason: 'aborted' });
    expect(run.cash).toBe(start + keep + k2);
    expect(run.rentPaid).toBe(rent + r2);
    // Survival keeps all of it.
    expect(splitPay(1000, { ...CFG, campaign: undefined })).toEqual({ rent: 0, keep: 1000 });
  });

  it('puts no shark job on the board, in debt or not', () => {
    const run = campaign();
    run.debt = { owed: 900, dueDay: 2 };
    for (let d = 0; d < 3; d++) {
      playStory(run, lose);
      expect(run.board).toHaveLength(1);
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
    // A second gun on the same rounds: twice as many, split between them.
    kit.secondarySlot = true;
    expect(carriedSlots(kit)).toHaveLength(2);
    supplyAmmo(kit, boxes);
    expect(loadoutRounds(kit)).toEqual({ primary: boxes * boxSize('9mm'), secondary: boxes * boxSize('9mm') });
    // Never takes rounds away.
    kit.ammo[key] = 10000;
    supplyAmmo(kit, boxes);
    expect(kit.ammo[key]).toBe(10000);
  });

  it('a story job with no target faction still counts with the client', () => {
    const run = campaign();
    expect(JOB_BY_ID.drive.target).toBeUndefined();
    playStory(run, win);
    expect(run.standing.exchange).toBe(CONFIG.factions.jobDone);
  });

  it('the three calls wait for your choice, which sets the side for the rest of the story', () => {
    const c = newCampaign();
    c.step = 6;
    expect(needsChoice(c)).toBe(true);
    expect(stepJob(c)).toBeNull();
    // Still chapter 3 until you call back: a retry of chapter 4 must not undo the call.
    expect(chapterOf(c)).toBe(3);
    c.inbox = ['three-calls'];
    readBeat(c, 'three-calls');
    expect(c.inbox).toEqual(['three-calls']); // stays until you call someone back
    expect(choosePath(c, 'lantern')).toBe(true);
    expect(c.path).toBe('lantern');
    expect(c.inbox).toEqual(['ch4', 'side-lantern']);
    expect(c.read).toContain('three-calls');
    expect(stepJob(c)?.id).toBe('armory');
    expect(chapterOf(c)).toBe(4);
    expect(choosePath(c, 'exchange')).toBe(false); // cannot be undone
    c.step = 7;
    expect(stepJob(c)?.id).toBe('lodge');
  });

  it('choosing a side puts its job on the empty board', () => {
    const run = campaign();
    run.campaign!.step = 6;
    toDay(run, 7);
    expect(run.board).toEqual([]);
    choosePath(run.campaign!, 'halberd');
    run.board = storyBoard(run, CFG, payMul);
    expect(run.board.map((c) => c.story)).toEqual(['pier']);
  });

  it('the finale ends the story at once: no evening', () => {
    const run = campaign();
    const c = run.campaign!;
    c.step = 7;
    c.path = 'exchange';
    toDay(run, 13);
    run.cash = 0;
    expect(run.board.map((k) => k.story)).toEqual(['rally']);
    playStory(run, win);
    expect(c.ending).toBe('exchange');
    expect(run.day).toBe(13);
    expect(run.reckoning ?? null).toBeNull();
    expect(run.over).toBeNull();
    expect(run.cash).toBe(splitPay(win.payout, CFG).keep);
    expect(stepJob(c)).toBeNull();
  });

  it('a result for a job that is not the current one changes nothing', () => {
    const c = newCampaign();
    expect(storyResult(c, 'ledger', true)).toBeNull();
    expect(c.step).toBe(0);
  });

  it('a chapter\'s messages are read again from its card to the next (chapter 1 with the letter)', () => {
    const c = newCampaign();
    for (const id of ['intro', 'ch1', 'drive-done', 'smoke-done', 'voss-call', 'ch2', 'felix-done']) readBeat(c, id);
    expect(chapterBeats(c, 1)).toEqual(['intro', 'ch1', 'drive-done', 'smoke-done', 'voss-call']);
    expect(chapterBeats(c, 2)).toEqual(['ch2', 'felix-done']);
    expect(chapterBeats(c, 3)).toEqual([]);
  });

  it('an old or edited save is tidied so its inbox can never stick', () => {
    const c = newCampaign();
    c.inbox = ['intro', 'no-such-beat', 'fail-no-such-job', 'fail-drive'];
    c.read = ['gone'];
    c.path = 'nobody' as never;
    repairCampaign(c);
    expect(c.inbox).toEqual(['intro', 'fail-drive']);
    expect(c.read).toEqual([]);
    expect(c.path).toBeNull();
    // Waiting for the call with the three calls lost: they come back.
    c.step = 6;
    c.inbox = [];
    repairCampaign(c);
    expect(c.inbox).toEqual(['three-calls']);
  });

  it('the last line follows your reputation', () => {
    expect(epilogueLine(-EPILOGUE.at)).toBe(EPILOGUE.fear);
    expect(epilogueLine(EPILOGUE.at)).toBe(EPILOGUE.professional);
    expect(epilogueLine(0)).toBe(EPILOGUE.neither);
  });
});
