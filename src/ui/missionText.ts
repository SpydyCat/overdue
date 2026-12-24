// Draws logic/missionText.ts: the briefing card (only until you do something), a small line of talk
// in the top right corner, and the mission notes you hold a key to read.
import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { MissionText, type Situation, type TalkLine } from '../logic/missionText';
import { uiBox } from './uiKit';

type Obj = Phaser.GameObjects.Text | Phaser.GameObjects.NineSlice | Phaser.GameObjects.Rectangle;

export interface NotesPage {
  objective: string;
  keys: string;
}

const FONT = { fontFamily: 'monospace' };

export class MissionTextView {
  readonly text: MissionText;
  private card: Obj[] = [];
  private cardAlpha = 1;
  private shown: TalkLine | null = null;
  private talk: Phaser.GameObjects.Text[] = [];
  private talkAlpha = 0;
  private notes: Obj[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    brief: string,
    /** The names of what you hold to read the notes. */
    notesKey: string,
  ) {
    this.text = new MissionText(CONFIG.missionText, brief);
    if (!brief) return;
    const { width: W } = CONFIG.view;
    const body = this.put(scene.add.text(W / 2, 22, brief, { ...FONT, fontSize: '12px', color: '#ffffff', align: 'center', lineSpacing: 2, wordWrap: { width: 480 } }).setOrigin(0.5, 0), 1000);
    const foot = this.put(scene.add.text(W / 2, 22 + body.height + 6, `Move to begin  ·  hold ${notesKey} to read this again, and the keys`, { ...FONT, fontSize: '11px', color: '#9aa3b2' }).setOrigin(0.5, 0), 1000);
    const w = Math.max(body.width, foot.width) + 30;
    const h = body.height + foot.height + 24;
    this.card = [this.put(uiBox(scene, 'glass', W / 2, 14 + h / 2, w, h, CONFIG.look.ui.glass), 999.5), body, foot];
  }

  private put<T extends Obj>(o: T, depth: number): T {
    o.setScrollFactor(0).setDepth(depth);
    return o;
  }

  say(...lines: TalkLine[]): void {
    this.text.say(...lines);
  }

  /** The mission is over: nothing of this stays on screen. */
  clear(): void {
    this.text.hush();
    this.text.briefOpen = false;
    [...this.card, ...this.talk, ...this.notes].forEach((o) => o.destroy());
    this.card = [];
    this.talk = [];
    this.notes = [];
    this.shown = null;
  }

  /** `busy`: is something you need to see (your aim, a guard) under this part of the screen? */
  update(dt: number, now: Situation, busy: (x: number, y: number, w: number, h: number) => boolean): void {
    this.text.step(dt, now);
    if (this.card.length && !this.text.briefOpen) {
      this.cardAlpha -= dt / CONFIG.missionText.briefFade;
      for (const o of this.card) o.setAlpha(Math.max(0, this.cardAlpha));
      if (this.cardAlpha <= 0) {
        this.card.forEach((o) => o.destroy());
        this.card = [];
      }
    }
    if (this.text.current && this.text.current !== this.shown) this.drawTalk(this.text.current);
    if (!this.talk.length) return;
    const body = this.talk[this.talk.length - 1];
    const top = this.talk[0].y;
    const hidden = !this.text.current || this.notes.length > 0;
    const want = hidden ? 0 : busy(body.x - body.width, top, body.width, body.y + body.height - top) ? CONFIG.missionText.dim : 1;
    this.talkAlpha += Math.max(-dt * 5, Math.min(dt * 5, want - this.talkAlpha));
    for (const o of this.talk) o.setAlpha(this.talkAlpha);
    if (!this.text.current && this.talkAlpha <= 0) {
      this.talk.forEach((o) => o.destroy());
      this.talk = [];
      this.shown = null;
    }
  }

  private drawTalk(l: TalkLine): void {
    this.talk.forEach((o) => o.destroy());
    this.shown = l;
    this.talkAlpha = 0;
    const x = CONFIG.view.width - 12;
    const style = { ...FONT, align: 'right', stroke: '#000000', strokeThickness: 3 };
    const name = l.name ? this.put(this.scene.add.text(x, 10, l.name, { ...style, fontSize: '11px', color: l.color ?? '#ffe08a' }).setOrigin(1, 0), 1001) : null;
    const body = this.put(
      this.scene.add.text(x, 10 + (name ? name.height : 0), l.text, { ...style, fontSize: '12px', color: l.name ? '#e4e8ee' : (l.color ?? '#c9ced8'), fontStyle: l.name ? 'normal' : 'italic', wordWrap: { width: CONFIG.missionText.width } }).setOrigin(1, 0),
      1001,
    );
    this.talk = name ? [name, body] : [body];
    for (const o of this.talk) o.setAlpha(0);
  }

  get notesOpen(): boolean {
    return this.notes.length > 0;
  }

  /** The notes, while the key is held: the brief, what to do now, what was said, the keys. */
  showNotes(page: NotesPage | null): void {
    if (!page === !this.notes.length) return;
    this.notes.forEach((o) => o.destroy());
    this.notes = [];
    if (!page) return;
    const { width: W, height: H } = CONFIG.view;
    const w = 700;
    const left = W / 2 - w / 2 + 22;
    const texts: Phaser.GameObjects.Text[] = [];
    let y = 0;
    const add = (s: string, color: string, size = 12, gap = 3) => {
      const t = this.put(this.scene.add.text(left, y, s, { ...FONT, fontSize: `${size}px`, color, lineSpacing: 2, wordWrap: { width: w - 44 } }), 1003);
      texts.push(t);
      y += t.height + gap;
    };
    if (this.text.brief) add(this.text.brief, '#ffffff', 12, 12);
    add(`Now: ${page.objective}`, '#ffd34d', 13, 12);
    if (this.text.log.length) {
      add('SAID SO FAR', '#7c8491', 11);
      for (const l of this.text.log) add(l.name ? `${l.name}: ${l.text}` : l.text, l.color ?? '#c9ced8', 11);
      y += 9;
    }
    add('KEYS', '#7c8491', 11);
    add(page.keys, '#9aa3b2', 11, 0);
    const top = Math.max(12, (H - y) / 2);
    for (const t of texts) t.y += top;
    this.notes = [this.put(this.scene.add.rectangle(W / 2, top + y / 2, w, y + 28, 0x0b0d12, 0.93).setStrokeStyle(1, 0x3a3f4a), 1002.5), ...texts];
  }
}
