import Phaser from 'phaser';
import { CONFIG } from './config';
import { GameScene } from './scenes/GameScene';
import { RivalsScene } from './scenes/RivalsScene';
import { GameOverScene } from './scenes/GameOverScene';
import { HubScene } from './scenes/HubScene';
import { MenuScene } from './scenes/MenuScene';
import { CampaignEndScene } from './scenes/CampaignEndScene';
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
    scene: [MenuScene, HubScene, GameScene, RivalsScene, GameOverScene, CampaignEndScene], // the first one starts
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
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlockAudio, { capture: true });
