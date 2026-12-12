// The campaign's progress: which story job is next, which messages wait to be read, which side you
// took and how it ended. No Phaser and no storage. The words and jobs are in data/campaign.ts;
// logic/run.ts makes the story job the only one on the board and calls storyResult when it is played.
import {
  BEAT_BY_ID,
  CAMPAIGN_START,
  CHAPTERS,
  CHOICES,
  EPILOGUE,
  JOB_BY_ID,
  PATHS,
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

/**
 * The chapter you are in (5 once the story is over). Until you call someone back you are still in
 * the chapter that ended with the three calls, so a retry of the next chapter never undoes the call.
 */
export function chapterOf(c: CampaignState): number {
  const i = Math.max(0, Math.min(c.step, STORY_STEPS.length - 1));
  const s = STORY_STEPS[i];
  if (typeof s === 'string') return JOB_BY_ID[s].chapter;
  if (c.path) return JOB_BY_ID[s[c.path]].chapter;
  const before = STORY_STEPS[i - 1];
  return typeof before === 'string' ? JOB_BY_ID[before].chapter : JOB_BY_ID[s[PATHS[0]]].chapter;
}

export const chapterTitle = (n: number): string => CHAPTERS[n - 1]?.title ?? '';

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
export function storyStatus(c: CampaignState): string {
  if (c.ending) return 'The story is over.';
  if (needsChoice(c)) return 'Three people want the ledger. Call one of them back at the desk: nobody has work for you until you do.';
  const j = stepJob(c);
  if (!j) return '';
  return `"${j.title}" for ${SPEAKERS[j.client].name} is on the board.`;
}

/**
 * The messages you have read in chapter `n`, in the order you read them: from its chapter card to
 * the next one (chapter 1 also has what came before its card, the letter under the door).
 */
export function chapterBeats(c: CampaignState, n: number): string[] {
  const at = (k: number) => c.read.indexOf(`ch${k}`);
  const from = n === 1 ? 0 : at(n);
  if (from < 0) return [];
  const next = c.read.findIndex((id, i) => i > from && /^ch\d+$/.test(id) && Number(id.slice(2)) > n);
  return c.read.slice(from, next < 0 ? undefined : next);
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
  return !!c && Number.isInteger(c.step) && c.step >= 0 && Array.isArray(c.inbox) && Array.isArray(c.read);
}

/**
 * Tidy a saved campaign: drop messages the game no longer has (so the inbox can never stick on one
 * it cannot show), and a side or ending that is not one of ours.
 */
export function repairCampaign(c: CampaignState): CampaignState {
  c.inbox = c.inbox.filter((id) => typeof id === 'string' && beatPages(id) !== null);
  c.read = c.read.filter((id) => typeof id === 'string' && !!BEAT_BY_ID[id]);
  c.path = PATHS.includes(c.path as PathId) ? c.path : null;
  c.ending = PATHS.includes(c.ending as PathId) ? c.ending : null;
  c.step = Math.min(c.step, STORY_STEPS.length);
  // Waiting for your call: the three calls must be there to answer, or the story could never go on.
  if (needsChoice(c) && !c.inbox.includes('three-calls')) c.inbox.push('three-calls');
  return c;
}
