import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { CONFIG } from '../config';
import { DIFFICULTIES, MISSION_TYPES, type MissionCode } from '../data/missionTags';
import { scaleLabel } from '../logic/morale';
import { money, type DayRecord, type GameOver, type runSummary } from '../logic/run';
import type { BestScore } from '../ui/runStore';
import { stopAllLoops } from '../ui/sfx';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { preloadUi, uiBox } from '../ui/uiKit';

export interface GameOverData {
  over: GameOver;
  previous: BestScore | null;
  isRecord: boolean;
  summary?: ReturnType<typeof runSummary>;
  history?: DayRecord[];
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
    applyGrade(this.cameras.main, CONFIG.look.menuGrade);
    this.input.setDefaultCursor(UI_CURSOR);
    const { width: W, height: H } = CONFIG.view;
    const { over, previous, isRecord, summary, history = [] } = data;
    this.add.rectangle(W / 2, H / 2, W, H, 0x120f10);
    const t = (x: number, y: number, s: string, size: number, color: string, ox = 0.5) =>
      this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center', wordWrap: { width: W - 80 } }).setOrigin(ox, 0.5);

    const title = over.kind === 'evicted' ? 'EVICTED' : over.kind === 'shark' ? 'COLLECTED' : 'KILLED';
    t(W / 2, 58, title, 44, '#ff6b6b').setFontFamily(UI_FONT);
    t(W / 2, 100, over.cause, 14, '#d8dde6');
    t(W / 2, 150, `${over.daysSurvived}`, 52, '#ffffff');
    t(W / 2, 188, `day${over.daysSurvived === 1 ? '' : 's'} survived${summary?.daily ? `  ·  daily run ${summary.daily}` : ''}`, 15, '#8b93a1');
    if (isRecord) t(W / 2, 214, previous ? `New best! (was ${previous.days})` : 'New best!', 15, '#ffd34d');
    else if (previous) t(W / 2, 214, `Best: ${previous.days} days`, 13, '#8b93a1');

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
        const name = MISSION_TYPES[d.mission as MissionCode]?.name ?? d.mission;
        const diff = DIFFICULTIES[d.difficulty as keyof typeof DIFFICULTIES] ?? d.difficulty;
        t(W - left, 270 + i * 18, `Day ${d.day}: ${name} (${diff}) ${d.result}${d.payout ? ` ${money(d.payout)}` : ''}`, 12, RESULT_COLOR[d.result], 1);
      });
    }
    t(W / 2, H - 40, 'Enter or click to return to the menu', 13, '#5f6672');

    const back = () => this.scene.start('Menu');
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', back);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', back);
    // Ignore the click that might still be held from the mission.
    this.time.delayedCall(300, () => this.input.on('pointerdown', back));
  }
}
