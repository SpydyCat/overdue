import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { CONFIG } from '../config';
import { formatSeed, parseSeedString, randomSeedInfo } from '../logic/seed';
import { openSeedPrompt } from '../ui/seedPrompt';
import { abandonMission } from '../logic/run';
import { continueRun, exportRunLog, loadBest, loadRun, loadRunLog, payMul, RUN_CFG, startDailyRun, startNewRun, today } from '../ui/runStore';
import { stopAllLoops, toggleMute } from '../ui/sfx';
import { loadPresets } from '../ui/profileStore';
import { preloadUi, uiBox } from '../ui/uiKit';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { finishRaid } from '../logic/extraction/run';
import { loadXRun, saveXRun } from '../ui/extractionStore';

interface MenuItem {
  label: string;
  detail: string;
  action: () => void;
}

/** Title screen: survival mode (new, continue, daily), extraction mode, a single map, the range. */
export class MenuScene extends Phaser.Scene {
  private items: MenuItem[] = [];
  private rows: { box: Phaser.GameObjects.NineSlice; text: Phaser.GameObjects.Text; detail: Phaser.GameObjects.Text }[] = [];
  private selected = 0;
  private notice!: Phaser.GameObjects.Text;
  private promptOpen = false;
  private confirmNewUntil = 0;

  constructor() {
    super('Menu');
  }

  preload(): void {
    preloadUi(this);
  }

  create(): void {
    this.input.setDefaultCursor(UI_CURSOR);
    stopAllLoops();
    applyGrade(this.cameras.main, CONFIG.look.menuGrade);
    this.selected = 0;
    this.promptOpen = false;
    const { width: W, height: H } = CONFIG.view;
    this.drawBackdrop();

    this.add
      .text(W / 2, 78, 'OVERDUE', { fontFamily: UI_FONT, fontSize: '58px', color: '#e8ecf1' })
      .setOrigin(0.5);
    this.add
      .text(W / 2, 128, 'Take the contract. Pay the rent. Stay alive.', { fontFamily: 'monospace', fontSize: '15px', color: '#8b93a1' })
      .setOrigin(0.5);

    const run = loadRun();
    const best = loadBest();
    this.items = [
      ...(run
        ? [{ label: 'Continue survival', detail: `Day ${run.day}  ·  $${run.cash.toLocaleString('en-US')}`, action: () => this.continueGame() }]
        : []),
      {
        label: 'Survival Mode',
        detail: `Take contracts, pay the rent, last as long as you can${best ? `  ·  best ${best.days} days` : ''}`,
        action: () => this.newGame(),
      },
      { label: 'Daily survival', detail: `${today()}  ·  the same survival run for everyone today`, action: () => this.dailyRun() },
      {
        label: 'Extraction Mode',
        detail: (() => {
          const x = loadXRun();
          if (x) return `Continue: day ${x.day} in Redwell  ·  $${Math.floor(x.cash).toLocaleString('en-US')}  ·  ${x.deaths} deaths`;
          return 'Raid the desert, bring loot back to Redwell, gear up';
        })(),
        action: () => this.extraction(),
      },
      { label: 'Play a map', detail: 'One mission from a seed', action: () => this.playMap() },
      {
        label: 'Firing range',
        detail: `Build and test weapons for free  ·  ${loadPresets().length} saved presets`,
        action: () => this.scene.start('Game', { mode: 'range' }),
      },
    ];
    this.confirmNewUntil = 0;
    const step = 48;
    this.rows = this.items.map((item, i) => {
      const y = 164 + i * step;
      const box = uiBox(this, 'button', W / 2, y, 380, 44, CONFIG.look.ui.button).setInteractive({ useHandCursor: true });
      const text = this.add.text(W / 2, y - 10, item.label, { fontFamily: 'monospace', fontSize: '20px', color: '#d8dde6' }).setOrigin(0.5);
      const detail = this.add.text(W / 2, y + 11, item.detail, { fontFamily: 'monospace', fontSize: '11px', color: '#7c8491' }).setOrigin(0.5);
      // Only real mouse movement selects, so a resting cursor does not fight the arrow keys.
      box.on('pointermove', () => this.selected !== i && this.select(i));
      box.on('pointerdown', () => {
        this.select(i);
        item.action();
      });
      return { box, text, detail };
    });

    this.notice = this.add.text(W / 2, 164 + this.items.length * step - 18, '', { fontFamily: 'monospace', fontSize: '13px', color: '#ffd34d' }).setOrigin(0.5);
    this.add
      .text(W / 2, H - 24, 'Up / Down to choose, Enter to select  |  K sound on/off  |  L export run log', { fontFamily: 'monospace', fontSize: '12px', color: '#5f6672' })
      .setOrigin(0.5);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const move = (d: number) => !this.promptOpen && this.select((this.selected + d + this.items.length) % this.items.length);
    kb.addKey(K.UP).on('down', () => move(-1));
    kb.addKey(K.W).on('down', () => move(-1));
    kb.addKey(K.DOWN).on('down', () => move(1));
    kb.addKey(K.S).on('down', () => move(1));
    kb.addKey(K.ENTER).on('down', () => !this.promptOpen && this.items[this.selected].action());
    kb.addKey(K.K).on('down', () => this.say(toggleMute() ? 'Sound off' : 'Sound on'));
    kb.addKey(K.L).on('down', () => !this.promptOpen && this.exportLog());
    this.select(0);
  }

  private select(i: number): void {
    this.selected = i;
    this.rows.forEach((r, j) => {
      const on = j === i;
      r.box.setTint(on ? CONFIG.look.ui.hover : CONFIG.look.ui.button);
      r.text.setColor(on ? '#ffffff' : '#d8dde6');
      r.detail.setColor(on ? '#d4e2ee' : '#7c8491');
    });
  }

  private say(message: string): void {
    this.notice.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.notice);
    this.tweens.add({ targets: this.notice, alpha: 0, delay: 2200, duration: 500 });
  }

  /** Starting over throws away a run in progress, so that takes a second press. */
  private dailyRun(): void {
    if (loadRun() && this.time.now > this.confirmNewUntil) {
      this.confirmNewUntil = this.time.now + 3000;
      this.say('You have a survival run in progress. Select Daily survival again to abandon it.');
      return;
    }
    startDailyRun();
    this.scene.start('Hub');
  }

  /** Desert extraction: continue in Redwell, or start a new run there. */
  private extraction(): void {
    const run = loadXRun();
    // Quit in the middle of a raid last time: that raid counts as dying in it.
    if (run?.raidActive) {
      finishRaid(run, {
        extracted: false,
        cause: 'Walked out of a raid',
        loadout: run.loadout,
        wounds: run.wounds,
        banked: 0,
        kills: 0,
        poisCleared: 0,
        seconds: 0,
      });
      saveXRun(run);
    }
    this.scene.start('XHub');
  }

  private exportLog(): void {
    if (loadRunLog().length === 0) {
      this.say('No finished survival runs to export yet.');
      return;
    }
    exportRunLog();
    this.say(`Run log downloaded (${loadRunLog().length} runs).`);
  }

  private newGame(): void {
    if (loadRun() && this.time.now > this.confirmNewUntil) {
      this.confirmNewUntil = this.time.now + 3000;
      this.say('You have a survival run in progress. Select Survival Mode again to abandon it.');
      return;
    }
    startNewRun();
    this.scene.start('Hub');
  }

  private continueGame(): void {
    const run = loadRun();
    if (!run) {
      this.say('There is no survival run in progress.');
      return;
    }
    // Quit in the middle of a job last time: that job counts as walked away from.
    if (run.active) abandonMission(run, RUN_CFG, payMul);
    continueRun(this, run);
  }

  /** Ask for a seed. The box starts with a fresh random seed (or one from a shared link). */
  private playMap(): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    const fromUrl = new URLSearchParams(window.location.search).get('seed');
    const parsedUrl = fromUrl ? parseSeedString(fromUrl) : null;
    const start = parsedUrl?.ok ? parsedUrl.seed : randomSeedInfo();
    openSeedPrompt({
      current: formatSeed(start),
      submit: (text) => {
        const parsed = parseSeedString(text);
        if (!parsed.ok) return parsed.error;
        this.time.delayedCall(0, () => this.scene.start('Game', { seed: parsed.seed }));
        return null;
      },
      close: () => {
        this.promptOpen = false;
        kb.enabled = true;
        kb.resetKeys();
      },
    });
  }

  /** A faint floor grid and a few wall blocks, so the title is not on a blank screen. */
  private drawBackdrop(): void {
    const { width: W, height: H } = CONFIG.view;
    const ts = CONFIG.tileSize;
    const g = this.add.graphics();
    g.fillStyle(CONFIG.colors.floor, 1);
    g.fillRect(0, 0, W, H);
    g.lineStyle(1, 0xffffff, 0.03);
    for (let x = 0; x <= W; x += ts) g.lineBetween(x, 0, x, H);
    for (let y = 0; y <= H; y += ts) g.lineBetween(0, y, W, y);
    g.fillStyle(CONFIG.colors.wall, 0.25);
    for (const [x, y, w, h] of [[0, 0, 30, 1], [0, 16, 30, 1], [0, 0, 1, 17], [29, 0, 1, 17], [8, 1, 1, 4], [21, 12, 1, 4]]) {
      g.fillRect(x * ts, y * ts, w * ts, h * ts);
    }
    g.fillStyle(0x000000, 0.35);
    g.fillRect(0, 0, W, H);
  }
}
