// The base for the walkable places between missions (your flat): tiles from an ASCII layout
// (logic/place.ts), you walking around with WASD, and stations that light up when you are next to
// them. E (or a click on a lit station) uses it; the scene that extends this decides what that does.
// Rendering only: the layout, reach and movement maths are pure functions.
import Phaser from 'phaser';
import { ART_RES, installStations } from '../art3d';
import { stationCell } from '../art3d/stations';
import { CONFIG } from '../config';
import { UI_CURSOR, wallTile, type TileRef } from '../data/art';
import type { ZoneDef } from '../logic/body';
import { stepVelocity, type Vec2 } from '../logic/movement';
import { followLerp } from '../logic/smoothing';
import { PadReader, type BridgeKey, type PadKeyMap } from '../ui/controls';
import { parsePlace, stationInReach, type PlaceMap, type Station, type StationDef } from '../logic/place';
import { artReady, prepareArt } from '../ui/look';
import { preloadUi } from '../ui/uiKit';
import { hudCamera, RES } from '../ui/resolution';
import { footShadow } from '../ui/marks';
import { hash, pieceTurn, tileGid, wallCorners, wallSides, worldLayer, worldTilemap } from '../ui/worldArt';
import { LOOKS } from '../data/looks';
import { HumanFigure, STILL } from '../render3d/figure';
import { Stage3D, stageAvailable } from '../render3d/stage';
import { World3D, type Dimmable } from '../render3d/world';

const ZONES = CONFIG.body.zones as unknown as ZoneDef[];

export interface PlaceLook {
  /** Tiles under walkable floor ('.' and 'P') and outdoor ground (','). */
  floor?: TileRef[];
  ground?: TileRef[];
  wall: TileRef[];
  /** '=' indoors and '~' outdoors. */
  furniture?: TileRef[];
  scenery?: TileRef[];
  groundTint?: number;
  /** Flat colours if the art sheets did not load. */
  fallbackFloor: number;
  fallbackGround?: number;
}

interface StationView {
  s: Station;
  /** The hit area, outlined when you are in reach (the whole picture when there is no art). */
  frame: Phaser.GameObjects.Rectangle;
  /** The station's prop, when the art is in: a picture, or a model in the 3D view. */
  prop: Phaser.GameObjects.Image | null;
  model: Dimmable | null;
  label: Phaser.GameObjects.Text;
}

/** Depth from which things are fixed to the screen (the status bar, screens, prompts). */
const UI_DEPTH = 40;

export abstract class WalkScene extends Phaser.Scene {
  protected place!: PlaceMap;
  protected body2!: Phaser.Physics.Arcade.Body;
  protected you!: Phaser.GameObjects.Container;
  /** The 3D view (null without WebGL2 or the art: flat tiles and shapes then). */
  private stage: Stage3D | null = null;
  /** Anyone else standing about (Santa's crash site). */
  private others: { fig: HumanFigure; at: Phaser.GameObjects.Container }[] = [];
  private youFigure: HumanFigure | null = null;
  protected near: Station | null = null;
  /** True while a screen is open: you stand still and keys go to the screen. */
  protected busy = false;
  private stationViews: StationView[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private facing = Math.PI / 2;

  /** Which row of the people sheet you are (data/looks.ts). */
  protected youLook(): number {
    return 0;
  }

  /** Somebody standing here: a model if there is a 3D view, else a plain shape. */
  protected addPerson(look: number, x: number, y: number, facing: number, scale = 1): void {
    const g = this.add.graphics();
    const at = this.add.container(x, y, [g]).setDepth(5.9).setRotation(facing).setScale(scale);
    if (this.stage) {
      footShadow(g);
      this.others.push({ fig: new HumanFigure(this.stage, LOOKS[look], this.others.length * 97 + 13), at });
    } else drawPerson(g, CONFIG.colors.civilian);
  }

  /** What happens when you use a station. */
  protected abstract use(s: Station): void;
  /** Stations that cannot be used right now (the fence on a day he is away) stay dim. */
  protected usable(_s: Station): boolean {
    return true;
  }
  /** A word under a station's name (closed, owed, new). */
  protected note(_s: Station): string {
    return '';
  }

  preload(): void {
    preloadUi(this);
  }

  /** Build the place and you in it. Call from create(). */
  protected buildPlace(rows: readonly string[], defs: readonly StationDef[], look: PlaceLook, spawn?: Vec2): void {
    prepareArt(this);
    this.input.setDefaultCursor(UI_CURSOR);
    const ts = CONFIG.tileSize;
    this.place = parsePlace(rows, defs, ts);
    this.busy = false;
    this.near = null;
    this.others = [];
    const map = this.place;
    const mw = map.cols * ts;
    const mh = map.rows * ts;
    this.physics.world.setBounds(0, 0, mw, mh);
    // Walls, furniture and stations in one 3D layer under you, you in the other.
    this.stage = artReady(this) && stageAvailable() ? new Stage3D(this, [{ depth: 2.5 }, { depth: 6.02 }]) : null;
    const world = this.stage ? new World3D(this.stage, { props: 0, walls: 0 }) : null;
    this.drawTiles(look, world);

    // Walls you bump into.
    const walls = this.physics.add.staticGroup();
    for (const w of map.walls) walls.add(this.add.rectangle(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h, 0, 0));
    for (const s of map.stations) walls.add(this.add.rectangle(s.centre.x, s.centre.y, s.rect.w, s.rect.h, 0, 0));
    // Stations: the prop (a coloured block without the art) with its name over it, outlined when
    // you are in reach.
    const props = artReady(this) && !world ? installStations(this.textures, map.stations.map((s) => ({ id: s.id, w: s.rect.w, h: s.rect.h }))) : [];
    this.stationViews = map.stations.map((s, i) => {
      const key = props[i] ?? null;
      const prop = key ? this.add.image(s.centre.x, s.centre.y, key).setScale(1 / ART_RES).setDepth(3) : null;
      const cell = world ? stationCell(s.id, s.rect.w, s.rect.h) : null;
      const model = cell && world ? world.single(`station-${s.id}-${s.rect.w}x${s.rect.h}`, cell.build, s.centre.x, s.centre.y) : null;
      const art = !!prop || !!model;
      const frame = this.add.rectangle(s.centre.x, s.centre.y, s.rect.w - 4, s.rect.h - 4, s.color, art ? 0 : 1).setDepth(3);
      this.outline(frame, false, art);
      frame.setInteractive({ useHandCursor: true }).on('pointerdown', () => !this.busy && this.near === s && this.use(s));
      const label = this.add
        .text(s.centre.x, s.rect.y - 4, s.label, { fontFamily: 'monospace', fontSize: '11px', color: '#d8dde6', backgroundColor: '#000000a0', padding: { x: 4, y: 1 }, align: 'center' })
        .setOrigin(0.5, 1)
        .setDepth(8);
      return { s, frame, prop, model, label };
    });
    world?.finish();
    world?.shadows(mw, mh, 1, CONFIG.look.shadow.alpha);

    // You.
    const at = spawn ?? map.spawn;
    const proxy = this.add.circle(at.x, at.y, CONFIG.player.collisionRadius, 0, 0);
    this.physics.add.existing(proxy);
    this.body2 = proxy.body as Phaser.Physics.Arcade.Body;
    this.body2.setCircle(CONFIG.player.collisionRadius);
    this.body2.setCollideWorldBounds(true);
    this.physics.add.collider(proxy, walls);
    const g = this.add.graphics();
    drawPerson(g, CONFIG.colors.player);
    this.you = this.add.container(at.x, at.y, [g]).setDepth(6);
    this.youFigure = this.stage ? new HumanFigure(this.stage, LOOKS[this.youLook()]) : null;
    if (this.youFigure) footShadow(g.clear()); // just the shadow under the model

    // Camera: the map in the middle, below the status bar; follows you if the map is wider than the screen.
    const { width: W, height: H } = CONFIG.view;
    const top = CONFIG.place.hudTop;
    const bottom = CONFIG.place.hudBottom;
    const bw = Math.max(mw, W);
    const bh = Math.max(mh + top + bottom, H);
    const cam = this.cameras.main;
    cam.setBounds((mw - bw) / 2, (mh - bh) / 2 - (top - bottom) / 2, bw, bh);
    cam.setZoom(RES);
    cam.startFollow(this.you, false, CONFIG.camera.walkLerp, CONFIG.camera.walkLerp);
    // The status bar, screens and prompts (depth 40 and up) are fixed to the screen.
    hudCamera(this, UI_DEPTH);

    this.prompt = this.add
      .text(W / 2, H - bottom / 2, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffd34d', backgroundColor: '#000000b0', padding: { x: 8, y: 3 } })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({ up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D }, false) as typeof this.keys;
    // E uses what you are next to, or steps away from the open screen. Esc steps away, or leaves.
    kb.addKey(K.E).on('down', () => (this.busy ? this.nextOnScreen() : this.near && this.use(this.near)));
    kb.addKey(K.SPACE).on('down', () => !this.busy && this.near && this.use(this.near));
    kb.addKey(K.ESC).on('down', () => (this.busy ? this.closeScreen() : this.leave()));
  }

  /** Any pad walks you around; its buttons reach the screens through the menu bridge (padKeys). */
  private pad = new PadReader();

  /** Pad A uses what you are next to; with a screen open the d-pad and A/B drive it. */
  padKeys(): PadKeyMap {
    return this.busy ? { directions: true, a: this.padAccept(), b: 'escape', start: 'escape' } : { directions: false, a: 'space', b: null, start: 'escape' };
  }
  /** The key pad A sends while a screen is open. */
  protected padAccept(): BridgeKey | null {
    return 'e';
  }

  /** Close whatever screen is open (E or Esc while busy). */
  protected closeScreen(): void {}
  /** E with a screen open: steps away, unless the screen has more to say. */
  protected nextOnScreen(): void {
    this.closeScreen();
  }
  /** Esc with nothing open. */
  protected leave(): void {
    this.scene.start('Menu');
  }

  /** You, standing where you are now (to come back to the same spot after a screen). */
  protected where(): Vec2 {
    return { x: this.body2.center.x, y: this.body2.center.y };
  }

  /** Redraw station labels (after something changed: the fence arrived, a debt was paid). */
  protected refreshStations(): void {
    for (const v of this.stationViews) {
      const n = this.note(v.s);
      v.label.setText(n ? `${v.s.label}\n${n}` : v.s.label);
    }
  }

  update(_t: number, deltaMs: number): void {
    if (!this.body2) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    // The camera catches up at the same pace whatever the frame rate (Phaser's lerp is per frame).
    const lerp = followLerp(CONFIG.camera.walkLerp, dt);
    this.cameras.main.setLerp(lerp, lerp);
    const k = this.keys;
    this.pad.poll();
    const input = this.busy
      ? { up: false, down: false, left: false, right: false }
      : { up: k.up.isDown || k.w.isDown, down: k.down.isDown || k.s.isDown, left: k.left.isDown || k.a.isDown, right: k.right.isDown || k.d.isDown, stick: this.pad.left() };
    const P = CONFIG.player;
    const v = stepVelocity(this.body2.velocity, input, { maxSpeed: CONFIG.place.speed, acceleration: P.acceleration, deceleration: P.deceleration }, dt);
    this.body2.setVelocity(v.x, v.y);
    if (Math.hypot(v.x, v.y) > 20) this.facing = Math.atan2(v.y, v.x);
    this.you.setPosition(this.body2.center.x, this.body2.center.y).setRotation(this.facing);
    this.youFigure?.update(dt, this.you, STILL); // at home: nothing in your hands
    for (const o of this.others) o.fig.update(dt, o.at, STILL);

    const near = this.busy ? null : stationInReach(this.place, this.where(), CONFIG.place.reach, (s) => this.usable(s));
    if (near !== this.near) {
      this.near = near;
      for (const sv of this.stationViews) {
        const on = sv.s === near;
        const ok = this.usable(sv.s);
        this.outline(sv.frame, on, !!sv.prop || !!sv.model);
        sv.frame.setAlpha(ok ? 1 : 0.45);
        sv.prop?.setAlpha(ok ? 1 : 0.45);
        sv.model?.dim(ok ? 1 : 0.5);
        sv.label.setColor(on ? '#ffd34d' : ok ? '#d8dde6' : '#7c8491');
      }
    }
    this.prompt.setText(this.busy ? '' : near ? `E  ${near.label}` : this.hint());
    this.prompt.setColor(near ? '#ffd34d' : '#7c8491');
  }

  /** A station's outline: gold when you are in reach; else a dark edge on a placeholder block, none on a prop. */
  private outline(frame: Phaser.GameObjects.Rectangle, on: boolean, prop: boolean): void {
    if (on) frame.setStrokeStyle(prop ? 2 : 3, 0xffd34d, 1);
    else if (prop) frame.setStrokeStyle();
    else frame.setStrokeStyle(2, 0x000000, 0.6);
  }

  /** The line at the bottom when you are not next to anything. */
  protected hint(): string {
    return 'WASD to walk  ·  E to use';
  }

  // ---------------------------------------------------------------- drawing

  /** Floor tiles; walls and furniture as tiles too, or in the 3D view when `world` is given. */
  private drawTiles(look: PlaceLook, world: World3D | null): void {
    const map = this.place;
    const ts = CONFIG.tileSize;
    const id = this.scene.key;
    if (!artReady(this)) {
      const g = this.add.graphics().setDepth(0);
      for (let y = 0; y < map.rows; y++) {
        for (let x = 0; x < map.cols; x++) {
          const k = map.kind(x, y);
          const c = k === 'wall' || k === 'scenery' || k === 'furniture' ? CONFIG.colors.wall : k === 'ground' ? (look.fallbackGround ?? look.fallbackFloor) : look.fallbackFloor;
          g.fillStyle(c, 1).fillRect(x * ts, y * ts, ts, ts);
        }
      }
      return;
    }
    const { map: tm, tileset } = worldTilemap(this, map.cols, map.rows);
    const gid = tileGid;
    const floor = worldLayer(tm, 'floor', tileset).setDepth(0);
    const top = worldLayer(tm, 'top', tileset).setDepth(2);
    const pick = (list: TileRef[], x: number, y: number) => list[Math.floor(hash(id, x, y) * list.length) % list.length];
    const isWall = (x: number, y: number) => x >= 0 && y >= 0 && x < map.cols && y < map.rows && map.kind(x, y) === 'wall';
    const isOpen = (x: number, y: number) => x >= 0 && y >= 0 && x < map.cols && y < map.rows && map.kind(x, y) === 'floor';
    const shadows = world ? null : this.add.graphics().setDepth(1); // the 3D view casts its own
    shadows?.fillStyle(0x000000, 0.35);
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const k = map.kind(x, y);
        // Outdoor places are sand everywhere (walls and props sit on it); indoor ones are floor.
        const under = look.ground && !(k === 'floor' && look.floor) ? look.ground : (look.floor ?? look.ground!);
        const t = floor.putTileAt(gid(pick(under, x, y)), x, y);
        if (under === look.ground && look.groundTint !== undefined) t.tint = look.groundTint;
        const ref = k === 'wall' ? (look.wall.length ? pick(look.wall, x, y) : null) : k === 'furniture' ? (look.furniture ? pick(look.furniture, x, y) : null) : k === 'scenery' && look.scenery ? pick(look.scenery, x, y) : null;
        const sides = wallSides(isWall, x, y);
        if (world) {
          if (ref) world.tile(ref, x, y, pieceTurn(ref, x, y, hash(id, 50021, x, y), isOpen));
          else if (k === 'wall') world.wall(x, y, sides, wallCorners(isWall, x, y));
        } else if (ref) top.putTileAt(gid(ref), x, y);
        else if (k === 'wall') top.putTileAt(gid(wallTile(!!(sides & 1), !!(sides & 2), !!(sides & 4), !!(sides & 8))), x, y);
        if (k === 'wall' || k === 'furniture' || k === 'scenery' || k === 'station') shadows?.fillRect(x * ts + 5, y * ts + 7, ts, ts);
      }
    }
  }
}

/** A person seen from above, facing +x, from the body zones (the same shapes as in a mission). */
export function drawPerson(g: Phaser.GameObjects.Graphics, palette: { chest: number; stomach: number; arm: number; leg: number; head: number }): void {
  g.clear();
  footShadow(g);
  for (const z of [...ZONES].sort((a, b) => a.layer - b.layer)) {
    g.fillStyle(palette[z.kind as keyof typeof palette] ?? 0x888888, 1);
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
}
