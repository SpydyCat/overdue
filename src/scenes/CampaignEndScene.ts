import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { fitScreen } from '../ui/resolution';
import { CONFIG } from '../config';
import { ENDING_IDS, SPEAKERS, type EndingId } from '../data/campaign';
import { endingPages } from '../logic/campaign';
import { money, type runSummary } from '../logic/run';
import { scaleLabel } from '../logic/morale';
import { loadCampaignDone } from '../ui/runStore';
import { MUSIC_CUES } from '../data/music';
import { playMusic } from '../ui/music';
import { stopAllLoops } from '../ui/sfx';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { preloadUi, uiBox } from '../ui/uiKit';

export interface CampaignEndData {
  ending: EndingId;
  wasJoshua: boolean;
  day: number;
  reputation: number;
  summary: ReturnType<typeof runSummary>;
}

/**
 * The campaign's ending: its pages one at a time, then the end card (a black card with one verse,
 * the story's last word on who he was), then how you finished.
 */
export class CampaignEndScene extends Phaser.Scene {
  private data_!: CampaignEndData;
  private page = 0;
  private objs: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('CampaignEnd');
  }

  preload(): void {
    preloadUi(this);
  }

  create(data: CampaignEndData): void {
    stopAllLoops();
    playMusic(MUSIC_CUES.ending);
    applyGrade(fitScreen(this.cameras.main), CONFIG.look.menuGrade);
    this.input.setDefaultCursor(UI_CURSOR);
    this.data_ = data;
    this.page = 0;
    this.draw();
    const next = () => this.next();
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', next);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', next);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', () => this.scene.start('Menu'));
    // Ignore the click that might still be held from the mission.
    this.time.delayedCall(400, () => this.input.on('pointerdown', next));
  }

  /** The ending's pages, then the end card, then the summary. */
  private get last(): number {
    return endingPages(this.data_.ending, this.data_.wasJoshua).pages.length + 1;
  }

  private next(): void {
    if (this.page >= this.last) {
      this.scene.start('Menu');
      return;
    }
    this.page++;
    this.draw();
  }

  private draw(): void {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const { width: W, height: H } = CONFIG.view;
    const d = this.data_;
    const end = endingPages(d.ending, d.wasJoshua);
    const t = (x: number, y: number, s: string, size: number, color: string, wrap = W - 200) => {
      const o = this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center', wordWrap: { width: wrap }, lineSpacing: 5 }).setOrigin(0.5);
      this.objs.push(o);
      return o;
    };
    const black = this.page === end.pages.length;
    this.objs.push(this.add.rectangle(W / 2, H / 2, W, H, black ? 0x000000 : 0x0d1014));
    if (black) {
      // The end card.
      t(W / 2, H / 2 - 30, `"${end.verse.text}"`, 18, '#e8ecf1', W - 260);
      t(W / 2, H / 2 + 90, end.verse.ref, 14, '#8b93a1');
      t(W / 2, H - 40, 'Enter or click', 12, '#3f454f');
      return;
    }
    t(W / 2, 44, 'OVERDUE', 13, '#8b93a1').setFontFamily(UI_FONT);
    t(W / 2, 84, end.title.toUpperCase(), 40, d.ending === 'joshua' ? '#ff7b72' : '#ffd34d').setFontFamily(UI_FONT);
    if (this.page < end.pages.length) {
      const p = end.pages[this.page];
      const quoted = p.who !== 'narration' && p.who !== 'card';
      if (quoted) t(W / 2, 200, p.name.toUpperCase(), 15, SPEAKERS[p.who].color);
      t(W / 2, 280, quoted ? `"${p.text}"` : p.text, 18, '#e8ecf1', W - 240);
      t(W / 2, H - 40, `${this.page + 1} / ${end.pages.length}   ·   Enter or click: next   ·   Esc: main menu`, 12, '#5f6672');
      return;
    }
    // The last page: how the run went.
    this.objs.push(uiBox(this, 'panel', W / 2, 290, W - 260, 170, CONFIG.look.ui.panel));
    const s = d.summary;
    const found = loadCampaignDone().endings;
    const lines = [
      `Finished on day ${d.day}`,
      `Jobs done ${s.jobs.done}, failed ${s.jobs.failed}, aborted ${s.jobs.aborted}`,
      `Earned ${money(s.earned)}  ·  killed ${s.kills}`,
      `The scale: ${scaleLabel(d.reputation)} (${d.reputation > 0 ? 'Mercy +' : d.reputation < 0 ? 'Fear +' : ''}${Math.abs(d.reputation)})`,
      `Endings found: ${found.length} of ${ENDING_IDS.length}${found.length < ENDING_IDS.length ? (d.ending === 'joshua' ? '  ·  someone could have been spared' : '  ·  there is another way up the tower') : ''}`,
    ];
    lines.forEach((l, i) => t(W / 2, 232 + i * 26, l, 14, i === 4 ? '#ffd34d' : '#d8dde6'));
    t(W / 2, H - 40, 'Enter or click: main menu', 13, '#5f6672');
  }
}
