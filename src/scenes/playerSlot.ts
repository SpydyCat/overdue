// Everything that belongs to one player in a mission: their body, their guns and gadget, how they
// are moving and aiming, their physics body and sprite, and the controls they use. The mission
// scene holds a list of these (one in single player, two in local co-op).
import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { standingState, type DownState } from '../logic/coop';
import type { Character } from '../logic/character';
import type { ActionId } from '../logic/bindings';
import type { Kit } from '../logic/kit';
import type { MeleeData } from '../data/melee';
import type { Vec2 } from '../logic/movement';
import type { WeaponSlot } from '../logic/weapons';
import { PadReader } from '../ui/controls';
import type { EnemyView, Palette, PlayerGun } from './GameScene';
import type { PersonSprite } from './personSprite';

export class PlayerSlot {
  /** Their body: position, facing, wounds, armor. Made in createPlayer. */
  char!: Character;
  /** Run mode: their weapons, ammo and armor. */
  kit: Kit | null = null;
  guns: Partial<Record<WeaponSlot, PlayerGun>> = {};
  hand: WeaponSlot = 'secondary';
  sneaking = false;
  sprinting = false;
  aimT = 0; // 0..1, how settled the aim is while aiming down sights
  stillFor = 0; // s standing still (bipods)
  stepTimer = 0;
  meleeCooldown = 0;
  /** The melee slot: the weapon carried this mission, and whether it is in their hands instead of a gun. */
  melee: MeleeData | null = null;
  meleeOut = false;
  armorPen = { speedMul: 1, noiseMul: 1, swayMul: 1 };
  beamPoly: Vec2[] | null = null; // flashlight beam this frame
  visionPoly: Vec2[] | null = null; // what they can see this frame
  shotBuffer = 0; // s left in which a trigger press still fires once the gun can
  decoys = 0;
  dressingUsed = false;
  /** The gadget slot: what is in it, uses left this mission, and consumables used. */
  gadget: string | null = null;
  gadgetLeft = 0;
  gadgetUsed = 0;
  taserCooldown = 0;
  medHold = 0; // s the gadget button has been held with a medkit
  blindFor = 0; // s left dazzled by a flashbang
  hasRevive = false; // run mode: a single-use revive in the pocket
  usedRevive = false;
  holdTime = 0; // s the use button has been held on the current interaction (planting, untying)
  /** Co-op: downed (bleeding out, a teammate can revive) or out for the rest of the mission. */
  down: DownState = standingState();
  /** The body (or tied-up guard) they are dragging, if any. */
  dragging: EnemyView | null = null;

  // Look: body colours, and the colour of their crosshair, map dot and HUD label.
  palette: Palette;
  mark: number;
  labelColor: string;

  // Physics and drawing (made in createPlayer / create).
  proxy!: Phaser.GameObjects.Arc;
  body!: Phaser.Physics.Arcade.Body;
  view!: Phaser.GameObjects.Container;
  gfx!: Phaser.GameObjects.Graphics;
  /** Their body from the people sheet (null if it did not load: then gfx draws coloured shapes). */
  sprite: PersonSprite | null = null;
  walked = 0; // px walked, for the walk cycle
  crosshair!: Phaser.GameObjects.Graphics;
  hud!: Phaser.GameObjects.Text; // their status panel
  bodyGfx!: Phaser.GameObjects.Graphics; // their body diagram

  // Controls.
  /** Reads the keyboard and mouse (through the scene's KbMouse). */
  keyboard: boolean;
  pad: PadReader;
  padAim = false; // true once the pad has been used to aim; moving the mouse hands it back
  padAimAngle = 0;
  aimPoint: Vec2 = { x: 0, y: 0 }; // where they aim this frame, in world space
  /** Online co-op, on the host: a player on another device, driven by the inputs they send. */
  remote: RemoteInput | null = null;
  /** Online co-op: the name they joined with. */
  name = '';

  /**
   * @param index 0 for the first player.
   * @param keyboard whether this player uses the keyboard and mouse.
   * @param padIndex the pad they use, null for the first one connected, or -1 for none.
   */
  constructor(
    readonly index: number,
    keyboard = true,
    padIndex: number | null = null,
  ) {
    this.keyboard = keyboard;
    this.pad = new PadReader(padIndex);
    const c = CONFIG.coop;
    this.palette = [CONFIG.colors.player, c.palette2, c.palette3, c.palette4][index] ?? c.palette2;
    this.mark = CONFIG.coop.marks[index] ?? 0xffffff;
    this.labelColor = CONFIG.coop.hudColors[index] ?? '#ffffff';
  }
}

/**
 * What a remote player is doing, from their last input message: actions held, actions pressed
 * since the host last read them, the left stick and where they aim in the world.
 */
export class RemoteInput {
  held = new Set<ActionId>();
  pressed = new Set<ActionId>();
  stick: Vec2 = { x: 0, y: 0 };
  aim: Vec2 = { x: 0, y: 0 };
  lastSeq = -1;

  /** Let go of everything (they dropped out). */
  clear(): void {
    this.held.clear();
    this.pressed.clear();
    this.stick = { x: 0, y: 0 };
  }
}

/** Who plays a co-op mission, in order: player 1 first. */
export interface CoopPlayer {
  keyboard: boolean; // keyboard and mouse
  pad: number | null; // pad index, when not on the keyboard
}
