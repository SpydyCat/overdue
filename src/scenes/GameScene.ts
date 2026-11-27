import Phaser from 'phaser';
import { CONFIG } from '../config';
import { ENEMY_TYPES, type EnemyTypeData } from '../data/enemies';
import { TEST_ROOM } from '../data/rooms';
import { WEAPONS, type WeaponData } from '../data/weapons';
import { visibleAreas, type HitResolution, type ZoneDef } from '../logic/body';
import { makeCharacter, type Character } from '../logic/character';
import { shotAngle, spawnBullet, stepBullet, type Bullet, type BulletEvent, type CombatConfig } from '../logic/combat';
import { canSeeTarget, newBrain, updateEnemy, type EnemyBrain } from '../logic/enemyBrain';
import { hasLineOfSight, toWorld } from '../logic/geometry';
import { stepVelocity, type MoveInput, type Vec2 } from '../logic/movement';
import { parseRoom, type Room } from '../logic/room';
import { parseSeed, randomSeed, Rng } from '../logic/rng';
import { aimSway, shotSpread, stumble, woundedMoveParams } from '../logic/wounds';

type WasdKeys = Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;
type Palette = { chest: number; arm: number; leg: number; head: number };

const ZONES = CONFIG.body.zones as unknown as ZoneDef[];
const AREAS = visibleAreas(ZONES, CONFIG.body.areaSampleStep); // computed once per page load
const ZONE_LABEL: Record<string, string> = { head: 'HEAD', chest: 'CHEST', arm: 'ARM', leg: 'LEG' };

interface Enemy {
  char: Character;
  name: string;
  brain: EnemyBrain;
  type: EnemyTypeData;
  weapon: WeaponData;
  view: Phaser.GameObjects.Container;
  gfx: Phaser.GameObjects.Graphics;
  proxy: Phaser.GameObjects.Arc;
}

interface DroppedWeapon {
  pos: Vec2;
  view: Phaser.GameObjects.Rectangle;
}

export class GameScene extends Phaser.Scene {
  private room!: Room;
  private rng!: Rng;
  private combat!: CombatConfig;
  private keys!: WasdKeys;
  private elapsed = 0;

  private player!: Character;
  private playerWeapon!: WeaponData;
  private playerProxy!: Phaser.GameObjects.Arc;
  private playerBody!: Phaser.Physics.Arcade.Body;
  private playerView!: Phaser.GameObjects.Container;
  private playerGfx!: Phaser.GameObjects.Graphics;
  private fireCooldown = 0;
  private shotBuffer = 0; // s left in which a click still fires once the cooldown ends

  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private drops: DroppedWeapon[] = [];
  private camTarget!: Phaser.GameObjects.Zone;

  private bulletGfx!: Phaser.GameObjects.Graphics;
  private stainGfx!: Phaser.GameObjects.Graphics;
  private crosshair!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private outcome: 'clear' | 'dead' | null = null;

  private debugText!: Phaser.GameObjects.Text;
  private debugGfx!: Phaser.GameObjects.Graphics;
  private debugVisible: boolean = CONFIG.debug.startVisible;
  private lastHit: { target: string; res: HitResolution } | null = null;

  constructor() {
    super('Game');
  }

  init(data: { seed?: number }): void {
    const seedParam = new URLSearchParams(window.location.search).get('seed');
    const seed = data.seed ?? (seedParam ? parseSeed(seedParam) : randomSeed());
    this.rng = new Rng(seed);
    // Scene instances are reused on restart, so reset every per-run field here.
    this.elapsed = 0;
    this.fireCooldown = 0;
    this.shotBuffer = 0;
    this.enemies = [];
    this.bullets = [];
    this.drops = [];
    this.outcome = null;
    this.lastHit = null;
  }

  create(): void {
    this.combat = {
      zones: ZONES,
      areas: AREAS,
      impactRadius: CONFIG.body.impactRadius,
      impactScatter: CONFIG.body.impactScatter,
      maxRange: CONFIG.bullets.maxRange,
      wounds: CONFIG.wounds,
    };
    this.room = parseRoom(TEST_ROOM, CONFIG.tileSize);
    this.physics.world.setBounds(0, 0, this.room.widthPx, this.room.heightPx);

    this.drawFloor();
    this.stainGfx = this.add.graphics().setDepth(1);

    const walls = this.physics.add.staticGroup();
    for (const w of this.room.walls) {
      walls.add(this.add.rectangle(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h, CONFIG.colors.wall).setDepth(4));
    }

    this.createPlayer(walls);
    this.createEnemies();

    this.bulletGfx = this.add.graphics().setDepth(6);
    this.crosshair = this.add.graphics().setDepth(950);
    this.input.setDefaultCursor('none');

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.room.widthPx, this.room.heightPx);
    this.camTarget = this.add.zone(this.player.pos.x, this.player.pos.y, 1, 1);
    cam.startFollow(this.camTarget, true, CONFIG.camera.lerp, CONFIG.camera.lerp);
    cam.setDeadzone(CONFIG.camera.deadzone.width, CONFIG.camera.deadzone.height);

    this.setupInput();
    this.createHud();
    this.setDebug(this.debugVisible);
  }

  // ---------------------------------------------------------------- setup

  private createPlayer(walls: Phaser.Physics.Arcade.StaticGroup): void {
    const p = CONFIG.player;
    this.player = makeCharacter('player', 'player', this.room.spawn, 0, p.hitRadius, this.rng.range(0, Math.PI * 2));
    this.playerWeapon = WEAPONS[p.weapon];

    this.playerProxy = this.add.circle(this.room.spawn.x, this.room.spawn.y, p.collisionRadius, 0x000000, 0);
    this.physics.add.existing(this.playerProxy);
    this.playerBody = this.playerProxy.body as Phaser.Physics.Arcade.Body;
    this.playerBody.setCircle(p.collisionRadius);
    this.playerBody.setCollideWorldBounds(true);
    this.physics.add.collider(this.playerProxy, walls);

    this.playerGfx = this.add.graphics();
    this.playerView = this.add.container(this.player.pos.x, this.player.pos.y, [this.playerGfx]).setDepth(5);
    this.redraw(this.player, this.playerGfx, CONFIG.colors.player);
  }

  private createEnemies(): void {
    const e = CONFIG.enemy;
    const type = ENEMY_TYPES[e.type];
    const solid = this.physics.add.staticGroup();
    this.room.enemies.forEach((pos, i) => {
      const facing = this.rng.range(-Math.PI, Math.PI);
      const char = makeCharacter(`enemy${i}`, 'enemy', pos, facing, e.hitRadius, this.rng.range(0, Math.PI * 2));
      const proxy = this.add.circle(pos.x, pos.y, e.collisionRadius, 0x000000, 0);
      solid.add(proxy);
      (proxy.body as Phaser.Physics.Arcade.StaticBody).setCircle(e.collisionRadius);
      const gfx = this.add.graphics();
      const view = this.add.container(pos.x, pos.y, [gfx]).setDepth(5).setRotation(facing);
      const enemy: Enemy = { char, name: `Guard ${i + 1}`, brain: newBrain(), type, weapon: WEAPONS[type.weapon], view, gfx, proxy };
      this.redraw(char, gfx, CONFIG.colors.enemy);
      this.enemies.push(enemy);
    });
    this.physics.add.collider(this.playerProxy, solid);
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = { up: kb.addKey(K.W), down: kb.addKey(K.S), left: kb.addKey(K.A), right: kb.addKey(K.D) };
    // capture=true stops the browser opening its help page on F1.
    kb.addKey(K.F1, true).on('down', () => this.setDebug(!this.debugVisible));
    // Same seed on retry, so a room plays out the same way given the same inputs.
    kb.addKey(K.R).on('down', () => this.scene.restart({ seed: this.rng.seed }));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.leftButtonDown()) this.shotBuffer = 0.12;
    });
    this.input.mouse?.disableContextMenu();
  }

  private createHud(): void {
    const style = { fontFamily: 'monospace', fontSize: '13px', color: '#d8dde6', backgroundColor: '#000000aa' };
    this.hud = this.add.text(8, CONFIG.view.height - 8, '', style).setPadding(6, 4, 6, 4).setOrigin(0, 1).setScrollFactor(0).setDepth(1000);
    this.add
      .text(CONFIG.view.width - 8, 8, 'WASD move | mouse aim | LMB shoot | R restart | F1 debug', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#888888',
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.banner = this.add
      .text(CONFIG.view.width / 2, CONFIG.view.height / 2, '', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
        align: 'center',
        backgroundColor: '#000000cc',
      })
      .setPadding(24, 16, 24, 16)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1001)
      .setVisible(false);
    this.debugGfx = this.add.graphics().setDepth(900);
    this.debugText = this.add
      .text(8, 8, '', { fontFamily: 'monospace', fontSize: '13px', color: '#9cff9c', backgroundColor: '#000000aa' })
      .setPadding(6, 4, 6, 4)
      .setScrollFactor(0)
      .setDepth(1000);
  }

  // ---------------------------------------------------------------- frame

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    this.elapsed += dt;
    const aim = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;

    this.player.pos = { x: this.playerBody.center.x, y: this.playerBody.center.y };
    if (this.player.alive) this.updatePlayer(dt, aim);
    else this.playerBody.setVelocity(0, 0);

    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.updateBullets(dt);
    this.updatePickups();

    this.playerView.setPosition(this.player.pos.x, this.player.pos.y);
    this.playerView.setRotation(this.player.facing + aimSway(this.elapsed, this.player.wounds, CONFIG.wounds, this.player.swayPhase));
    const look = CONFIG.camera.aimLookAhead;
    this.camTarget.setPosition(
      this.player.pos.x + (aim.x - this.player.pos.x) * look,
      this.player.pos.y + (aim.y - this.player.pos.y) * look,
    );

    this.drawBullets();
    this.drawCrosshair(aim);
    this.updateHud();
    this.checkEnd();
    if (this.debugVisible) this.drawDebug();
  }

  private updatePlayer(dt: number, aim: Vec2): void {
    const input: MoveInput = {
      up: this.keys.up.isDown,
      down: this.keys.down.isDown,
      left: this.keys.left.isDown,
      right: this.keys.right.isDown,
    };
    const params = woundedMoveParams(CONFIG.player, this.player.wounds, CONFIG.wounds);
    // Read back the body velocity so wall collisions (which zero it) are respected.
    const v = stepVelocity(this.playerBody.velocity, input, params, dt);
    const kick = stumble(v, this.player.wounds, CONFIG.wounds, this.rng, dt);
    this.playerBody.setVelocity(v.x + (kick?.x ?? 0), v.y + (kick?.y ?? 0));

    this.player.facing = Math.atan2(aim.y - this.player.pos.y, aim.x - this.player.pos.x);

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.shotBuffer = Math.max(0, this.shotBuffer - dt);
    const held = this.playerWeapon.automatic && this.input.activePointer.leftButtonDown();
    if ((this.shotBuffer > 0 || held) && this.fireCooldown <= 0 && this.player.armed) {
      this.shotBuffer = 0;
      this.fireCooldown = this.playerWeapon.fireInterval;
      this.fire(this.player, this.playerWeapon, 0);
    }
  }

  private updateEnemy(e: Enemy, dt: number): void {
    if (!e.char.alive) return;
    const sees =
      this.player.alive &&
      canSeeTarget(e.char.pos, this.player.pos, e.type.sightRange, (a, b) => hasLineOfSight(a, b, this.room.walls));
    if (updateEnemy(e.char, e.brain, e.type, e.weapon, sees, this.player.pos, dt)) this.fire(e.char, e.weapon, e.type.extraSpread);
    e.view.setRotation(e.char.facing + aimSway(this.elapsed, e.char.wounds, CONFIG.wounds, e.char.swayPhase));
  }

  private fire(shooter: Character, weapon: WeaponData, extraSpread: number): void {
    const angle = shotAngle(shooter, weapon, extraSpread, CONFIG.wounds, this.elapsed, this.rng);
    this.bullets.push(spawnBullet(shooter, angle, weapon.bulletSpeed));
    const m = toWorld({ x: CONFIG.bullets.muzzleOffset, y: 0 }, angle);
    const flash = this.add.circle(shooter.pos.x + m.x, shooter.pos.y + m.y, 6, 0xfff1a8, 0.9).setDepth(7);
    this.time.delayedCall(CONFIG.feedback.muzzleFlashMs, () => flash.destroy());
  }

  private updateBullets(dt: number): void {
    const chars = [this.player, ...this.enemies.map((e) => e.char)];
    for (const b of this.bullets) {
      for (const ev of stepBullet(b, dt, this.room.walls, chars, this.combat, this.rng, (id) => this.nameOf(id))) {
        this.onBulletEvent(ev);
      }
    }
    this.bullets = this.bullets.filter((b) => b.alive);
  }

  private onBulletEvent(ev: BulletEvent): void {
    if (ev.type === 'wall') {
      const puff = this.add.circle(ev.point.x, ev.point.y, 3, 0xcfcfcf, 0.8).setDepth(7);
      this.tweens.add({ targets: puff, alpha: 0, scale: 2, duration: 180, onComplete: () => puff.destroy() });
      return;
    }
    if (ev.type !== 'hit') return;
    const t = ev.target;
    this.lastHit = { target: this.nameOf(t.id), res: ev.resolution };
    this.splatter(ev.point, ev.lethal ? 3 : 1);
    this.floatText(ev.point, ev.lethal ? `${ZONE_LABEL[ev.zone.kind]}!` : ZONE_LABEL[ev.zone.kind], ev.lethal ? '#ff5555' : '#ffbb55');
    if (ev.dropWeapon) this.dropWeapon(t);

    if (t === this.player) {
      const s = CONFIG.feedback.hitShake;
      this.cameras.main.shake(s.duration, ev.lethal ? s.intensity * 2 : s.intensity);
      this.redraw(t, this.playerGfx, CONFIG.colors.player);
      if (!t.alive) this.playerView.setDepth(2);
    } else {
      const e = this.enemies.find((x) => x.char === t)!;
      this.redraw(t, e.gfx, CONFIG.colors.enemy);
      if (!t.alive) {
        e.view.setDepth(2);
        (e.proxy.body as Phaser.Physics.Arcade.StaticBody).enable = false;
      }
    }
  }

  private dropWeapon(owner: Character): void {
    const a = this.rng.range(-Math.PI, Math.PI);
    const d = this.rng.range(18, 30);
    let pos = { x: owner.pos.x + Math.cos(a) * d, y: owner.pos.y + Math.sin(a) * d };
    const ts = CONFIG.tileSize;
    if (this.room.isWall(Math.floor(pos.x / ts), Math.floor(pos.y / ts))) pos = { ...owner.pos };
    const view = this.add
      .rectangle(pos.x, pos.y, 12, 4, CONFIG.colors.weapon)
      .setStrokeStyle(1, 0xaaaaaa)
      .setRotation(this.rng.range(0, Math.PI))
      .setDepth(3);
    this.drops.push({ pos, view });
    this.floatText({ x: owner.pos.x, y: owner.pos.y - 14 }, 'DROPPED', '#bbbbbb');
    const gfx = owner === this.player ? this.playerGfx : this.enemies.find((x) => x.char === owner)!.gfx;
    this.redraw(owner, gfx, owner === this.player ? CONFIG.colors.player : CONFIG.colors.enemy);
  }

  private updatePickups(): void {
    if (!this.player.alive || this.player.armed) return;
    const i = this.drops.findIndex(
      (d) => Math.hypot(d.pos.x - this.player.pos.x, d.pos.y - this.player.pos.y) <= CONFIG.player.pickupRadius,
    );
    if (i < 0) return;
    this.drops[i].view.destroy();
    this.drops.splice(i, 1);
    this.player.armed = true;
    this.redraw(this.player, this.playerGfx, CONFIG.colors.player);
  }

  private checkEnd(): void {
    // A bullet already in flight can still kill you after the room is cleared, so death overrides.
    if (this.outcome === 'dead') return;
    if (!this.player.alive) {
      this.outcome = 'dead';
      this.banner.setText(`YOU DIED\n${this.player.deathCause ?? ''}\n\nR to retry`).setColor('#ff6b6b').setVisible(true);
    } else if (this.outcome === null && this.enemies.every((e) => !e.char.alive)) {
      this.outcome = 'clear';
      this.banner.setText(`ROOM CLEAR\n${this.elapsed.toFixed(1)}s\n\nR to restart`).setColor('#8fe388').setVisible(true);
    }
  }

  private nameOf(id: string): string {
    return id === this.player.id ? 'you' : (this.enemies.find((e) => e.char.id === id)?.name ?? id);
  }

  // ---------------------------------------------------------------- drawing

  /** Draw a character's body zones in its local frame, bottom layer first, wounded zones in red. */
  private redraw(c: Character, g: Phaser.GameObjects.Graphics, palette: Palette): void {
    g.clear();
    const sorted = [...ZONES].sort((a, b) => a.layer - b.layer);
    const dead = !c.alive;
    for (const z of sorted) {
      if (z.kind === 'head' && c.armed && !dead) this.drawGun(g);
      const hurt = c.wounds.zones.includes(z.id);
      const color = hurt ? CONFIG.colors.wounded : dead ? CONFIG.colors.dead : palette[z.kind];
      g.fillStyle(color, dead && !hurt ? 0.85 : 1);
      g.lineStyle(1, 0x000000, 0.5);
      const s = z.shape;
      if (s.type === 'rect') {
        g.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
        g.strokeRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
      } else if (s.type === 'ellipse') {
        g.fillEllipse(s.x, s.y, s.rx * 2, s.ry * 2);
        g.strokeEllipse(s.x, s.y, s.rx * 2, s.ry * 2);
      } else {
        g.fillCircle(s.x, s.y, s.r);
        g.strokeCircle(s.x, s.y, s.r);
      }
    }
    if (dead) {
      this.stainGfx.fillStyle(CONFIG.colors.blood, 0.6);
      this.stainGfx.fillCircle(c.pos.x + this.rng.range(-3, 3), c.pos.y + this.rng.range(-3, 3), 16);
    }
  }

  private drawGun(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(CONFIG.colors.weapon, 1);
    g.fillRect(10, -1.5, 11, 3);
  }

  private splatter(p: Vec2, amount: number): void {
    this.stainGfx.fillStyle(CONFIG.colors.blood, 0.7);
    for (let i = 0; i < 3 * amount; i++) {
      this.stainGfx.fillCircle(p.x + this.rng.range(-8, 8), p.y + this.rng.range(-8, 8), this.rng.range(1, 3));
    }
  }

  private floatText(p: Vec2, text: string, color: string): void {
    const t = this.add
      .text(p.x, p.y - 10, text, { fontFamily: 'monospace', fontSize: '11px', color, stroke: '#000000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({ targets: t, y: p.y - 30, alpha: 0, duration: CONFIG.feedback.floatTextMs, onComplete: () => t.destroy() });
  }

  private drawBullets(): void {
    const g = this.bulletGfx;
    g.clear();
    for (const b of this.bullets) {
      const speed = Math.hypot(b.vel.x, b.vel.y);
      const len = Math.min(CONFIG.bullets.tracerLength, b.traveled);
      const color = b.ownerId === this.player.id ? CONFIG.colors.bullet : CONFIG.colors.enemyBullet;
      g.lineStyle(2, color, 1);
      g.lineBetween(b.pos.x, b.pos.y, b.pos.x - (b.vel.x / speed) * len, b.pos.y - (b.vel.y / speed) * len);
    }
  }

  /** Crosshair whose gap shows the current spread (including arm-wound penalties). */
  private drawCrosshair(aim: Vec2): void {
    const g = this.crosshair;
    g.clear();
    const dist = Math.hypot(aim.x - this.player.pos.x, aim.y - this.player.pos.y);
    const spread = shotSpread(this.playerWeapon.spread, this.player.wounds, CONFIG.wounds);
    const gap = Math.max(4, Math.tan(spread) * dist);
    const color = !this.player.alive ? 0x777777 : this.player.armed ? 0xffffff : 0xff6b6b;
    g.lineStyle(2, color, 0.9);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.lineBetween(aim.x + dx * gap, aim.y + dy * gap, aim.x + dx * (gap + 7), aim.y + dy * (gap + 7));
    }
    g.fillStyle(color, 0.9);
    g.fillCircle(aim.x, aim.y, 1.5);
  }

  private updateHud(): void {
    const w = this.player.wounds;
    const alive = this.enemies.filter((e) => e.char.alive).length;
    const weapon = this.player.armed ? this.playerWeapon.name : 'UNARMED - walk over your gun';
    this.hud.setText(`${weapon}  |  arm wounds ${w.arm}  leg wounds ${w.leg}  |  guards ${alive}/${this.enemies.length}`);
  }

  private setDebug(visible: boolean): void {
    this.debugVisible = visible;
    this.debugText.setVisible(visible);
    this.debugGfx.setVisible(visible);
    if (visible) this.drawDebug();
    else this.debugGfx.clear();
  }

  private drawDebug(): void {
    const b = this.playerBody;
    const hit = this.lastHit
      ? `${this.lastHit.target}: ${this.lastHit.res.candidates.map((c) => `${c.id} ${c.weight.toFixed(0)}`).join(', ') || 'none'}`
      : '-';
    this.debugText.setText(
      [
        `FPS   ${this.game.loop.actualFps.toFixed(0)}`,
        `seed  ${this.rng.seed}`,
        `pos   ${b.center.x.toFixed(0)}, ${b.center.y.toFixed(0)}`,
        `vel   ${b.velocity.x.toFixed(0)}, ${b.velocity.y.toFixed(0)}`,
        `bullets ${this.bullets.length}`,
        `last hit candidates (visible area)`,
        `  ${hit}`,
      ].join('\n'),
    );
    const g = this.debugGfx;
    g.clear();
    g.lineStyle(1, 0xff00ff, 0.5);
    for (const w of this.room.walls) g.strokeRect(w.x, w.y, w.w, w.h);
    for (const c of [this.player, ...this.enemies.map((e) => e.char)]) {
      if (!c.alive) continue;
      g.lineStyle(1, 0x00ff00, 0.8);
      g.strokeCircle(c.pos.x, c.pos.y, c.hitRadius);
    }
    // Sight lines: red when a guard sees you, grey when blocked or out of range.
    // Vision cones and noise radii are added in M2.
    for (const e of this.enemies) {
      if (!e.char.alive) continue;
      g.lineStyle(1, e.brain.seesTarget ? 0xff3333 : 0x666666, e.brain.seesTarget ? 0.9 : 0.4);
      g.lineBetween(e.char.pos.x, e.char.pos.y, this.player.pos.x, this.player.pos.y);
      g.lineStyle(1, 0xffaa00, 0.4);
      g.strokeCircle(e.char.pos.x, e.char.pos.y, e.type.sightRange);
    }
  }

  private drawFloor(): void {
    const ts = CONFIG.tileSize;
    const g = this.add.graphics();
    g.fillStyle(CONFIG.colors.floor, 1);
    g.fillRect(0, 0, this.room.widthPx, this.room.heightPx);
    g.lineStyle(1, 0xffffff, 0.04);
    for (let c = 0; c <= this.room.cols; c++) g.lineBetween(c * ts, 0, c * ts, this.room.heightPx);
    for (let r = 0; r <= this.room.rows; r++) g.lineBetween(0, r * ts, this.room.widthPx, r * ts);
  }
}
