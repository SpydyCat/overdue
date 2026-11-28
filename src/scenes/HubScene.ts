import Phaser from 'phaser';
import { CONFIG } from '../config';
import { DIFFICULTIES, missionType } from '../data/missionTags';
import { acceptContract, daysUntilRent, money, rentAmount, type RunState } from '../logic/run';
import { formatSeed } from '../logic/seed';
import { loadBest, loadRun, saveRun } from '../ui/runStore';
import { openWorkbench } from '../ui/workbench';
import { ARMOR_BY_ID } from '../data/armor';
import { AMMO_VARIANTS } from '../data/calibers';
import { kitStats, roundsFor, wornArmor } from '../logic/kit';
import { scaleLabel } from '../logic/morale';

const DIFF_COLOR: Record<string, string> = { ESY: '#6fdc6f', MDM: '#ffd34d', HRD: '#ffa23d', PSB: '#ff5555' };

/** Morning: where you stand, and today's contract board. */
export class HubScene extends Phaser.Scene {
  private run!: RunState;
  private cards: Phaser.GameObjects.Rectangle[] = [];
  private selected = 0;

  constructor() {
    super('Hub');
  }

  create(): void {
    const run = loadRun();
    if (!run) {
      this.scene.start('Menu');
      return;
    }
    this.run = run;
    this.cards = [];
    this.selected = 0;
    this.input.setDefaultCursor('default');
    const { width: W, height: H } = CONFIG.view;
    this.add.rectangle(W / 2, H / 2, W, H, 0x16181d);

    // ---- status bar
    const text = (x: number, y: number, s: string, size: number, color = '#d8dde6') =>
      this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color });
    text(32, 24, `DAY ${run.day}`, 36, '#ffffff');
    text(34, 68, `Cash ${money(run.cash)}`, 18, '#8fe388');
    const rent = rentAmount(run.rentCycle, CONFIG.run);
    const left = daysUntilRent(run);
    const rentLine =
      left === 0 ? `Rent ${money(rent)} is due TONIGHT` : `Rent ${money(rent)} due end of day ${run.rentDay} (${left} day${left === 1 ? '' : 's'})`;
    const short = run.cash < rent;
    text(W - 32, 30, rentLine, 16, left === 0 ? '#ff6b6b' : '#d8dde6').setOrigin(1, 0);
    text(W - 32, 54, short ? `You are ${money(rent - run.cash)} short` : 'You can cover it', 13, short ? '#ffa23d' : '#7c8491').setOrigin(1, 0);
    const best = loadBest();
    text(W - 32, 76, best ? `Best: ${best.days} days` : 'Best: none yet', 12, '#7c8491').setOrigin(1, 0);

    // ---- your kit, and the workbench
    const gun = (w: 'rifle' | 'pistol') => {
      const s = kitStats(run.kit, w);
      return `${w === 'rifle' ? 'Rifle' : 'Pistol'} ${s.caliber.name} ${AMMO_VARIANTS[s.ammo].short} (${roundsFor(run.kit, w)} rds)`;
    };
    const armor = wornArmor(run.kit).map((a) => ARMOR_BY_ID[a.id].name).join(', ') || 'no armor';
    text(200, 34, `${gun('rifle')}  ·  ${gun('pistol')}`, 12, '#8b93a1');
    text(200, 52, armor, 12, '#8b93a1');
    const bench = this.add
      .rectangle(262, 82, 124, 24, 0x262a32)
      .setStrokeStyle(1, 0x4fc3f7)
      .setInteractive({ useHandCursor: true });
    text(262, 82, 'WORKBENCH (W)', 12, '#ffffff').setOrigin(0.5);
    bench.on('pointerdown', () => this.openBench());

    // ---- contract board
    text(32, 118, "TODAY'S CONTRACTS  (one per day)", 14, '#8b93a1');
    const cw = 282;
    const gap = 17;
    const x0 = (W - (cw * 3 + gap * 2)) / 2;
    run.board.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      const y = 145;
      const card = this.add.rectangle(x + cw / 2, y + 105, cw, 210, 0x22252c).setStrokeStyle(2, 0x3a3f4a).setInteractive({ useHandCursor: true });
      const type = missionType(c.seed.mission);
      text(x + 14, y + 12, `${i + 1}`, 12, '#5f6672');
      text(x + 14, y + 30, type.name, 18, '#ffffff');
      text(x + 14, y + 56, c.client, 13, '#8b93a1');
      text(x + 14, y + 86, DIFFICULTIES[c.seed.difficulty], 15, DIFF_COLOR[c.seed.difficulty]);
      text(x + 14, y + 114, money(c.fee), 22, '#8fe388');
      text(x + 14, y + 184, formatSeed(c.seed), 11, '#5f6672');
      card.on('pointermove', () => this.selected !== i && this.select(i));
      card.on('pointerdown', () => this.take(i));
      this.cards.push(card);
    });

    // ---- reputation: Fear .. Professionalism
    const rep = run.morality ?? 0;
    const bx = W - 332;
    const bw = 300;
    text(bx, 380, `REPUTATION  ${scaleLabel(rep)}`, 14, '#8b93a1');
    const g = this.add.graphics();
    g.fillStyle(0x3a1f1f, 1).fillRect(bx, 406, bw / 2, 10);
    g.fillStyle(0x1f2a3a, 1).fillRect(bx + bw / 2, 406, bw / 2, 10);
    g.fillStyle(0xffffff, 1).fillRect(bx + bw / 2 + (rep / 100) * (bw / 2) - 2, 401, 4, 20);
    text(bx, 424, 'Fear', 12, '#ff6b6b');
    text(bx + bw, 424, 'Professionalism', 12, '#7fd3ff').setOrigin(1, 0);
    text(bx, 444, rep <= -20 ? 'Guards tend to run, and raise the alarm.' : rep >= 20 ? 'Guards tend to surrender; people stay calm.' : 'Nobody quite knows what to expect from you.', 12, '#7c8491');

    // ---- recent events
    text(32, 380, 'RECENTLY', 14, '#8b93a1');
    run.log.slice(-5).forEach((line, i) => text(32, 402 + i * 18, line.length > 64 ? line.slice(0, 63) + '…' : line, 13, i === Math.min(4, run.log.length - 1) ? '#d8dde6' : '#7c8491'));
    text(W - 32, H - 24, '1-3 or click to take a contract  |  W workbench  |  Esc menu', 12, '#5f6672').setOrigin(1, 0);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    kb.addKey(K.ONE).on('down', () => this.take(0));
    kb.addKey(K.TWO).on('down', () => this.take(1));
    kb.addKey(K.THREE).on('down', () => this.take(2));
    kb.addKey(K.LEFT).on('down', () => this.select((this.selected + 2) % 3));
    kb.addKey(K.RIGHT).on('down', () => this.select((this.selected + 1) % 3));
    kb.addKey(K.ENTER).on('down', () => this.take(this.selected));
    kb.addKey(K.ESC).on('down', () => this.scene.start('Menu'));
    kb.addKey(K.W).on('down', () => this.openBench());
    this.select(0);
  }

  /** The weapon maker. The hub redraws afterwards so cash and kit are up to date. */
  private openBench(): void {
    const kb = this.input.keyboard!;
    kb.enabled = false;
    this.input.enabled = false;
    openWorkbench(
      this.run,
      () => saveRun(this.run),
      () => {
        kb.enabled = true;
        this.input.enabled = true;
        this.scene.restart();
      },
    );
  }

  private select(i: number): void {
    this.selected = i;
    this.cards.forEach((c, j) => c.setStrokeStyle(2, j === i ? 0x4fc3f7 : 0x3a3f4a).setFillStyle(j === i ? 0x2a2e37 : 0x22252c));
  }

  private take(i: number): void {
    if (!this.run.board[i]) return;
    const c = acceptContract(this.run, i);
    saveRun(this.run); // saved with the contract active, so quitting mid-mission counts as walking away
    this.scene.start('Game', { seed: c.seed, mode: 'run' });
  }
}
