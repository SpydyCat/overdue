import Phaser from 'phaser';
import { CONFIG } from '../config';
import { TEST_ROOM } from '../data/rooms';
import { parseRoom, type Room } from '../logic/room';
import { stepVelocity, type MoveInput } from '../logic/movement';
import { parseSeed, randomSeed, Rng } from '../logic/rng';

type WasdKeys = Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

export class GameScene extends Phaser.Scene {
  private room!: Room;
  private rng!: Rng;
  private player!: Phaser.GameObjects.Rectangle;
  private playerBody!: Phaser.Physics.Arcade.Body;
  private keys!: WasdKeys;
  private debugText!: Phaser.GameObjects.Text;
  private debugGfx!: Phaser.GameObjects.Graphics;
  private debugVisible: boolean = CONFIG.debug.startVisible;

  constructor() {
    super('Game');
  }

  create(): void {
    const seedParam = new URLSearchParams(window.location.search).get('seed');
    this.rng = new Rng(seedParam ? parseSeed(seedParam) : randomSeed());

    this.room = parseRoom(TEST_ROOM, CONFIG.tileSize);
    this.physics.world.setBounds(0, 0, this.room.widthPx, this.room.heightPx);

    this.drawFloor();

    const walls = this.physics.add.staticGroup();
    for (const w of this.room.walls) {
      walls.add(this.add.rectangle(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h, CONFIG.walls.color));
    }

    const p = CONFIG.player;
    this.player = this.add.rectangle(this.room.spawn.x, this.room.spawn.y, p.size, p.size, p.color);
    this.physics.add.existing(this.player);
    this.playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    this.playerBody.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, walls);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.room.widthPx, this.room.heightPx);
    cam.startFollow(this.player, true, CONFIG.camera.lerp, CONFIG.camera.lerp);
    cam.setDeadzone(CONFIG.camera.deadzone.width, CONFIG.camera.deadzone.height);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: kb.addKey(K.W),
      down: kb.addKey(K.S),
      left: kb.addKey(K.A),
      right: kb.addKey(K.D),
    };
    // capture=true stops the browser opening its help page on F1.
    kb.addKey(K.F1, true).on('down', () => this.setDebug(!this.debugVisible));

    this.debugGfx = this.add.graphics().setDepth(900);
    this.debugText = this.add
      .text(8, 8, '', { fontFamily: 'monospace', fontSize: '14px', color: '#9cff9c', backgroundColor: '#000000aa' })
      .setPadding(6, 4, 6, 4)
      .setScrollFactor(0)
      .setDepth(1000);
    this.add
      .text(CONFIG.view.width - 8, 8, 'WASD move | F1 debug', { fontFamily: 'monospace', fontSize: '12px', color: '#888888' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.setDebug(this.debugVisible);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    const input: MoveInput = {
      up: this.keys.up.isDown,
      down: this.keys.down.isDown,
      left: this.keys.left.isDown,
      right: this.keys.right.isDown,
    };
    // Read back the body velocity so wall collisions (which zero it) are respected.
    const v = stepVelocity(this.playerBody.velocity, input, CONFIG.player, dt);
    this.playerBody.setVelocity(v.x, v.y);

    if (this.debugVisible) this.drawDebug();
  }

  private setDebug(visible: boolean): void {
    this.debugVisible = visible;
    this.debugText.setVisible(visible);
    this.debugGfx.setVisible(visible);
    if (visible) this.drawDebug();
  }

  private drawDebug(): void {
    const b = this.playerBody;
    this.debugText.setText(
      [
        `FPS   ${this.game.loop.actualFps.toFixed(0)}`,
        `seed  ${this.rng.seed}`,
        `pos   ${b.center.x.toFixed(0)}, ${b.center.y.toFixed(0)}`,
        `vel   ${b.velocity.x.toFixed(0)}, ${b.velocity.y.toFixed(0)}`,
        `room  ${TEST_ROOM.id} (${this.room.walls.length} wall rects)`,
      ].join('\n'),
    );
    const g = this.debugGfx;
    g.clear();
    g.lineStyle(1, 0xff00ff, 0.8);
    for (const w of this.room.walls) g.strokeRect(w.x, w.y, w.w, w.h);
    g.lineStyle(1, 0x00ff00, 1);
    g.strokeRect(b.x, b.y, b.width, b.height);
    // Vision cones and noise radii get drawn here from M2.
  }

  private drawFloor(): void {
    const ts = CONFIG.tileSize;
    const g = this.add.graphics();
    g.fillStyle(CONFIG.walls.floorColor, 1);
    g.fillRect(0, 0, this.room.widthPx, this.room.heightPx);
    g.lineStyle(1, 0xffffff, 0.04);
    for (let c = 0; c <= this.room.cols; c++) g.lineBetween(c * ts, 0, c * ts, this.room.heightPx);
    for (let r = 0; r <= this.room.rows; r++) g.lineBetween(0, r * ts, this.room.widthPx, r * ts);
  }
}
