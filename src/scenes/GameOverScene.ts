import Phaser from 'phaser';
import { CONFIG } from '../config';
import type { GameOver } from '../logic/run';
import type { BestScore } from '../ui/runStore';

export interface GameOverData {
  over: GameOver;
  previous: BestScore | null;
  isRecord: boolean;
}

/** The end of a run: how long you lasted and why it ended. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: GameOverData): void {
    this.input.setDefaultCursor('default');
    const { width: W, height: H } = CONFIG.view;
    const { over, previous, isRecord } = data;
    this.add.rectangle(W / 2, H / 2, W, H, 0x120f10);
    const t = (y: number, s: string, size: number, color: string) =>
      this.add.text(W / 2, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5);

    t(110, over.kind === 'evicted' ? 'EVICTED' : 'KILLED', 52, '#ff6b6b');
    t(170, over.cause, 16, '#d8dde6');
    t(250, `${over.daysSurvived}`, 72, '#ffffff');
    t(305, `day${over.daysSurvived === 1 ? '' : 's'} survived`, 18, '#8b93a1');
    if (isRecord) t(355, previous ? `New best! (was ${previous.days})` : 'New best!', 18, '#ffd34d');
    else if (previous) t(355, `Best: ${previous.days} days`, 16, '#8b93a1');
    t(H - 60, 'Enter or click to return to the menu', 14, '#5f6672');

    const back = () => this.scene.start('Menu');
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on('down', back);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', back);
    // Ignore the click that might still be held from the mission.
    this.time.delayedCall(300, () => this.input.on('pointerdown', back));
  }
}
