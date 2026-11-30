import Phaser from 'phaser';
// Redwell, the desert extraction hub. The screens are a DOM overlay (ui/extractionHub.ts); this
// scene only paints the backdrop and moves between the hub, a raid and the menu.
import { CONFIG } from '../config';
import { openExtractionHub } from '../ui/extractionHub';
import { clearXRun, loadXRun, newExtractionRun } from '../ui/extractionStore';
import { stopAllLoops } from '../ui/sfx';

export class ExtractionHubScene extends Phaser.Scene {
  private close: (() => void) | null = null;

  constructor() {
    super('XHub');
  }

  create(): void {
    stopAllLoops();
    const { width: W, height: H } = CONFIG.view;
    const g = this.add.graphics();
    g.fillGradientStyle(0x3b2a1a, 0x3b2a1a, 0x15100b, 0x15100b, 1);
    g.fillRect(0, 0, W, H);
    this.input.keyboard!.enabled = false;
    let run = loadXRun();
    if (!run) run = newExtractionRun();
    this.close = openExtractionHub(run, {
      raid: () => this.go('Raid'),
      menu: () => this.go('Menu'),
      newRun: () => {
        clearXRun();
        newExtractionRun();
        this.scene.restart();
      },
    });
    this.events.once('shutdown', () => {
      this.close?.();
      this.close = null;
      this.input.keyboard!.enabled = true;
    });
  }

  private go(key: string): void {
    this.close?.();
    this.close = null;
    this.input.keyboard!.enabled = true;
    this.scene.start(key);
  }
}
