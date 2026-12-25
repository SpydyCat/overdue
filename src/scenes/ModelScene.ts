// The model viewer (main menu > Model viewer): the game's 3D people and guard dog, the same models,
// poses and animations as in a mission (render3d/figure.ts), seen through a camera you can turn to
// any angle, so a model can be looked at from the side or the front, where the game never shows it.
// Pick the model, its pose, what it holds and how it moves; slow time down, pause it, step a frame.
// A debugging aid: rendering only, nothing here is saved.
import Phaser from 'phaser';
import * as THREE from 'three';
import { HUE, tint } from '../art3d/tone';
import { CONFIG } from '../config';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { ENEMY_WEAPONS } from '../data/enemyLoadouts';
import { LOOKS, type Look } from '../data/looks';
import { RIFLE_PARTS, type GunRecipe } from '../data/weaponParts';
import { SANTA_GUNS } from '../logic/santaRun';
import { computeStats, recipeBuild, starterBuild, type Build } from '../logic/weapons';
import { bake } from '../render3d/bake';
import type { ReloadLook } from '../logic/firearm';
import { DogFigure, HumanFigure, type Act, type FigurePose, type Follow, type Hold } from '../render3d/figure';
import { toonMaterial } from '../render3d/materials';
import { Stage3D, stageAvailable, type Orbit } from '../render3d/stage';
import { applyGrade } from '../ui/look';
import { RES } from '../ui/resolution';

const NAMES: Record<string, string> = {
  p0: 'You (player 1)',
  p1: 'Player 2',
  p2: 'Player 3',
  p3: 'Player 4',
  santa: 'Santa',
  rebrand: 'Santa, rebranded',
  yusuf: 'Yusuf',
  salma: 'Salma',
  hana: 'Dr. Hana',
  lina: 'Lina',
  atnas: 'ATNAS',
  idf0: 'Soldier (helmet)',
  idf1: 'Soldier (no helmet)',
  idf2: 'Soldier (boonie)',
  idf3: 'Soldier (beanie)',
  suit: 'A suit',
  grunt: 'Grunt',
  tweaker: 'Tweaker',
  wage: 'Security guard',
  merc: 'Mercenary',
  heavy: 'Heavy',
  marksman: 'Marksman',
  riot: 'Riot guard',
  target: 'Target',
  hostage: 'Hostage',
  civ0: 'Civilian 1',
  civ1: 'Civilian 2',
  civ2: 'Civilian 3',
};
const MODELS: { name: string; look: Look | null }[] = [...LOOKS.map((look) => ({ name: NAMES[look.id] ?? look.id, look })), { name: 'Guard dog', look: null }];

const POSES: [FigurePose, string][] = [
  ['stand', 'on their feet'],
  ['surrender', 'hands up'],
  ['cower', 'cowering'],
  ['tied', 'tied up'],
  ['down', 'knocked down'],
  ['dead', 'dead'],
];
/** What they can hold: nothing, a gun of each kind there is (the starters, the enemies', some odd ones), a blade, a club. */
const IN_HAND: { name: string; hold: Hold; gun: Build | null }[] = [
  { name: 'nothing', hold: 'none', gun: null },
  aGun('pistol', starterBuild('pistol')),
  aGun('rifle', starterBuild('rifle')),
  ...Object.entries({
    PDW: ENEMY_WEAPONS.merc_pdw,
    'pump shotgun': ENEMY_WEAPONS.riot,
    'operator carbine': ENEMY_WEAPONS.operator,
    'cut-down carbine': ENEMY_WEAPONS.sawnoff,
    'hunting rifle': ENEMY_WEAPONS.old_rifle,
    'marksman rifle': ENEMY_WEAPONS.mayor_rifle,
    'belt-fed gun': ENEMY_WEAPONS.heavy_mg,
    'suppressed rifle': ENEMY_WEAPONS.warlord_named,
    revolver: { parts: { chambering: 'ch_44', magazine: 'mag_cyl' }, barrelIn: 6 },
    bullpup: { parts: { ...RIFLE_PARTS, optic: 'op_dot' }, barrelIn: 16, layout: 'bullpup' },
    'top magazine': { parts: { action: 'act_rapid', stock: 'stk_folding', magazine: 'mag_50' }, barrelIn: 8, layout: 'top' },
    'clamped pair': { parts: { ...RIFLE_PARTS, action: 'act_auto', magazine: 'mag_dual', muzzle: 'mz_bayonet' }, barrelIn: 16 },
    "Santa's launcher": SANTA_GUNS.secondary,
  } satisfies Record<string, GunRecipe>).map(([name, r]) => aGun(name, recipeBuild(r))),
  { name: 'knife', hold: 'knife', gun: null },
  { name: 'baton', hold: 'blunt', gun: null },
];
function aGun(name: string, gun: Build): { name: string; hold: Hold; gun: Build } {
  return { name, hold: computeStats(gun).shape, gun };
}
/** The reloads there are (logic/firearm.ts), each over and over, and s one takes. */
const RELOAD_KINDS: { name: string; kind: ReloadLook['kind']; time: number }[] = [
  { name: 'no', kind: 'mag', time: 1 },
  { name: 'new magazine', kind: 'mag', time: 2.2 },
  { name: 'clamped pair', kind: 'swap', time: 1 },
  { name: 'round by round', kind: 'rounds', time: 2.8 },
];
const SHIELDS = ['none', 'raised', 'lowered'] as const;
/** The riot shield's width (data/specialists.ts). */
const SHIELD_ARC = (130 * Math.PI) / 180;

const P = CONFIG.player;
const MOVES: { name: string; speed: number; sneak?: boolean; sprint?: boolean }[] = [
  { name: 'standing still', speed: 0 },
  { name: `guard walk (${CONFIG.ai.walkSpeed})`, speed: CONFIG.ai.walkSpeed },
  { name: `sneak (${P.maxSpeed * P.sneakMul})`, speed: P.maxSpeed * P.sneakMul, sneak: true },
  { name: `walk (${P.maxSpeed})`, speed: P.maxSpeed },
  { name: `run (${P.maxSpeed * P.sprintMul})`, speed: P.maxSpeed * P.sprintMul, sprint: true },
];
/** Which way they move, against the way they face (game radians, clockwise: + is to their right). */
const WAYS: [number, string][] = [
  [0, 'ahead'],
  [Math.PI / 4, 'ahead and right'],
  [Math.PI / 2, 'to the right'],
  [Math.PI, 'backwards'],
];
const HUMAN_WOUNDS: [string[], string][] = [
  [[], 'none'],
  [['head'], 'head'],
  [['chest'], 'chest'],
  [['stomach'], 'stomach'],
  [['armL'], 'left arm'],
  [['armR'], 'right arm'],
  [['legL'], 'left leg'],
  [['legR'], 'right leg'],
  [['head', 'chest', 'stomach', 'armL', 'armR', 'legL', 'legR'], 'everywhere'],
];
const DOG_WOUNDS: [string[], string][] = [
  [[], 'none'],
  [['head'], 'head'],
  [['snout'], 'snout'],
  [['chest'], 'chest'],
  [['stomach'], 'stomach'],
  [['legFL', 'legFR'], 'front legs'],
  [['legBL', 'legBR'], 'back legs'],
  [['tail'], 'tail'],
  [['head', 'snout', 'chest', 'stomach', 'legFL', 'legFR', 'legBL', 'legBR', 'tail'], 'everywhere'],
];
/** Camera turn (0 from in front of them, π/2 from their right) and tilt (π/2 straight down). */
const VIEWS: { name: string; turn: number; tilt: number }[] = [
  { name: 'angle', turn: 0.75, tilt: 0.6 },
  { name: 'top down (the game)', turn: Math.PI / 2, tilt: Math.PI / 2 },
  { name: 'side', turn: Math.PI / 2, tilt: 0.03 },
  { name: 'front', turn: 0, tilt: 0.1 },
  { name: 'back', turn: Math.PI, tilt: 0.1 },
];
const TIME_SCALES = [1, 0.5, 0.25, 0.1];

/** The panel of settings on the right. */
const PANEL_W = 300;
const TILT_MIN = 0;
/** Below this camera height (radians) the floor is hidden. */
const FLOOR_TILT = 0.14;
const ZOOM_MIN = 1;
const ZOOM_MAX = 16;

interface Row {
  keys: string;
  label: string;
  /** The setting's value; null for a row that does something once (fire, swing, throw). */
  value: (() => string) | null;
  /** Click (+1), right click (-1). */
  step: (d: 1 | -1) => void;
  text?: Phaser.GameObjects.Text;
}

export class ModelScene extends Phaser.Scene {
  private stage: Stage3D | null = null;
  private fig: HumanFigure | DogFigure | null = null;
  private readonly at: Follow = { x: 0, y: 0, rotation: 0, visible: true, scaleX: 1, depth: 6 };
  private orbit!: Orbit;
  /** The models' light: straight down as in the game, or from the camera. Shared by their materials. */
  private readonly light = new THREE.Vector3(0, 0, 1);
  private floor: THREE.Mesh | null = null;
  private shadow: THREE.Mesh | null = null;
  private rows: Row[] = [];
  private info!: Phaser.GameObjects.Text;
  private dragging = false;

  // The settings.
  private model = 0;
  private pose = 0;
  private hold = 0;
  private shield = 0;
  private aim = false;
  private reload = 0;
  private reloadFor = 0;
  private move = 0;
  private way = 0;
  private wound = 0;
  private view = 0;
  private spin = false;
  private lightFromCamera = false;
  private lineToScale = false;
  private timeScale = 0;
  private paused = false;
  private stepOnce = false;

  constructor() {
    super('Models');
  }

  create(): void {
    this.input.setDefaultCursor(UI_CURSOR);
    const { width: W, height: H } = CONFIG.view;
    // A camera zoomed about its centre, as in a mission (the stage reads its worldView, which Phaser
    // works out about the centre whatever the origin), showing view px 0..W, 0..H.
    applyGrade(this.cameras.main.setZoom(RES).centerOn(W / 2, H / 2), CONFIG.look.grade);
    this.input.mouse?.disableContextMenu();
    this.at.x = this.at.y = 0;
    this.dragging = false;
    this.stage = null;
    this.fig = null;
    this.floor = this.shadow = null;
    this.arrows = null;
    const kb = this.input.keyboard!;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', () => this.scene.start('Menu'));

    if (!stageAvailable()) {
      this.add
        .text(W / 2, H / 2, 'The model viewer needs WebGL2, which this browser does not have.\n\nEsc: back to the menu', {
          fontFamily: 'monospace',
          fontSize: '15px',
          color: '#d8dde6',
          align: 'center',
        })
        .setOrigin(0.5);
      return;
    }

    // The floor in one layer, the model over it in the other (as people are drawn in a mission).
    this.stage = new Stage3D(this, [{ depth: 1 }, { depth: 2 }]);
    this.stage.grey = CONFIG.look.levelGrey; // as they look in a level
    const v = VIEWS[this.view];
    this.orbit = { target: { x: 0, y: 0, z: 30 }, turn: v.turn, tilt: v.tilt, zoom: 4.5, at: { x: (W - PANEL_W) / 2, y: H / 2 + 8 }, lineToScale: this.lineToScale };
    this.stage.orbit = this.orbit;
    this.buildFloor(this.stage);
    this.makeFigure();
    this.buildPanel();
    this.bindInput();
  }

  // ---------------------------------------------------------------- the 3D view

  /** A tiled floor that moves with the model in two-tile steps, so it seems to stay put as they walk. */
  private buildFloor(stage: Stage3D): void {
    const ts = CONFIG.tileSize;
    const n = 30;
    const tones = [tint(0.45, HUE.concrete), tint(0.41, HUE.concrete)];
    const g = bake((m) => {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          m.part();
          m.slab((i - n / 2 + 0.5) * ts, (j - n / 2 + 0.5) * ts, 0, ts, ts, tones[(i + j) % 2]);
        }
      }
    });
    const mat = stage.own(toonMaterial('top', { id: 120 }));
    mat.uniforms.uLight.value = this.light;
    if (g) {
      stage.own(g);
      this.floor = new THREE.Mesh(g, mat);
      stage.add(this.floor, 0);
    }
    // The soft shadow drawn under people in a mission, as a dark disc on the floor.
    const s = bake((m) => {
      m.disc(1, 1, 0.05, 14, tint(0.3, HUE.concrete), 32);
    });
    if (s) {
      stage.own(s);
      this.shadow = new THREE.Mesh(s, mat);
      stage.add(this.shadow, 0);
    }
  }

  private makeFigure(): void {
    if (!this.stage) return;
    this.fig?.destroy();
    const m = MODELS[this.model];
    this.fig = m.look ? new HumanFigure(this.stage, m.look) : new DogFigure(this.stage);
    // Its material lit by the viewer's light.
    this.fig.root.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (mat?.uniforms?.uLight) mat.uniforms.uLight.value = this.light;
    });
    this.orbit.target.z = m.look ? 30 : 12;
    // A new wound list for the kind of model (the same choice where it has one).
    this.wound = Math.min(this.wound, this.wounds().length - 1);
  }

  private wounds(): [string[], string][] {
    return MODELS[this.model].look ? HUMAN_WOUNDS : DOG_WOUNDS;
  }

  private act(): Act {
    const { hold, gun } = IN_HAND[this.hold];
    const shield = SHIELDS[this.shield];
    const mv = MOVES[this.move];
    return {
      pose: POSES[this.pose][0],
      hold,
      gun,
      aim: this.aim ? 1 : 0,
      sneak: !!mv.sneak,
      sprint: !!mv.sprint,
      reload: this.reload ? { t: (this.reloadFor / RELOAD_KINDS[this.reload].time) % 1, kind: RELOAD_KINDS[this.reload].kind, rounds: 6 } : null,
      hurt: this.wounds()[this.wound][0],
      shield: shield === 'none' ? null : { arc: SHIELD_ARC, up: shield === 'raised' },
      badge: null,
    };
  }

  /** Walking speed now: as set, slowed while aiming as in a mission, nothing unless on their feet. */
  private speed(): number {
    if (POSES[this.pose][0] !== 'stand') return 0;
    const mv = MOVES[this.move];
    return mv.speed * (this.aim && !mv.sprint && !mv.sneak ? P.aimMoveMul : 1);
  }

  update(_t: number, deltaMs: number): void {
    if (!this.stage || !this.fig) return;
    const real = Math.min(deltaMs / 1000, 0.1);
    let dt = this.paused ? 0 : real * TIME_SCALES[this.timeScale];
    if (this.stepOnce) {
      this.stepOnce = false;
      dt = 1 / 60;
    }
    this.reloadFor += dt;
    // They walk on the spot as far as the camera is concerned: it follows them, the floor goes by.
    const v = this.speed();
    const way = WAYS[this.way][0];
    this.at.x += Math.cos(way) * v * dt;
    this.at.y += Math.sin(way) * v * dt;
    this.fig.update(dt, this.at, this.act());
    const o = this.orbit;
    // The floor goes when the camera is nearly level with it: seen edge on, the ink makes it a black band.
    const floorShown = o.tilt > FLOOR_TILT;
    const ts = CONFIG.tileSize * 2;
    if (this.floor) {
      this.floor.position.set(Math.round(this.at.x / ts) * ts, -Math.round(this.at.y / ts) * ts, 0);
      this.floor.visible = floorShown;
    }
    if (this.shadow) {
      this.shadow.position.set(this.at.x, -this.at.y, 0);
      this.shadow.visible = floorShown && POSES[this.pose][0] !== 'dead';
    }

    if (this.spin) o.turn += real * 0.6;
    const keys = this.arrows;
    if (keys) {
      if (keys.left.isDown) o.turn -= real * 1.6;
      if (keys.right.isDown) o.turn += real * 1.6;
      if (keys.up.isDown) o.tilt += real * 1.2;
      if (keys.down.isDown) o.tilt -= real * 1.2;
      o.tilt = Phaser.Math.Clamp(o.tilt, TILT_MIN, Math.PI / 2);
    }
    o.target.x = this.at.x;
    o.target.y = this.at.y;
    o.lineToScale = this.lineToScale;
    this.aimLight();

    const deg = (r: number) => Math.round(Phaser.Math.RadToDeg(Phaser.Math.Angle.Wrap(r)));
    const round = deg(o.turn);
    const from = round === 0 ? 'in front' : Math.abs(round) === 180 ? 'behind' : `${Math.abs(round)}° round to their ${round > 0 ? 'right' : 'left'}`;
    this.info.setText(
      `camera ${from}, ${deg(o.tilt)}° up  ·  zoom ${o.zoom.toFixed(1)}x` +
        `  ·  moving ${Math.round(v)} px/s` +
        (this.paused ? '  ·  PAUSED' : TIME_SCALES[this.timeScale] < 1 ? `  ·  time ${TIME_SCALES[this.timeScale]}x` : ''),
    );
  }

  /** Point the light: straight down (the game), or from over the camera's left shoulder. */
  private aimLight(): void {
    if (!this.lightFromCamera) {
      this.light.set(0, 0, 1);
      return;
    }
    const o = this.orbit;
    const c = Math.cos(o.tilt);
    const s = Math.sin(o.tilt);
    const hx = Math.cos(o.turn);
    const hy = -Math.sin(o.turn);
    const back = new THREE.Vector3(c * hx, c * hy, s); // toward the camera
    const up = new THREE.Vector3(-s * hx, -s * hy, c);
    const right = new THREE.Vector3().crossVectors(up, back);
    this.light.copy(back).multiplyScalar(0.7).addScaledVector(up, 0.6).addScaledVector(right, -0.4).normalize();
  }

  // ---------------------------------------------------------------- the panel and keys

  private arrows: Record<'left' | 'right' | 'up' | 'down', Phaser.Input.Keyboard.Key> | null = null;

  private buildPanel(): void {
    const { width: W, height: H } = CONFIG.view;
    const x0 = W - PANEL_W;
    this.add.rectangle(x0, 0, PANEL_W, H, 0x15171b, 0.9).setOrigin(0).setDepth(10);
    this.add.text(x0 + 16, 14, 'MODEL VIEWER', { fontFamily: UI_FONT, fontSize: '20px', color: '#e8ecf1' }).setDepth(11);
    const cycle = (get: () => number, set: (i: number) => void, n: number) => (d: 1 | -1) => set((get() + d + n) % n);
    const rows: (Row | string)[] = [
      { keys: 'Q E', label: 'Model', value: () => MODELS[this.model].name, step: (d) => this.pickModel(d) },
      { keys: 'P', label: 'Pose', value: () => POSES[this.pose][1], step: cycle(() => this.pose, (i) => (this.pose = i), POSES.length) },
      { keys: 'G', label: 'In hand', value: () => IN_HAND[this.hold].name, step: cycle(() => this.hold, (i) => (this.hold = i), IN_HAND.length) },
      { keys: 'B', label: 'Shield', value: () => SHIELDS[this.shield], step: cycle(() => this.shield, (i) => (this.shield = i), SHIELDS.length) },
      { keys: 'A', label: 'Aiming', value: () => (this.aim ? 'yes' : 'no'), step: () => (this.aim = !this.aim) },
      { keys: 'R', label: 'Reloading', value: () => RELOAD_KINDS[this.reload].name, step: cycle(() => this.reload, (i) => ((this.reload = i), (this.reloadFor = 0)), RELOAD_KINDS.length) },
      { keys: 'M', label: 'Moving', value: () => MOVES[this.move].name, step: cycle(() => this.move, (i) => (this.move = i), MOVES.length) },
      { keys: 'N', label: 'Which way', value: () => WAYS[this.way][1], step: cycle(() => this.way, (i) => (this.way = i), WAYS.length) },
      { keys: 'H', label: 'Wounded', value: () => this.wounds()[this.wound][1], step: (d) => (this.wound = (this.wound + d + this.wounds().length) % this.wounds().length) },
      '',
      { keys: 'F', label: 'Fire (recoil)', value: null, step: () => this.human()?.kick() },
      { keys: 'V', label: 'Melee swing', value: null, step: () => this.human()?.swing() },
      { keys: 'T', label: 'Throw', value: null, step: () => this.human()?.throw() },
      '',
      { keys: '1-5', label: 'View', value: () => VIEWS[this.view].name, step: (d) => this.pickView((this.view + d + VIEWS.length) % VIEWS.length) },
      { keys: 'O', label: 'Spin', value: () => (this.spin ? 'on' : 'off'), step: () => (this.spin = !this.spin) },
      { keys: 'L', label: 'Light', value: () => (this.lightFromCamera ? 'from the camera' : 'from above (game)'), step: () => (this.lightFromCamera = !this.lightFromCamera) },
      { keys: 'I', label: 'Outlines', value: () => (this.lineToScale ? 'to scale' : 'as on screen'), step: () => (this.lineToScale = !this.lineToScale) },
      { keys: 'Z X', label: 'Speed', value: () => `${TIME_SCALES[this.timeScale]}x`, step: (d) => (this.timeScale = Phaser.Math.Clamp(this.timeScale - d, 0, TIME_SCALES.length - 1)) },
      { keys: 'Space', label: 'Paused', value: () => (this.paused ? 'yes  (. one frame)' : 'no'), step: () => (this.paused = !this.paused) },
    ];
    let y = 50;
    this.rows = [];
    for (const r of rows) {
      if (typeof r === 'string') {
        y += 8;
        continue;
      }
      const text = this.add
        .text(x0 + 16, y, '', { fontFamily: 'monospace', fontSize: '13px', color: '#c9ced8' })
        .setDepth(11)
        .setInteractive({ useHandCursor: true });
      text.on('pointerover', () => text.setColor('#ffffff'));
      text.on('pointerout', () => text.setColor('#c9ced8'));
      text.on('pointerdown', (p: Phaser.Input.Pointer) => {
        r.step(p.rightButtonDown() ? -1 : 1);
        this.refreshPanel();
      });
      r.text = text;
      this.rows.push(r);
      y += 21;
    }
    this.add
      .text(x0 + 16, H - 62, 'Drag the view or use the arrows to turn it,\nthe wheel or + - to zoom. Click a line to\nchange it, right-click to go back.\nEsc: back to the menu', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#7c8491',
      })
      .setDepth(11);
    this.info = this.add.text(12, H - 22, '', { fontFamily: 'monospace', fontSize: '12px', color: '#c9ced8', backgroundColor: '#000000a0', padding: { x: 6, y: 2 } }).setDepth(11);
    this.refreshPanel();
  }

  private refreshPanel(): void {
    for (const r of this.rows) {
      const head = `${r.keys.padEnd(6)}${r.label}`;
      r.text?.setText(r.value ? `${head.padEnd(17)}${r.value()}` : head);
    }
  }

  private human(): HumanFigure | null {
    return this.fig instanceof HumanFigure ? this.fig : null;
  }

  private pickModel(d: 1 | -1): void {
    this.model = (this.model + d + MODELS.length) % MODELS.length;
    this.makeFigure();
  }

  private pickView(i: number): void {
    this.view = i;
    this.orbit.turn = VIEWS[i].turn;
    this.orbit.tilt = VIEWS[i].tilt;
  }

  private bindInput(): void {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const row = (label: string, d: 1 | -1 = 1) => {
      this.rows.find((r) => r.label === label)?.step(d);
      this.refreshPanel();
    };
    const on = (code: number, f: () => void) => kb.addKey(code).on('down', f);
    on(K.Q, () => row('Model', -1));
    on(K.E, () => row('Model'));
    on(K.P, () => row('Pose'));
    on(K.G, () => row('In hand'));
    on(K.B, () => row('Shield'));
    on(K.A, () => row('Aiming'));
    on(K.R, () => row('Reloading'));
    on(K.M, () => row('Moving'));
    on(K.N, () => row('Which way'));
    on(K.H, () => row('Wounded'));
    on(K.F, () => this.human()?.kick());
    on(K.V, () => this.human()?.swing());
    on(K.T, () => this.human()?.throw());
    on(K.O, () => row('Spin'));
    on(K.L, () => row('Light'));
    on(K.I, () => row('Outlines'));
    on(K.Z, () => row('Speed', -1));
    on(K.X, () => row('Speed'));
    on(K.SPACE, () => row('Paused'));
    on(K.PERIOD, () => {
      if (!this.paused) row('Paused');
      this.stepOnce = true;
    });
    [K.ONE, K.TWO, K.THREE, K.FOUR, K.FIVE].forEach((code, i) =>
      on(code, () => {
        this.pickView(i);
        this.refreshPanel();
      }),
    );
    const zoom = (f: number) => (this.orbit.zoom = Phaser.Math.Clamp(this.orbit.zoom * f, ZOOM_MIN, ZOOM_MAX));
    on(K.PLUS, () => zoom(1.2));
    on(K.NUMPAD_ADD, () => zoom(1.2));
    on(K.MINUS, () => zoom(1 / 1.2));
    on(K.NUMPAD_SUBTRACT, () => zoom(1 / 1.2));
    this.arrows = { left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), up: kb.addKey(K.UP), down: kb.addKey(K.DOWN) };

    // Drag in the view to turn the camera round the model; the wheel zooms.
    const viewW = CONFIG.view.width - PANEL_W;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => (this.dragging = p.worldX < viewW));
    this.input.on('pointerup', () => (this.dragging = false));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const z = this.cameras.main.zoom;
      const dx = (p.x - p.prevPosition.x) / z;
      const dy = (p.y - p.prevPosition.y) / z;
      this.orbit.turn += dx * 0.01; // the model turns the way you drag
      this.orbit.tilt = Phaser.Math.Clamp(this.orbit.tilt + dy * 0.01, TILT_MIN, Math.PI / 2);
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => zoom(Math.exp(-dy * 0.0015)));
  }
}
