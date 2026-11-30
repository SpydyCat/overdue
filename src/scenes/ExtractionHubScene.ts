// Redwell, the desert extraction town, as a place you walk around in. Each building opens its window
// (ui/extractionHub.ts) when you walk up to it and press E; the town pump fills your canteens on the
// spot. The gate at the bottom is the way out to a raid.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { UI_FONT } from '../data/art';
import { TOWN_LAYOUT, TOWN_STATIONS } from '../data/places';
import { LOOT_BY_ID } from '../data/extraction/loot';
import { fenceOpen, isEvening, refillCanteens, traderLevelOf, type XRun } from '../logic/extraction/run';
import type { Station } from '../logic/place';
import { createTownUi, type TownScreen, type TownUi } from '../ui/extractionHub';
import { loadXRun, newExtractionRun, saveXRun } from '../ui/extractionStore';
import { applyGrade, RAID_DESERT_KEY } from '../ui/look';
import { sfx, stopAllLoops } from '../ui/sfx';
import { WalkScene } from './WalkScene';

const $ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export class ExtractionHubScene extends WalkScene {
  private run!: XRun;
  private ui!: TownUi;
  private hud: Phaser.GameObjects.Text[] = [];
  private toast!: Phaser.GameObjects.Text;

  constructor() {
    super('XHub');
  }

  create(): void {
    stopAllLoops();
    this.run = loadXRun() ?? newExtractionRun();
    applyGrade(this.cameras.main, CONFIG.extraction.look.grade);
    // Back from a raid you come in through the gate; in the morning you step out of your door.
    const gate = TOWN_STATIONS.find((s) => s.id === 'gate')!;
    const gateRow = TOWN_LAYOUT.findIndex((r) => r.includes(gate.char));
    const gateCol = TOWN_LAYOUT[gateRow].indexOf(gate.char) + 2;
    const ts = CONFIG.tileSize;
    const spawn = isEvening(this.run) ? { x: gateCol * ts, y: (gateRow - 0.5) * ts } : undefined;
    const P = CONFIG.place.town;
    this.buildPlace(
      TOWN_LAYOUT,
      TOWN_STATIONS,
      { ground: CONFIG.extraction.look.ground, wall: P.wall, scenery: P.scenery, desertKey: RAID_DESERT_KEY, groundTint: P.sand, fallbackFloor: 0x6b5a3e },
      spawn,
    );

    this.ui = createTownUi(this.run, {
      raid: () => this.scene.start('Raid'),
      closed: () => this.changed(),
      changed: () => this.changed(),
    });
    this.events.once('shutdown', () => {
      if (this.ui.isOpen()) this.ui.close();
      this.input.keyboard!.enabled = true;
    });

    // Status bar.
    const { width: W } = CONFIG.view;
    this.add.rectangle(W / 2, 26, W, 52, 0x120d08, 0.9).setScrollFactor(0).setDepth(40);
    this.add.text(18, 12, 'REDWELL', { fontFamily: UI_FONT, fontSize: '22px', color: '#ffe2a8' }).setScrollFactor(0).setDepth(41);
    this.hud = [0, 1, 2].map((i) =>
      this.add.text(i === 2 ? W - 18 : 170, i === 1 ? 30 : 10, '', { fontFamily: 'monospace', fontSize: i === 0 ? '15px' : '12px', color: '#e6dcc8' })
        .setOrigin(i === 2 ? 1 : 0, 0)
        .setScrollFactor(0)
        .setDepth(41),
    );
    this.toast = this.add
      .text(W / 2, 74, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffd34d', backgroundColor: '#000000b0', padding: { x: 8, y: 3 } })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50)
      .setAlpha(0);
    this.changed();
    this.ui.greet();
  }

  update(t: number, dt: number): void {
    // A window is open: you stand still and the keyboard belongs to it.
    const open = this.ui?.isOpen() ?? false;
    const kb = this.input.keyboard!;
    if (open !== this.busy) {
      this.busy = open;
      kb.enabled = !open;
      kb.resetKeys();
    }
    super.update(t, dt);
  }

  protected use(s: Station): void {
    if (s.id === 'pump') {
      const has = [...this.run.stash, ...this.run.loadout.pack].some((it) => it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen');
      if (!has) {
        this.say('You have no canteen to fill. The trader sells them.');
        return;
      }
      refillCanteens(this.run);
      saveXRun(this.run);
      sfx.event('latch');
      this.say('You fill your canteens at the pump.');
      return;
    }
    this.ui.open(s.id as TownScreen);
    this.busy = true;
  }

  protected usable(s: Station): boolean {
    return s.id !== 'fence' || fenceOpen(this.run.runSeed, this.run.day);
  }

  protected note(s: Station): string {
    const run = this.run;
    switch (s.id) {
      case 'fence':
        return fenceOpen(run.runSeed, run.day) ? 'in town today' : 'away';
      case 'apartment':
        return isEvening(run) ? 'sleep here' : '';
      case 'gate':
        return isEvening(run) ? 'closed till morning' : 'head out';
      case 'clinic':
        return run.debt > 0 ? `owe ${$(run.debt)}` : Object.values(run.wounds).some((n) => n > 0) ? 'you are hurt' : '';
      case 'stash':
        return `${run.stash.length} items`;
      default:
        return '';
    }
  }

  protected hint(): string {
    return isEvening(this.run) ? 'Sell, treat, restock, then sleep at home  ·  Esc menu' : 'WASD to walk  ·  E to use  ·  the gate leads out  ·  Esc menu';
  }

  private changed(): void {
    const run = this.run;
    const level = traderLevelOf(run);
    const next = CONFIG.extraction.traderLevels[level];
    this.hud[0].setText(`Day ${run.day}${isEvening(run) ? ' · evening' : ''}   ${$(run.cash)}`).setColor('#e6dcc8');
    this.hud[1].setText(run.debt > 0 ? `Clinic debt ${$(run.debt)}` : 'No debt').setColor(run.debt > 0 ? '#ff6b6b' : '#9a8f7c');
    this.hud[2].setText(`Trader level ${level}${next !== undefined ? `  (${$(run.soldTotal)} / ${$(next)} sold)` : ''}`).setColor('#b9ab90');
    this.refreshStations();
  }

  private say(message: string): void {
    this.toast.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 500 });
  }
}
