import Phaser from 'phaser';
import { CONFIG } from './config';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';
import { HubScene } from './scenes/HubScene';
import { MenuScene } from './scenes/MenuScene';
import { unlockAudio } from './ui/sfx';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: CONFIG.view.width,
  height: CONFIG.view.height,
  backgroundColor: CONFIG.view.background,
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [MenuScene, HubScene, GameScene, GameOverScene], // the first one starts
});

// Dev-only handle for poking at the running game from the console.
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;

// Browsers only start audio after a user gesture.
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlockAudio, { capture: true });
