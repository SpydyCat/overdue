// The words on screen during a mission, and when they may be there. Three rules: the briefing goes
// the moment you do anything, people talk one short line at a time and hold their tongue in a fight,
// and nothing is lost, because whatever you missed can be read again in the mission notes.
// No Phaser in here (ui/missionText.ts draws it).

export interface TalkLine {
  /** Who says it, and their colour. No name: narration. */
  name?: string;
  color?: string;
  text: string;
  /** Said even in a fight (a boss's taunt, something that just happened to you). */
  urgent?: boolean;
}

export interface MissionTextConfig {
  /** The briefing goes by itself after this long if you never move: a base and per letter (seconds). */
  briefBase: number;
  briefPerChar: number;
  /** Quiet after the briefing goes, before anyone talks, and between two lines. */
  breath: number;
  gap: number;
  lineBase: number;
  linePerChar: number;
  /** A line that has waited this long for a quiet moment is out of date: it goes to the notes unsaid. */
  stale: number;
  /** How many lines the notes keep. */
  keep: number;
}

export interface Situation {
  /** You moved, shot or aimed, or somebody noticed you. */
  acting: boolean;
  /** Somebody is after you right now. */
  danger: boolean;
}

export class MissionText {
  briefOpen: boolean;
  current: TalkLine | null = null;
  /** Everything said so far, and everything you missed, oldest first. */
  readonly log: TalkLine[] = [];
  private queue: { line: TalkLine; waited: number }[] = [];
  private briefLeft: number;
  private left = 0;
  private quiet = 0;

  constructor(
    private readonly cfg: MissionTextConfig,
    readonly brief: string,
  ) {
    this.briefOpen = brief !== '';
    this.briefLeft = cfg.briefBase + brief.length * cfg.briefPerChar;
  }

  say(...lines: TalkLine[]): void {
    for (const line of lines) this.queue.push({ line, waited: 0 });
  }

  /** Nobody has anything more to say (the mission is over). */
  hush(): void {
    this.current = null;
    this.queue = [];
  }

  step(dt: number, now: Situation): void {
    if (this.briefOpen) {
      this.briefLeft -= dt;
      if (!now.acting && this.briefLeft > 0) return;
      this.briefOpen = false;
      this.quiet = this.cfg.breath;
    }
    // A fight cuts small talk short.
    if (this.current) {
      this.left -= dt;
      if (this.left <= 0 || (now.danger && !this.current.urgent)) {
        this.current = null;
        this.quiet = this.cfg.gap;
      }
    }
    this.quiet = Math.max(0, this.quiet - dt);
    for (const q of this.queue) q.waited += dt;
    this.queue = this.queue.filter((q) => {
      if (q.waited < this.cfg.stale) return true;
      this.remember(q.line);
      return false;
    });
    if (this.current || this.quiet > 0) return;
    const i = now.danger ? this.queue.findIndex((q) => q.line.urgent) : this.queue.length ? 0 : -1;
    if (i < 0) return;
    const line = this.queue.splice(i, 1)[0].line;
    // The lines behind it were waiting for it, not for a quiet moment.
    for (const q of this.queue) if (!now.danger) q.waited = 0;
    this.current = line;
    this.left = this.cfg.lineBase + line.text.length * this.cfg.linePerChar;
    this.remember(line);
  }

  private remember(line: TalkLine): void {
    this.log.push(line);
    if (this.log.length > this.cfg.keep) this.log.shift();
  }
}
