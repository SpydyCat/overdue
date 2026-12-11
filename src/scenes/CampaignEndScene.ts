import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { CONFIG } from '../config';
import { ENDINGS, PATHS, SPEAKERS, type PathId } from '../data/campaign';
import { epilogueLine } from '../logic/campaign';
import { money, type runSummary } from '../logic/run';
import { scaleLabel } from '../logic/morale';
import { loadCampaignDone } from '../ui/runStore';
import { stopAllLoops } from '../ui/sfx';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { preloadUi, uiBox } from '../ui/uiKit';

export interface CampaignEndData {
  ending: PathId;
  day: number;
  reputation: number;
  summary: ReturnType<typeof runSummary>;
}

/** The campaign's ending: its pages one at a time, then how you finished. */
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
    applyGrade(this.cameras.main, CONFIG.look.menuGrade);
    this.input.setDefaultCursor(UI_CURSOR);
    this.data_ = data;
    this.page = 0;
    const { width: W, height: H } = CONFIG.view;
    this.add.rectangle(W / 2, H / 2, W, H, 0x0d1014);
    this.draw();
    const next = () => this.next();
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', next);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', next);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', () => this.scene.start('Menu'));
    // Ignore the click that might still be held from the mission.
    this.time.delayedCall(400, () => this.input.on('pointerdown', next));
  }

  private next(): void {
    const pages = ENDINGS[this.data_.ending].pages.length;
    if (this.page >= pages) {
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
    const end = ENDINGS[d.ending];
    const t = (x: number, y: number, s: string, size: number, color: string, wrap = W - 200) => {
      const o = this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center', wordWrap: { width: wrap }, lineSpacing: 5 }).setOrigin(0.5);
      this.objs.push(o);
      return o;
    };
    t(W / 2, 44, 'FINAL NOTICE', 13, '#8b93a1').setFontFamily(UI_FONT);
    t(W / 2, 84, end.title.toUpperCase(), 40, '#ffd34d').setFontFamily(UI_FONT);
    if (this.page < end.pages.length) {
      const p = end.pages[this.page];
      if (p.who !== 'chapter') t(W / 2, 200, SPEAKERS[p.who].name.toUpperCase(), 15, SPEAKERS[p.who].color);
      t(W / 2, 270, p.who === 'chapter' ? p.text : `"${p.text}"`, 18, '#e8ecf1', W - 240);
      t(W / 2, H - 40, `${this.page + 1} / ${end.pages.length}   ·   Enter or click: next   ·   Esc: main menu`, 12, '#5f6672');
      return;
    }
    // The last page: the epilogue and how the run went.
    t(W / 2, 160, epilogueLine(d.reputation), 17, '#e8ecf1', W - 240);
    this.objs.push(uiBox(this, 'panel', W / 2, 310, W - 260, 150, CONFIG.look.ui.panel));
    const s = d.summary;
    const found = loadCampaignDone().endings;
    const lines = [
      `Finished on day ${d.day}`,
      `Jobs done ${s.jobs.done}, failed ${s.jobs.failed}, aborted ${s.jobs.aborted}`,
      `Earned ${money(s.earned)}  ·  killed ${s.kills}`,
      `Reputation: ${scaleLabel(d.reputation)} (${d.reputation > 0 ? '+' : ''}${d.reputation})`,
      `Endings found: ${found.length} of ${PATHS.length}${found.length < PATHS.length ? '  ·  call someone else back next time' : ''}`,
    ];
    lines.forEach((l, i) => t(W / 2, 262 + i * 24, l, 14, i === 4 ? '#ffd34d' : '#d8dde6'));
    t(W / 2, H - 40, 'Enter or click: main menu', 13, '#5f6672');
  }
}
