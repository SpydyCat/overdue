import Phaser from 'phaser';
import { CONFIG } from './config';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { HubScene } from './scenes/HubScene';
import { MenuScene } from './scenes/MenuScene';
import { ExtractionHubScene } from './scenes/ExtractionHubScene';
import { RaidScene } from './scenes/RaidScene';
import { unlockAudio } from './ui/sfx';
import { GradePipeline } from './ui/look';
import { initAccount } from './ui/account';
import { startPadMenuBridge } from './ui/controls';

function start(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: CONFIG.view.width,
    height: CONFIG.view.height,
    backgroundColor: CONFIG.view.background,
    pixelArt: true,
    pipeline: { Grade: GradePipeline } as unknown as Phaser.Types.Core.PipelineConfig,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { debug: false } },
    scene: [MenuScene, HubScene, GameScene, GameOverScene, ExtractionHubScene, RaidScene], // the first one starts
  });
  startPadMenuBridge(game);
  // Dev-only handle for poking at the running game from the console.
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
  // Dev-only shortcuts: ?dev=xhub opens Redwell, ?dev=xraid drops straight into a raid (new run).
  const dev = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('dev') : null;
  if (dev === 'xhub' || dev === 'xraid') {
    game.events.once('ready', () => game.scene.getScene('Menu').events.once('create', () => {
      void import('./ui/extractionStore').then(async ({ newExtractionRun, saveXRun }) => {
        const { beginRaid } = await import('./logic/extraction/run');
        const run = newExtractionRun();
        if (dev === 'xraid') {
          const raids = Number(new URLSearchParams(window.location.search).get('raids') ?? 0);
          run.raids = raids; // ?raids=3 skips the small first maps
          beginRaid(run);
          saveXRun(run);
        }
        game.scene.getScenes(true).forEach((s) => s.scene.stop());
        game.scene.start(dev === 'xraid' ? 'Raid' : 'XHub');
      });
    }));
  }
}

// Phaser draws text once, so the heading font must be loaded before the first scene. If it fails,
// headings fall back to monospace.
document.fonts
  .load('32px "Kenney Future"')
  .catch(() => undefined)
  .then(start);

initAccount();

// Browsers only start audio after a user gesture.
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlockAudio, { capture: true });
