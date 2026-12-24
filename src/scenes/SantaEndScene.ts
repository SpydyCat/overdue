import Phaser from 'phaser';
import { CONFIG } from '../config';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { CREDITS } from '../data/credits';
import { SANTA_ENDINGS, SANTA_INTRO, SANTA_JOBS, SANTA_SPEAKERS, type SantaEndPage } from '../data/santaCampaign';
import type { SantaEnding } from '../logic/santa';
import { applyGrade } from '../ui/look';
import { playMusic } from '../ui/music';
import { fitScreen } from '../ui/resolution';
import { finishSanta, loadRun, loadSantaDone, useSlot } from '../ui/runStore';
import { stopAllLoops } from '../ui/sfx';
import { preloadUi } from '../ui/uiKit';

/** The pages before the first job of Santa Vs the IDF (`ending: null`), and after the last. */
export class SantaEndScene extends Phaser.Scene {
  private ending: SantaEnding | null = null;
  private pages: SantaEndPage[] = [];
  private page = 0;
  /** The bad ending goes round: which time this is. */
  private session = 1;
  private stats: string[] = [];
  private objs: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('SantaEnd');
  }

  preload(): void {
    preloadUi(this);
  }

  create(data: { ending?: SantaEnding | null }): void {
    this.ending = data?.ending ?? null;
    this.page = 0;
    this.session = 1;
    this.objs = [];
    stopAllLoops();
    applyGrade(fitScreen(this.cameras.main), CONFIG.look.menuGrade);
    this.input.setDefaultCursor(UI_CURSOR);
    useSlot('santa');
    const end = this.ending ? SANTA_ENDINGS[this.ending] : null;
    playMusic(end ? end.music : 'santa-menu');
    this.pages = end ? end.pages : SANTA_INTRO.map((lines) => ({ lines }));
    const run = loadRun();
    if (this.ending && run?.santa) {
      const s = run.santa;
      this.stats = [`${s.killed} killed, ${s.spared} let live`, `${s.memories.length} of ${SANTA_JOBS.length} of Rudolph's things found`];
      finishSanta(run, this.ending);
    }
    const next = () => this.next();
    const K = Phaser.Input.Keyboard.KeyCodes;
    for (const k of [K.ENTER, K.SPACE, K.E]) this.input.keyboard!.addKey(k).on('down', next);
    this.input.keyboard!.addKey(K.ESC).on('down', () => this.scene.start(this.ending ? 'Menu' : 'SantaHub'));
    // Ignore the click that might still be held.
    this.time.delayedCall(400, () => this.input.on('pointerdown', next));
    this.draw();
  }

  private next(): void {
    this.page++;
    if (this.page < this.pages.length) return this.draw();
    if (!this.ending) return void this.scene.start('SantaHub');
    if (this.page === this.pages.length) return this.draw(); // the last card
    if (SANTA_ENDINGS[this.ending].loops) {
      // Back in the chair. It counts.
      this.session += 2 * 2189;
      this.page = this.pages.findIndex((p) => p.title);
      return this.draw();
    }
    this.scene.start('Menu');
  }

  private draw(): void {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const { width: W, height: H } = CONFIG.view;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.objs.push(o);
      return o;
    };
    keep(this.add.rectangle(W / 2, H / 2, W, H, 0x07080b));
    const text = (y: number, s: string, size: number, color: string, font = 'monospace', italic = false) =>
      keep(this.add.text(W / 2, y, s, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', wordWrap: { width: W - 240 }, lineSpacing: 4, fontStyle: italic ? 'italic' : 'normal' }).setOrigin(0.5, 0));
    text(26, 'SANTA VS THE IDF', 13, '#8b93a1', UI_FONT);
    if (this.page >= this.pages.length) return this.card(text);
    const p = this.pages[this.page];
    const texts: Phaser.GameObjects.Text[] = [];
    let y = 0;
    const put = (t: Phaser.GameObjects.Text, gap: number) => {
      t.y = y;
      y += t.height + gap;
      texts.push(t);
    };
    if (p.title) {
      const first = this.pages.findIndex((q) => q.title) === this.page;
      put(text(0, this.session > 1 || !first ? `SESSION ${(first ? this.session : this.session + 2189).toLocaleString('en-US')} OF 1` : p.title, 22, '#ff5a4a', UI_FONT), 24);
    }
    for (const l of p.lines) {
      const who = SANTA_SPEAKERS[l.who];
      if (who.name) put(text(0, who.name, 12, who.color), 1);
      put(text(0, l.text, 17, who.name ? '#ffffff' : '#c9ced8', 'monospace', !who.name), 18);
    }
    const top = Math.max(70, (H - y) / 2);
    texts.forEach((t, i) => {
      t.y += top;
      t.setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 350, delay: i * 180 });
    });
    text(H - 34, `Enter or click: next   ·   Esc: ${this.ending ? 'main menu' : 'skip'}`, 12, '#5f6672');
  }

  /** How it ended, how you got there, and who made it. */
  private card(text: (y: number, s: string, size: number, color: string, font?: string) => Phaser.GameObjects.Text): void {
    const H = CONFIG.view.height;
    const end = SANTA_ENDINGS[this.ending!];
    text(64, end.name.toUpperCase(), 34, this.ending === 'spare' ? '#ffd34d' : '#ff5a4a', UI_FONT);
    text(116, `Ending ${loadSantaDone().length} of 2 found\n${this.stats.join('\n')}`, 14, '#d8dde6');
    const special = CREDITS.find((s) => s.title.includes('Santa'))!;
    text(200, special.title.toUpperCase(), 13, '#8b93a1', UI_FONT);
    let y = 226;
    for (const e of special.entries) {
      y += text(y, e.name, 15, '#ffffff').height + 1;
      if (e.detail) y += text(y, e.detail, 12, '#8b93a1').height + 9;
    }
    text(H - 34, end.loops ? 'Enter: next session   ·   Esc: main menu' : 'Enter or click: main menu', 12, '#5f6672');
  }
}
