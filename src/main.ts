import Phaser from 'phaser';
import { CONFIG } from './config';
import { GameScene } from './scenes/GameScene';
import { SantaEndScene } from './scenes/SantaEndScene';
import { SantaHubScene } from './scenes/SantaHubScene';
import { SantaScene } from './scenes/SantaScene';
import { RivalsScene } from './scenes/RivalsScene';
import { GameOverScene } from './scenes/GameOverScene';
import { HubScene } from './scenes/HubScene';
import { MenuScene } from './scenes/MenuScene';
import { CampaignEndScene } from './scenes/CampaignEndScene';
import { ModelScene } from './scenes/ModelScene';
import { unlockMusic } from './ui/music';
import { unlockAudio } from './ui/sfx';
import { GradePipeline } from './ui/look';
import { initAccount } from './ui/account';
import { startPadMenuBridge } from './ui/controls';
import { RES, sharpText } from './ui/resolution';

function start(): void {
  sharpText();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    // At the screen's own resolution (ui/resolution.ts): every camera zooms by RES.
    width: CONFIG.view.width * RES,
    height: CONFIG.view.height * RES,
    backgroundColor: CONFIG.view.background,
    pipeline: { Grade: GradePipeline } as unknown as Phaser.Types.Core.PipelineConfig,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { debug: false } },
    // Each frame moves the game on by the real time since the last (averaged over a few frames), but
    // by at most 1 / minFps, so a slow frame slows the game a little instead of making it jump. No
    // panic cool-down: Phaser's holds the first 120 frames (and those after the window regains focus)
    // to 1/60 s each, which on a slow machine is a crawl that then suddenly speeds up.
    fps: { min: CONFIG.view.minFps, panicMax: 0 },
    scene: [MenuScene, HubScene, GameScene, RivalsScene, GameOverScene, CampaignEndScene, ModelScene, SantaHubScene, SantaScene, SantaEndScene], // the first one starts
  });
  startPadMenuBridge(game);
  // Dev-only handle for poking at the running game from the console.
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
}

// Phaser draws text once, so the heading font must be loaded before the first scene. If it fails,
// headings fall back to monospace.
document.fonts
  .load('32px "Kenney Future"')
  .catch(() => undefined)
  .then(start);

initAccount();

// Browsers only start audio after a user gesture.
for (const ev of ['pointerdown', 'keydown']) {
  window.addEventListener(ev, unlockAudio, { capture: true });
  window.addEventListener(ev, unlockMusic, { capture: true });
}
