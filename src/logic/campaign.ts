// The campaign's progress: which story job is next, which messages wait to be read, what he is
// called, and how it ended. No Phaser and no storage. The words and jobs are in data/campaign.ts;
// logic/run.ts makes the story job the only one on the board and calls storyResult when it is
// played.
//
// A message is read the way things stood when it arrived: the scale's band, his name, and how the
// job went. That is kept with it, so reading a chapter again later shows the same words.
import {
  BEAT_BY_ID,
  CAMPAIGN_START,
  CHAPTERS,
  ENDINGS,
  ENDING_IDS,
  JOB_BY_ID,
  SPEAKERS,
  STORY_STEPS,
  type Band,
  type EndingId,
  type How,
  type Page,
  type SpeakerId,
  type StoryJob,
  type When,
} from '../data/campaign';

export interface CampaignConfig {
  bandAt: number;
  renameAt: number;
  finaleAt: number;
}

/** The moment a message arrived. */
export interface BeatCtx {
  band: Band;
  joshua: boolean;
  wasJoshua: boolean;
  how: How;
}

export interface CampaignState {
  step: number; // index into STORY_STEPS: story jobs done so far
  inbox: string[]; // beat ids waiting to be read, oldest first
  read: string[]; // beat ids read, for the story so far
  ctx: Record<string, BeatCtx>; // how each message reads
  joshua: boolean; // Baal renamed him, and he has not got his name back
  wasJoshua: boolean; // he was Joshua and got his name back (sparing Baal)
  baal: 'killed' | 'spared' | null;
  /** The next job starts at once, with no evening (the epilogue, after Baal dies). */
  chain: boolean;
  ending: EndingId | null; // set when the story is over
}

export function newCampaign(): CampaignState {
  const c: CampaignState = { step: 0, inbox: [], read: [], ctx: {}, joshua: false, wasJoshua: false, baal: null, chain: false, ending: null };
  queue(c, CAMPAIGN_START, { band: 'neither', joshua: false, wasJoshua: false, how: 'quiet' });
  return c;
}

/** The scale's band: Fear, Mercy, or neither. */
export function bandOf(morality: number, cfg: CampaignConfig): Band {
  return morality <= -cfg.bandAt ? 'fear' : morality >= cfg.bandAt ? 'mercy' : 'neither';
}

/** Who decides at the end: Joshua kills, Hoshea spares, or you choose. Read live, at the scene. */
export function finaleDecider(morality: number, cfg: CampaignConfig): 'joshua' | 'hoshea' | 'you' {
  return morality <= -cfg.finaleAt ? 'joshua' : morality >= cfg.finaleAt ? 'hoshea' : 'you';
}

/** The story job for the current step (null after the end). */
export function stepJob(c: CampaignState): StoryJob | null {
  const id = STORY_STEPS[c.step];
  return id && !c.ending ? JOB_BY_ID[id] : null;
}

/** The chapter you are in (the last one once the story is over). */
export function chapterOf(c: CampaignState): number {
  const id = STORY_STEPS[Math.max(0, Math.min(c.step, STORY_STEPS.length - 1))];
  return JOB_BY_ID[id].chapter;
}

export const chapterTitle = (n: number): string => CHAPTERS[n - 1]?.title ?? '';

/** What he is called now. */
export const nameOf = (c: CampaignState | null | undefined): string => (c?.joshua ? 'Joshua' : 'Hoshea');

function queue(c: CampaignState, ids: readonly string[], ctx: BeatCtx): void {
  for (const id of ids) {
    if (!BEAT_BY_ID[id] || c.inbox.includes(id) || c.read.includes(id)) continue;
    c.inbox.push(id);
    c.ctx[id] = { ...ctx };
  }
}

/** How a story job went, for storyResult. */
export interface StoryOutcome {
  success: boolean;
  morality: number; // the scale after the job
  how: How;
  baal?: 'killed' | 'spared'; // the finale
}

/**
 * A story job was played. Done: on to the next step, with its messages (and Baal's letter first,
 * the first time the scale reaches Fear 60). Failed: the client has a word, and the job is back on
 * tomorrow's board. The finale ends the story if Baal is spared, and leads straight into the
 * epilogue if he dies. Returns the job, or null if it was not the current one (an old save, say).
 */
export function storyResult(c: CampaignState, jobId: string, o: StoryOutcome, cfg: CampaignConfig): StoryJob | null {
  const j = stepJob(c);
  if (!j || j.id !== jobId) return null;
  const ctx = (): BeatCtx => ({ band: bandOf(o.morality, cfg), joshua: c.joshua, wasJoshua: c.wasJoshua, how: o.how });
  c.chain = false;
  if (!o.success) {
    const id = `fail-${j.id}`;
    // Failure lines are not beats in the data; they live on the job and are shown as one.
    if (!c.inbox.includes(id)) c.inbox.push(id);
    c.ctx[id] = ctx();
    return j;
  }
  if (j.finale) {
    c.baal = o.baal ?? 'spared';
    if (c.baal === 'spared') {
      // Sparing him gives him his name back.
      if (c.joshua) c.wasJoshua = true;
      c.joshua = false;
      c.ending = 'hoshea';
      return j;
    }
    // Baal's last word is the name. The epilogue starts with no evening between.
    c.joshua = true;
    c.step++;
    c.chain = true;
    return j;
  }
  if (j.epilogue) {
    c.ending = 'joshua';
    return j;
  }
  c.step++;
  if (!c.joshua && !c.wasJoshua && o.morality <= -cfg.renameAt) {
    // The first message that evening is Baal's letter; everything after it calls him Joshua.
    queue(c, ['new-name'], ctx());
    c.joshua = true;
  }
  queue(c, j.after, ctx());
  return j;
}

/** A message was read. */
export function readBeat(c: CampaignState, id: string): void {
  c.inbox = c.inbox.filter((b) => b !== id);
  if (!id.startsWith('fail-') && !c.read.includes(id)) c.read.push(id);
}

/** Does a page belong to this moment? */
export function pageShows(when: When | undefined, ctx: BeatCtx): boolean {
  if (!when) return true;
  if (when.band && !when.band.includes(ctx.band)) return false;
  if (when.how && !when.how.includes(ctx.how)) return false;
  if (when.joshua !== undefined && when.joshua !== ctx.joshua) return false;
  if (when.wasJoshua !== undefined && when.wasJoshua !== ctx.wasJoshua) return false;
  return true;
}

/** Fill in his name: {name} Hoshea or Joshua, {hosh} what Ru calls him, {mr} what Baal calls him. */
export function fillName(text: string, joshua: boolean): string {
  return text
    .replace(/\{name\}/g, joshua ? 'Joshua' : 'Hoshea')
    .replace(/\{hosh\}/g, joshua ? 'Joshua' : 'Hosh')
    .replace(/\{mr\}/g, joshua ? 'Joshua' : 'Mr. Nunn');
}

export interface ShownPage {
  who: SpeakerId;
  name: string; // the speaker's name, filled in
  text: string;
}

function show(pages: readonly Page[], ctx: BeatCtx): ShownPage[] {
  return pages
    .filter((p) => pageShows(p.when, ctx))
    .map((p) => ({ who: p.who, name: fillName(SPEAKERS[p.who].name, ctx.joshua), text: fillName(p.text, ctx.joshua) }));
}

/** A beat's pages as they read, including the made-up ones for failures. */
export function beatPages(c: CampaignState, id: string): { title: string; pages: ShownPage[] } | null {
  const ctx = c.ctx[id] ?? { band: 'neither', joshua: c.joshua, wasJoshua: c.wasJoshua, how: 'quiet' };
  if (id.startsWith('fail-')) {
    const j = JOB_BY_ID[id.slice(5)];
    return j ? { title: `${j.title}: it went wrong`, pages: show([{ who: j.client, text: j.fail }], ctx) } : null;
  }
  const b = BEAT_BY_ID[id];
  if (!b) return null;
  const pages = show(b.pages, ctx);
  return pages.length ? { title: fillName(b.title, ctx.joshua), pages } : null;
}

/** An ending's pages and end card. */
export function endingPages(ending: EndingId, wasJoshua: boolean): { title: string; pages: ShownPage[]; verse: { text: string; ref: string } } {
  const e = ENDINGS[ending];
  const ctx: BeatCtx = { band: 'neither', joshua: ending === 'joshua', wasJoshua, how: 'quiet' };
  return { title: e.title, pages: show(e.pages, ctx), verse: wasJoshua && e.verseWasJoshua ? e.verseWasJoshua : e.verse };
}

/** A story job's brief, with his name in it. */
export function jobBrief(c: CampaignState | null | undefined, j: StoryJob): string {
  return fillName(j.brief, !!c?.joshua);
}

/** One line on what to do next in the story. */
export function storyStatus(c: CampaignState): string {
  if (c.ending) return 'The story is over.';
  const j = stepJob(c);
  if (!j) return '';
  if (j.unpaid) return `"${j.title}" is on the board. Nobody is paying for this one.`;
  return `"${j.title}" for ${SPEAKERS[j.client].name} is on the board.`;
}

/**
 * The messages you have read in chapter `n`, in the order you read them: from its chapter card to
 * the next one (chapter 1 also has what came before its card).
 */
export function chapterBeats(c: CampaignState, n: number): string[] {
  const at = (k: number) => c.read.indexOf(`ch${k}`);
  const from = n === 1 ? 0 : at(n);
  if (from < 0) return [];
  const next = c.read.findIndex((id, i) => i > from && /^ch\d+$/.test(id) && Number(id.slice(2)) > n);
  return c.read.slice(from, next < 0 ? undefined : next);
}

/**
 * Check a saved campaign looks right. A save from the old story ("Final Notice") does not: it has
 * none of this story's fields.
 */
export function isCampaignState(x: unknown): x is CampaignState {
  const c = x as CampaignState;
  return !!c && Number.isInteger(c.step) && c.step >= 0 && Array.isArray(c.inbox) && Array.isArray(c.read) && typeof c.joshua === 'boolean' && !!c.ctx;
}

/** Tidy a saved campaign: drop messages the game no longer has, and an ending that is not one of ours. */
export function repairCampaign(c: CampaignState): CampaignState {
  c.inbox = c.inbox.filter((id) => typeof id === 'string' && (id.startsWith('fail-') ? !!JOB_BY_ID[id.slice(5)] : !!BEAT_BY_ID[id]));
  c.read = c.read.filter((id) => typeof id === 'string' && !!BEAT_BY_ID[id]);
  c.ending = ENDING_IDS.includes(c.ending as EndingId) ? c.ending : null;
  c.baal = c.baal === 'killed' || c.baal === 'spared' ? c.baal : null;
  c.wasJoshua = !!c.wasJoshua;
  c.chain = !!c.chain;
  c.step = Math.min(c.step, STORY_STEPS.length);
  return c;
}
