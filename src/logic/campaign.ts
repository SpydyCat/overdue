// The campaign's progress: which story job is next, which messages wait to be read, which side you
// took and how it ended. No Phaser and no storage. The words and jobs are in data/campaign.ts;
// logic/run.ts puts the story job on the board and calls storyResult when one is played.
import {
  BEAT_BY_ID,
  CAMPAIGN_START,
  CHAPTERS,
  CHOICES,
  EPILOGUE,
  JOB_BY_ID,
  SPEAKERS,
  STORY_STEPS,
  type PathId,
  type StoryJob,
} from '../data/campaign';

export interface CampaignState {
  step: number; // index into STORY_STEPS: story jobs done so far
  path: PathId | null; // the side you called back
  inbox: string[]; // beat ids waiting to be read, oldest first
  read: string[]; // beat ids read, for the story so far
  ending: PathId | null; // set when the finale is done
}

export function newCampaign(): CampaignState {
  return { step: 0, path: null, inbox: [...CAMPAIGN_START], read: [], ending: null };
}

/** The story job for the current step (null while waiting for your call, or after the end). */
export function stepJob(c: CampaignState): StoryJob | null {
  const s = STORY_STEPS[c.step];
  if (!s || c.ending) return null;
  if (typeof s === 'string') return JOB_BY_ID[s];
  return c.path ? JOB_BY_ID[s[c.path]] : null;
}

/** The step offers one job per side and you have not called anyone back yet. */
export function needsChoice(c: CampaignState): boolean {
  const s = STORY_STEPS[c.step];
  return !!s && typeof s !== 'string' && !c.path && !c.ending;
}

/** The chapter you are in (5 once the story is over). */
export function chapterOf(c: CampaignState): number {
  const s = STORY_STEPS[Math.min(c.step, STORY_STEPS.length - 1)];
  const id = typeof s === 'string' ? s : s[c.path ?? 'exchange'];
  return JOB_BY_ID[id].chapter;
}

export const chapterTitle = (n: number): string => CHAPTERS[n - 1]?.title ?? '';

/** The story job offered today, if it is time for it. */
export function storyJobToday(c: CampaignState, day: number): StoryJob | null {
  const j = stepJob(c);
  return j && day >= j.fromDay ? j : null;
}

function queue(c: CampaignState, ids: readonly string[]): void {
  for (const id of ids) if (BEAT_BY_ID[id] && !c.inbox.includes(id) && !c.read.includes(id)) c.inbox.push(id);
}

/**
 * A story job was played. Done: on to the next step, with its messages. Failed: the client has a
 * word, and the job is back on tomorrow's board. Returns the job, or null if it was not the
 * current one (an old save, say).
 */
export function storyResult(c: CampaignState, jobId: string, success: boolean): StoryJob | null {
  const j = stepJob(c);
  if (!j || j.id !== jobId) return null;
  if (!success) {
    const id = `fail-${j.id}`;
    // Failure lines are not beats in the data; they live on the job and are shown as one.
    if (!c.inbox.includes(id)) c.inbox.push(id);
    return j;
  }
  c.step++;
  queue(c, j.after);
  if (j.finale) c.ending = j.path ?? c.path;
  return j;
}

/** After "Three calls": you call one of them back. Cannot be undone. */
export function choosePath(c: CampaignState, path: PathId): boolean {
  if (!needsChoice(c)) return false;
  c.path = path;
  readBeat(c, 'three-calls');
  queue(c, CHOICES.find((o) => o.path === path)?.after ?? []);
  return true;
}

/** A message was read. The three calls stay until you choose. */
export function readBeat(c: CampaignState, id: string): void {
  if (id === 'three-calls' && needsChoice(c)) return;
  c.inbox = c.inbox.filter((b) => b !== id);
  if (!id.startsWith('fail-') && !c.read.includes(id)) c.read.push(id);
}

/** A beat's pages, including the made-up ones for failures. */
export function beatPages(id: string): { title: string; pages: { who: keyof typeof SPEAKERS; text: string }[]; choice: boolean } | null {
  if (id.startsWith('fail-')) {
    const j = JOB_BY_ID[id.slice(5)];
    return j ? { title: `${j.title}: it went wrong`, pages: [{ who: j.client, text: j.fail }], choice: false } : null;
  }
  const b = BEAT_BY_ID[id];
  return b ? { title: b.title, pages: b.pages, choice: !!b.choice } : null;
}

/** One line on what to do next in the story. */
export function storyStatus(c: CampaignState, day: number): string {
  if (c.ending) return 'The story is over.';
  if (needsChoice(c)) return 'Three people want the ledger. Call one of them back (the desk).';
  const j = stepJob(c);
  if (!j) return '';
  const who = SPEAKERS[j.client].name;
  if (day < j.fromDay) return `${who} will have work for you on day ${j.fromDay}. Take other jobs for the rent.`;
  return `Story: "${j.title}" for ${who} is on the board.`;
}

/** The ending's last line, by reputation. */
export function epilogueLine(reputation: number): string {
  if (reputation <= -EPILOGUE.at) return EPILOGUE.fear;
  if (reputation >= EPILOGUE.at) return EPILOGUE.professional;
  return EPILOGUE.neither;
}

/** Check a saved campaign looks right (old or hand-edited saves). */
export function isCampaignState(x: unknown): x is CampaignState {
  const c = x as CampaignState;
  return !!c && typeof c.step === 'number' && Array.isArray(c.inbox) && Array.isArray(c.read);
}
