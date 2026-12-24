import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { fitScreen } from '../ui/resolution';
import { CONFIG } from '../config';
import { DIFFICULTIES, MISSION_TYPES, type MissionCode } from '../data/missionTags';
import { JOB_BY_ID } from '../data/campaign';
import { scaleLabel } from '../logic/morale';
import { endVerse, verseById } from '../logic/verses';
import { money, type DayRecord, type GameOver, type runSummary } from '../logic/run';
import { retryChapter, type BestScore } from '../ui/runStore';
import { MUSIC_CUES } from '../data/music';
import { playMusic } from '../ui/music';
import { stopAllLoops } from '../ui/sfx';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { preloadUi, uiBox } from '../ui/uiKit';

export interface GameOverData {
  over: GameOver;
  previous: BestScore | null;
  isRecord: boolean;
  summary?: ReturnType<typeof runSummary>;
  history?: DayRecord[];
  /** A campaign run: which chapter it ended in, and the chapter a retry goes back to. */
  campaign?: { chapter: number; title: string; day: number; retry: string | null; name?: string };
}

const RESULT_COLOR: Record<DayRecord['result'], string> = { done: '#8fe388', failed: '#ffa23d', aborted: '#ffd34d', died: '#ff6b6b' };

/** The end of a run: how long you lasted, why it ended, and a recap of the run. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  preload(): void {
    preloadUi(this);
  }

  create(data: GameOverData): void {
    stopAllLoops();
    playMusic(MUSIC_CUES.gameOver, { restart: true });
    applyGrade(fitScreen(this.cameras.main), CONFIG.look.menuGrade);
    this.input.setDefaultCursor(UI_CURSOR);
    const { width: W, height: H } = CONFIG.view;
    const { over, previous, isRecord, summary, history = [], campaign } = data;
    this.add.rectangle(W / 2, H / 2, W, H, 0x120f10);
    const t = (x: number, y: number, s: string, size: number, color: string, ox = 0.5) =>
      this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center', wordWrap: { width: W - 80 } }).setOrigin(ox, 0.5);

    const title = over.kind === 'evicted' ? 'EVICTED' : over.kind === 'shark' ? 'COLLECTED' : 'KILLED';
    t(W / 2, 58, title, 44, '#ff6b6b').setFontFamily(UI_FONT);
    t(W / 2, 100, over.cause, 14, '#d8dde6');
    if (campaign) {
      t(W / 2, 146, `Chapter ${campaign.chapter}: ${campaign.title}`, 26, '#ffffff');
      t(W / 2, 182, `${campaign.name ?? 'Hoshea'}  ·  day ${campaign.day}`, 15, '#8b93a1');
    } else {
      t(W / 2, 150, `${over.daysSurvived}`, 52, '#ffffff');
      t(W / 2, 188, `day${over.daysSurvived === 1 ? '' : 's'} survived${summary?.daily ? `  ·  daily run ${summary.daily}` : ''}`, 15, '#8b93a1');
      if (isRecord) t(W / 2, 214, previous ? `New best! (was ${previous.days})` : 'New best!', 15, '#ffd34d');
      else if (previous) t(W / 2, 214, `Best: ${previous.days} days`, 13, '#8b93a1');
    }

    // ---- recap
    if (summary) {
      const left = 120;
      uiBox(this, 'panel', W / 2, 314, W - 180, 148, CONFIG.look.ui.panel);
      const lines = [
        `Jobs done ${summary.jobs.done}, failed ${summary.jobs.failed}, aborted ${summary.jobs.aborted}`,
        `Earned ${money(summary.earned)}  ·  ended with ${money(summary.cash)}`,
        `Killed ${summary.kills}  ·  reputation: ${scaleLabel(summary.reputation)} (${summary.reputation > 0 ? '+' : ''}${summary.reputation})`,
        summary.upgrades.length ? `Upgrades: ${summary.upgrades.join(', ')}` : 'No upgrades',
      ];
      lines.forEach((l, i) => t(left, 250 + i * 20, l, 13, '#d8dde6', 0));
      t(W - left, 250, 'LAST DAYS', 13, '#8b93a1', 1);
      history.slice(-6).forEach((d, i) => {
        const name = (d.story && JOB_BY_ID[d.story]?.title) || (MISSION_TYPES[d.mission as MissionCode]?.name ?? d.mission);
        const diff = DIFFICULTIES[d.difficulty as keyof typeof DIFFICULTIES] ?? d.difficulty;
        t(W - left, 270 + i * 18, `Day ${d.day}: ${name} (${diff}) ${d.result}${d.payout ? ` ${money(d.payout)}` : ''}`, 12, RESULT_COLOR[d.result], 1);
      });
    }
    // ---- a death, or the loan shark, ends on a verse
    const verse = verseById(over.verse) ?? endVerse(over.kind, over.cause, over.daysSurvived);
    if (verse) {
      const serif = 'Georgia, "Times New Roman", serif';
      const q = this.add
        .text(W / 2, 400, `“${verse.text}”`, { fontFamily: serif, fontSize: '16px', fontStyle: 'italic', color: '#d9d0c1', align: 'center', lineSpacing: 3, wordWrap: { width: W - 220 } })
        .setOrigin(0.5, 0);
      const ref = this.add.text(W / 2, q.y + q.height + 6, `— ${verse.ref}`, { fontFamily: serif, fontSize: '13px', color: '#8b93a1' }).setOrigin(0.5, 0);
      [q, ref].forEach((o) => o.setAlpha(0));
      this.tweens.add({ targets: [q, ref], alpha: 1, delay: 400, duration: 1400 });
    }

    const menu = () => this.scene.start('Menu');
    // The campaign goes back to the start of the chapter; survival back to the menu.
    const retry = campaign?.retry ? () => (retryChapter() ? this.scene.start('Hub') : menu()) : null;
    t(W / 2, H - 40, retry ? `Enter or click: retry from the start of ${campaign!.retry}  ·  Esc: main menu` : 'Enter or click to return to the menu', 13, retry ? '#d8dde6' : '#5f6672');
    const go = retry ?? menu;
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', go);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', go);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', menu);
    // Ignore the click that might still be held from the mission.
    this.time.delayedCall(300, () => this.input.on('pointerdown', go));
  }
}
