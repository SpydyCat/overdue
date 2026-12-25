import Phaser from 'phaser';
import { buildingFor, isStoryCode, storyBuilding } from '../buildingFor';
import { LEVELS, LEVEL_BY_PLAN } from '../data/levels';
import { roomAt, type LevelSpec, type Moments, type StoryMap } from '../logic/plan';
import { fillName, finaleDecider, jobBrief } from '../logic/campaign';
import type { Building } from '../logic/building';
import { hideFront, turnTo } from '../logic/placing';
import { armorZone, CONFIG } from '../config';
import { GADGET } from '../data/gadgets';
import { ENEMY_TYPES, type EnemyTypeData } from '../data/enemies';
import { ENEMY_TIERS } from '../data/enemyTiers';
import { isTier, tierArmor, tierMorale, tierType, tierWeapons } from '../logic/enemyTier';
import { findCover } from '../logic/cover';
import { DIFFICULTIES, MISSION_PARAMS, missionType } from '../data/missionTags';
import { AMMO_VARIANTS } from '../data/calibers';
import { ENEMY_KITS, ENEMY_WEAPONS, isSidearmPreset } from '../data/enemyLoadouts';
import { COSMETIC } from '../data/weaponParts';
import { armorHit, armorPenalties, armorSet, type ArmorSet } from '../logic/armor';
import { ARMOR_BY_ID } from '../data/armor';
import { firingMode, newGun, raise, reloadLook, startReload, type ReloadLook, totalRounds, updateGun, type GunState } from '../logic/firearm';
import { applyUsage, carriedSlots, cosmeticIn, gadgetUses, kitStats, loadoutRounds, newKit, wornArmor, type Kit, type KitUsage } from '../logic/kit';
import { SLOT_LABEL, WEAPON_SLOTS, computeStats, recipeBuild, starterBuild, weightSpeedMul, type Build, type WeaponSlot, type WeaponStats } from '../logic/weapons';
import { deriveSeed, formatSeed, parseSeedString, randomSeedInfo, type SeedInfo } from '../logic/seed';
import { openSeedPrompt } from '../ui/seedPrompt';
import { cfgFor, continueRun, loadRun, payMul } from '../ui/runStore';
import { FINALE, JOB_BY_ID, SPEAKERS } from '../data/campaign';
import { abandonMission, finishMission, kitOf, modifierBonus, splitPay, woundsOf, type RunState } from '../logic/run';
import {
  guardCanSee,
  guardGun,
  isBroken,
  lineOfFireClear,
  hearNoise,
  makeAlert,
  makeGuard,
  onAttacked,
  propagateAlerts,
  shareContacts,
  coordinateSquads,
  updateGuard,
  type GuardTarget,
  type AiWorld,
  type Guard,
  type GuardState,
  type Noise,
} from '../logic/ai';
import { resolveLineHit, type HitResolution, type ZoneDef } from '../logic/body';
import { makeCharacter, type Character } from '../logic/character';
import { PlayerSlot, RemoteInput, type CoopPlayer } from './playerSlot';
import type { NetSession } from '../net/session';
import { fromStart } from '../net/online';
import {
  gameKind,
  lerpAngle,
  lerpPos,
  dropTag,
  packActions,
  readDropTag,
  packLook,
  r1,
  r2,
  readInput,
  SnapBuffer,
  unpackActions,
  type FxEvent,
  type InputMsg,
  type ResultMsg,
  type SnapChar,
  type SnapMsg,
  type SnapPlayer,
  type StartMsg,
} from '../net/game';
import { anyoneStanding, bleed, coopPayMul, framePoint, frameZoom, isStanding, leashVelocity, pickTarget, revive, takeLethalHit, zoomedLeash } from '../logic/coop';
import type { RivalsMatch } from '../logic/pvp';
import { inRect, newEscort, seesRect, startRun, updateEscort, updateRun, type Escort } from '../logic/escort';
import { hazardBonus, hazardOf } from '../logic/hazard';
import { hitsLock, lockDamage } from '../logic/lock';
import { meleeStrike, pickMeleeTarget, strikeLine } from '../logic/melee';
import { MELEE_BY_ID, STARTING_MELEE, type MeleeData } from '../data/melee';
import {
  brief,
  completeStep,
  contractFee,
  currentStep,
  extract,
  failMission,
  hint,
  raiseAlarm,
  readyToExtract,
  startMission,
  type Mission,
} from '../logic/mission';
import { spawnBullet, stepBullet, type Bullet, type BulletEvent, type CombatConfig, type RoundInfo } from '../logic/combat';
import { hasLineOfSight, pointInPolygon, segmentCircle, segmentWallsT, toWorld } from '../logic/geometry';
import { stepVelocity, type MoveInput, type Vec2 } from '../logic/movement';
import { followLerp } from '../logic/smoothing';
import { stickAimPoint } from '../logic/input';
import { KbMouse, PAD, PadReader, type PadButton, type PadKeyMap } from '../ui/controls';
import type { ActionId, Bindings } from '../logic/bindings';
import { kbName, loadBindings, padName } from '../ui/bindingsStore';
import { findPath } from '../logic/pathfinding';
import { parseRoom, type Door, type Rect, type Room } from '../logic/room';
import { dragPosition, nearestHideSpot, newEvidence, scanEvidence, type EvidenceState } from '../logic/evidence';
import { parseSeed, Rng } from '../logic/rng';
import { canSee, nearbyBlockers, visionPolygon, type VisionConfig } from '../logic/vision';
import { bite } from '../logic/dog';
import { breakCamera, CAM_STATES, cameraWorks, inCameraCone, loopCamera, makeCamera, updateCamera, type SecurityCamera } from '../logic/cameras';
import { isRole, roleArmor, roleType, shieldCovers } from '../logic/specialists';
import { ROLES } from '../data/specialists';
import { aimSway, applyHit, canSprint, chestKills, stumble, useMedkit, woundedMoveParams, woundSpreadMul } from '../logic/wounds';
import { MUSIC_CUES, cueTrack, type MusicId } from '../data/music';
import { musicNow, playMusic } from '../ui/music';
import { atDistance, setLoop, sfx, stopAllLoops, toggleMute } from '../ui/sfx';
import { shotSound } from '../data/sounds';
import { ART_KEYS, ART_RES, thingFrame } from '../art3d';
import type { ThingName } from '../art3d/things';
import { GUN_SPRITES } from '../art3d/world';
import { CIVILIAN_LOOKS, LOOK_ROW, LOOKS } from '../data/looks';
import { DogFigure, HumanFigure, type Act, type AnyFigure, type FigurePose, type Hold } from '../render3d/figure';
import { Stage3D, stageAvailable } from '../render3d/stage';
import { World3D } from '../render3d/world';
import { Door3D, follow3D } from '../render3d/things';
import { heldGun, lyingGun } from '../render3d/heldGun';
import { applyGrade, artReady, fillFan, levelColor, LightMap, prepareArt, type GradeSettings, type LiveLights, type StaticLight } from '../ui/look';
import { coverScene, hideFromCameras, hudCamera, RES } from '../ui/resolution';
import { drop, footShadow, muzzleStar, pool, scorch } from '../ui/marks';
import { buildWorldArt, hash, originOf, staticLights } from '../ui/worldArt';
import { RANGE_LAYOUT, RANGE_TARGETS, TARGET_FACINGS, type RangeTargetData } from '../data/range';
import { ARMOR_ZONES } from '../data/armor';
import { accuracy, newTally, rangeBuilding, tallyHit, targetTiles, type RangeTally } from '../logic/range';
import { loadRangeKit, saveRangeKit } from '../ui/profileStore';
import { openWorkbench } from '../ui/workbench';
import { preloadUi, uiBox } from '../ui/uiKit';
import { MissionTextView } from '../ui/missionText';

/** Objects at or above this depth are HUD: drawn by a second camera, without the screen filters. */
const HUD_DEPTH = 986;
import { chooseEscape } from '../logic/escape';
import { frighten, makeCivilian, updateCivilian, type Civilian, type CivilianWorld } from '../logic/civilian';
import { applyShift, noConduct, scaleShift, secondThoughts, shakeMorale, startingMorale, type Conduct } from '../logic/morale';

export type Palette = { chest: number; stomach: number; arm: number; leg: number; head: number };

const ZONES = CONFIG.body.zones as unknown as ZoneDef[];
const DOG_ZONES = CONFIG.body.dogZones as unknown as ZoneDef[];
const DOG_BODY = { defs: DOG_ZONES };
const ZONE_LABEL: Record<string, string> = { head: 'HEAD', chest: 'CHEST', stomach: 'GUT', arm: 'ARM', leg: 'LEG' };

/** The firing range is not a contract: this seed only names it (and seeds its combat randomness). */
const RANGE_SEED: SeedInfo = { base: 'RANGE', difficulty: 'ESY', mission: 'SSNT', params: [] };

export type SceneMode = 'single' | 'run' | 'range';

/**
 * Online co-op: the session, who is in the mission (in seat order, the host first) and which seat
 * is this browser's. Seat 0, the host, runs the mission; the others draw it from snapshots.
 */
export interface OnlineGame {
  session: NetSession;
  slots: { id: string; name: string }[];
  localIndex: number;
}

/**
 * One player's part of a split screen: a camera of its own, what it shows of the fog and the
 * walls (what that player's side sees), its HUD corner, and the white-out when they are dazzled.
 */
export interface SplitView {
  slot: PlayerSlot;
  cam: Phaser.Cameras.Scene2D.Camera;
  /** Where on the screen, view px. */
  rect: { x: number; y: number; w: number; h: number };
  /** What the camera follows: the player, pushed along their aim. */
  target: Phaser.GameObjects.Zone | null;
  /** This view's cut-outs: drawn into the fog and wall masks while its camera draws. */
  fog: Phaser.GameObjects.Graphics;
  walls: Phaser.GameObjects.Graphics;
  blind: Phaser.GameObjects.Rectangle | null;
}

/** A thrown grenade, in the air or on the floor, until it goes off. */
interface Grenade {
  id: number;
  from: Vec2;
  kind: 'frag' | 'flash' | 'breach';
  pos: Vec2; // where it lands
  fuse: number; // s left
  view: Phaser.GameObjects.Arc | Phaser.GameObjects.Image;
  thrower: Character;
  door?: DoorView; // a door charge: the door it is set on
  side?: number; // and which side of it (+1 or -1 along the door's normal) it was set from
}
const STATE_COLOR: Record<GuardState, number> = {
  idle: 0x6fdc6f,
  patrol: 0x6fdc6f,
  suspicious: 0xffd34d,
  search: 0xffa23d,
  alert: 0xff4040,
  flee: 0xff9f43,
  surrender: 0xffffff,
  rearm: 0xff6b6b,
  tied: 0x888888,
};
/** Over the head of a guard who is out of the fight: what he is doing, and in what colour. */
const OUT_MARK: Partial<Record<GuardState, [string, string]>> = {
  flee: ['RUNNING', '#ff9f43'],
  surrender: ['HANDS UP', '#ffffff'],
  rearm: ['FOR HIS GUN', '#ff6b6b'],
  tied: ['TIED', '#ffffff'],
};

/** What a guard is given to fight with: `build` is the gun he holds (null: teeth, or nothing). */
interface GuardWeapon {
  name: string;
  build: Build | null;
  stats: WeaponStats;
}

/** A guard (or the assassination target) plus its Phaser objects. */
export interface EnemyView {
  guard: Guard;
  view: Phaser.GameObjects.Container;
  gfx: Phaser.GameObjects.Graphics;
  body: Phaser.Physics.Arcade.Body;
  proxy: Phaser.GameObjects.Arc;
  marker: Phaser.GameObjects.Text;
  palette: Palette;
  isTarget: boolean;
  weaponName: string;
  build: Build | null; // his gun, as it is drawn
  stats: WeaponStats;
  baseSight: number; // sight range before a blackout cuts it
  barkIn?: number; // a guard dog: s until it barks again while hunting you
}

/** One of your two guns in a mission. */
export interface PlayerGun {
  kind: WeaponSlot; // which of the two it is
  build: Build;
  stats: WeaponStats;
  gun: GunState;
  startRounds: number;
  supShots: number; // shots fired through the suppressor this mission
}

/** A civilian and their Phaser objects. */
interface CivilianView {
  civ: Civilian;
  body: Phaser.Physics.Arcade.Body;
  view: Phaser.GameObjects.Container;
  gfx: Phaser.GameObjects.Graphics;
  marker: Phaser.GameObjects.Text;
}

/** Rescue missions: the hostage, tied up until freed, then following you. */
interface HostageView {
  char: Character;
  body: Phaser.Physics.Arcade.Body;
  view: Phaser.GameObjects.Container;
  gfx: Phaser.GameObjects.Graphics;
  ropes: Phaser.GameObjects.Arc;
  escort: Escort;
  freed: boolean;
}

/** Destroy missions: the equipment, then a planted charge counting down. */
interface EquipmentView {
  pos: Vec2;
  view: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;
  fuse: number | null; // s left once planted
  fuseText: Phaser.GameObjects.Text;
}

interface DroppedWeapon {
  id: number;
  angle: number;
  tag: string; // which gun it is, for the online guests (net/game.ts dropTag)
  pos: Vec2;
  own: PlayerGun | null; // yours can be picked up again; enemy guns just lie there (till he comes back for it)
  owner?: Character; // whose it was
  view: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;
}

/** A bullet as a tracer: where it is, where it is going, how far it has come, and whose it is. */
interface BulletLine {
  pos: Vec2;
  vel: Vec2;
  traveled: number;
  mine: boolean; // a player's round
}

interface NoiseRing extends Noise {
  age: number; // ms
}

interface DoorView {
  door: Door;
  open: boolean;
  block: Phaser.GameObjects.Rectangle; // static physics body while closed
  gfx: Phaser.GameObjects.Graphics;
  img: Phaser.GameObjects.Image | null; // the door art; null without the art sheets
  fig?: Door3D; // the door in the 3D view (then there is no img)
  lock: 'none' | 'locked' | 'security';
  blown: boolean; // blown off its hinges by a door charge: open for good
  lockHp?: number; // what is left of a padlock that has been shot (CONFIG.doors.lock.hp when fresh)
  told?: boolean; // a security door has said once that bullets will not open it
  lockView?: Phaser.GameObjects.Image; // its padlock or keypad, while it has one
}

/** Doors draw with the walls: above the fog, so a closed door reads as a door and not fogged floor. */
const DOOR_DEPTH = 7.6;
/** On top of the furniture (its layer is at 4), under the people. */
const ON_DESK = 4.5;
/** A guard's gun as far as a reload shows it: one magazine, changed when it is spent. */
const GUARD_GUN = { mag: 0, spare: 0 };

/** A bayonet stab from the front: tier 2 armor and up stops it, otherwise a normal hit. */
function applyMeleeHit(c: Character, kind: ZoneDef['kind'], zoneId: string, rng: Rng): boolean {
  if (armorHit(c.armor[armorZone(kind)], CONFIG.ballistics.bayonetVelocity).velocity <= 0) return false;
  const out = applyHit(c.wounds, kind, zoneId, { severity: 2, bleed: 1, lessLethal: false }, CONFIG.wounds, rng);
  if (out.lethal) {
    c.alive = false;
    c.deathCause = 'Bayonet';
  }
  return out.lethal;
}

export class GameScene extends Phaser.Scene {
  protected seed!: SeedInfo;
  protected room!: Room;
  protected rng!: Rng;
  protected doors: DoorView[] = [];
  protected blockers: Rect[] = []; // walls plus closed doors: what stops sight and bullets
  protected mission!: Mission;
  /** Intel missions: the item lying in the objective room, until picked up. */
  protected intelView: Phaser.GameObjects.Container | null = null;
  protected hostage: HostageView | null = null;
  protected equipment: EquipmentView | null = null;
  protected holdGfx!: Phaser.GameObjects.Graphics;
  protected exitPad: Phaser.GameObjects.Rectangle | null = null;
  protected exitLabel: Phaser.GameObjects.Text | null = null;
  /** Hazard pay for this building (logic/hazard.ts), for a single map's fee. */
  protected hazardShare = 0;
  protected exitArmed = false;
  protected resultShown = false;
  protected promptOpen = false;
  /**
   * 'single': one map from a seed. 'run': a contract in a run, which reports back to the run.
   * 'range': the firing range, with targets to shoot and the workbench on Tab (every part free).
   */
  protected mode: SceneMode = 'single';
  protected tally: RangeTally = newTally();
  protected targetArmor = 0; // range: armor tier every target wears (0 = none)
  protected targetFacing = 0; // range: index into TARGET_FACINGS
  protected targetData = new Map<EnemyView, RangeTargetData & { home: Vec2; downFor: number }>();
  protected benchOpen = false;
  protected escArmedAt = -Infinity; // run mode: Esc twice within a moment to walk away
  protected combat!: CombatConfig;
  protected world!: AiWorld;
  protected elapsed = 0;

  protected lightGfx!: Phaser.GameObjects.Graphics;
  protected lightMap: LightMap | null = null;
  /** Shots and blasts in a blackout: they punch through the darkness for a moment. */
  protected darkFlashes: { pos: Vec2; radius: number; ms: number; left: number }[] = [];

  // ---------------------------------------------------------------- players

  /** Everyone playing this mission (one now; local co-op adds a second). */
  protected players: PlayerSlot[] = [];
  /**
   * The player the code is acting for. Per-player state (`this.player`, `this.guns`,
   * `this.hand`...) is read and written through it, so the same methods serve every player.
   */
  protected me!: PlayerSlot;

  /** The player at this browser: the first in solo and local co-op, your seat online. */
  protected local!: PlayerSlot;
  /** Online co-op, or null. */
  protected online: OnlineGame | null = null;
  protected get isGuest(): boolean {
    return !!this.online && this.online.localIndex > 0;
  }
  protected get isHost(): boolean {
    return !!this.online && this.online.localIndex === 0;
  }
  /** Host: effects since the last snapshot. */
  protected netFx: FxEvent[] = [];
  protected snapClock = 0; // ms since the last snapshot (host) or input message (guest)
  protected inputSeq = 0;
  protected pendingPressed = 0; // guest: actions pressed since the last input message
  protected snaps = new SnapBuffer<SnapMsg>(CONFIG.net.interpDelayMs);
  protected netLooks = new Map<Character, string>(); // guest: how each body was last drawn
  protected netGuns = new Map<PlayerSlot, Partial<Record<WeaponSlot, PlayerGun>>>(); // guest: guns as made
  protected netDrops = new Map<number, DroppedWeapon>(); // guest
  protected netGrenades = new Map<number, Grenade['view']>(); // guest
  protected netHold = new Map<PlayerSlot, number>(); // guest: each player's hold-to-use time
  protected dropSeq = 0;
  protected grenadeSeq = 0;
  /** Sounds: played here and, when hosting, recorded for the guests. */
  protected snd: typeof sfx = new Proxy(sfx, {
    get: (t, k: string) => {
      const f = (t as unknown as Record<string, unknown>)[k];
      if (typeof f !== 'function') return f;
      return (...a: unknown[]) => {
        this.rec(['sfx', k, a]);
        return (f as (...x: unknown[]) => unknown).apply(t, a);
      };
    },
  });

  /** Local co-op: who is playing, kept so a restart or a new seed keeps the same players. */
  protected coopSetup: CoopPlayer[] | null = null;
  /** Which player each guard is after (co-op). */
  protected guardTargets = new Map<Guard, string>();

  protected get coop(): boolean {
    return this.players.length > 1;
  }
  /** Everyone on one screen (local co-op): the camera frames them all and zooms out as they spread. */
  protected get sharedScreen(): boolean {
    return this.coop && !this.online && !this.wantsSplit();
  }
  /** Players here on one machine each get their own part of the screen (local Rivals, so nobody sees the others' side). */
  protected wantsSplit(): boolean {
    return false;
  }
  /** The screen is split: a camera, fog and HUD panel per player (views). */
  protected get split(): boolean {
    return this.views.length > 0;
  }
  /** The cameras that draw the world: the main one, or one per view on a split screen. */
  protected worldCams(): Phaser.Cameras.Scene2D.Camera[] {
    return this.split ? this.views.map((v) => v.cam) : [this.cameras.main];
  }
  /** The camera `slot` plays through (their view on a split screen). */
  protected camOf(slot: PlayerSlot): Phaser.Cameras.Scene2D.Camera {
    return this.views.find((v) => v.slot === slot)?.cam ?? this.cameras.main;
  }
  /** Who a split-screen view watches: its own player (Rivals: someone still in, once they are out). */
  protected viewFocus(view: SplitView): PlayerSlot {
    return view.slot;
  }
  /**
   * Screen-wide layers (darkness, light, rain, pulse outlines) are pinned to the world at the view's
   * top left each frame, so they stay right when the camera zooms. Their size: the view at the
   * furthest zoom out, plus a pad all round.
   */
  protected overlaySize(): { width: number; height: number } {
    const z = this.sharedScreen ? CONFIG.coop.zoomMin : 1;
    const pad = CONFIG.camera.overlayPad;
    return { width: Math.ceil(CONFIG.view.width / z) + 2 * pad, height: Math.ceil(CONFIG.view.height / z) + 2 * pad };
  }
  /** The world point at the top left of the screen-wide layers this frame. */
  protected overlayOrigin(): Vec2 {
    const v = this.cameras.main.worldView;
    return { x: v.x - CONFIG.camera.overlayPad, y: v.y - CONFIG.camera.overlayPad };
  }
  /** The player whose body this is, if it is a player. */
  protected slotOf(c: Character | null | undefined): PlayerSlot | undefined {
    return c ? this.players.find((p) => p.char === c) : undefined;
  }
  protected slotById(id: string): PlayerSlot | undefined {
    return this.players.find((p) => p.char.id === id);
  }
  protected isPlayer(c: Character | null | undefined): boolean {
    return !!this.slotOf(c);
  }
  /** Players still in the mission (standing or downed), and those on their feet. */
  protected inMission(): PlayerSlot[] {
    return this.players.filter((p) => !p.down.out && p.char.alive);
  }
  protected standing(): PlayerSlot[] {
    return this.players.filter((p) => isStanding(p.down) && p.char.alive);
  }
  /** Whose eyes lift the fog for a screen watching `focus`: everyone still in the mission (Rivals: the focus's side). */
  protected viewersFor(_focus: PlayerSlot): PlayerSlot[] {
    return this.inMission();
  }
  /** Is player `p` drawn for a screen watching `focus`, given what that screen's side sees? (Rivals hides the other sides.) */
  protected playerShown(_p: PlayerSlot, _focus: PlayerSlot, _see: (c: Character) => boolean): boolean {
    return true;
  }
  /** The player this screen's camera follows (Rivals: someone still in, once you are out). */
  protected cameraFocus(): PlayerSlot {
    return this.local;
  }
  /** Can `me` get this downed player up? (Rivals: only your own side.) */
  protected canRevive(_slot: PlayerSlot): boolean {
    return true;
  }
  /**
   * Where a player's HUD panel sits (its bottom corner, view px): on a shared screen P1 bottom left,
   * P2 bottom right; on a split screen the bottom left of their own view.
   */
  protected hudAnchor(slot: PlayerSlot): { x: number; y: number; right: boolean } {
    const view = this.views.find((v) => v.slot === slot);
    if (view) return { x: view.rect.x + 8, y: view.rect.y + view.rect.h - 8, right: false };
    const right = !this.online && slot.index % 2 === 1;
    return { x: right ? CONFIG.view.width - 8 : 8, y: CONFIG.view.height - 8, right };
  }
  /** Do `fn` as `slot` (sets `me`, then puts it back). */
  protected as<T>(slot: PlayerSlot, fn: () => T): T {
    const prev = this.me;
    this.me = slot;
    try {
      return fn();
    } finally {
      this.me = prev;
    }
  }

  /** The nearest of `among` (default: players still in the mission) to a point. */
  protected nearestPlayer(at: Vec2, among: PlayerSlot[] = this.inMission()): Character | null {
    let best: Character | null = null;
    let bd = Infinity;
    for (const p of among) {
      const d = Math.hypot(p.char.pos.x - at.x, p.char.pos.y - at.y);
      if (d < bd) (bd = d), (best = p.char);
    }
    return best;
  }

  /** Run `fn` once per player with `me` set to them, then point `me` back at this browser's player. */
  protected forEachPlayer(fn: (slot: PlayerSlot) => void): void {
    for (const slot of this.players) {
      this.me = slot;
      fn(slot);
    }
    this.me = this.local;
  }
  protected get player(): Character {
    return this.me.char;
  }
  protected set player(v: Character) {
    this.me.char = v;
  }
  protected get kit(): Kit | null {
    return this.me.kit;
  }
  protected set kit(v: Kit | null) {
    this.me.kit = v;
  }
  protected get guns(): Partial<Record<WeaponSlot, PlayerGun>> {
    return this.me.guns;
  }
  protected set guns(v: Partial<Record<WeaponSlot, PlayerGun>>) {
    this.me.guns = v;
  }
  protected get hand(): WeaponSlot {
    return this.me.hand;
  }
  protected set hand(v: WeaponSlot) {
    this.me.hand = v;
  }
  protected get sneaking(): boolean {
    return this.me.sneaking;
  }
  protected set sneaking(v: boolean) {
    this.me.sneaking = v;
  }
  protected get sprinting(): boolean {
    return this.me.sprinting;
  }
  protected set sprinting(v: boolean) {
    this.me.sprinting = v;
  }
  protected get aimT(): number {
    return this.me.aimT;
  }
  protected set aimT(v: number) {
    this.me.aimT = v;
  }
  protected get stillFor(): number {
    return this.me.stillFor;
  }
  protected set stillFor(v: number) {
    this.me.stillFor = v;
  }
  protected get stepTimer(): number {
    return this.me.stepTimer;
  }
  protected set stepTimer(v: number) {
    this.me.stepTimer = v;
  }
  protected get meleeCooldown(): number {
    return this.me.meleeCooldown;
  }
  protected set meleeCooldown(v: number) {
    this.me.meleeCooldown = v;
  }
  protected get armorPen(): PlayerSlot['armorPen'] {
    return this.me.armorPen;
  }
  protected set armorPen(v: PlayerSlot['armorPen']) {
    this.me.armorPen = v;
  }
  protected get beamPoly(): Vec2[] | null {
    return this.me.beamPoly;
  }
  protected set beamPoly(v: Vec2[] | null) {
    this.me.beamPoly = v;
  }
  protected get visionPoly(): Vec2[] | null {
    return this.me.visionPoly;
  }
  protected set visionPoly(v: Vec2[] | null) {
    this.me.visionPoly = v;
  }
  protected get playerProxy(): Phaser.GameObjects.Arc {
    return this.me.proxy;
  }
  protected set playerProxy(v: Phaser.GameObjects.Arc) {
    this.me.proxy = v;
  }
  protected get playerBody(): Phaser.Physics.Arcade.Body {
    return this.me.body;
  }
  protected set playerBody(v: Phaser.Physics.Arcade.Body) {
    this.me.body = v;
  }
  protected get playerView(): Phaser.GameObjects.Container {
    return this.me.view;
  }
  protected set playerView(v: Phaser.GameObjects.Container) {
    this.me.view = v;
  }
  protected get playerGfx(): Phaser.GameObjects.Graphics {
    return this.me.gfx;
  }
  protected set playerGfx(v: Phaser.GameObjects.Graphics) {
    this.me.gfx = v;
  }
  protected get shotBuffer(): number {
    return this.me.shotBuffer;
  }
  protected set shotBuffer(v: number) {
    this.me.shotBuffer = v;
  }
  protected get decoys(): number {
    return this.me.decoys;
  }
  protected set decoys(v: number) {
    this.me.decoys = v;
  }
  protected get dressingUsed(): boolean {
    return this.me.dressingUsed;
  }
  protected set dressingUsed(v: boolean) {
    this.me.dressingUsed = v;
  }
  protected get gadget(): string | null {
    return this.me.gadget;
  }
  protected set gadget(v: string | null) {
    this.me.gadget = v;
  }
  protected get gadgetLeft(): number {
    return this.me.gadgetLeft;
  }
  protected set gadgetLeft(v: number) {
    this.me.gadgetLeft = v;
  }
  protected get gadgetUsed(): number {
    return this.me.gadgetUsed;
  }
  protected set gadgetUsed(v: number) {
    this.me.gadgetUsed = v;
  }
  protected get taserCooldown(): number {
    return this.me.taserCooldown;
  }
  protected set taserCooldown(v: number) {
    this.me.taserCooldown = v;
  }
  protected get medHold(): number {
    return this.me.medHold;
  }
  protected set medHold(v: number) {
    this.me.medHold = v;
  }
  protected get blindFor(): number {
    return this.me.blindFor;
  }
  protected set blindFor(v: number) {
    this.me.blindFor = v;
  }
  protected get hasRevive(): boolean {
    return this.me.hasRevive;
  }
  protected set hasRevive(v: boolean) {
    this.me.hasRevive = v;
  }
  protected get usedRevive(): boolean {
    return this.me.usedRevive;
  }
  protected set usedRevive(v: boolean) {
    this.me.usedRevive = v;
  }
  protected get holdTime(): number {
    return this.me.holdTime;
  }
  protected set holdTime(v: number) {
    this.me.holdTime = v;
  }
  protected get pad(): PadReader {
    return this.me.pad;
  }
  protected set pad(v: PadReader) {
    this.me.pad = v;
  }
  protected get padAim(): boolean {
    return this.me.padAim;
  }
  protected set padAim(v: boolean) {
    this.me.padAim = v;
  }
  protected get padAimAngle(): number {
    return this.me.padAimAngle;
  }
  protected set padAimAngle(v: number) {
    this.me.padAimAngle = v;
  }
  protected get aimPoint(): Vec2 {
    return this.me.aimPoint;
  }
  protected set aimPoint(v: Vec2) {
    this.me.aimPoint = v;
  }
  /** `me`'s status panel and body diagram. */
  protected get hud(): Phaser.GameObjects.Text {
    return this.me.hud;
  }
  protected set hud(v: Phaser.GameObjects.Text) {
    this.me.hud = v;
  }
  protected get bodyGfx(): Phaser.GameObjects.Graphics {
    return this.me.bodyGfx;
  }
  protected set bodyGfx(v: Phaser.GameObjects.Graphics) {
    this.me.bodyGfx = v;
  }
  protected get crosshair(): Phaser.GameObjects.Graphics {
    return this.me.crosshair;
  }
  protected set crosshair(v: Phaser.GameObjects.Graphics) {
    this.me.crosshair = v;
  }

  protected enemies: EnemyView[] = [];
  protected civilians: CivilianView[] = [];
  protected recon: string[] = []; // recon bought for this contract
  protected upgrades: string[] = []; // upgrades owned this run
  protected worldScale = 1; // < 1 during a slow-motion burst (you are not slowed)
  protected slowFor = 0;
  protected slowCooldown = 0;
  protected pulseFor = 0;
  protected pulseCooldown = 0;
  protected grenades: Grenade[] = [];
  protected blindRect!: Phaser.GameObjects.Rectangle;
  protected timeLeft: number | null = null; // TIME modifier
  protected loudShots = 0; // for heat
  protected aborted = false; // left at the exit before finishing
  protected alarmSounded = false;
  protected darkRT: Phaser.GameObjects.RenderTexture | null = null;
  /** Your vision: a dark layer over the map with the cone you can see cut out of it. */
  protected fogRect!: Phaser.GameObjects.Rectangle;
  protected fogMaskGfx!: Phaser.GameObjects.Graphics;
  /** Walls, cover and doors only draw where you can see them (your view pushed out a tile). */
  protected wallMaskGfx!: Phaser.GameObjects.Graphics;
  protected seen = new Set<Character>(); // people you can see this frame
  protected revealAll = false; // the result screen shows everyone
  protected lightBrush!: Phaser.GameObjects.Graphics;
  /** Blackout: guards' beams, clipped to what you could see if it were light (beam ∩ sight). */
  protected beamBrush!: Phaser.GameObjects.Graphics;
  protected sightBrush!: Phaser.GameObjects.Graphics;
  protected beamRT!: Phaser.GameObjects.RenderTexture;
  protected unseenRT!: Phaser.GameObjects.RenderTexture;
  /** How lit each tile is for guards seeing you (0..1), from the room lights; null: no light map. */
  protected lightGrid: Float32Array | null = null;
  /** Muzzle flashes and blasts: they light whoever is in them for a moment. */
  protected recentLights: { pos: Vec2; radius: number; until: number }[] = [];
  protected rainGfx: Phaser.GameObjects.Graphics | null = null;
  protected fxGfx!: Phaser.GameObjects.Graphics; // pulse outlines, thermal, decoys
  protected laserGfx!: Phaser.GameObjects.Graphics; // marksmen's lasers, over the fog
  protected camGfx!: Phaser.GameObjects.Graphics; // security cameras and their cones
  protected cams: SecurityCamera[] = [];
  protected consoleView: Phaser.GameObjects.Container | Phaser.GameObjects.Image | null = null;
  protected keycard = false; // the team has the keycard to the security door
  protected keycardCarrier: EnemyView | null = null;
  protected keycardBadge: Phaser.GameObjects.Rectangle | null = null;
  protected keycardDrop: { pos: Vec2; view: Phaser.GameObjects.Container } | null = null;
  protected mapOpen = false;
  protected mapGfx!: Phaser.GameObjects.Graphics;
  protected objectiveRoomRect: Rect | null = null;
  protected civWorld!: CivilianWorld;
  /** Fear (-100) to Mercy (+100): your reputation, which shapes how people react. */
  protected reputation = 0;
  protected conduct: Conduct = noConduct();
  protected knockedDown = new Set<Character>(); // enemies you have knocked down at some point
  protected mourned = new Set<Character>(); // deaths already witnessed
  protected tiedFrom = new Map<Character, 'surrender' | 'down'>();
  // ---- story levels (hand-built maps: logic/plan.ts, data/levels.ts)
  protected storyMap: StoryMap | null = null;
  protected level: LevelSpec | null = null;
  protected joshua = false; // the campaign calls him Joshua
  protected sleepers = new Set<Character>(); // asleep in their bunks since the start (not knocked out)
  protected passive = new Set<Guard>(); // let you be while you look like a customer
  protected provoked = false; // you gave the passive guards a reason
  protected truce = false; // Baal spared: nobody raises a gun on the way out
  protected fuseCut = false;
  protected momentsDone = new Set<string>();
  protected barked = new Set<Guard>();
  protected startReserve = new Map<GunState, number>(); // ammo at the start, what a gun locker fills back to
  protected baal: EnemyView | null = null;
  protected baalReached = false;
  protected storyEnd: 'killed' | 'spared' | null = null;
  protected storyLineText: Phaser.GameObjects.Text | null = null;
  protected words: MissionTextView | null = null;
  /** Where everyone stood when the mission started. */
  protected wordsFrom: Vec2[] = [];
  /** The notes were opened with the pad: they stay until it is pressed again. */
  protected notesStay = false;
  protected keysHelp = '';
  protected sceneObjs: Phaser.GameObjects.GameObject[] = [];
  protected sceneOpen = false;
  protected sceneKeys: ((ev: KeyboardEvent) => void) | null = null;
  /** Bodies guards have found or will never find (stashed), and who is waking whom. */
  protected evidence: EvidenceState = newEvidence();
  /** Where what you came for lies (on a piece of furniture), or a bug goes. */
  protected itemAt: Vec2 | null = null;
  /** Closets and dumpsters a body can be stashed in: the middle of each one's front. */
  protected hideSpots: Vec2[] = [];
  protected bodiesFound = 0; // bodies or tied-up guards a guard came across
  protected bullets: Bullet[] = [];
  protected impactNoise = new WeakMap<Bullet, number>(); // px radius where the bullet lands
  /** The live 3D view (null without WebGL2: then bodies are drawn as their zone shapes). */
  protected stage: Stage3D | null = null;
  /** Everyone drawn in 3D: their model, and the container it follows (their invisible 2D body). */
  protected figures = new Map<Character, { fig: AnyFigure; view: Phaser.GameObjects.Container }>();
  protected drops: DroppedWeapon[] = [];
  protected noises: NoiseRing[] = [];
  protected camTarget!: Phaser.GameObjects.Zone;
  /** A split screen (local Rivals): a view per player, in player order. Empty on one screen. */
  protected views: SplitView[] = [];
  /** Walls, furniture and doors drawn only where you can see; on a split screen its shape is each view's in turn. */
  protected wallMask!: Phaser.Display.Masks.GeometryMask;
  protected fogMask!: Phaser.Display.Masks.GeometryMask;

  protected bulletGfx!: Phaser.GameObjects.Graphics;
  protected stainGfx!: Phaser.GameObjects.Graphics;
  protected indicatorGfx!: Phaser.GameObjects.Graphics;
  /** Co-op: the shared mission line (guards, alarm, objective) and the seed. */
  protected teamHud: Phaser.GameObjects.Text | null = null;
  protected seedLine = '';
  protected banner!: Phaser.GameObjects.Text;

  protected debugText!: Phaser.GameObjects.Text;
  protected debugGfx!: Phaser.GameObjects.Graphics;
  protected debugVisible: boolean = CONFIG.debug.startVisible;
  protected lastHit: { target: string; res: HitResolution } | null = null;

  constructor(key = 'Game') {
    super(key);
  }

  init(data: { seed?: SeedInfo; mode?: SceneMode; recon?: string[]; coop?: CoopPlayer[]; online?: OnlineGame; rivals?: RivalsMatch }): void {
    // Fresh slots each mission: the scene object itself is reused on restart. Co-op is for
    // single maps and co-op runs; the keyboard player in co-op reads no pad (the pads belong to others).
    const coopMode = (data.mode ?? 'single') === 'single' || (data.mode === 'run' && !!loadRun()?.coop);
    this.online = data.online ?? null;
    this.coopSetup = !this.online && data.coop && data.coop.length > 1 && coopMode ? data.coop : null;
    if (this.online) {
      // Online: your seat reads your keyboard, mouse and pad; the others are people elsewhere.
      const on = this.online;
      this.players = on.slots.map((s, i) => {
        const slot = i === on.localIndex ? new PlayerSlot(i) : new PlayerSlot(i, false, -1);
        if (i !== on.localIndex && on.localIndex === 0) slot.remote = new RemoteInput();
        slot.name = s.name;
        return slot;
      });
      data.mode = 'single';
    } else {
      this.players = this.coopSetup ? this.coopSetup.map((c, i) => new PlayerSlot(i, c.keyboard, c.keyboard ? -1 : c.pad)) : [new PlayerSlot(0)];
    }
    this.local = this.players[this.online?.localIndex ?? 0];
    this.me = this.local;
    this.netFx = [];
    this.snapClock = 0;
    this.inputSeq = 0;
    this.pendingPressed = 0;
    this.snaps = new SnapBuffer<SnapMsg>(CONFIG.net.interpDelayMs);
    this.netLooks = new Map();
    this.netGuns = new Map();
    this.netDrops = new Map();
    this.netGrenades = new Map();
    this.netHold = new Map();
    this.dropSeq = 0;
    this.grenadeSeq = 0;
    this.guardTargets = new Map();
    this.recon = data.recon ?? [];
    this.worldScale = 1;
    this.slowFor = 0;
    this.slowCooldown = 0;
    this.pulseFor = 0;
    this.pulseCooldown = 0;
    this.dressingUsed = false;
    this.gadget = null;
    this.gadgetLeft = 0;
    this.gadgetUsed = 0;
    this.taserCooldown = 0;
    this.medHold = 0;
    this.grenades = [];
    this.blindFor = 0;
    this.timeLeft = null;
    this.loudShots = 0;
    this.usedRevive = false;
    this.aborted = false;
    this.alarmSounded = false;
    this.darkRT = null;
    this.lightGrid = null;
    this.recentLights = [];
    this.seen = new Set();
    this.revealAll = false;
    this.rainGfx = null;
    this.mapOpen = false;
    this.words = null;
    this.notesStay = false;
    this.mode = data.mode ?? 'single';
    this.seed = this.mode === 'range' ? RANGE_SEED : (data.seed ?? this.seedFromUrl() ?? randomSeedInfo());
    this.tally = newTally();
    this.targetArmor = 0;
    this.targetFacing = 0;
    this.targetData = new Map();
    this.benchOpen = false;
    this.revealAll = this.mode === 'range'; // nothing to sneak up on: the whole range is in view
    this.upgrades = this.mode === 'run' ? [...(loadRun()?.upgrades ?? [])] : [];
    this.hasRevive = this.mode === 'run' ? !!loadRun()?.revive : false;
    this.decoys = this.upgrades.includes('decoy') ? CONFIG.upgrades.decoy.charges : 0;
    this.escArmedAt = -Infinity;
    // Keep the address bar in sync so a reload, or a copied link, gives the same building.
    if (this.mode === 'single' || this.mode === 'run') {
      const url = new URL(window.location.href);
      url.searchParams.set('seed', formatSeed(this.seed));
      window.history.replaceState(null, '', url);
    }
    // Combat randomness (hit zones, spread) gets its own stream from the full seed.
    this.rng = new Rng(deriveSeed(formatSeed(this.seed), 'combat'));
    // Scene instances are reused on restart, so reset every per-run field here.
    this.doors = [];
    this.blockers = [];
    this.mission = startMission(this.seed.mission);
    this.intelView = null;
    this.hostage = null;
    this.equipment = null;
    this.holdTime = 0;
    this.exitPad = null;
    this.exitArmed = false;
    this.resultShown = false;
    this.promptOpen = false;
    this.elapsed = 0;
    this.shotBuffer = 0;
    this.enemies = [];
    this.civilians = [];
    this.cams = [];
    this.consoleView = null;
    this.keycard = false;
    this.keycardCarrier = null;
    this.keycardBadge = null;
    this.keycardDrop = null;
    this.reputation = this.mode === 'run' ? (loadRun()?.morality ?? 0) : 0;
    this.conduct = noConduct();
    this.knockedDown = new Set();
    this.mourned = new Set();
    this.tiedFrom = new Map();
    this.evidence = newEvidence();
    this.bodiesFound = 0;
    for (const p of this.players) p.dragging = null;
    this.bullets = [];
    this.drops = [];
    this.noises = [];
    this.kit = this.mode === 'run' ? (loadRun()?.kit ?? null) : this.mode === 'range' ? loadRangeKit() : null;
    // A co-op run: each partner brings their own kit.
    const run = this.mode === 'run' ? loadRun() : null;
    for (const p of this.players) if (run && p.index > 0) p.kit = kitOf(run, p.index);
    this.guns = {};
    this.hand = 'secondary';
    this.sneaking = false;
    this.sprinting = false;
    this.aimT = 0;
    this.stillFor = 0;
    this.stepTimer = 0;
    this.meleeCooldown = 0;
    this.lastHit = null;
  }

  preload(): void {
    preloadUi(this);
  }

  create(): void {
    prepareArt(this);
    this.figures = new Map();
    this.stage = null;
    this.lightMap = null;
    this.beamPoly = null;
    this.darkFlashes = [];
    this.combat = {
      zones: ZONES,
      impactScatter: CONFIG.body.impactScatter,
      lineWeight: CONFIG.body.lineWeight,
      wounds: CONFIG.wounds,
      ballistics: CONFIG.ballistics,
    };
    const building = this.makeBuilding();
    this.resetStory(building);
    this.objectiveRoomRect = null;
    const r = building.rooms[building.objectiveRoom];
    if (r) {
      // Floor plans recon marks the objective room.
      const b = CONFIG.building;
      const ts = CONFIG.tileSize;
      const [mx, my] = originOf(building);
      const x = (mx + r.cx * b.cellW) * ts;
      const y = (my + r.cy * b.cellH) * ts;
      this.objectiveRoomRect = { x, y, w: (r.w * b.cellW + 1) * ts, h: (r.h * b.cellH + 1) * ts };
    }
    this.room = parseRoom(building.data, CONFIG.tileSize);
    this.hazardShare = hazardBonus(hazardOf(building.data), CONFIG.hazard);
    const ts = CONFIG.tileSize;
    this.hideSpots = building.hideSpots.map(hideFront).map(({ x, y }) => ({ x: x * ts, y: y * ts }));
    this.itemAt = building.item ? { x: (building.item[0] + 0.5) * ts, y: (building.item[1] + 0.5) * ts } : null;
    this.world = this.makeAiWorld();
    this.physics.world.setBounds(0, 0, this.room.widthPx, this.room.heightPx);

    const art = artReady(this);
    this.drawFloor(art);
    if (this.mode === 'range') this.drawRangeMarks();
    this.stainGfx = this.add.graphics().setDepth(1);

    // A split screen: a camera per player, laid out before anything is drawn for them.
    this.views = [];
    if (this.wantsSplit()) this.layoutSplit();
    this.wallMaskGfx = this.make.graphics({}, false);
    const wallMask = this.wallMaskGfx.createGeometryMask();
    this.wallMask = wallMask;
    // The 3D world in three layers: furniture and bodies on the floor (under the living), people,
    // then walls and doors over them. The first and last show only where you can see.
    if (stageAvailable()) this.stage = new Stage3D(this, [{ depth: 4, mask: wallMask }, { depth: 5.02 }, { depth: 7.6, mask: wallMask }], this.worldCams());
    // The light in the players' eyes: over the room lighting (5.9, so it shows in the dark), under the fog.
    if (this.stage) this.stage.glowDepth = 5.95;
    // The level in grey (CONFIG.look.levelGrey): only blood, glow and accents keep their colour.
    if (this.stage) this.stage.grey = CONFIG.look.levelGrey;
    // With the art sheets, floors, walls, furniture and cover are tiles; the rectangles below are
    // only the physics bodies. Without them (files missing) the rectangles are the art.
    if (art) this.buildArt(building, wallMask);
    this.drawClosets(building);
    const walls = this.physics.add.staticGroup();
    for (const w of this.staticWalls()) {
      walls.add(this.add.rectangle(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h, levelColor(CONFIG.colors.wall)).setDepth(4).setMask(wallMask).setVisible(!art));
    }
    // Outdoor cover is already in the wall bodies; paint it so it reads as cars and bins, not building.
    for (const c of art ? [] : this.room.cover) {
      this.add
        .rectangle(c.x + c.w / 2, c.y + c.h / 2, c.w - 2, c.h - 2, levelColor(CONFIG.colors.cover))
        .setStrokeStyle(1, 0x000000, 0.5)
        .setDepth(4)
        .setMask(wallMask);
    }
    const doorBlocks = this.createDoors();
    for (const d of this.doors) {
      d.gfx.setMask(wallMask);
      d.img?.setMask(wallMask);
    }

    this.forEachPlayer((p) => {
      this.createPlayer(walls);
      this.physics.add.collider(p.proxy, doorBlocks);
    });
    if (this.mode === 'range') {
      this.createTargets(walls, doorBlocks);
    } else {
      this.createEnemies(walls, doorBlocks);
      this.createObjective(walls, doorBlocks);
      this.createCivilians(walls, doorBlocks);
      this.createCameras();
    }

    this.bulletGfx = this.add.graphics().setDepth(6);
    this.camGfx = this.add.graphics().setDepth(7.4); // under the fog: dimmed where you cannot see
    this.laserGfx = this.add.graphics().setDepth(7.7); // over the fog: you see where a marksman watches
    this.lightGfx = this.add.graphics().setDepth(3);
    this.indicatorGfx = this.add.graphics().setDepth(8);
    this.holdGfx = this.add.graphics().setDepth(9);
    this.forEachPlayer((p) => (p.crosshair = this.add.graphics().setDepth(950)));
    // Fog over everything you cannot see: walls and floor stay readable, people are hidden.
    this.fogRect = this.add.rectangle(0, 0, this.room.widthPx, this.room.heightPx, 0x000000, CONFIG.vision.fog).setOrigin(0).setDepth(7.5);
    this.fogMaskGfx = this.make.graphics({}, false);
    const fogMask = this.fogMaskGfx.createGeometryMask();
    fogMask.setInvertAlpha(true);
    this.fogMask = fogMask;
    this.fogRect.setMask(fogMask);
    this.input.setDefaultCursor('none');

    if (this.split) {
      // Each view follows its own player.
      for (const v of this.views) {
        v.target = this.add.zone(v.slot.char.pos.x, v.slot.char.pos.y, 1, 1);
        v.cam.setBounds(0, 0, this.room.widthPx, this.room.heightPx);
        v.cam.startFollow(v.target, false, CONFIG.camera.lerp, CONFIG.camera.lerp);
        v.cam.setDeadzone(CONFIG.camera.deadzone.width, CONFIG.camera.deadzone.height);
      }
      this.camTarget = this.views[0].target!;
    } else {
      const cam = this.cameras.main;
      cam.setBounds(0, 0, this.room.widthPx, this.room.heightPx);
      cam.setZoom(RES); // a shared screen may have left it zoomed out
      this.camTarget = this.add.zone(this.player.pos.x, this.player.pos.y, 1, 1);
      // Not rounded to whole pixels: that made the view judder as it eased after you.
      cam.startFollow(this.camTarget, false, CONFIG.camera.lerp, CONFIG.camera.lerp);
      cam.setDeadzone(CONFIG.camera.deadzone.width, CONFIG.camera.deadzone.height);
    }

    this.setupInput();
    this.createHud();
    this.setupModifiers(building.rooms.length);
    this.setupLook(building);
    this.setDebug(this.debugVisible);
    this.showBriefing();
    this.setupStory();
    if (this.online) this.setupOnline();
  }

  /**
   * A split screen: two players side by side, three or four in quarters (the fourth left dark for
   * three), every view the same size and zoomed out a little so each still shows a fair stretch of
   * the map. The main camera is the first view. Each camera puts its own view's shapes into the fog
   * and wall masks just before it draws, so each player sees only what their side sees.
   */
  protected layoutSplit(): void {
    const n = this.players.length;
    const cols = n <= 1 ? 1 : 2;
    const rows = n <= 2 ? 1 : 2;
    const cw = Math.floor(this.scale.width / cols);
    const ch = Math.floor(this.scale.height / rows);
    const z = CONFIG.rivals.splitZoom;
    const zoom = RES * (rows > 1 ? z.quarters : z.halves);
    this.views = this.players.map((slot, i) => {
      const x = (i % cols) * cw;
      const y = Math.floor(i / cols) * ch;
      const cam = i === 0 ? this.cameras.main : this.cameras.add();
      cam.setViewport(x, y, cw, ch).setZoom(zoom);
      const view: SplitView = {
        slot,
        cam,
        rect: { x: x / RES, y: y / RES, w: cw / RES, h: ch / RES },
        target: null,
        fog: this.make.graphics({}, false),
        walls: this.make.graphics({}, false),
        blind: null,
      };
      const preRender = cam.preRender.bind(cam);
      cam.preRender = () => {
        this.wallMask.setShape(view.walls);
        this.fogMask.setShape(view.fog);
        preRender();
      };
      return view;
    });
  }

  /** The map to play on. */
  protected makeBuilding(): Building {
    if (this.mode === 'range') return rangeBuilding();
    // A story level: its hand-built map, from the start the job was taken with (job 10 has two).
    if (isStoryCode(this.seed.base)) return storyBuilding(this.seed.base, this.mode === 'run' ? (loadRun()?.active?.start ?? 'P') : 'P');
    return buildingFor(this.seed, this.players.length);
  }

  /** World art for the whole map. */
  protected buildArt(building: Building, wallMask: Phaser.Display.Masks.GeometryMask): void {
    const world = this.stage ? new World3D(this.stage, { props: 0, walls: 2 }) : undefined;
    buildWorldArt(this, building, this.seed.base, wallMask, this.room.walls, 7.6, { world });
  }

  /** Walls that get physics bodies up front (glass and water too: they block movement). */
  protected staticWalls(): Rect[] {
    return this.room.solid;
  }

  /** The painted light map covers the whole map; the range goes without. */
  protected wantsLightMap(): boolean {
    return this.mode !== 'range';
  }

  protected gradeSettings(): GradeSettings {
    return CONFIG.look.grade;
  }

  /** Extra multipliers a mode can apply on top of the usual ones; 1 here. */
  protected extraSpeedMul(): number {
    return 1;
  }
  protected extraSwayMul(): number {
    return 1;
  }
  protected extraVisionMul(): number {
    return 1;
  }

  /** Contract modifiers: blackout, rain, extra guards (already in the building) and time limit. */
  protected setupModifiers(rooms: number): void {
    const params = this.seed.params;
    this.fxGfx = this.add.graphics().setDepth(985);
    if (params.includes('TIME')) this.timeLeft = CONFIG.modifiers.time.base + CONFIG.modifiers.time.perRoom * rooms;
    if (params.includes('BLKT')) this.startBlackout();
    if (params.includes('RAIN')) this.rainGfx = this.add.graphics().setDepth(979);
    setLoop('ambience', params.includes('RAIN') ? 'rain' : null);
    this.events.once('shutdown', stopAllLoops);
    this.fightMusicFor = 0;
    this.updateMusic(0);
  }

  /** Seconds the fight track keeps playing after the last enemy lost you. */
  private fightMusicFor = 0;

  /** The quiet track while nobody fights you, the loud one from the moment somebody does. */
  private updateMusic(dt: number): void {
    const M = CONFIG.music;
    if (this.enemies.some((e) => e.guard.char.alive && e.guard.state === 'alert')) this.fightMusicFor = M.fightHold;
    else this.fightMusicFor = Math.max(0, this.fightMusicFor - dt);
    const fight = this.fightMusicFor > 0;
    const id = this.musicFor(fight);
    const quick = fight || id === MUSIC_CUES.deafened;
    playMusic(id, { vol: fight ? M.fightVol : M.calmVol, fade: quick ? M.fightFade : M.fade });
  }

  /** Which track this mission wants: the building's code picks one of each kind, so it stays the same. */
  protected musicFor(fight: boolean): MusicId | null {
    const ears = this.online ? [this.local] : this.players;
    if (ears.length && ears.every((p) => p.blindFor > 0)) return MUSIC_CUES.deafened;
    if (this.level?.lockdown || (fight && this.level?.finale)) return MUSIC_CUES.finale;
    if (this.level?.finale) return MUSIC_CUES.finaleCalm;
    if (!fight && this.darkRT) return MUSIC_CUES.blackout;
    // The story's jobs take the tracks in turn, so a campaign hears them all.
    const turn = this.level ? LEVELS.indexOf(this.level) : parseSeed(this.seed.base);
    return cueTrack(fight ? MUSIC_CUES.fight : MUSIC_CUES.calm, turn);
  }

  /** The power goes out (a contract's blackout, or a fuse box cut mid-mission). */
  protected startBlackout(): void {
    // The power is out: the cameras are dead, and a marksman's laser shows in the dark.
    for (const c of this.cams) breakCamera(c);
    this.laserGfx.setDepth(981);
    // Guards see less far in the dark; each gets its own copy of their type to change.
    // Guards carry flashlights: far sight along the beam, very little outside it.
    const fl = CONFIG.modifiers.blackout.guardFlashlight;
    for (const e of this.enemies) {
      if (e.guard.type.melee) continue; // dogs carry no torch, and need none
      e.guard.type = { ...e.guard.type, sightRange: e.guard.type.sightRange * CONFIG.modifiers.blackout.sightMul };
      e.guard.flashlight = { fov: (fl.fov * Math.PI) / 180, range: fl.range * CONFIG.tileSize };
    }
    const { width: vw, height: vh } = this.overlaySize();
    this.darkRT = this.add.renderTexture(0, 0, vw, vh).setOrigin(0).setDepth(980);
    this.lightBrush = this.make.graphics({}, false);
    this.beamBrush = this.make.graphics({}, false);
    this.sightBrush = this.make.graphics({}, false);
    this.beamRT = this.make.renderTexture({ x: 0, y: 0, width: vw, height: vh }, false).setOrigin(0);
    this.unseenRT = this.make.renderTexture({ x: 0, y: 0, width: vw, height: vh }, false).setOrigin(0);
    // Mid-mission: the room lights go out with it.
    if (this.lightMap) {
      this.lightMap.destroy();
      this.lightMap = null;
    }
  }

  /** What the box at the start of the mission says. */
  protected briefingText(): string {
    // A campaign story job: the client's brief first, then the usual objective line.
    const storyId = this.mode === 'run' ? loadRun()?.active?.story : undefined;
    const job = storyId ? JOB_BY_ID[storyId] : undefined;
    const camp = job ? loadRun()?.campaign : null;
    const words = job ? (job.client === 'nobody' ? jobBrief(camp, job) : `${SPEAKERS[job.client].name}: "${jobBrief(camp, job)}"`) : '';
    const story = job ? `${job.epilogue ? 'EPILOGUE' : `JOB ${job.n}`}  ·  ${job.title.toUpperCase()}\n${words}\n\n` : '';
    return (
      this.mode === 'range'
        ? 'FIRING RANGE\nTab: build your weapons (every part free) and save presets'
        : `${story}${missionType(this.seed.mission).name.toUpperCase()}\n${this.level?.lockdown ? 'Nobody else on the floor walks out: kill them all, then take the stairwell.' : brief(this.mission)}` +
          (this.doors.some((d) => d.lock === 'security') ? '\nA security door guards the objective. One guard carries the keycard (cyan badge).' : '')
    );
  }

  /** The bottom right corner: which map this is. */
  protected cornerText(): string {
    const s = this.seed;
    return (
      `SEED ${formatSeed(s)}\n${DIFFICULTIES[s.difficulty]} · ${missionType(s.mission).name}` +
      (s.params.length ? `\n${s.params.map((p) => MISSION_PARAMS[p]).join(' · ')}` : '') +
      (this.mode === 'run' ? `  |  Day ${loadRun()?.day ?? '?'}` : '  |  Enter: type seed  N: new')
    );
  }

  /** The brief, the talk and the mission notes (ui/missionText.ts). */
  protected showBriefing(): void {
    const key = kbName(this.binds.kb.notes);
    this.words = new MissionTextView(this, this.briefingText(), this.pad.connected ? `${key} (pad: ${padName(this.binds.pad.map)})` : key);
    this.wordsFrom = this.players.map((p) => ({ x: p.body.center.x, y: p.body.center.y }));
    if (this.mode !== 'range') this.input.keyboard?.addCapture(Phaser.Input.Keyboard.KeyCodes.TAB);
  }

  /** Where the key help is: always on screen, only at the start, or only in the mission notes. */
  protected keysOnScreen(): 'always' | 'start' | 'notes' {
    return this.mode === 'range' ? 'always' : 'notes';
  }

  /** Has the mission begun: did you walk, shoot or aim, or did somebody notice you? */
  protected begun(): boolean {
    const far = CONFIG.missionText.startMove;
    const mine = this.online ? [this.local] : this.players;
    return (
      this.mission.alarmRaised ||
      mine.some((p) => Math.hypot(p.char.pos.x - this.wordsFrom[p.index].x, p.char.pos.y - this.wordsFrom[p.index].y) > far || this.as(p, () => this.actHeld('fire') || this.actHeld('aim')))
    );
  }

  /** Is somebody after you right now? */
  protected inDanger(): boolean {
    return this.enemies.some(({ guard: g }) => g.char.alive && g.char.downFor <= 0 && g.state === 'alert' && g.seesTarget);
  }

  /** Every frame: the words make way for what you are doing. */
  protected updateWords(dt: number): void {
    const words = this.words;
    if (!words) return;
    const v = this.cameras.main.worldView;
    const { width: W, height: H } = CONFIG.view;
    const under = (p: Vec2, x: number, y: number, w: number, h: number) => {
      const sx = ((p.x - v.x) / v.width) * W;
      const sy = ((p.y - v.y) / v.height) * H;
      return sx > x - 24 && sx < x + w + 24 && sy > y - 24 && sy < y + h + 24;
    };
    const busy = (x: number, y: number, w: number, h: number) =>
      this.players.some((p) => under(p.aimPoint, x, y, w, h) || under(p.char.pos, x, y, w, h)) || this.enemies.some((e) => e.view.visible && e.guard.char.alive && under(e.guard.char.pos, x, y, w, h));
    words.update(dt, { acting: this.begun(), danger: this.inDanger() }, busy);
    const open = this.mode !== 'range' && (this.notesStay || this.as(this.local, () => this.actHeld('notes')));
    words.showNotes(open ? { objective: this.objectiveHint(), keys: this.keysHelp } : null);
  }

  /** A glass panel behind a HUD text (the briefing, the result), sized to it. */
  protected glassBehind(t: Phaser.GameObjects.Text): Phaser.GameObjects.NineSlice {
    const b = t.getBounds();
    return uiBox(this, 'glass', b.centerX, b.centerY, b.width + 6, b.height + 6, CONFIG.look.ui.glass)
      .setScrollFactor(0)
      .setDepth(t.depth - 0.5)
      .setAlpha(0.94);
  }

  // ---------------------------------------------------------------- setup

  protected seedFromUrl(): SeedInfo | null {
    const text = new URLSearchParams(window.location.search).get('seed');
    if (!text) return null;
    const parsed = parseSeedString(text);
    if (!parsed.ok) console.warn(`Ignoring seed in URL: ${parsed.error}`);
    return parsed.ok ? parsed.seed : null;
  }

  protected loadSeed(seed: SeedInfo): void {
    if (this.isGuest) return; // the host picks the map
    this.scene.restart({ seed, coop: this.coopSetup ?? undefined, online: this.online ? this.freshOnline() : undefined });
  }

  protected openPrompt(): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    openSeedPrompt({
      current: formatSeed(this.seed),
      submit: (text) => {
        const parsed = parseSeedString(text);
        if (!parsed.ok) return parsed.error;
        this.time.delayedCall(0, () => this.loadSeed(parsed.seed));
        return null;
      },
      close: () => {
        this.promptOpen = false;
        kb.enabled = true;
        kb.resetKeys();
      },
    });
  }

  protected createDoors(): Phaser.Physics.Arcade.StaticGroup {
    const group = this.physics.add.staticGroup();
    for (const door of this.room.doors) {
      const r = door.rect;
      const block = this.add.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, 0x000000, 0);
      group.add(block);
      const gfx = this.add.graphics().setDepth(DOOR_DEPTH);
      const fig = this.stage ? new Door3D(this.stage, 2, r, door.inVerticalWall) : undefined;
      const img = !fig && this.textures.exists(ART_KEYS.door) ? this.add.image(0, 0, ART_KEYS.door, 0).setDepth(DOOR_DEPTH) : null;
      const view: DoorView = { door, open: false, block, gfx, img, fig, lock: door.lock ?? 'none', blown: false };
      this.doors.push(view);
      this.drawDoor(view);
    }
    this.updateBlockers();
    return group;
  }

  /** Put the mission's objective on the objective spot the generator chose. */
  protected createObjective(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    const at = this.room.objective;
    if (!at) throw new Error('building has no objective spot');
    const type = missionType(this.seed.mission);
    if (this.itemAt && (type.kind === 'intel' || type.kind === 'plant')) {
      // The item (or its mark) shows from outside the room, where the furniture does not: without
      // this it would seem to lie on the floor. The furniture itself (layer 4) covers it in sight.
      const side = CONFIG.tileSize - 5;
      this.add.rectangle(this.itemAt.x, this.itemAt.y, side, side, levelColor(0x2c2c2c)).setStrokeStyle(2, 0x0c0c0c).setDepth(3.9);
    }
    switch (type.kind) {
      case 'wipeout':
        break;
      case 'plant': {
        // The spot is marked faintly so you know where to put it.
        const on = this.itemAt ?? at;
        const mark = this.add.circle(on.x, on.y, 10, 0xffffff, 0).setStrokeStyle(1, 0x7fd3ff, 0.7).setDepth(ON_DESK);
        this.tweens.add({ targets: mark, scale: 1.5, alpha: 0.2, yoyo: true, repeat: -1, duration: 900 });
        break;
      }
      case 'intel': {
        const item = type.item!;
        const glint = this.add.circle(0, 0, 12, 0xffffff, 0).setStrokeStyle(1, 0xffffff, 0.6);
        const thing = this.thing(item.art, 0, 0, 0) ?? this.add.rectangle(0, 0, 12, 9, item.color).setStrokeStyle(1, 0x000000, 0.8);
        const on = this.itemAt ?? at;
        this.intelView = this.add.container(on.x, on.y, [glint, thing]).setDepth(ON_DESK);
        this.tweens.add({ targets: glint, scale: 1.6, alpha: 0, repeat: -1, duration: 1200 });
        break;
      }
      case 'assassinate': {
        // The target holds the objective spot, facing a random way.
        const facing = this.rng.pick([0, 0.5, 1, 1.5]) * Math.PI;
        this.spawnEnemy({ pos: at, facing, route: [] }, ENEMY_TYPES.target, 'The target', CONFIG.colors.target, true, walls, doorBlocks);
        break;
      }
      case 'destroy': {
        const view =
          this.thing('machine', at.x, at.y, 3) ??
          this.add
            .rectangle(at.x, at.y, 22, 22, CONFIG.colors.equipment)
            .setStrokeStyle(2, 0x0b2e2f)
            .setDepth(3);
        const fuseText = this.add
          .text(at.x, at.y - 22, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ff5555', stroke: '#000000', strokeThickness: 4 })
          .setOrigin(0.5)
          .setDepth(8);
        this.equipment = { pos: at, view, fuse: null, fuseText };
        break;
      }
      case 'rescue': {
        const char = makeCharacter('hostage', 'civilian', at, this.rng.range(-Math.PI, Math.PI), CONFIG.enemy.hitRadius, 0);
        char.armed = false;
        const proxy = this.add.circle(at.x, at.y, CONFIG.enemy.collisionRadius, 0x000000, 0);
        this.physics.add.existing(proxy);
        const body = proxy.body as Phaser.Physics.Arcade.Body;
        body.setCircle(CONFIG.enemy.collisionRadius);
        body.setCollideWorldBounds(true);
        this.physics.add.collider(proxy, walls);
        this.physics.add.collider(proxy, doorBlocks);
        const gfx = this.add.graphics();
        const ropes = this.add.circle(0, 0, 9, 0x000000, 0).setStrokeStyle(3, 0x8d6e63);
        const view = this.add.container(at.x, at.y, [gfx, ropes]).setDepth(5).setRotation(char.facing);
        this.redraw(char, gfx, CONFIG.colors.hostage);
        this.hostage = { char, body, view, gfx, ropes, escort: newEscort(), freed: false };
        break;
      }
    }
  }

  /** One of the modelled mission things (art3d/things.ts) as an image, or null without the art. */
  protected thing(name: ThingName, x: number, y: number, depth: number, rot = 0): Phaser.GameObjects.Image | null {
    if (!this.textures.exists(ART_KEYS.things)) return null;
    return this.add.image(x, y, ART_KEYS.things, thingFrame(name)).setScale(1 / ART_RES).setRotation(rot).setDepth(depth);
  }

  /** The turn that puts the back of something at `p` (built facing down the screen) to the wall beside it. */
  protected backToWall(p: Vec2): number {
    const ts = CONFIG.tileSize;
    const wall = (dx: number, dy: number) => this.room.walls.some((w) => p.x + dx * ts >= w.x && p.x + dx * ts < w.x + w.w && p.y + dy * ts >= w.y && p.y + dy * ts < w.y + w.h);
    for (const [dx, dy, a] of [[0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, Math.PI]]) if (wall(dx, dy)) return a;
    return 0;
  }

  protected updateBlockers(): void {
    this.blockers = [...this.room.walls, ...this.doors.filter((d) => !d.open).map((d) => d.door.rect)];
  }

  /** Sound volume for something at a point, by distance from you. */
  protected heard(at: Vec2): number {
    const near = this.nearestPlayer(at) ?? this.player;
    return atDistance(Math.hypot(at.x - near.pos.x, at.y - near.pos.y));
  }

  protected setDoor(d: DoorView, open: boolean): void {
    if (d.open !== open) this.snd.door(open, this.heard(d.door.centre));
    if (d.open === open) return;
    d.open = open;
    if (open) d.lock = 'none'; // whoever opened it had the key, or broke it
    (d.block.body as Phaser.Physics.Arcade.StaticBody).enable = !open;
    this.drawDoor(d);
    this.updateBlockers();
  }

  /** E: open or close the nearest door in reach, unless someone is standing in it. */
  protected toggleNearestDoor(): void {
    if (!this.player.alive) return;
    let best: DoorView | null = null;
    let bestD: number = CONFIG.doors.interactRadius;
    for (const d of this.doors) {
      const dist = Math.hypot(d.door.centre.x - this.player.pos.x, d.door.centre.y - this.player.pos.y);
      if (dist <= bestD) (best = d), (bestD = dist);
    }
    if (!best || best.blown) return;
    if (best.lock === 'security') {
      if (!this.keycard) return this.floatText(best.door.centre, 'SECURITY DOOR: needs the keycard', '#ff8a80');
      this.floatText(best.door.centre, 'KEYCARD', '#6fe0ff');
    } else if (best.lock === 'locked') {
      this.emitNoise({ pos: { ...best.door.centre }, radius: CONFIG.doors.rattleNoise * CONFIG.tileSize, source: 'player', mundane: true });
      return this.floatText(best.door.centre, 'LOCKED: hold E to pick, or shoot the lock', '#ffd34d');
    }
    if (best.open) {
      const c = best.door.centre;
      const chars = this.allCharacters().filter((ch) => ch.alive);
      if (chars.some((ch) => Math.hypot(ch.pos.x - c.x, ch.pos.y - c.y) < CONFIG.doors.blockedRadius)) return;
    }
    this.setDoor(best, !best.open);
  }

  protected makeAiWorld(): AiWorld {
    const ts = CONFIG.tileSize;
    const clearance = CONFIG.pathfinding.clearance;
    return {
      los: (a, b) => hasLineOfSight(a, b, this.blockers),
      clearShot: (shooter, target) =>
        lineOfFireClear(
          shooter.char.pos,
          target,
          this.enemies.filter((e) => e.guard !== shooter && e.guard.char.alive).map((e) => e.guard.char.pos),
          CONFIG.enemy.hitRadius + CONFIG.ai.friendlyFireMargin,
        ),
      findPath: (from, to) => findPath(this.room, this.room.solid, ts, from, to, clearance),
      exitPoint: (from) => this.nearestExit(from),
      escapeRoute: (from, threat) => chooseEscape(from, threat, this.room.exits, (a, b) => this.world.findPath(a, b), CONFIG.ai.escape),
      lightAt: (p) => this.lightLevel(p),
      findCover: (from, threat, radius) =>
        findCover(from, threat, radius, {
          tileSize: ts,
          isFloor: (c, r) => c >= 0 && r >= 0 && c < this.room.cols && r < this.room.rows && !this.room.isWall(c, r),
          los: (a, b) => hasLineOfSight(a, b, this.blockers),
          reachable: (a, b) => !!findPath(this.room, this.room.solid, ts, a, b, clearance),
        }),
      randomFloorNear: (c, r) => {
        for (let i = 0; i < 20; i++) {
          const p = { x: c.x + this.rng.range(-r, r), y: c.y + this.rng.range(-r, r) };
          const col = Math.floor(p.x / ts);
          const row = Math.floor(p.y / ts);
          if (this.room.isWall(col, row)) continue;
          const centre = { x: (col + 0.5) * ts, y: (row + 0.5) * ts };
          if (findPath(this.room, this.room.solid, ts, c, centre, clearance)) return centre;
        }
        return null;
      },
      rng: this.rng,
    };
  }

  /** The closest point on the edge of the map: where anyone fleeing heads. */
  protected nearestExit(from: Vec2): Vec2 | null {
    let best: Vec2 | null = null;
    let bestD = Infinity;
    for (const e of this.room.exits) {
      const d = Math.hypot(e.x - from.x, e.y - from.y);
      if (d < bestD) (best = e), (bestD = d);
    }
    return best;
  }

  protected createCivilians(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    this.civWorld = {
      findPath: (a, b) => this.world.findPath(a, b),
      randomFloorNear: (c, r) => this.world.randomFloorNear(c, r),
      exitPoint: (from) => this.nearestExit(from),
      rng: this.rng,
    };
    this.room.civilians.forEach((pos, i) => {
      const char = makeCharacter(`civ${i}`, 'civilian', pos, this.rng.range(-Math.PI, Math.PI), CONFIG.enemy.hitRadius, 0);
      char.armed = false;
      const proxy = this.add.circle(pos.x, pos.y, CONFIG.enemy.collisionRadius, 0x000000, 0);
      this.physics.add.existing(proxy);
      const body = proxy.body as Phaser.Physics.Arcade.Body;
      body.setCircle(CONFIG.enemy.collisionRadius);
      body.setCollideWorldBounds(true);
      this.physics.add.collider(proxy, walls);
      this.physics.add.collider(proxy, doorBlocks);
      const gfx = this.add.graphics();
      const view = this.add.container(pos.x, pos.y, [gfx]).setDepth(5);
      const marker = this.add
        .text(pos.x, pos.y - 24, '', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5)
        .setDepth(8);
      this.redraw(char, gfx, CONFIG.colors.civilian);
      this.civilians.push({ civ: makeCivilian(char), body, view, gfx, marker });
    });
  }

  /** Where a player starts: the spawn point, with later players beside the first on open floor. */
  protected spawnFor(index: number): Vec2 {
    const s = this.room.spawn;
    if (index === 0) return { ...s };
    const ts = CONFIG.tileSize;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const at = { x: s.x + dx * ts, y: s.y + dy * ts };
      if (!this.room.isWall(Math.floor(at.x / ts), Math.floor(at.y / ts))) return at;
    }
    return { ...s };
  }

  protected createPlayer(walls: Phaser.Physics.Arcade.StaticGroup): void {
    const p = CONFIG.player;
    // In a run you bring your own kit; a single map uses the starter guns with plenty of ammo.
    const kit = this.kit ?? newKit(CONFIG.shop);
    const worn = this.kit ? wornArmor(kit) : [];
    this.armorPen = armorPenalties(worn.map((a) => a.id));
    const id = this.me.index === 0 ? 'player' : `player${this.me.index + 1}`;
    const spawn = this.spawnFor(this.me.index);
    this.player = makeCharacter(id, 'player', spawn, 0, p.hitRadius, this.rng.range(0, Math.PI * 2), armorSet(worn));
    // Wounds you carry from earlier days, until the clinic treats them.
    const runNow = this.mode === 'run' ? loadRun() : null;
    const carried = runNow ? woundsOf(runNow, this.me.index) : undefined;
    if (carried) {
      const w = this.player.wounds;
      w.arm = carried.arm;
      w.leg = carried.leg;
      w.torso = carried.torso;
      w.stomach = carried.stomach ?? 0;
      w.bleed = carried.torso * 0.5 + w.stomach * 0.5;
      if (carried.arm) w.zones.push('armR');
      if (carried.leg) w.zones.push('legL');
      if (w.stomach) w.zones.push('stomach');
    }
    // The gadget slot. A single map gives you the configured one.
    const gc = CONFIG.gadgets;
    if (this.kit) {
      this.gadget = kit.gadget && (kit.gadgets?.[kit.gadget] ?? 0) > 0 ? kit.gadget : null;
      this.gadgetLeft = gadgetUses(kit, gc.taser.charges);
    } else {
      this.gadget = gc.singleMap;
      this.gadgetLeft = GADGET[gc.singleMap].consumable ? GADGET[gc.singleMap].carry : gc.taser.charges;
    }
    // The melee slot. A single map gives you the knife.
    const meleeId = this.kit ? kit.melee : STARTING_MELEE;
    this.me.melee = meleeId ? (MELEE_BY_ID[meleeId] ?? null) : null;
    this.me.meleeOut = false;
    this.loadGuns();
    this.hand = 'primary';

    this.playerProxy = this.add.circle(spawn.x, spawn.y, p.collisionRadius, 0x000000, 0);
    this.physics.add.existing(this.playerProxy);
    this.playerBody = this.playerProxy.body as Phaser.Physics.Arcade.Body;
    this.playerBody.setCircle(p.collisionRadius);
    this.playerBody.setCollideWorldBounds(true);
    this.physics.add.collider(this.playerProxy, walls);

    this.playerGfx = this.add.graphics();
    this.playerView = this.add.container(this.player.pos.x, this.player.pos.y, [this.playerGfx]).setDepth(5);
    this.redraw(this.player, this.playerGfx, this.me.palette);
  }

  /**
   * Your guns from the kit, loaded and ready: the primary, and the secondary if you bought the slot.
   * A single map gives you both starter guns (rifle primary, pistol secondary).
   */
  protected loadGuns(): void {
    const kit = this.kit ?? newKit(CONFIG.shop);
    const carried = loadoutRounds(kit);
    for (const kind of this.kit ? carriedSlots(this.kit) : WEAPON_SLOTS) {
      const build = this.kit ? kit.builds[kind] : starterBuild(kind === 'primary' ? 'rifle' : 'pistol');
      const stats = this.kit ? kitStats(kit, kind) : computeStats(build);
      if (this.upgrades.includes('quick')) {
        const q = CONFIG.upgrades.quickMul;
        stats.reload *= q;
        stats.ready *= q;
        if (stats.swapReload !== null) stats.swapReload *= q;
        if (stats.perRoundReload !== null) stats.perRoundReload *= q;
      }
      if (this.upgrades.includes('steady')) stats.woundSway *= CONFIG.upgrades.steadyMul;
      if (this.stage) heldGun(build); // modelled now, not when you first draw it
      const rounds = this.mode === 'range' ? CONFIG.range.rounds : this.kit ? carried[kind] : CONFIG.firearms.singleMapRounds;
      this.guns[kind] = { kind, build, stats, gun: newGun(stats, rounds), startRounds: rounds, supShots: 0 };
    }
  }

  /** Guards: each one's tier (from the building) sets how they fight, what they carry and their colours. */
  protected createEnemies(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    let dogs = 0;
    this.room.guards.forEach((spawn, i) => {
      if (spawn.tier === 'dog') this.spawnDog(spawn, ++dogs, walls, doorBlocks);
      else this.placeGuard(spawn, i, walls, doorBlocks);
    });
  }

  /** One guard of the map (or a reinforcement): his tier's or role's kit, nerve and looks. */
  protected placeGuard(spawn: Room['guards'][number], i: number, walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): EnemyView {
    const base = ENEMY_TYPES[CONFIG.enemy.type];
    const kit = ENEMY_KITS[this.seed.difficulty];
    if (!isTier(spawn.tier)) {
      const plain = this.spawnEnemy(spawn, base, `Guard ${i + 1}`, CONFIG.colors.enemy, false, walls, doorBlocks);
      if (spawn.keycard) this.giveKeycard(plain);
      return plain;
    }
    const tier = ENEMY_TIERS[spawn.tier];
    // A specialist (riot shield, heavy, marksman) wears and carries the role's kit over the tier's.
    const role = isRole(spawn.role) ? ROLES[spawn.role] : null;
    const worn = tierArmor(kit, tier);
    const armor = armorSet((role ? roleArmor(worn, role) : worn).map((id) => ({ id })));
    const weapon = this.enemyWeapon(role ? role.weapons : tierWeapons(kit, tier, isSidearmPreset));
    const palette = (role && CONFIG.colors.enemyRoles[role.id]) || CONFIG.colors.enemyTiers[tier.id] || CONFIG.colors.enemy;
    const type = role ? roleType(tierType(base, tier), role) : tierType(base, tier);
    const e = this.spawnEnemy(spawn, type, `${role ? role.name : tier.name} ${i + 1}`, palette, false, walls, doorBlocks, { armor, weapon });
    e.guard.char.stomachHits = role?.stomachHits ?? tier.stomachHits;
    e.guard.morale = tierMorale(tier, this.rng);
    if (role?.shield) {
      e.guard.char.shield = { arc: role.shield.arc, up: true };
      this.redraw(e.guard.char, e.gfx, e.palette);
    }
    if (role?.scale) e.view.setScale(role.scale);
    if (spawn.keycard) this.giveKeycard(e);
    // Story levels: asleep in a bunk until a loud noise; or a bouncer who lets customers be.
    if (spawn.asleep) {
      e.guard.char.downFor = 1e6;
      this.sleepers.add(e.guard.char);
    }
    if (spawn.passive) this.passive.add(e.guard);
    return e;
  }

  // ---------------------------------------------------------------- security cameras

  /** Cameras from the building (each starts somewhere along its sweep), and the console that loops them. */
  protected createCameras(): void {
    const cc = CONFIG.cameras;
    const phase = new Rng(deriveSeed(formatSeed(this.seed), 'camera-phase'));
    this.cams = this.room.cameras.map((c, i) => makeCamera(`cam${i}`, c.pos, c.facing, phase.range(0, cc.period)));
    const at = this.room.console;
    if (!at || !this.cams.length) return;
    this.consoleView = this.thing('camera-desk', at.x, at.y, 4.5, this.backToWall(at));
    if (this.consoleView) return;
    const ts = CONFIG.tileSize;
    const desk = this.add.rectangle(0, 0, ts * 0.8, ts * 0.5, CONFIG.colors.cameraConsole).setStrokeStyle(1, 0x000000, 0.8);
    const screens = [-1, 1].map((s) => this.add.rectangle(s * ts * 0.18, -1, ts * 0.28, ts * 0.2, 0x9fe0ff).setStrokeStyle(1, 0x000000, 0.6));
    this.consoleView = this.add.container(at.x, at.y, [desk, ...screens]).setDepth(4.5);
  }

  /** Host: cameras sweep and watch. One that sees you long enough brings every guard nearby. */
  protected updateCameras(dt: number): void {
    if (this.mode === 'range' || !this.cams.length) return;
    const cc = CONFIG.cameras;
    for (const cam of this.cams) {
      if (!cameraWorks(cam)) continue;
      const seen = this.inMission()
        // A customer in a public room is nobody the camera cares about (a club's dance floor).
        .filter((p) => p.char.alive && !this.customer(p.char.pos) && inCameraCone(cam, p.char.pos, cc) && hasLineOfSight(cam.pos, p.char.pos, this.blockers));
      // Nobody on screen with a weapon showing: whoever watches the feed takes longer to worry.
      const calm = seen.length > 0 && seen.every((p) => p.char.concealed && !p.char.armed && !p.dragging && this.reputation > -CONFIG.conceal.maxFear);
      const alarm = updateCamera(cam, dt, seen.map((p) => p.char.pos), cc, calm ? CONFIG.ai.conceal.awarenessMul : 1);
      if (!alarm) continue;
      this.floatText({ x: cam.pos.x, y: cam.pos.y - 14 }, 'CAMERA ALARM', '#ff6b6b');
      for (const e of this.enemies) {
        const g = e.guard.char;
        if (Math.hypot(g.pos.x - alarm.x, g.pos.y - alarm.y) <= cc.alarmRadius * CONFIG.tileSize) makeAlert(e.guard, alarm, false);
      }
    }
  }

  /** A round that went through a camera this frame breaks it, loudly. */
  protected bulletVsCameras(b: Bullet, from: Vec2): void {
    const cc = CONFIG.cameras;
    for (const cam of this.cams) {
      if (cam.state === 'dead' || !segmentCircle(from, b.pos, cam.pos, cc.hitRadius)) continue;
      breakCamera(cam);
      b.alive = false;
      this.snd.blocked(this.heard(cam.pos));
      this.fadeCircle(cam.pos.x, cam.pos.y, 5, 0xffe08a, 0.9, 3, 260);
      this.floatText({ x: cam.pos.x, y: cam.pos.y - 12 }, 'CAMERA DOWN', '#ffe08a');
      this.emitNoise({ pos: { ...cam.pos }, radius: cc.noise * CONFIG.tileSize, source: 'impact' });
      return;
    }
  }

  /** The console: every camera shows an empty corridor for the rest of the job. */
  protected loopCameras(at: Vec2): void {
    for (const c of this.cams) loopCamera(c);
    this.floatText({ x: at.x, y: at.y - 20 }, 'CAMERAS LOOPED', '#5dff7a');
  }

  /** Cameras on the walls, their cones (red while they are noticing you), and their status light. */
  protected drawCameras(): void {
    const g = this.camGfx;
    g.clear();
    if (!this.cams.length) return;
    const cc = CONFIG.cameras;
    const vision = { fov: cc.fov, range: cc.range, nearRadius: 0, rayStep: 0.05 };
    for (const cam of this.cams) {
      if (cameraWorks(cam)) {
        const poly = visionPolygon(cam.pos, cam.facing, vision, nearbyBlockers(cam.pos, cc.range, this.blockers));
        const alarm = cam.state === 'alarm';
        g.fillStyle(alarm || cam.awareness > 0 ? CONFIG.colors.cameraAlarm : CONFIG.colors.cameraCone, alarm ? 0.25 : 0.14 + cam.awareness * 0.12);
        g.fillPoints(poly, true);
      }
      this.drawCameraBody(g, cam);
    }
  }

  /** The camera itself: a bracket to the wall, a box body with a hood, the lens, its status light. */
  protected drawCameraBody(g: Phaser.GameObjects.Graphics, cam: SecurityCamera): void {
    const { x, y } = cam.pos;
    const c = Math.cos(cam.facing);
    const s = Math.sin(cam.facing);
    /** A box from x0 to x1 along where it looks, `half` to each side. */
    const box = (x0: number, x1: number, half: number, color: number) => {
      const pts = [[x0, -half], [x1, -half], [x1, half], [x0, half]].map(([u, v]) => ({ x: x + u * c - v * s, y: y + u * s + v * c }));
      g.fillStyle(color, 1).fillPoints(pts, true);
      g.lineStyle(1.2, 0x0b0b0b, 1).strokePoints(pts, true);
    };
    g.fillStyle(0x0b0b0b, 1).fillCircle(x, y, 5.2);
    g.fillStyle(levelColor(CONFIG.colors.camera), 1).fillCircle(x, y, 4);
    box(-4.5, 7, 3.2, 0x8c8c8c);
    box(7, 9.5, 2.3, 0x1c1c1c);
    const lx = x - 1.5 * c;
    const ly = y - 1.5 * s;
    if (cam.state === 'dead') {
      // Shot through: cracked across.
      g.lineStyle(1.5, 0x0b0b0b, 1);
      g.lineBetween(lx - 3, ly - 3, lx + 3, ly + 3);
      g.lineBetween(lx - 3, ly + 3, lx + 3, ly - 3);
    } else {
      g.fillStyle(cam.state === 'looped' ? 0x5dff7a : 0xff3030, 1).fillCircle(lx, ly, 1.8);
    }
  }

  /** A marksman's laser along his aim, to the first wall. */
  protected drawLasers(): void {
    const g = this.laserGfx;
    g.clear();
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (e.guard.type.role !== 'marksman' || !c.alive || !c.armed || c.downFor > 0 || isBroken(e.guard) || this.evidence.hidden.has(c)) continue;
      const a = c.facing;
      const o = { x: c.pos.x + Math.cos(a) * 14, y: c.pos.y + Math.sin(a) * 14 };
      const reach = e.guard.type.sightRange;
      const far = { x: o.x + Math.cos(a) * reach, y: o.y + Math.sin(a) * reach };
      const t = segmentWallsT(o, far, this.blockers) ?? 1;
      const end = { x: o.x + (far.x - o.x) * t, y: o.y + (far.y - o.y) * t };
      const from = this.laserFrom(c, end, o);
      g.lineStyle(1, CONFIG.colors.laser, e.guard.state === 'alert' ? 0.8 : 0.45);
      g.lineBetween(from.x, from.y, end.x, end.y);
      g.fillStyle(CONFIG.colors.laser, 0.9);
      g.fillCircle(end.x, end.y, 1.6);
    }
  }

  /** A riot shield comes down while its holder is down, stunned, or has given up, and back up after. */
  protected updateShields(): void {
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (!c.shield) continue;
      const up = c.alive && c.downFor <= 0 && !isBroken(e.guard);
      if (up === c.shield.up) continue;
      c.shield.up = up;
      this.redraw(c, e.gfx, e.palette);
    }
  }

  // ---------------------------------------------------------------- locks and keycards

  /** The guard who carries the keycard wears a cyan badge. */
  protected giveKeycard(e: EnemyView): void {
    this.keycardCarrier = e;
    if (this.stage) return; // the 3D model wears it (actOf)
    this.keycardBadge = this.add.rectangle(-5, 9, 7, 5, CONFIG.colors.keycard).setStrokeStyle(1, 0x000000, 0.9);
    e.view.add(this.keycardBadge);
  }

  /** Host: the carrier drops the card when he goes down or gives up; a player walking over it takes it. */
  protected updateKeycard(): void {
    const e = this.keycardCarrier;
    if (e) {
      const g = e.guard;
      if (!g.char.alive || g.char.downFor > 0 || isBroken(g)) this.dropKeycard(g.char.pos);
    }
    const k = this.keycardDrop;
    if (!k) return;
    if (!this.standing().some((p) => Math.hypot(p.char.pos.x - k.pos.x, p.char.pos.y - k.pos.y) <= CONFIG.doors.keycardReach)) return;
    k.view.destroy();
    this.keycardDrop = null;
    this.keycard = true;
    this.floatText({ x: k.pos.x, y: k.pos.y - 16 }, 'GOT THE KEYCARD', '#6fe0ff');
  }

  protected dropKeycard(at: Vec2): void {
    this.keycardCarrier = null;
    this.keycardBadge?.destroy();
    this.keycardBadge = null;
    const pos = { x: at.x + 10, y: at.y + 6 };
    this.keycardDrop = { pos, view: this.keycardView(pos) };
    this.floatText(pos, 'keycard dropped', '#6fe0ff');
  }

  /** A dropped keycard: drawn over the fog so you can find it. */
  protected keycardView(pos: Vec2): Phaser.GameObjects.Container {
    const card = this.thing('keycard', 0, 0, 0) ?? this.add.rectangle(0, 0, 9, 6, CONFIG.colors.keycard).setStrokeStyle(1, 0x000000, 0.9);
    const glint = this.add.circle(0, 0, 9, 0xffffff, 0).setStrokeStyle(1, CONFIG.colors.keycard, 0.7);
    this.tweens.add({ targets: glint, scale: 1.6, alpha: 0, repeat: -1, duration: 1100 });
    return this.add.container(pos.x, pos.y, [glint, card]).setDepth(7.7);
  }

  /** A picked lock: the door stays shut, but it opens now. */
  protected pickLock(d: DoorView): void {
    d.lock = 'none';
    this.drawDoor(d);
    this.floatText(d.door.centre, 'UNLOCKED', '#8fe388');
  }

  /** G with a door charge: set it on the nearest closed door, on your side. It blows after the fuse. */
  protected plantDoorCharge(): void {
    const say = (t: string) => this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, t, '#bbbbbb');
    const o = this.player.pos;
    let door: DoorView | null = null;
    let best: number = CONFIG.doors.interactRadius;
    for (const d of this.doors) {
      const dist = Math.hypot(d.door.centre.x - o.x, d.door.centre.y - o.y);
      if (!d.open && !d.blown && dist <= best && !this.grenades.some((g) => g.door === d)) (door = d), (best = dist);
    }
    if (!door) return say('Get up to a closed door');
    const c = door.door.centre;
    const n = door.door.inVerticalWall ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const side = Math.sign((o.x - c.x) * n.x + (o.y - c.y) * n.y) || 1;
    const at = { x: c.x + n.x * side * 5, y: c.y + n.y * side * 5 };
    const view =
      this.thing('charge', at.x, at.y, DOOR_DEPTH + 0.05, door.door.inVerticalWall ? Math.PI / 2 : 0) ??
      this.add.circle(at.x, at.y, 4, 0xd04040).setStrokeStyle(1, 0x000000).setDepth(DOOR_DEPTH + 0.05);
    this.tweens.add({ targets: view, alpha: 0.35, yoyo: true, repeat: -1, duration: 180 });
    this.grenades.push({ id: this.grenadeSeq++, from: at, kind: 'breach', pos: at, fuse: CONFIG.gadgets.breach.fuse, view, thrower: this.player, door, side });
    this.gadgetLeft--;
    this.gadgetUsed++;
    this.floatText({ x: at.x, y: at.y - 14 }, 'CHARGE SET: stand clear', '#ff8a80');
  }

  /** A door charge goes off: the door is gone, and whoever is just behind it goes down. */
  protected blowDoor(g: Grenade): void {
    const d = g.door!;
    const bc = CONFIG.gadgets.breach;
    const ts = CONFIG.tileSize;
    const c0 = d.door.centre;
    this.setDoor(d, true);
    d.blown = true;
    this.drawDoor(d);
    this.fadeCircle(c0.x, c0.y, bc.nearRadius * ts * 1.5, 0xffc04d, 0.8, 1.6, 380);
    this.shakeCam(220, 0.012);
    this.blastLight(c0);
    this.snd.explosion(this.heard(c0));
    this.stain(c0.x, c0.y, ts * 0.6, 0x111111, 0.6);
    const n = d.door.inVerticalWall ? { x: 1, y: 0 } : { x: 0, y: 1 };
    for (const c of this.allCharacters()) {
      if (!c.alive) continue;
      const dx = c.pos.x - c0.x;
      const dy = c.pos.y - c0.y;
      const far = Math.sign(dx * n.x + dy * n.y) !== g.side;
      if (Math.hypot(dx, dy) > (far ? bc.stunRadius : bc.nearRadius) * ts || !hasLineOfSight(c0, c.pos, this.room.walls)) continue;
      c.downFor = Math.max(c.downFor, bc.stun);
      this.floatText(c.pos, 'STUNNED', '#ffffff');
      const e = this.enemies.find((x) => x.guard.char === c);
      if (e && e.guard.state !== 'tied') {
        this.knockedDown.add(c);
        onAttacked(e.guard, g.thrower.pos);
        this.shake(e, CONFIG.morale.knockedDown);
      }
      const civ = this.civilians.find((x) => x.civ.char === c);
      if (civ) frighten(civ.civ, this.reputation, CONFIG.civilians, this.civWorld);
      this.afterHit(c);
    }
    this.emitNoise({ pos: { ...c0 }, radius: bc.noise * ts, source: 'impact' });
  }

  /** A padlock on a locked door; a red plate and a keypad on a security door. */
  protected drawLock(d: DoorView): void {
    d.lockView?.destroy();
    d.lockView = undefined;
    if (d.open || d.blown || d.lock === 'none') return;
    const g = d.gfx;
    const { x, y } = d.door.centre;
    d.lockView = this.thing(d.lock === 'security' ? 'keypad' : 'padlock', x, y, DOOR_DEPTH + 0.01)?.setMask(this.wallMask);
    if (d.lockView) return;
    g.lineStyle(1, 0x000000, 0.9);
    if (d.lock === 'security') {
      g.fillStyle(CONFIG.colors.securityDoor, 1);
      g.fillRect(x - 5, y - 5, 10, 10);
      g.strokeRect(x - 5, y - 5, 10, 10);
      g.fillStyle(CONFIG.colors.keycard, 1);
      g.fillRect(x - 3, y - 3, 6, 2);
      return;
    }
    g.fillStyle(CONFIG.colors.padlock, 1);
    g.fillRect(x - 3, y - 1, 6, 5);
    g.strokeRect(x - 3, y - 1, 6, 5);
    g.lineStyle(1.5, CONFIG.colors.padlock, 1);
    g.beginPath();
    g.arc(x, y - 1, 2.2, Math.PI, 0);
    g.strokePath();
  }

  /** A guard dog: no gun and no armor, its own body, teeth instead of bullets. */
  protected spawnDog(
    spawn: { pos: Vec2; facing: number; route: Vec2[] },
    n: number,
    walls: Phaser.Physics.Arcade.StaticGroup,
    doorBlocks: Phaser.Physics.Arcade.StaticGroup,
  ): EnemyView {
    const teeth: GuardWeapon = { name: 'teeth', build: null, stats: computeStats(starterBuild('pistol')) };
    const palette = CONFIG.colors.enemyTiers.dog ?? CONFIG.colors.enemy;
    const e = this.spawnEnemy(spawn, { ...ENEMY_TYPES.dog }, `Guard dog ${n}`, palette, false, walls, doorBlocks, { armor: {}, weapon: teeth }, DOG_BODY);
    e.guard.char.stomachHits = CONFIG.dogs.stomachHits;
    e.barkIn = 0;
    return e;
  }

  /** A dog's bite lands on whoever it is after (if still in reach). */
  protected dogBite(e: EnemyView, target: { pos: Vec2; alive: boolean }): void {
    const m = e.guard.type.melee;
    const c = this.allCharacters().find((x) => x === target);
    if (!m || !c || !c.alive || Math.hypot(c.pos.x - e.guard.char.pos.x, c.pos.y - e.guard.char.pos.y) > m.range + 6) return;
    const r = bite(c, c.zones?.defs ?? ZONES, CONFIG.dogs, CONFIG.wounds, this.rng);
    if (!r) return;
    const at = { x: (c.pos.x + e.guard.char.pos.x) / 2, y: (c.pos.y + e.guard.char.pos.y) / 2 };
    this.snd.hit(this.heard(at));
    if (r.blocked) {
      this.floatText(at, 'BITE (armor)', '#ffe08a');
      return;
    }
    if (c.alive) this.snd.hurt(this.isPlayer(c) ? 0.8 : this.heard(at));
    this.splatter(at, r.lethal ? 3 : 1);
    this.floatText(at, r.lethal ? 'MAULED!' : `BITE: ${ZONE_LABEL[r.zone.kind]}`, r.lethal ? '#ff5555' : '#ffbb55');
    if (r.dropWeapon) this.dropWeapon(c); // bitten out of his hands
    if (this.isPlayer(c)) {
      const s = CONFIG.feedback.hitShake;
      this.shakeCam(s.duration, r.lethal ? s.intensity * 2 : s.intensity, c);
    }
    this.afterHit(c);
  }

  /** A weapon from the difficulty's enemy kit (or a tier's own list), built from the same parts as yours. */
  protected enemyWeapon(weapons: [string, number][] = ENEMY_KITS[this.seed.difficulty].weapons): GuardWeapon {
    const preset = ENEMY_WEAPONS[this.rng.weighted(weapons, ([, w]) => w)[0]];
    const build = recipeBuild(preset);
    return { name: preset.name, build, stats: computeStats(build) };
  }

  protected spawnEnemy(
    spawn: { pos: Vec2; facing: number; route: Vec2[] },
    type: EnemyTypeData,
    name: string,
    palette: Palette,
    isTarget: boolean,
    walls: Phaser.Physics.Arcade.StaticGroup,
    doorBlocks: Phaser.Physics.Arcade.StaticGroup,
    loadout?: { armor: ArmorSet; weapon: GuardWeapon },
    zones?: Character['zones'],
  ): EnemyView {
    const e = CONFIG.enemy;
    const id = `enemy${this.enemies.length}`;
    const armor = loadout?.armor ?? armorSet(ENEMY_KITS[this.seed.difficulty].armor.map((id) => ({ id })));
    const char = makeCharacter(id, 'enemy', spawn.pos, spawn.facing, e.hitRadius, this.rng.range(0, Math.PI * 2), armor);
    if (zones) char.zones = zones;
    const weapon = loadout?.weapon ?? this.enemyWeapon();
    const rpm = weapon.stats.mode === 'auto' ? weapon.stats.autoRate : weapon.stats.rate;
    const guard = makeGuard(char, name, type, 60 / rpm, spawn.route);
    guard.morale = startingMorale(CONFIG.morale, this.rng);
    if (!type.melee) guard.gun = guardGun(weapon.stats, CONFIG.ai.reload);

    const proxy = this.add.circle(spawn.pos.x, spawn.pos.y, e.collisionRadius, 0x000000, 0);
    this.physics.add.existing(proxy);
    const body = proxy.body as Phaser.Physics.Arcade.Body;
    body.setCircle(e.collisionRadius);
    body.setImmovable(true); // you cannot shove guards around
    body.setCollideWorldBounds(true);
    this.physics.add.collider(proxy, walls);
    this.physics.add.collider(proxy, doorBlocks);
    for (const pl of this.players) this.physics.add.collider(pl.proxy, proxy);

    const gfx = this.add.graphics();
    const view = this.add.container(spawn.pos.x, spawn.pos.y, [gfx]).setDepth(5).setRotation(spawn.facing);
    const marker = this.add
      .text(spawn.pos.x, spawn.pos.y - 24, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.redraw(char, gfx, palette);
    if (this.stage && weapon.build) heldGun(weapon.build); // made now, not when he is first seen
    const ev: EnemyView = { guard, view, gfx, body, proxy, marker, palette, isTarget, weaponName: weapon.name, build: weapon.build, stats: weapon.stats, baseSight: type.sightRange };
    this.enemies.push(ev);
    return ev;
  }

  // ---------------------------------------------------------------- the firing range

  /** Unarmed dummies at set distances, wearing the range's chosen armor tier. */
  protected createTargets(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    const ts = CONFIG.tileSize;
    const unarmed: GuardWeapon = { name: 'none', build: null, stats: computeStats(starterBuild('pistol')) };
    targetTiles().forEach(([c, r], i) => {
      const data = RANGE_TARGETS[i];
      const pos = { x: (c + 0.5) * ts, y: (r + 0.5) * ts };
      const facing = TARGET_FACINGS[this.targetFacing].angle;
      const e = this.spawnEnemy({ pos, facing, route: [] }, ENEMY_TYPES[CONFIG.enemy.type], `Target ${data.distance}`, CONFIG.colors.target, false, walls, doorBlocks, {
        armor: this.targetArmorSet(),
        weapon: unarmed,
      });
      e.guard.char.armed = false;
      this.redraw(e.guard.char, e.gfx, e.palette);
      this.targetData.set(e, { ...data, home: pos, downFor: 0 });
    });
  }

  protected targetArmorSet(): ArmorSet {
    return this.targetArmor > 0 ? armorSet(ARMOR_ZONES.map((z) => ({ id: `${z}_${this.targetArmor}` }))) : {};
  }

  /** A target stands back up: fresh, unhurt, in fresh armor, back where it started (movers keep going). */
  protected resetTarget(e: EnemyView): void {
    const d = this.targetData.get(e)!;
    const pos = d.mover ? { ...e.guard.char.pos } : { ...d.home };
    const char = makeCharacter(e.guard.char.id, 'enemy', pos, TARGET_FACINGS[this.targetFacing].angle, CONFIG.enemy.hitRadius, e.guard.char.swayPhase, this.targetArmorSet());
    char.armed = false;
    e.guard = makeGuard(char, e.guard.name, e.guard.type, 1, []);
    e.body.enable = true;
    e.body.reset(pos.x, pos.y);
    e.view.setDepth(5).setPosition(pos.x, pos.y).setRotation(char.facing);
    d.downFor = 0;
    this.redraw(char, e.gfx, e.palette);
  }

  /** Range targets do not think: they stand (or walk their line), and get back up after a moment. */
  protected updateTarget(e: EnemyView, dt: number): void {
    const d = this.targetData.get(e);
    if (!d) return;
    const c = e.guard.char;
    if (!c.alive || c.downFor > 0 || c.sedate > 0) {
      e.body.setVelocity(0, 0);
      d.downFor += dt;
      if (d.downFor >= CONFIG.range.respawn) this.resetTarget(e);
      return;
    }
    if (d.mover) {
      const ts = CONFIG.tileSize;
      const top = (d.mover.fromRow + 0.5) * ts;
      const bottom = (d.mover.toRow + 0.5) * ts;
      const speed = CONFIG.range.moverSpeed * ts * CONFIG.wounds.leg.speedMulPerPoint ** c.wounds.leg;
      let vy = e.body.velocity.y || speed;
      if (c.pos.y <= top) vy = speed;
      if (c.pos.y >= bottom) vy = -speed;
      e.body.setVelocity(0, Math.sign(vy) * speed);
    }
    c.facing = TARGET_FACINGS[this.targetFacing].angle;
    e.view.setPosition(c.pos.x, c.pos.y).setRotation(c.facing);
  }

  /** Change what the targets wear or which way they face: every target is reset. */
  protected cycleTargets(what: 'armor' | 'facing'): void {
    if (what === 'armor') this.targetArmor = (this.targetArmor + 1) % 5;
    else this.targetFacing = (this.targetFacing + 1) % TARGET_FACINGS.length;
    for (const e of this.enemies) this.resetTarget(e);
    const label = what === 'armor' ? (this.targetArmor ? `TARGETS: TIER ${this.targetArmor} ARMOR` : 'TARGETS: NO ARMOR') : `TARGETS: ${TARGET_FACINGS[this.targetFacing].name.toUpperCase()}`;
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, label, '#7fd3ff');
  }

  /** Backspace on the range: targets back up, the score and the blood cleared. */
  protected resetRange(): void {
    for (const e of this.enemies) this.resetTarget(e);
    this.tally = newTally();
    this.stainGfx.clear();
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, 'RANGE RESET', '#bbbbbb');
  }

  /** Tab on the range: the workbench, with every part free. The guns are rebuilt when you come back. */
  protected openRangeBench(): void {
    if (this.benchOpen || !this.kit) return;
    this.benchOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    this.playerBody.setVelocity(0, 0);
    this.input.setDefaultCursor('default');
    const kit = this.kit;
    const uncover = coverScene(this);
    openWorkbench(
      { kit, wallet: { cash: 0, day: Infinity }, run: null },
      () => saveRangeKit(kit),
      () => {
        uncover();
        this.benchOpen = false;
        kb.enabled = true;
        kb.resetKeys();
        this.input.setDefaultCursor('none');
        saveRangeKit(kit);
        this.loadGuns();
        this.me.melee = kit.melee ? (MELEE_BY_ID[kit.melee] ?? null) : null;
        this.me.meleeOut = false;
        this.player.armed = !!this.guns[this.hand];
        const g = this.guns[this.hand];
        if (g) raise(g.gun, g.stats);
        this.aimT = 0;
        this.shotBuffer = 0;
        this.redraw(this.player, this.playerGfx, this.me.palette);
      },
      this.hand,
    );
  }

  /** Distance lines on the ground every few tiles from the firing line, labelled. */
  protected drawRangeMarks(): void {
    const ts = CONFIG.tileSize;
    const { spawn, markEvery } = RANGE_LAYOUT;
    const g = this.add.graphics().setDepth(0.3);
    const x0 = (spawn[0] + 0.5) * ts;
    g.lineStyle(3, 0xffd34d, 0.5);
    g.lineBetween(x0, ts, x0, this.room.heightPx - ts);
    for (let d = markEvery; (spawn[0] + d) < this.room.cols - 1; d += markEvery) {
      const x = x0 + d * ts;
      g.lineStyle(1, 0xffffff, 0.12);
      g.lineBetween(x, ts, x, this.room.heightPx - ts);
      for (const y of [ts + 4, this.room.heightPx - ts - 4]) {
        this.add
          .text(x, y, `${d}`, { fontFamily: 'monospace', fontSize: '11px', color: '#9aa3b0' })
          .setOrigin(0.5, y < ts * 2 ? 0 : 1)
          .setDepth(0.3);
      }
    }
  }

  protected setupInput(): void {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.binds = loadBindings(); // the scene object is reused, so pick up changes from the menu
    this.kbm = new KbMouse(this);
    // Keys the browser would otherwise act on (Tab, Space, arrows, F-keys) stay with the game.
    const bound = Object.values(this.binds.kb).filter((b): b is string => !!b && b.startsWith('key:')).map((b) => Number(b.slice(4)));
    kb.addCapture(bound);
    // capture=true stops the browser opening its help page on F1.
    kb.addKey(K.F1, true).on('down', () => this.setDebug(!this.debugVisible));
    // Moving the mouse hands the keyboard player's aim back to the mouse.
    this.input.on('pointermove', () => this.players.forEach((p) => p.keyboard && (p.padAim = false)));
    // Mode keys stay fixed; everything you do in the mission is a binding (handleActions).
    if (this.mode === 'range') {
      kb.addKey(K.TAB, true).on('down', () => this.openRangeBench());
      kb.addKey(K.T).on('down', () => this.cycleTargets('armor'));
      kb.addKey(K.Y).on('down', () => this.cycleTargets('facing'));
      kb.addKey(K.BACKSPACE).on('down', () => this.resetRange());
    } else if (this.mode === 'single' && !this.isGuest) {
      // Same seed on retry, so a room plays out the same way given the same inputs.
      kb.addKey(K.BACKSPACE).on('down', () => this.loadSeed(this.seed));
      kb.addKey(K.N).on('down', () => this.loadSeed(randomSeedInfo(this.seed.difficulty)));
      kb.addKey(K.ENTER).on('down', () => this.openPrompt());
    } else {
      // In a run there are no retries: the result goes back to the run.
      kb.addKey(K.ENTER).on('down', () => this.resultShown && this.reportToRun());
      kb.addKey(K.SPACE).on('down', () => this.resultShown && this.reportToRun());
    }
    this.input.mouse?.disableContextMenu();
  }


  /** E, or A on a pad: hold-to-use if there is something to hold it on, else the nearest door. */
  protected interactPressed(): void {
    const act = this.interaction();
    if (this.me.dragging && !act) return this.dropBody(this.me);
    if (!act) this.toggleNearestDoor();
    else if (act.kind === 'pick' && this.holdTime === 0) this.floatText(act.at, 'LOCKED: hold E to pick, or shoot the lock', '#ffd34d');
  }

  protected toggleMap(): void {
    if (this.recon.includes('plans')) this.mapOpen = !this.mapOpen;
    else if (this.words && this.binds.pad.map !== null && this.pad.pressed(this.binds.pad.map as PadButton)) this.notesStay = !this.notesStay;
    else this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 22 }, 'No floor plans (buy recon in the hub)', '#bbbbbb');
  }

  // ---------------------------------------------------------------- gamepad


  /** Mission scenes read the pad themselves, so the menu bridge stays off. */
  padKeys(): PadKeyMap | null {
    return null;
  }

  /** Your bindings (Controls in the menu), read when the mission starts. */
  protected binds: Bindings = loadBindings();
  protected kbm!: KbMouse;

  /** Is the action's key, mouse button or pad button held? */
  protected actHeld(a: ActionId): boolean {
    const p = this.binds.pad[a];
    return (this.me.keyboard && this.kbm.held(this.binds.kb[a])) || (p !== null && this.pad.held(p as PadButton)) || !!this.me.remote?.held.has(a);
  }
  /** Was it pressed this frame? */
  protected actPressed(a: ActionId): boolean {
    const p = this.binds.pad[a];
    return (this.me.keyboard && this.kbm.pressed(this.binds.kb[a])) || (p !== null && this.pad.pressed(p as PadButton)) || !!this.me.remote?.pressed.has(a);
  }

  /** Is the use button held? */
  protected interactHeld(): boolean {
    return this.actHeld('interact');
  }

  /**
   * Read the pad and the keyboard/mouse, then do what was pressed this frame. Sticks, and what
   * is held (fire, aim, sprint, use, gadget), are read where they are used.
   */
  protected handleActions(): void {
    const kbOn = this.input.keyboard!.enabled; // off while a prompt or the workbench is open
    this.kbm.poll(kbOn);
    this.forEachPlayer((slot) => this.handlePlayerActions(slot, kbOn));
    for (const p of this.players) p.remote?.pressed.clear(); // each press acts once
  }

  /** One player's presses this frame (`me` is that player). */
  protected handlePlayerActions(slot: PlayerSlot, kbOn: boolean): void {
    if (slot.remote) return this.handleRemoteActions(slot);
    const pad = slot.pad;
    pad.poll();
    pad.muted = !kbOn;
    const r = pad.right();
    if (r.x !== 0 || r.y !== 0) {
      this.padAim = true;
      this.padAimAngle = Math.atan2(r.y, r.x);
    } else if (pad.connected && pad.active() && !this.padAim) {
      // Picking up the pad: the aim starts where you already face.
      this.padAim = true;
      this.padAimAngle = this.player.facing;
    }
    if (!kbOn) return;
    const did = (a: ActionId) => this.actPressed(a);
    if (this.resultShown) {
      // The result screen keeps fixed pad buttons, like the menus: A go on, Y new map, B/Menu out.
      if (this.mode === 'single') {
        if (pad.pressed(PAD.A) || did('reload')) this.loadSeed(this.seed);
        else if (pad.pressed(PAD.Y)) this.loadSeed(randomSeedInfo(this.seed.difficulty));
        else if (pad.pressed(PAD.MENU) || pad.pressed(PAD.B) || did('back')) {
          if (this.online) this.backToLobby();
          else this.scene.start('Menu');
        }
      } else if (this.mode === 'run') {
        if (this.canRestartJob() && (pad.pressed(PAD.Y) || did('reload'))) this.restartJob();
        else if (pad.pressed(PAD.A) || pad.pressed(PAD.MENU)) this.reportToRun();
      }
      return;
    }
    if (did('back')) {
      if (this.mode === 'run') this.walkAway();
      else if (this.online) this.backToLobby();
      else this.scene.start('Menu');
      return;
    }
    if (!isStanding(slot.down)) return; // downed: on the floor until someone helps
    this.doMissionActions(did);
    if (did('map')) this.toggleMap();
    if (did('mute')) this.drawFloatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, toggleMute() ? 'Sound off' : 'Sound on', '#bbbbbb');
  }

  /** Online host: a remote player's presses this frame (`me` is that player). */
  protected handleRemoteActions(slot: PlayerSlot): void {
    if (this.resultShown || !isStanding(slot.down)) return;
    this.doMissionActions((a) => slot.remote!.pressed.has(a));
  }

  /** What a player pressed does in the mission (`me` is that player). */
  protected doMissionActions(did: (a: ActionId) => boolean): void {
    if (did('interact')) this.interactPressed();
    if (did('reload')) this.reload();
    if (did('swap')) this.cycleWeapon();
    if (did('primary')) this.draw('primary');
    if (did('secondary')) this.draw('secondary');
    if (did('melee')) this.drawMelee();
    if (did('holster')) this.holster();
    // The quick melee attack and the kick may share a button: a kick when there is a door to kick
    // and nobody to hit, else a swing.
    const kick = did('kick');
    const swung = did('bayonet') && this.quickMelee(kick);
    if (kick && !swung) this.useUpgrade('kick');
    if (did('gadget')) this.useGadget();
    if (did('fireMode')) this.toggleFireMode();
    if (did('sneak')) this.sneaking = !this.sneaking;
    if (did('decoy')) this.useUpgrade('decoy');
    if (did('pulse')) this.useUpgrade('pulse');
    if (did('slowmo')) this.useUpgrade('slowmo');
    if (did('dressing')) this.useUpgrade('dressing');
    if (did('fire')) {
      if (this.me.meleeOut) this.meleeSwing();
      else this.shotBuffer = 0.12;
    }
  }

  /** The aim point for this frame: the mouse, or a point out along the right stick. */
  protected currentAim(): Vec2 {
    if (this.me.remote) return { ...this.me.remote.aim };
    // A pad-only player always aims with the stick.
    if (this.me.keyboard && !this.padAim) {
      const ptr = this.input.activePointer;
      if (!this.split) return ptr.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
      // A split screen: through your own view, the mouse held inside it.
      const cam = this.camOf(this.me);
      const at = cam.getWorldPoint(Phaser.Math.Clamp(ptr.x, cam.x, cam.x + cam.width), Phaser.Math.Clamp(ptr.y, cam.y, cam.y + cam.height));
      return { x: at.x, y: at.y };
    }
    const c = CONFIG.input;
    const dist = c.padAimDistance + (c.padAimDistanceAiming - c.padAimDistance) * this.aimT;
    return stickAimPoint(this.player.pos, this.padAimAngle, dist);
  }

  // ---------------------------------------------------------------- your guns

  protected get held(): PlayerGun | null {
    const g = this.guns[this.hand];
    return g && this.player.armed ? g : null;
  }

  /** Switch weapons (and put the melee weapon away): the new one has to be raised before it fires. */
  protected draw(kind: WeaponSlot): void {
    if (!this.player.alive || (this.hand === kind && !this.me.meleeOut && this.player.armed)) return;
    if (this.kit && !carriedSlots(this.kit).includes(kind)) return; // a slot you have not bought holds nothing
    this.me.meleeOut = false;
    this.player.concealed = false;
    this.hand = kind;
    const g = this.guns[kind];
    this.player.armed = !!g;
    if (g) {
      g.gun.reloading = 0;
      raise(g.gun, g.stats);
    }
    this.aimT = 0;
    this.redraw(this.player, this.playerGfx, this.me.palette);
  }

  /** The melee slot (3): put the gun away and take the melee weapon out. */
  protected drawMelee(): void {
    if (!this.player.alive || !this.me.melee || this.me.meleeOut) return;
    this.me.meleeOut = true;
    this.player.armed = false;
    this.player.concealed = false;
    this.aimT = 0;
    this.shotBuffer = 0;
    this.redraw(this.player, this.playerGfx, this.me.palette);
  }

  /**
   * Put your weapons away (4). If every gun you carry is pistol-sized (no stock, short) and the
   * melee weapon fits under a jacket, you look like nobody worth shooting: see discreet().
   * Drawing anything, or pressing fire, takes it back out.
   */
  protected holster(): void {
    if (!this.player.alive || (!this.player.armed && !this.me.meleeOut)) return;
    this.me.meleeOut = false;
    this.player.armed = false;
    this.aimT = 0;
    this.shotBuffer = 0;
    const big = Object.values(this.guns).find((g) => g && !g.stats.concealable);
    const blade = this.me.melee && !this.me.melee.concealable ? this.me.melee : null;
    this.player.concealed = !big && !blade;
    const at = { x: this.player.pos.x, y: this.player.pos.y - 24 };
    if (this.player.concealed) this.floatText(at, 'Weapons concealed', '#9fb4c7');
    else this.floatText(at, `Put away, but the ${big ? (big.stats.shape === 'rifle' ? 'long gun' : 'long barrel') : blade!.name.toLowerCase()} still shows`, '#d9a35f');
    this.redraw(this.player, this.playerGfx, this.me.palette);
  }

  /** Swap (Q, pad Y): the next of the primary, the secondary and the melee weapon that you carry. */
  protected cycleWeapon(): void {
    const guns = WEAPON_SLOTS.filter((s) => !this.kit || carriedSlots(this.kit).includes(s));
    const order: (WeaponSlot | 'melee')[] = [...guns, ...(this.me.melee ? ['melee' as const] : [])];
    const now = this.me.meleeOut ? 'melee' : this.hand;
    const next = order[(order.indexOf(now) + 1) % order.length];
    if (next === 'melee') this.drawMelee();
    else this.draw(next);
  }

  /**
   * V: a quick swing without changing weapons. The bayonet if the gun in your hands has one, else the
   * melee weapon. Returns false if it did nothing, so a kick on the same button can go instead.
   */
  protected quickMelee(kick: boolean): boolean {
    if (!this.me.meleeOut && this.held?.stats.bayonet) return this.bayonetStab();
    const w = this.me.melee;
    if (!w) return false;
    if (kick && this.upgrades.includes('kick') && !pickMeleeTarget(this.player.pos, this.player.facing, this.meleeTargets(), w)) {
      const door = this.doors.some((d) => !d.open && Math.hypot(d.door.centre.x - this.player.pos.x, d.door.centre.y - this.player.pos.y) <= CONFIG.doors.interactRadius);
      if (door) return false;
    }
    return this.meleeSwing();
  }

  /** Who a swing can land on: guards and dogs (not stashed bodies). */
  protected meleeTargets(): { char: Character; enemy: EnemyView }[] {
    return this.enemies.filter((e) => !this.evidence.hidden.has(e.guard.char)).map((e) => ({ char: e.guard.char, enemy: e }));
  }

  /**
   * Swing the melee weapon at the nearest guard in reach in front of you. A knife or machete kills
   * from behind and wounds from the front; a baton or sap knocks out from behind and stuns from the
   * front. Returns false if you cannot swing right now.
   */
  protected meleeSwing(): boolean {
    const w = this.me.melee;
    if (!w || !this.player.alive || !isStanding(this.me.down) || this.player.downFor > 0 || this.meleeCooldown > 0) return false;
    this.meleeCooldown = w.cooldown;
    const o = { ...this.player.pos };
    const facing = this.player.facing;
    this.swing(o, facing, w);
    const victim = pickMeleeTarget(o, facing, this.meleeTargets(), w);
    if (!victim) return true;
    const c = victim.char;
    const e = victim.enemy;
    const g = e.guard;
    const at = { ...c.pos };
    const helpless = g.state === 'tied' || g.state === 'surrender';
    const r = meleeStrike(w, c, o, helpless, { zones: c.zones?.defs ?? ZONES, scatter: CONFIG.body.impactScatter, lineWeight: CONFIG.body.lineWeight, wounds: CONFIG.wounds, rng: this.rng });
    if (r.kind === 'kill') {
      this.recordKill(c);
      this.floatText(at, w.id === 'knife' ? 'STAB' : 'CUT DOWN', '#ff5555');
      this.splatter(at, 3);
      this.snd.hit(this.heard(at));
    } else if (r.kind === 'wound') {
      if (r.lethal) this.recordKill(c);
      this.floatText(at, r.lethal ? `${ZONE_LABEL[r.zone]}!` : ZONE_LABEL[r.zone], '#ff5555');
      this.splatter(at, r.lethal ? 3 : 1);
      this.snd.hit(this.heard(at));
      if (c.alive) {
        this.snd.hurt(this.heard(at));
        if (r.dropWeapon) this.dropWeapon(c); // knocked out of his hands
        this.shake(e, CONFIG.morale.wounded);
        onAttacked(g, o);
      }
    } else if (r.kind === 'knockout') {
      this.knockedDown.add(c);
      this.floatText(at, 'KNOCKED OUT', '#7fd3ff');
      this.snd.blocked(this.heard(at));
    } else if (r.kind === 'stun') {
      this.knockedDown.add(c);
      this.floatText(at, 'DOWN', '#7fd3ff');
      this.snd.blocked(this.heard(at));
      this.shake(e, CONFIG.morale.knockedDown);
      onAttacked(g, o);
    } else {
      this.floatText(at, r.zone ? 'BLOCKED' : 'SHIELD', r.zone ? '#ffe08a' : '#bfe4ff');
      this.snd.blocked(this.heard(at));
      onAttacked(g, o);
    }
    this.emitNoise({ pos: at, radius: w.noise * CONFIG.tileSize, source: 'player' });
    this.afterHit(c);
    return true;
  }

  /** A melee swing: a quick arc in front of whoever swung, and a whoosh. */
  protected swing(at: Vec2, facing: number, w: MeleeData): void {
    this.rec(['sw', r1(at.x), r1(at.y), r2(facing), w.reach, w.lethal ? 0xe8e8e8 : 0x9fc4ff]);
    this.drawSwing(at, facing, w.reach, w.lethal ? 0xe8e8e8 : 0x9fc4ff);
  }
  protected drawSwing(at: Vec2, facing: number, reach: number, color: number): void {
    sfx.swing(this.heard(at));
    const who = this.figureAt(at);
    if (who instanceof HumanFigure) who.swing();
    const arc = this.add.graphics().setDepth(7);
    arc.lineStyle(2, color, 0.8);
    arc.beginPath();
    arc.arc(at.x, at.y, 14 + reach * 0.6, facing - 0.6, facing + 0.6);
    arc.strokePath();
    this.tweens.add({ targets: arc, alpha: 0, duration: 160, onComplete: () => arc.destroy() });
  }

  protected reload(): void {
    const g = this.held;
    if (!g || !this.player.alive) return;
    if (startReload(g.gun, g.stats)) {
      this.snd.reload();
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 22 }, 'RELOADING', '#bbbbbb');
    }
    else if (totalRounds(g.gun) === g.gun.mag && g.gun.mag < g.stats.capacity) this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 22 }, 'NO AMMO', '#ff6b6b');
  }

  protected toggleFireMode(): void {
    const g = this.held;
    if (!g || g.stats.mode !== 'select') return;
    g.gun.auto = !g.gun.auto;
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 22 }, g.gun.auto ? 'FULL-AUTO' : 'SEMI', '#bbbbbb');
  }

  /** Bayonet (V): silent; an instant kill from behind, a normal hit from the front. */
  protected bayonetStab(): boolean {
    const g = this.held;
    if (!g?.stats.bayonet || !this.player.alive || this.meleeCooldown > 0) return false;
    const b = CONFIG.firearms.bayonet;
    this.meleeCooldown = b.cooldown;
    const victim = this.enemies.find((e) => {
      const c = e.guard.char;
      if (!c.alive) return false;
      const d = Math.hypot(c.pos.x - this.player.pos.x, c.pos.y - this.player.pos.y);
      const a = Math.atan2(c.pos.y - this.player.pos.y, c.pos.x - this.player.pos.x);
      return d <= b.range + c.hitRadius && Math.abs(Phaser.Math.Angle.Wrap(a - this.player.facing)) <= b.cone / 2;
    });
    if (!victim) return false;
    const c = victim.guard.char;
    // From behind: the victim faces away from you.
    const toYou = Math.atan2(this.player.pos.y - c.pos.y, this.player.pos.x - c.pos.x);
    const behind = Math.abs(Phaser.Math.Angle.Wrap(toYou - c.facing)) > Math.PI / 2;
    if (behind) {
      this.recordKill(c);
      c.alive = false;
      c.deathCause = 'Bayonet';
      this.floatText(c.pos, 'STAB', '#ff5555');
      this.splatter(c.pos, 3);
    } else {
      const [la, lb] = strikeLine(c, this.player.pos, this.rng.range(-CONFIG.body.impactScatter, CONFIG.body.impactScatter));
      const res = resolveLineHit(c.zones?.defs ?? ZONES, la, lb, this.rng, CONFIG.body.lineWeight);
      if (res.zone) {
        const out = applyMeleeHit(c, res.zone.kind, res.zone.id, this.rng);
        if (out) this.recordKill(c);
        this.floatText(c.pos, out ? `${ZONE_LABEL[res.zone.kind]}!` : ZONE_LABEL[res.zone.kind], '#ff5555');
      }
      onAttacked(victim.guard, this.player.pos);
    }
    this.afterHit(c);
    return true;
  }

  /** Rounds you take home, armor wear and suppressor use, for the run. */
  protected kitUsage(): KitUsage {
    const u: KitUsage = { roundsLeft: {}, armor: {}, suppressorShots: {} };
    // Your guns, and any of yours left lying on the floor (what was fired from it is still spent).
    const mine = this.drops.filter((d) => d.own && d.owner === this.player).map((d) => d.own!);
    for (const g of [...Object.values(this.guns), ...mine]) {
      if (u.roundsLeft[g.kind] !== undefined) continue;
      u.roundsLeft[g.kind] = totalRounds(g.gun);
      if (g.stats.suppressor && g.supShots > 0) u.suppressorShots[g.stats.suppressor.id] = g.supShots;
    }
    for (const piece of Object.values(this.player.armor)) if (piece) u.armor[piece.id] = piece.durability;
    if (this.gadget && GADGET[this.gadget].consumable && this.gadgetUsed > 0) u.gadgetsUsed = { [this.gadget]: this.gadgetUsed };
    return u;
  }

  /** Rounds, armor and gadgets each player used come off their own kit in the run. */
  protected applyKitUsage(run: RunState): void {
    for (const p of this.players) {
      if (p.index > 0 && !run.coop) break;
      this.as(p, () => applyUsage(kitOf(run, p.index), this.kitUsage()));
    }
  }

  /** Run mode, Esc: the first press warns, a second press soon after walks away from the job. */
  protected walkAway(): void {
    if (this.resultShown) return;
    if (this.elapsed - this.escArmedAt > 2) {
      this.escArmedAt = this.elapsed;
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, 'Esc again to walk away (no pay, day lost)', '#ffa23d');
      return;
    }
    const run = loadRun();
    if (run?.active) {
      this.applyKitUsage(run); // ammo spent is gone even if you walk away
      abandonMission(run, cfgFor(run), payMul);
    }
    if (run) continueRun(this, run);
    else this.scene.start('Menu');
  }

  /** The campaign lets you start a job again on the spot when it went wrong (failed, aborted or dead). */
  protected canRestartJob(): boolean {
    const run = this.mode === 'run' && this.resultShown && this.mission.status !== 'success' ? loadRun() : null;
    return !!run?.campaign && !!run.active;
  }

  /**
   * The campaign, after a failure: the same job again from the top. Nothing from the failed attempt
   * counts: the run still holds the job as taken, with the kit, wounds and day as they were.
   */
  protected restartJob(): void {
    const run = loadRun();
    if (!run?.active || !run.campaign) return;
    this.scene.restart({ seed: run.active.seed, mode: 'run', recon: this.recon });
  }

  /** Run mode, after the result screen: pay out, end the day, go to the hub or game over. */
  protected reportToRun(): void {
    const run = loadRun();
    if (!run?.active) {
      this.scene.start('Menu');
      return;
    }
    const m = this.mission;
    const pay = this.missionPay();
    this.applyKitUsage(run);
    const carry = (c: Character) => ({ arm: c.wounds.arm, leg: c.wounds.leg, torso: c.wounds.torso, stomach: c.wounds.stomach });
    // Co-op: anyone still on the floor when it ended did not make it out.
    const died = (p: PlayerSlot) => !p.char.alive || p.down.out || p.down.downed;
    const p2 = run.coop ? this.players[1] : undefined;
    finishMission(
      run,
      { success: m.status === 'success', payout: pay.total, died: died(this.players[0]), reason: m.failReason, conduct: this.finalConduct(),
        aborted: this.aborted, usedRevive: this.players[0].usedRevive,
        wounds: carry(this.players[0].char),
        heat: this.missionHeat(),
        alarm: m.alarmRaised,
        ...(this.storyEnd ? { storyEnd: this.storyEnd } : {}),
        ...(p2 ? { partner: { died: died(p2), wounds: carry(p2.char) } } : {}) },
      cfgFor(run),
      payMul,
      CONFIG.morality,
    );
    continueRun(this, run);
  }

  protected createHud(): void {
    const style = { fontFamily: 'monospace', fontSize: '13px', color: '#d8dde6', backgroundColor: '#000000aa' };
    if (this.coop) {
      // One panel per player in the bottom corners (P1 left, P2 right), smaller to fit both; on a
      // split screen in the corner of their own view.
      const small = { ...style, fontSize: '11px' };
      this.forEachPlayer((p) => {
        // Online everyone has their own screen: only your panel, bottom left.
        const { x: hx, y: hy, right } = this.hudAnchor(p);
        const mine = !this.online || p === this.local;
        p.hud = this.add
          .text(hx, hy, '', { ...small, align: right ? 'right' : 'left' })
          .setPadding(6, 4, 6, 4)
          .setOrigin(right ? 1 : 0, 1)
          .setScrollFactor(0)
          .setDepth(1000)
          .setVisible(mine);
        p.bodyGfx = this.add.graphics().setScrollFactor(0).setDepth(1000).setVisible(mine);
      });
      // Under the key help, where that spans the top of the screen.
      this.teamHud = this.add.text(8, this.keysOnScreen() === 'notes' ? 8 : 58, '', small).setPadding(6, 4, 6, 4).setScrollFactor(0).setDepth(1000);
    } else {
      this.teamHud = null;
      this.hud = this.add.text(8, CONFIG.view.height - 8, '', style).setPadding(6, 4, 6, 4).setOrigin(0, 1).setScrollFactor(0).setDepth(1000);
      this.bodyGfx = this.add.graphics().setScrollFactor(0).setDepth(1000);
    }
    this.mapGfx = this.add.graphics().setScrollFactor(0).setDepth(990);
    this.blindRect = this.add.rectangle(0, 0, CONFIG.view.width, CONFIG.view.height, 0xffffff, 1).setOrigin(0).setScrollFactor(0).setDepth(989).setAlpha(0);
    if (this.split) {
      // Each view whites out on its own, and a dark line keeps the views apart.
      for (const v of this.views) v.blind = this.add.rectangle(v.rect.x, v.rect.y, v.rect.w, v.rect.h, 0xffffff, 1).setOrigin(0).setScrollFactor(0).setDepth(989).setAlpha(0);
      const g = this.add.graphics().setScrollFactor(0).setDepth(988);
      g.fillStyle(0x000000, 1);
      for (const v of this.views) {
        if (v.rect.x > 0) g.fillRect(v.rect.x - 1.5, v.rect.y, 3, v.rect.h);
        if (v.rect.y > 0) g.fillRect(v.rect.x, v.rect.y - 1.5, v.rect.w, 3);
      }
    }
    // Help from your bindings, so it stays true after you rebind.
    const k = (a: ActionId) => kbName(this.binds.kb[a]);
    const pd = (a: ActionId) => padName(this.binds.pad[a]);
    const moveKeys = [k('moveUp'), k('moveLeft'), k('moveDown'), k('moveRight')];
    const move = moveKeys.every((n) => n.length === 1) ? moveKeys.join('') : moveKeys.join('/');
    const esc = k('back');
    const keysHelp =
      this.mode === 'run'
        ? `${esc} x2 walk away`
        : this.mode === 'range'
            ? `Tab workbench | T target armor  Y turn targets | Bksp reset | ${esc} menu`
            : this.isGuest
              ? `${esc} leave the room (the host picks the map)`
              : this.online
                ? `Bksp restart | ${esc} lobby (everyone)`
                : `Bksp restart | ${esc} menu`;
    // Read in the mission notes; only the range (and a round of Rivals, for a moment) has it on screen.
    this.keysHelp =
      `${move} move  ${k('sprint')} sprint  ${k('sneak')} sneak | ${k('fire')} shoot  ${k('aim')} aim  ${k('reload')} reload  ${k('fireMode')} mode  ${k('bayonet')} melee  ${k('gadget')} gadget | ${k('primary')}/${k('secondary')}/${k('melee')}/${k('swap')} weapon  ${k('holster')} conceal | ${k('interact')} door / hold ${k('interact')} use\n${keysHelp} | F1 debug\n` +
      `Pad: LS move  RS aim  ${pd('fire')} shoot  ${pd('aim')} aim  ${pd('sprint')} sprint  ${pd('sneak')} sneak | ${pd('interact')} use  ${pd('reload')} reload  ${pd('swap')} swap  ${pd('bayonet')} melee  ${pd('kick')} kick  ${pd('gadget')} gadget  ${pd('fireMode')} mode | ${pd('map')} map  ${pd('back')} back`;
    const onScreen = this.keysOnScreen();
    if (onScreen !== 'notes') {
      const help = this.add
        .text(CONFIG.view.width - 8, 8, this.keysHelp, { align: 'right', fontFamily: 'monospace', fontSize: '11px', color: '#888888' })
        .setOrigin(1, 0)
        .setScrollFactor(0)
        .setDepth(1000);
      if (onScreen === 'start') this.tweens.add({ targets: help, alpha: 0, delay: CONFIG.mission.briefingMs, duration: 600 });
    }
    const s = this.seed;
    this.seedLine = `SEED ${formatSeed(s)}  ${DIFFICULTIES[s.difficulty]} · ${missionType(s.mission).name}`;
    if (!this.coop) this.add
      .text(
        CONFIG.view.width - 8,
        CONFIG.view.height - 8,
        this.mode === 'range' ? 'FIRING RANGE\nunlimited ammo' :
        this.cornerText(),
        { ...style, align: 'right' },
      )
      .setPadding(6, 4, 6, 4)
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(1000);
    this.banner = this.add
      .text(CONFIG.view.width / 2, CONFIG.view.height / 2, '', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
        align: 'center',
      })
      .setPadding(28, 22, 28, 22)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1001)
      .setVisible(false);
    this.debugGfx = this.add.graphics().setDepth(7);
    this.debugText = this.add
      .text(8, this.coop ? 100 : 8, '', { fontFamily: 'monospace', fontSize: '13px', color: '#9cff9c', backgroundColor: '#000000aa' })
      .setPadding(6, 4, 6, 4)
      .setScrollFactor(0)
      .setDepth(1000);
  }

  // ---------------------------------------------------------------- frame

  update(_time: number, deltaMs: number): void {
    if (this.isGuest) return this.guestUpdate(deltaMs);
    if (this.sceneOpen) return; // Baal is talking
    if (!this.benchOpen) this.handleActions();
    const dt = Math.min(deltaMs, 100) / 1000;
    if (this.resultShown || this.benchOpen) {
      // The world is frozen on the result screen and at the range bench. On the first, everyone still
      // takes their pose: it shows guards you never saw, and whoever just died has yet to fall.
      if (this.resultShown) this.animateFigures(dt);
      return;
    }
    this.elapsed += dt;

    this.forEachPlayer((p) => {
      p.char.pos = { x: p.body.center.x, y: p.body.center.y };
      p.aimPoint = this.currentAim();
    });
    for (const e of this.enemies) e.guard.char.pos = { x: e.body.center.x, y: e.body.center.y };
    if (this.hostage) this.hostage.char.pos = { x: this.hostage.body.center.x, y: this.hostage.body.center.y };
    for (const c of this.allCharacters()) {
      if (c.downFor > 0) {
        c.downFor = Math.max(0, c.downFor - dt);
        if (c.downFor === 0 && c.alive) this.afterHit(c); // back on their feet
      }
      // A tranquilizer dart takes a moment, then they sleep.
      if (c.sedate > 0 && c.alive) {
        c.sedate = Math.max(0, c.sedate - dt);
        if (c.sedate === 0) {
          c.downFor = Math.max(c.downFor, CONFIG.firearms.tranq.sleep);
          if (c.team === 'enemy') this.knockedDown.add(c);
          this.floatText({ x: c.pos.x, y: c.pos.y - 14 }, 'ASLEEP', '#7fd3ff');
          this.afterHit(c);
        }
      }
    }
    this.updateDowned(dt);
    this.forEachPlayer((p) => {
      p.meleeCooldown = Math.max(0, p.meleeCooldown - dt);
      if (this.mode === 'range') {
        // Unlimited ammo: the reserve is topped up as you shoot.
        for (const g of Object.values(p.guns)) g.gun.reserve = Math.max(g.gun.reserve, CONFIG.range.rounds);
      }
      if (p.char.alive && p.char.downFor <= 0) this.updatePlayer(dt, p.aimPoint);
      else p.body.setVelocity(0, 0);
    });
    for (const p of this.players) this.updateDrag(p);

    // Slow motion: the world runs slower, you do not.
    this.slowCooldown = Math.max(0, this.slowCooldown - dt);
    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    this.pulseFor = Math.max(0, this.pulseFor - dt);
    this.slowFor = Math.max(0, this.slowFor - dt);
    this.updateHeartbeat();
    this.worldScale = this.slowFor > 0 ? CONFIG.upgrades.slowmo.scale : 1;
    const wdt = dt * this.worldScale;
    if (this.timeLeft !== null && this.mission.status === 'active') {
      this.timeLeft -= wdt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        failMission(this.mission, 'Ran out of time');
      }
    }

    for (const c of this.civilians) c.civ.char.pos = { x: c.body.center.x, y: c.body.center.y };
    for (const e of this.enemies) this.updateEnemy(e, wdt);
    this.updateCameras(wdt);
    this.updateKeycard();
    for (const c of this.civilians) this.updateCivilianView(c, wdt);
    const guards = this.enemies.map((e) => e.guard);
    if (this.mode !== 'range') this.updateEvidence(guards, wdt);
    propagateAlerts(guards, CONFIG.ai.allyAlertRadius, this.rng);
    shareContacts(guards, CONFIG.ai.shareRadius);
    coordinateSquads(guards, this.world, CONFIG.ai, wdt);
    if (this.enemies.some((e) => e.guard.char.alive && e.guard.state === 'alert')) {
      raiseAlarm(this.mission);
      if (!this.alarmSounded) {
        this.alarmSounded = true;
        this.snd.alarm();
      }
    }
    this.updateObjective(wdt);
    this.updateStory();
    this.updateGadget(dt, wdt);
    this.checkWipeout();
    this.updateBullets(wdt);
    this.forEachPlayer((p) => isStanding(p.down) && this.updatePickups());
    this.noises = this.noises.filter((n) => (n.age += deltaMs) < CONFIG.noise.debugDisplayMs);

    this.drawFrame(dt);
    this.updateWords(dt);
    this.checkEnd();
    if (this.debugVisible) this.drawDebug();
    if (this.isHost) this.hostTick(deltaMs);
  }

  /**
   * Everything drawn from the state of the world each frame: bodies, the camera, vision, light,
   * bullets, markers and the HUD. A guest online draws only this (its state comes from the host).
   */
  protected drawFrame(dt: number, bullets: BulletLine[] = this.bulletLines()): void {
    this.updateMusic(dt);
    this.updateShields();
    this.drawCameras();
    this.drawLasers();
    this.forEachPlayer((p) => {
      p.view.setPosition(p.char.pos.x, p.char.pos.y);
      p.view.setRotation(p.char.facing + this.swayNow());
    });
    if (this.split) {
      // A split screen: each view follows its own player along their aim, or, once they are out,
      // whoever it watches now.
      for (const v of this.views) {
        const f = this.viewFocus(v);
        const at = f === v.slot ? this.as(f, () => this.lookPoint()) : f.char.pos;
        v.target?.setPosition(at.x, at.y);
      }
    } else if (this.sharedScreen) {
      // One screen for both: the middle of everyone still in the mission, no look-ahead
      // (it would push the other player off screen). Spread out, and the camera zooms out to keep
      // everyone in view.
      const here = this.inMission().map((p) => p.char.pos);
      const framed = here.length ? here : this.players.map((p) => p.char.pos);
      const at = framePoint(framed);
      this.camTarget.setPosition(at.x, at.y);
      const cam = this.cameras.main;
      const want = frameZoom(framed, CONFIG.coop.leash, CONFIG.coop.zoomMin);
      const z = cam.zoom / RES; // how far out it is, 1 = normal
      cam.setZoom(RES * (z + (want - z) * Math.min(1, CONFIG.coop.zoomRate * dt)));
    } else if (this.cameraFocus() !== this.local) {
      // Out of the round: watch someone still in it.
      const f = this.cameraFocus().char.pos;
      this.camTarget.setPosition(f.x, f.y);
    } else {
      const at = this.lookPoint(); // this browser's player: the camera follows them
      this.camTarget.setPosition(at.x, at.y);
    }
    // Phaser's follow closes a share of the gap each frame: scaled by the frame's length, the camera
    // keeps the same pace at any frame rate (it trailed behind you when the frame rate dropped).
    if (dt > 0) {
      const lerp = followLerp(CONFIG.camera.lerp, dt);
      for (const cam of this.worldCams()) cam.setLerp(lerp, lerp);
    }

    this.updateVision();
    this.animateFigures(dt);
    this.drawBleeding(dt);
    this.drawLaserAndLight();
    this.lightMap?.update(dt * 1000, (cam) => this.liveLights(cam));
    this.drawBullets(bullets);
    this.drawIndicators();
    this.forEachPlayer(() => this.drawBodyDiagram());
    this.drawMap();
    this.drawModifiers(dt);
    this.forEachPlayer((p) => this.drawCrosshair(p.aimPoint));
    this.forEachPlayer(() => this.updateHud());
  }

  /** Where `me`'s camera looks: a little along their aim; aiming pushes it further, scopes further still. */
  protected lookPoint(): Vec2 {
    const aim = this.aimPoint;
    const held = this.held;
    const look = this.aimT > 0 && held ? CONFIG.camera.aimLookAhead + (CONFIG.firearms.aimLook * (1 + held.stats.zoom) - CONFIG.camera.aimLookAhead) * this.aimT : CONFIG.camera.aimLookAhead;
    return { x: this.player.pos.x + (aim.x - this.player.pos.x) * look, y: this.player.pos.y + (aim.y - this.player.pos.y) * look };
  }

  // ---------------------------------------------------------------- your vision

  /** How far and how wide you see right now. In a blackout only your light (or thermal) reaches. */
  protected visionCfg(): VisionConfig {
    const v = CONFIG.vision;
    const ts = CONFIG.tileSize;
    const cfg: VisionConfig = { fov: (v.fov * Math.PI) / 180, range: v.range * ts, nearRadius: v.nearRadius * ts, rayStep: (v.rayStepDeg * Math.PI) / 180 };
    if (this.darkRT) {
      // You see what your light shows: the glow around you, and the flashlight beam if you have one.
      const s = this.held?.stats;
      const b = CONFIG.modifiers.blackout;
      cfg.nearRadius = b.lightRadius * ts;
      if (s?.thermal) return cfg;
      if (s?.flashlight) {
        cfg.fov = 0.7;
        cfg.range = b.flashlightReach * ts;
      } else {
        cfg.range = cfg.nearRadius;
      }
    }
    cfg.range *= this.extraVisionMul();
    return cfg;
  }

  /**
   * Hide everyone nobody can see and cut what can be seen out of the fog, for each screen: on one
   * screen what any of its players sees (co-op: either of you; online Rivals: your side), on a
   * split screen each view its own side's. Whatever one view's side cannot see is kept out of that
   * view's camera. F1, the result screen and a mission with nobody left in it show all.
   */
  protected updateVision(): void {
    const ts = CONFIG.tileSize;
    const roomW = this.room.widthPx;
    const roomH = this.room.heightPx;
    // Each screen: who it watches, its fog and wall cut-outs, and its camera's id (0 on one
    // screen: there is no other camera to hide anything from).
    const screens = this.split
      ? this.views.map((v) => ({ focus: this.viewFocus(v), bit: v.cam.id, fog: v.fog, walls: v.walls }))
      : [{ focus: this.cameraFocus(), bit: 0, fog: this.fogMaskGfx, walls: this.wallMaskGfx }];
    for (const p of this.players) p.visionPoly = null;
    const closedDoors = new Set<number>();
    for (const dv of this.doors) {
      if (!dv.open) closedDoors.add(Math.floor(dv.door.rect.y / ts) * this.room.cols + Math.floor(dv.door.rect.x / ts));
    }
    // Each player's eyes, worked out once however many screens look through them.
    type Eye = { o: Vec2; f: number; cfg: VisionConfig; near: Rect[]; poly: Vec2[]; walls: number[] };
    const eyes = new Map<PlayerSlot, Eye>();
    const eyeOf = (p: PlayerSlot): Eye => {
      let e = eyes.get(p);
      if (e) return e;
      const cfg = this.as(p, () => this.visionCfg());
      const o = p.char.pos;
      const near = nearbyBlockers(o, cfg.range + ts, this.blockers);
      const poly = visionPolygon(o, p.char.facing, cfg, near);
      p.visionPoly = poly;
      // Walls and closed doors: every such tile a sight line ends on is shown whole (plus what lies
      // inside the view, such as open doors), so they never show up half drawn.
      const walls: number[] = [];
      for (const q of poly) {
        const d = Math.hypot(q.x - o.x, q.y - o.y) || 1;
        const c = Math.floor((q.x + ((q.x - o.x) / d) * 2) / ts);
        const r = Math.floor((q.y + ((q.y - o.y) / d) * 2) / ts);
        if (this.room.isWall(c, r) || closedDoors.has(r * this.room.cols + c)) walls.push(r * this.room.cols + c);
      }
      e = { o, f: p.char.facing, cfg, near, poly, walls };
      eyes.set(p, e);
      return e;
    };
    const sights = screens.map((s) => {
      const viewers = this.viewersFor(s.focus);
      const all = this.debugVisible || this.revealAll || !viewers.length;
      const seeing = all ? [] : viewers.map(eyeOf);
      const seeAt = (pos: Vec2, r: number) => all || seeing.some((e) => canSee(e.o, e.f, pos, r, e.cfg, e.near));
      return { ...s, all, eyes: seeing, seeAt, see: (c: Character) => seeAt(c.pos, c.hitRadius) };
    });
    type Sight = (typeof sights)[number];
    // Shown if any screen sees it; kept out of the cameras of those that do not.
    const shownTo = (seen: (s: Sight) => boolean) => {
      let any = false;
      let hidden = 0;
      for (const s of sights) {
        if (seen(s)) any = true;
        else hidden |= s.bit;
      }
      return { any, hidden };
    };
    const show = (c: Character, view: Phaser.GameObjects.Container, marker?: Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown }) => {
      const { any, hidden } = shownTo((s) => s.see(c));
      if (any) this.seen.add(c);
      view.setVisible(any);
      hideFromCameras(view, hidden);
      if (marker) {
        marker.setVisible(any && c.alive);
        hideFromCameras(marker, hidden);
      }
    };
    this.seen.clear();
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (c.deathCause === 'escaped') continue;
      if (this.evidence.hidden.has(c)) {
        e.view.setVisible(false);
        e.marker.setVisible(false);
        continue;
      }
      show(c, e.view, e.marker);
    }
    for (const cv of this.civilians) {
      if (cv.civ.state === 'escaped') continue;
      show(cv.civ.char, cv.view, cv.marker);
    }
    if (this.hostage) show(this.hostage.char, this.hostage.view);
    for (const d of this.drops) {
      const { any, hidden } = shownTo((s) => s.seeAt(d.pos, 4));
      d.view.setVisible(any);
      hideFromCameras(d.view, hidden);
    }
    // Players: Rivals keeps the other sides from a screen that cannot see them.
    for (const p of this.players) {
      const { any, hidden } = shownTo((s) => s.all || this.playerShown(p, s.focus, s.see));
      if (p.view.visible !== any) p.view.setVisible(any);
      hideFromCameras(p.view, hidden);
      if (p.crosshair) hideFromCameras(p.crosshair, hidden);
    }
    // The fog, and the walls drawn: each screen's cut-outs. Sight polygons are star-shaped around
    // the eye, so they go in as triangle fans (no triangulating them again for every masked object).
    let fog = false;
    for (const s of sights) {
      const g = s.fog;
      const wg = s.walls;
      g.clear();
      wg.clear();
      g.fillStyle(0xffffff, 1);
      wg.fillStyle(0xffffff, 1);
      if (s.all) {
        wg.fillRect(0, 0, roomW, roomH);
        if (this.split) g.fillRect(0, 0, roomW, roomH); // this view only: no fog
        continue;
      }
      fog = true;
      const shown = new Set<number>();
      for (const e of s.eyes) {
        fillFan(g, e.o, e.poly);
        fillFan(wg, e.o, e.poly);
        for (const k of e.walls) {
          if (shown.has(k)) continue;
          shown.add(k);
          wg.fillRect((k % this.room.cols) * ts, Math.floor(k / this.room.cols) * ts, ts, ts);
        }
      }
    }
    this.fogRect.setVisible(fog);
  }

  /** Your aim wobble right now, in radians: the weapon's sway, wounds, armor and bipod. */
  protected swayNow(): number {
    const g = this.held;
    if (!g) return 0;
    let sway = g.stats.sway * this.armorPen.swayMul * this.extraSwayMul();
    if (g.stats.bipod && this.stillFor >= g.stats.bipod.after) sway *= 1 + g.stats.bipod.sway;
    return aimSway(this.elapsed, sway, this.player.wounds, CONFIG.wounds, this.player.swayPhase, g.stats.woundSway);
  }

  /** Current spread of your held gun, full cone in degrees. */
  protected spreadNow(holdSpread = 0): number {
    const g = this.held;
    if (!g) return 0;
    const s = g.stats;
    const moving = Math.hypot(this.playerBody.velocity.x, this.playerBody.velocity.y) > 20;
    let mods = holdSpread;
    if (moving) mods += s.movingSpread;
    if (this.aimT === 0) mods += s.hipSpread; // lasers help from the hip
    const aimMul = 1 + (CONFIG.firearms.aimedSpreadMul - 1) * this.aimT;
    if (this.darkRT && !s.nightSight && !s.flashlight && !s.thermal) mods += CONFIG.modifiers.blackout.noNightSightSpread;
    return (s.spread * (1 + mods) * aimMul + g.gun.bloom) * woundSpreadMul(this.player.wounds, CONFIG.wounds);
  }

  protected updatePlayer(dt: number, aim: Vec2): void {
    const input: MoveInput = {
      up: this.actHeld('moveUp'),
      down: this.actHeld('moveDown'),
      left: this.actHeld('moveLeft'),
      right: this.actHeld('moveRight'),
      stick: this.me.remote ? { ...this.me.remote.stick } : this.pad.left(),
    };
    const moving = input.up || input.down || input.left || input.right || input.stick!.x !== 0 || input.stick!.y !== 0;
    const g = this.held;
    const aimHeld = this.actHeld('aim');
    const wasSprinting = this.sprinting;
    // A torso wound (bleeding) or a gut shot stops you sprinting until it is treated.
    this.sprinting = moving && this.actHeld('sprint') && !aimHeld && canSprint(this.player.wounds) && !this.me.dragging;
    if (this.sprinting) this.sneaking = false;
    if (wasSprinting && !this.sprinting && g) raise(g.gun, g.stats); // lowered while sprinting
    const aiming = !!g && aimHeld && !this.sprinting;
    this.aimT = aiming ? Math.min(1, this.aimT + dt / Math.max(0.01, g!.stats.settle / g!.stats.handling)) : 0;

    // ---- movement: mode, armor, weapon weight, aiming, leg wounds
    const pc = CONFIG.player;
    const mode = this.sprinting ? pc.sprintMul : this.sneaking ? pc.sneakMul : 1;
    // Every gun you carry weighs on you, not just the one in your hands (a dropped one stops counting).
    const carried = Object.values(this.guns).reduce((kg, x) => kg + (x?.stats.weight ?? 0), 0);
    const weight = weightSpeedMul(carried, CONFIG.firearms.weightFreeKg, CONFIG.firearms.weightPerKg);
    const aimMul = aiming ? pc.aimMoveMul : 1 + (g?.stats.notAimingMove ?? 0);
    const drag = this.me.dragging ? CONFIG.evidence.dragSpeedMul : 1;
    const base = { ...pc, maxSpeed: pc.maxSpeed * mode * weight * aimMul * drag * this.armorPen.speedMul * this.extraSpeedMul() };
    const params = woundedMoveParams(base, this.player.wounds, CONFIG.wounds);
    // Read back the body velocity so wall collisions (which zero it) are respected.
    const v = stepVelocity(this.playerBody.velocity, input, params, dt);
    const kick = stumble(v, this.player.wounds, CONFIG.wounds, this.rng, dt);
    let vel = { x: v.x + (kick?.x ?? 0), y: v.y + (kick?.y ?? 0) };
    if (this.sharedScreen) {
      // One screen: you cannot wander off further than the camera can show you both, zoomed all the way out.
      const others = this.inMission().filter((p) => p !== this.me).map((p) => p.char.pos);
      vel = leashVelocity(this.player.pos, vel, others, zoomedLeash(CONFIG.coop.leash, CONFIG.coop.zoomMin), dt);
    }
    this.playerBody.setVelocity(vel.x, vel.y);
    const speed = Math.hypot(v.x, v.y);
    this.stillFor = speed < 10 ? this.stillFor + dt : 0;

    // ---- footsteps make noise, louder when sprinting and in heavy armor
    if (speed > 20) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = pc.footsteps.interval;
        this.footstep(this.sneaking ? 0.3 : this.sprinting ? 1.2 : 0.7);
        let tiles = (this.sprinting ? pc.footsteps.sprint : this.sneaking ? pc.footsteps.sneak : pc.footsteps.walk) * this.armorPen.noiseMul;
        if (this.upgrades.includes('silent')) tiles *= CONFIG.upgrades.silentMul;
        if (this.seed.params.includes('RAIN')) tiles *= CONFIG.modifiers.rain.footstepMul;
        this.emitNoise({ pos: { ...this.player.pos }, radius: tiles * CONFIG.tileSize, source: 'player', mundane: true });
      }
    } else {
      this.stepTimer = 0;
    }

    // ---- the aim follows the mouse, faster with better handling
    const want = Math.atan2(aim.y - this.player.pos.y, aim.x - this.player.pos.x);
    const turn = pc.turnRate * (g?.stats.handling ?? 1) * dt;
    this.player.facing = Phaser.Math.Angle.RotateTo(this.player.facing, want, turn);

    // ---- the trigger
    this.shotBuffer = Math.max(0, this.shotBuffer - dt);
    for (const other of Object.values(this.guns)) {
      if (other !== g) updateGun(other.gun, other.stats, { down: false, pressed: false }, dt, CONFIG.firearms.recovery);
    }
    if (!g) {
      // Weapons put away: fire takes the gun back out (the next press shoots).
      if (this.player.concealed && this.shotBuffer > 0) {
        this.shotBuffer = 0;
        this.draw(this.hand);
      }
      return;
    }
    if (this.me.dragging && (this.actHeld('fire') || this.shotBuffer > 0)) this.dropBody(this.me); // let go to shoot
    const down = this.actHeld('fire') && !this.sprinting;
    const pressed = this.shotBuffer > 0 && !this.sprinting;
    const r = updateGun(g.gun, g.stats, { down, pressed }, dt, CONFIG.firearms.recovery);
    if (pressed && (r.shots > 0 || r.empty || g.gun.burstLeft > 0)) this.shotBuffer = 0;
    for (let i = 0; i < r.shots; i++) {
      let recoil = g.stats.recoil * r.recoilMul;
      if (g.stats.bipod && this.stillFor >= g.stats.bipod.after) recoil *= 1 + g.stats.bipod.recoil;
      this.fireShot(this.player, g.stats, this.spreadNow(r.holdSpread), this.swayNow());
      g.gun.bloom = Math.min(CONFIG.firearms.maxBloom, g.gun.bloom + recoil);
      if (g.stats.suppressor) g.supShots += g.stats.wear;
    }
    if (r.empty) {
      this.shotBuffer = 0;
      this.snd.empty();
      if (startReload(g.gun, g.stats)) this.snd.reload();
      else this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 22 }, 'EMPTY', '#ff6b6b');
    }
  }

  protected updateEnemy(e: EnemyView, dt: number): void {
    if (this.mode === 'range') return this.updateTarget(e, dt);
    if (e === this.baal) {
      // Baal stays at his desk. He is unarmed.
      e.body.setVelocity(0, 0);
      return;
    }
    const g = e.guard;
    if (!g.char.alive) {
      e.body.setVelocity(0, 0);
      return;
    }
    const speedMul =
      (g.type.speedMul ?? 1) * CONFIG.wounds.leg.speedMulPerPoint ** g.char.wounds.leg * CONFIG.wounds.stomach.speedMulPerHit ** g.char.wounds.stomach;
    if (this.darkRT && !g.type.melee) {
      // In a blackout, a lit flashlight gives you away from further off. (Dogs go by nose and ear.)
      const lit = this.players.some((p) => p.char.alive && p.char.armed && p.guns[p.hand]?.stats.flashlight);
      const base = e.baseSight;
      g.type.sightRange = Math.max(base * CONFIG.modifiers.blackout.sightMul, lit ? CONFIG.modifiers.blackout.flashlightSpot * CONFIG.tileSize : 0);
    }
    // Given up but not out of it (hands up and not tied, or backing off and not yet running): with
    // nobody watching him, he may think better of it.
    const thought = secondThoughts(g, () => this.watched(g.char), dt, this.reputation, CONFIG.morale, CONFIG.ai.flee.backOff, this.rng);
    if (thought) {
      const above = { x: g.char.pos.x, y: g.char.pos.y - 16 };
      if (thought === 'rearm') this.floatText(above, 'GOES FOR HIS GUN', '#ff6b6b');
      else if (thought === 'fight') this.floatText(above, 'FIGHTS ON', '#ff6b6b');
      else this.floatText(above, 'HANDS UP', '#ffffff'); // caught going for it
    }
    const target = this.guardTarget(g);
    const wasReloading = g.gun?.reloading ?? 0;
    const out = updateGuard(g, target, this.world, CONFIG.ai, dt, speedMul);
    if (g.gun && g.gun.reloading > wasReloading) this.snd.reload(this.heard(g.char.pos)); // your moment
    out.velocity = { x: out.velocity.x * this.worldScale, y: out.velocity.y * this.worldScale };
    e.body.setVelocity(out.velocity.x, out.velocity.y);
    this.openDoorsInWay(g.char.pos, out.velocity);
    // Alone against you: nerves fray.
    if (g.state === 'alert' && g.seesTarget) {
      const near = CONFIG.morale.aloneRadius * CONFIG.tileSize;
      const allies = this.enemies.some(
        (o) => o !== e && o.guard.char.alive && !isBroken(o.guard) && Math.hypot(o.guard.char.pos.x - g.char.pos.x, o.guard.char.pos.y - g.char.pos.y) <= near,
      );
      if (!allies) this.shake(e, CONFIG.morale.alonePerSecond * dt);
    }
    if (g.escaped) this.escaped(e);
    if (g.cornered) {
      // Every way out went past you: he gives up where he stands.
      g.cornered = false;
      this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 16 }, 'CORNERED', '#ffffff');
      this.dropWeapon(g.char);
    }
    if (g.rearmed) {
      // He went back for his gun and has it: off the floor and into his hands.
      g.rearmed = false;
      const i = this.drops.findIndex((d) => d.owner === g.char);
      if (i >= 0) {
        this.drops[i].view.destroy();
        this.drops.splice(i, 1);
      }
      this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 16 }, 'ARMED AGAIN', '#ff6b6b');
      this.redraw(g.char, e.gfx, e.palette);
    }
    const sway = aimSway(this.elapsed, e.stats.sway, g.char.wounds, CONFIG.wounds, g.char.swayPhase);
    if (g.type.melee) {
      // A dog hunting you barks, and the guards come to see what it has found.
      if (g.state === 'alert' && e.barkIn !== undefined) {
        e.barkIn -= dt;
        if (e.barkIn <= 0) {
          e.barkIn = CONFIG.dogs.barkEvery * this.rng.range(0.8, 1.2);
          this.emitNoise({ pos: { ...g.char.pos }, radius: CONFIG.dogs.barkRadius * CONFIG.tileSize, source: 'guard' });
          this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 18 }, 'WOOF', '#d9c19a');
        }
      }
      if (out.fire) this.dogBite(e, target);
    } else if (out.fire) {
      const spread = e.stats.spread * woundSpreadMul(g.char.wounds, CONFIG.wounds) + (g.type.extraSpread * 180) / Math.PI;
      this.fireShot(g.char, e.stats, spread, sway);
    }
    e.view.setPosition(g.char.pos.x, g.char.pos.y);
    e.view.setRotation(g.char.facing + sway);
  }

  /** Does a player on their feet have eyes on `c` (what they see on screen: their sight cone, or close by)? */
  protected watched(c: Character): boolean {
    return this.standing().some((p) => {
      const cfg = this.as(p, () => this.visionCfg());
      return canSee(p.char.pos, p.char.facing, c.pos, c.hitRadius, cfg, this.blockers);
    });
  }

  /**
   * Who a guard is after. Solo: you. Co-op: a player it can see (the nearest), else the one it
   * was after, else the nearest. Downed players are left alone; with nobody standing, nobody.
   */
  protected guardTarget(g: Guard): GuardTarget {
    if (this.letsYouBe(g)) return { pos: { ...this.player.pos }, alive: false };
    if (!this.coop) return this.discreet(g, this.player);
    const standing = this.standing().map((p) => p.char);
    const t = pickTarget(g.char.pos, standing, (c) => guardCanSee(g, c.pos, this.world, CONFIG.ai), this.guardTargets.get(g) ?? null);
    if (!t) return { pos: { ...this.player.pos }, alive: false };
    this.guardTargets.set(g, t.id);
    return this.discreet(g, t);
  }

  /**
   * Weapons concealed: does this guard take you for nobody worth shooting? Not a dog (it smells
   * the gun oil), not once he is after you, not with a body over your shoulder, not in Jericho's
   * lockdown, and not once your Fear is high enough that they know your face.
   */
  protected discreet(g: Guard, c: Character): GuardTarget {
    const slot = this.players.find((p) => p.char === c);
    const hidden =
      !!c.concealed && !c.armed && !g.type.melee && g.state !== 'alert' && !slot?.dragging && !this.level?.lockdown && this.reputation > -CONFIG.conceal.maxFear;
    return hidden ? { pos: c.pos, alive: c.alive, discreet: true } : c;
  }

  /** Guards and the hostage open closed doors they walk into; they do not close them behind them. */
  protected openDoorsInWay(pos: Vec2, velocity: Vec2): void {
    if (velocity.x === 0 && velocity.y === 0) return;
    for (const d of this.doors) {
      if (!d.open && Math.hypot(d.door.centre.x - pos.x, d.door.centre.y - pos.y) <= CONFIG.doors.guardOpenRadius) {
        this.setDoor(d, true);
      }
    }
  }

  protected allCharacters(): Character[] {
    return [
      ...this.players.map((p) => p.char),
      ...this.enemies.map((e) => e.guard.char).filter((c) => !this.evidence.hidden.has(c)), // stashed: out of reach
      ...this.civilians.map((c) => c.civ.char),
      ...(this.hostage ? [this.hostage.char] : []),
    ];
  }

  // ---------------------------------------------------------------- objectives

  /** What holding E would do right now, if anything. */
  protected interaction(): {
    kind: 'plant' | 'untie' | 'tie' | 'bug' | 'abort' | 'revive' | 'drag' | 'stash' | 'console' | 'pick' | 'fuse' | 'locker';
    at: Vec2;
    seconds: number;
    who?: EnemyView;
    mate?: PlayerSlot;
    door?: DoorView;
  } | null {
    if (!this.player.alive || this.mission.status !== 'active' || !isStanding(this.me.down)) return null;
    const near = (p: Vec2) => Math.hypot(p.x - this.player.pos.x, p.y - this.player.pos.y) <= CONFIG.mission.interactRadius;
    // Co-op: a downed teammate within reach comes first.
    const mate = this.players.find(
      (p) => p !== this.me && p.down.downed && this.canRevive(p) && Math.hypot(p.char.pos.x - this.player.pos.x, p.char.pos.y - this.player.pos.y) <= CONFIG.coop.reviveRadius * CONFIG.tileSize,
    );
    if (mate) return { kind: 'revive', at: mate.char.pos, seconds: CONFIG.coop.reviveSeconds, mate };
    // Dragging a body: the only thing to do is stash it in a closet (a tap of E drops it).
    const dragged = this.me.dragging;
    if (dragged) {
      const spot = nearestHideSpot(this.player.pos, this.hideSpots, CONFIG.evidence.stashRadius);
      return spot ? { kind: 'stash', at: spot, seconds: CONFIG.evidence.stashSeconds, who: dragged } : null;
    }
    const step = currentStep(this.mission).id;
    // Standing on the extraction pad before the job is done: hold E to abort for part of the fee.
    const exit = this.room.exit;
    if (exit && !readyToExtract(this.mission)) {
      const pad = { x: exit.x + exit.w / 2, y: exit.y + exit.h / 2 };
      if (Math.abs(this.player.pos.x - pad.x) <= exit.w / 2 + 4 && Math.abs(this.player.pos.y - pad.y) <= exit.h / 2 + 4) {
        return { kind: 'abort', at: pad, seconds: CONFIG.safety.abortSeconds };
      }
    }
    const bugAt = this.itemAt ?? this.room.objective;
    if (step === 'bug' && bugAt && Math.hypot(bugAt.x - this.player.pos.x, bugAt.y - this.player.pos.y) <= CONFIG.player.itemReach) {
      return { kind: 'bug', at: bugAt, seconds: CONFIG.mission.bugSeconds };
    }
    if (step === 'plant' && this.equipment && near(this.equipment.pos)) {
      return { kind: 'plant', at: this.equipment.pos, seconds: CONFIG.mission.plantSeconds };
    }
    if (step === 'free' && this.hostage && this.hostage.char.alive && near(this.hostage.char.pos)) {
      return { kind: 'untie', at: this.hostage.char.pos, seconds: CONFIG.mission.untieSeconds };
    }
    // The camera console: loop every camera in the building.
    const con = this.room.console;
    if (con && near(con) && this.cams.some((c) => cameraWorks(c))) {
      return { kind: 'console', at: con, seconds: CONFIG.cameras.consoleSeconds };
    }
    // Story levels: cut the power at a fuse box; refill at a gun locker.
    const fuse = this.storyMap && !this.fuseCut && !this.darkRT ? this.storyMap.fuses.map(([x, y]) => this.tileCentre(x, y)).find(near) : undefined;
    if (fuse) return { kind: 'fuse', at: fuse, seconds: CONFIG.campaign.fuseSeconds };
    const locker = this.lockerNear(near);
    if (locker) return { kind: 'locker', at: locker, seconds: CONFIG.campaign.lockerSeconds };
    // Tie up an enemy who has surrendered or is knocked down (not in the lockdown: only death counts).
    const who = this.enemies.find(
      (e) => !this.level?.lockdown && e.guard.char.alive && e.guard.state !== 'tied' && (e.guard.state === 'surrender' || e.guard.char.downFor > 0) && near(e.guard.char.pos),
    );
    if (who) return { kind: 'tie', at: who.guard.char.pos, seconds: CONFIG.morale.tieSeconds, who };
    // Pick up a body (or someone tied up) to drag it out of sight.
    const body = this.enemies.find((e) => this.draggable(e) && near(e.guard.char.pos));
    if (body) return { kind: 'drag', at: body.guard.char.pos, seconds: CONFIG.evidence.dragSeconds, who: body };
    // A locked door within reach: pick the lock (slow, quiet).
    const locked = this.doors.find(
      (d) => !d.open && d.lock === 'locked' && Math.hypot(d.door.centre.x - this.player.pos.x, d.door.centre.y - this.player.pos.y) <= CONFIG.doors.interactRadius,
    );
    if (locked) return { kind: 'pick', at: locked.door.centre, seconds: CONFIG.doors.pickSeconds, door: locked };
    return null;
  }

  protected updateObjective(dt: number): void {
    this.holdGfx.clear();
    this.forEachPlayer(() => this.updateHold(dt));
    // Downed players: a red ring that empties as they bleed out.
    for (const p of this.players) {
      if (!p.down.downed) continue;
      const t = p.down.bleedFor / CONFIG.coop.bleedOutSeconds;
      const at = p.char.pos;
      this.holdGfx.lineStyle(3, 0xff4d4d, 0.9);
      this.holdGfx.beginPath();
      this.holdGfx.arc(at.x, at.y, 15, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      this.holdGfx.strokePath();
    }
    this.updateObjectiveWorld(dt);
  }

  /** Hold use to plant, untie, tie up or revive, with a progress ring (for `me`). */
  protected updateHold(dt: number): void {
    const act = this.interaction();
    if (act && this.interactHeld()) {
      this.holdTime += dt;
      const t = Math.min(1, this.holdTime / act.seconds);
      this.holdGfx.lineStyle(4, 0xffffff, 0.9);
      this.holdGfx.beginPath();
      this.holdGfx.arc(act.at.x, act.at.y, 20, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      this.holdGfx.strokePath();
      if (t >= 1) {
        this.holdTime = 0;
        if (act.kind === 'plant') this.plantCharge();
        else if (act.kind === 'untie') this.freeHostage();
        else if (act.kind === 'bug') this.plantBug();
        else if (act.kind === 'abort') {
          this.aborted = true;
          failMission(this.mission, 'Aborted at the exit');
        }
        else if (act.kind === 'revive') this.revivePlayer(act.mate!);
        else if (act.kind === 'drag') this.startDrag(act.who!);
        else if (act.kind === 'stash') this.stashBody(act.who!, act.at);
        else if (act.kind === 'console') this.loopCameras(act.at);
        else if (act.kind === 'pick') this.pickLock(act.door!);
        else if (act.kind === 'fuse') this.cutPower(act.at);
        else if (act.kind === 'locker') this.refillAmmo(act.at);
        else this.tieUp(act.who!);
      }
    } else {
      this.holdTime = 0;
      if (act) {
        this.holdGfx.lineStyle(2, 0xffffff, 0.35);
        this.holdGfx.strokeCircle(act.at.x, act.at.y, 20);
      }
    }
  }

  /** The planted charge's fuse, and the freed hostage following you until they see the way out. */
  protected updateObjectiveWorld(dt: number): void {

    const eq = this.equipment;
    if (eq && eq.fuse !== null) {
      eq.fuse -= dt;
      eq.fuseText.setText(eq.fuse > 0 ? eq.fuse.toFixed(1) : '');
      if (eq.fuse <= 0) {
        eq.fuse = null;
        this.detonate(eq);
      }
    }

    const h = this.hostage;
    if (h && h.char.alive && h.freed && h.char.downFor <= 0) {
      const hc = CONFIG.mission.hostage;
      const speedMul = CONFIG.wounds.leg.speedMulPerPoint ** h.char.wounds.leg;
      const exit = this.room.exit;
      // Once they see the extraction they stop following and run for it.
      if (!h.escort.running && exit && this.mission.status === 'active' && seesRect(h.char.pos, exit, hc.sightRange * CONFIG.tileSize, (a, b) => hasLineOfSight(a, b, this.blockers))) {
        startRun(h.escort);
        this.floatText({ x: h.char.pos.x, y: h.char.pos.y - 22 }, 'RUNNING FOR THE EXTRACTION', '#8fe388');
      }
      const lead = this.nearestPlayer(h.char.pos, this.standing()) ?? this.player;
      const v =
        h.escort.running && exit
          ? updateRun(h.escort, h.char.pos, exit, this.world.findPath, { runSpeed: hc.runSpeed, waypointReach: CONFIG.ai.waypointReach }, speedMul)
          : updateEscort(h.escort, h.char.pos, lead.pos, this.world.findPath, { ...hc, waypointReach: CONFIG.ai.waypointReach }, speedMul);
      h.body.setVelocity(v.x * this.worldScale, v.y * this.worldScale);
      this.openDoorsInWay(h.char.pos, v);
      if (v.x !== 0 || v.y !== 0) h.char.facing = Math.atan2(v.y, v.x);
    } else if (h) {
      h.body.setVelocity(0, 0);
    }
    if (h) h.view.setPosition(h.char.pos.x, h.char.pos.y).setRotation(h.char.facing);
  }

  protected plantCharge(): void {
    const eq = this.equipment!;
    completeStep(this.mission, 'plant');
    eq.fuse = CONFIG.mission.fuseSeconds;
    this.moment('plant', eq.pos);
    this.floatText(eq.pos, 'CHARGE SET', '#ff5555');
  }

  /** The blast: loud, and it kills anyone in the open nearby, you included. */
  protected detonate(eq: EquipmentView): void {
    const r = CONFIG.mission.blastRadius;
    this.fadeCircle(eq.pos.x, eq.pos.y, r, 0xffc04d, 0.8, 1.4, 450);
    this.shakeCam(350, 0.02);
    this.blastLight(eq.pos);
    this.snd.explosion(this.heard(eq.pos));
    this.stain(eq.pos.x, eq.pos.y, r * 0.6, 0x111111, 0.7);
    this.moment('detonate', eq.pos);
    for (const c of this.allCharacters()) {
      if (!c.alive || Math.hypot(c.pos.x - eq.pos.x, c.pos.y - eq.pos.y) > r) continue;
      if (!hasLineOfSight(eq.pos, c.pos, this.room.walls)) continue;
      c.alive = false;
      c.deathCause = 'Caught in the blast';
      if (!this.isPlayer(c)) this.recordKill(c);
      this.afterHit(c);
    }
    this.emitNoise({ pos: eq.pos, radius: CONFIG.mission.blastNoiseRadius, source: 'impact' });
    completeStep(this.mission, 'detonate');
    this.storyMoment('detonate');
  }

  protected plantBug(): void {
    const at = this.itemAt ?? this.room.objective!;
    completeStep(this.mission, 'bug');
    this.moment('bug', at);
    this.storyMoment('bug');
    this.floatText(at, 'BUG PLANTED', '#7fd3ff');
  }

  /** Wipe out: done when nobody in the building is still able and willing to fight. */
  protected checkWipeout(): void {
    if (currentStep(this.mission).id !== 'clear') return;
    if (this.level?.lockdown) {
      if (!this.enemies.some((e) => e.guard.char.alive)) completeStep(this.mission, 'clear');
      return;
    }
    const fighting = this.enemies.some((e) => e.guard.char.alive && !isBroken(e.guard) && e.guard.char.downFor <= 0);
    const standing = this.enemies.some((e) => e.guard.char.alive && e.guard.state !== 'tied' && e.guard.state !== 'surrender');
    if (!fighting && !standing) completeStep(this.mission, 'clear');
  }

  // ---------------------------------------------------------------- gadgets (G)

  /** G pressed: throw, fire the taser. A medkit is held instead (see updateGadget). */
  protected useGadget(): void {
    if (!this.player.alive || this.player.downFor > 0 || this.resultShown || !this.gadget) return;
    const say = (t: string) => this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, t, '#bbbbbb');
    const name = GADGET[this.gadget].name;
    if (this.gadgetLeft <= 0) return say(this.gadget === 'taser' ? 'Taser out of cartridges' : `No ${name.toLowerCase()} left`);
    if (this.gadget === 'frag' || this.gadget === 'flash') this.throwGrenade(this.gadget);
    else if (this.gadget === 'taser') this.fireTaser();
    else if (this.gadget === 'breach') this.plantDoorCharge();
  }

  /** Grenade fuses, your flashbang glare, and holding G with a medkit. */
  protected updateGadget(dt: number, wdt: number): void {
    for (const g of this.grenades) {
      g.fuse -= wdt;
      if (g.fuse <= 0) this.burst(g);
    }
    this.grenades = this.grenades.filter((g) => g.fuse > 0);
    this.forEachPlayer(() => this.updatePlayerGadget(dt));
    // One screen: it whites out for whoever is most dazzled. A split screen: each view for its own player.
    const whiteOut = (s: number) => Math.min(1, s / CONFIG.gadgets.flash.blindSeconds) * 0.97;
    if (this.split) for (const v of this.views) v.blind?.setAlpha(whiteOut(v.slot.blindFor));
    else this.blindRect.setAlpha(whiteOut(this.online ? this.local.blindFor : Math.max(...this.players.map((p) => p.blindFor))));
  }

  /** Taser cooldown, flash blindness and holding a medkit (for `me`). */
  protected updatePlayerGadget(dt: number): void {
    this.taserCooldown = Math.max(0, this.taserCooldown - dt);
    if (this.blindFor > 0) this.blindFor = Math.max(0, this.blindFor - dt);

    const m = CONFIG.gadgets.medkit;
    const canHeal = this.gadget === 'medkit' && this.gadgetLeft > 0 && this.player.alive && this.player.downFor <= 0 && !this.sprinting && isStanding(this.me.down);
    if (canHeal && this.actHeld('gadget')) {
      this.medHold += dt;
      const t = Math.min(1, this.medHold / m.seconds);
      const p = this.player.pos;
      this.holdGfx.lineStyle(4, 0x8fe388, 0.9);
      this.holdGfx.beginPath();
      this.holdGfx.arc(p.x, p.y, 22, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      this.holdGfx.strokePath();
      if (t >= 1) {
        this.medHold = 0;
        this.gadgetLeft--;
        this.gadgetUsed++;
        useMedkit(this.player.wounds, m.heals);
        this.afterHit(this.player);
        this.floatText({ x: p.x, y: p.y - 24 }, 'PATCHED UP', '#8fe388');
      }
    } else {
      this.medHold = 0;
    }
  }

  /** Throw a grenade at the cursor: it stops short of walls and goes off when the fuse runs out. */
  protected throwGrenade(kind: 'frag' | 'flash'): void {
    const c = CONFIG.gadgets;
    const ts = CONFIG.tileSize;
    const aim = this.aimPoint;
    const o = this.player.pos;
    const want = Math.hypot(aim.x - o.x, aim.y - o.y);
    const a = Math.atan2(aim.y - o.y, aim.x - o.x);
    const d = Math.min(c[kind].range * ts, want);
    const end = { x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d };
    const t = segmentWallsT(o, end, this.blockers);
    const reach = t === null ? d : Math.max(0, t * d - 8); // bounce back off the wall a little
    const at = { x: o.x + Math.cos(a) * reach, y: o.y + Math.sin(a) * reach };
    const fig = this.figures.get(this.player)?.fig;
    if (fig instanceof HumanFigure) fig.throw();
    const view = this.grenadeView(kind, o, at);
    this.grenades.push({ id: this.grenadeSeq++, from: { ...o }, kind, pos: at, fuse: c[kind].fuse, view, thrower: this.player });
    this.gadgetLeft--;
    this.gadgetUsed++;
  }

  /** A grenade on its way from `from` to `to`, tumbling as it goes. */
  protected grenadeView(kind: Grenade['kind'], from: Vec2, to: Vec2): Grenade['view'] {
    const view =
      this.thing(kind === 'breach' ? 'charge' : kind, from.x, from.y, 6) ??
      this.add.circle(from.x, from.y, 4, levelColor(kind === 'frag' ? 0x556b2f : 0xe0e0e0)).setStrokeStyle(1, 0x000000).setDepth(6);
    const reach = Math.hypot(to.x - from.x, to.y - from.y);
    const duration = (reach / (CONFIG.gadgets.throwSpeed * CONFIG.tileSize)) * 1000;
    this.tweens.add({ targets: view, x: to.x, y: to.y, rotation: kind === 'breach' ? 0 : (reach / CONFIG.tileSize) * 2.2, duration, ease: 'Quad.easeOut' });
    return view;
  }

  /** A grenade goes off. Walls (and closed doors) shield whoever is behind them. */
  protected burst(g: Grenade): void {
    g.view.destroy();
    if (g.kind === 'breach') return this.blowDoor(g);
    if (g.kind === 'frag') return this.blastAt(g.pos, CONFIG.gadgets.frag, g.thrower, { self: 'Caught in your own grenade', mate: "A teammate's grenade", enemy: 'Grenade' });
    this.flashAt(g.pos, CONFIG.gadgets.flash);
  }

  /**
   * An explosion: whoever it can reach dies close in and is hit by shrapnel further out (tiles).
   * `cause` is what it says killed the thrower, another player, or anyone else.
   */
  protected blastAt(p: Vec2, f: { lethalRadius: number; woundRadius: number; noise: number }, thrower: Character, cause: { self: string; mate: string; enemy: string }): void {
    const ts = CONFIG.tileSize;
    const inSight = (c: Character, r: number) => Math.hypot(c.pos.x - p.x, c.pos.y - p.y) <= r && hasLineOfSight(p, c.pos, this.blockers);
    this.fadeCircle(p.x, p.y, f.lethalRadius * ts, 0xffc04d, 0.8, 1.6, 400);
    this.shakeCam(260, 0.014);
    this.blastLight(p);
    this.snd.explosion(this.heard(p));
    this.stain(p.x, p.y, f.lethalRadius * ts * 0.5, 0x111111, 0.6);
    for (const c of this.allCharacters()) {
      if (!c.alive || !inSight(c, f.woundRadius * ts) || this.untouchable(c)) continue;
      const e = this.enemies.find((x) => x.guard.char === c);
      if (Math.hypot(c.pos.x - p.x, c.pos.y - p.y) <= f.lethalRadius * ts) {
        c.alive = false;
        c.deathCause = c === thrower ? cause.self : this.isPlayer(c) ? cause.mate : cause.enemy;
        if (!this.isPlayer(c)) this.recordKill(c);
        this.splatter(c.pos, 3);
      } else {
        // Shrapnel: wounds, not death.
        const w = CONFIG.wounds;
        c.wounds.leg = Math.min(w.leg.maxPoints, c.wounds.leg + 2);
        c.wounds.arm = Math.min(w.arm.maxPoints, c.wounds.arm + 1);
        c.wounds.bleed += 2;
        for (const id of ['legL', 'armR']) if (!c.wounds.zones.includes(id)) c.wounds.zones.push(id);
        this.floatText(c.pos, 'SHRAPNEL', '#ffbb55');
        if (e) {
          onAttacked(e.guard, thrower.pos);
          this.shake(e, CONFIG.morale.wounded);
        }
      }
      this.afterHit(c);
    }
    this.emitNoise({ pos: p, radius: f.noise * ts, source: 'impact' });
  }

  /** A flash and a bang: every enemy who can see it is stunned, and nobody is hurt. */
  protected flashAt(p: Vec2, f: { radius: number; stun: number; noise: number; blindRadius: number; blindSeconds: number }): void {
    const ts = CONFIG.tileSize;
    const inSight = (c: Character, r: number) => Math.hypot(c.pos.x - p.x, c.pos.y - p.y) <= r && hasLineOfSight(p, c.pos, this.blockers);
    this.fadeCircle(p.x, p.y, f.radius * ts, 0xffffff, 0.7, 1, 500);
    this.blastLight(p, 0xffffff);
    this.snd.flashbang(this.heard(p));
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (!c.alive || e.guard.state === 'tied' || !inSight(c, f.radius * ts)) continue;
      c.downFor = Math.max(c.downFor, f.stun);
      this.knockedDown.add(c);
      this.floatText(c.pos, 'STUNNED', '#ffffff');
      this.shake(e, CONFIG.morale.knockedDown);
      this.afterHit(c);
    }
    for (const c of this.civilians) if (c.civ.char.alive && inSight(c.civ.char, f.radius * ts)) frighten(c.civ, this.reputation, CONFIG.civilians, this.civWorld);
    for (const pl of this.players) {
      if (!pl.char.alive || !inSight(pl.char, f.blindRadius * ts)) continue;
      pl.blindFor = f.blindSeconds;
      pl.aimT = 0;
    }
    this.emitNoise({ pos: p, radius: f.noise * ts, source: 'impact' });
  }

  /** The taser: the first person along your aim, within reach and not behind a wall, drops. */
  protected fireTaser(): void {
    const t = CONFIG.gadgets.taser;
    if (this.taserCooldown > 0) return;
    this.taserCooldown = t.cooldown;
    this.gadgetLeft--;
    const ts = CONFIG.tileSize;
    const o = this.player.pos;
    const a = this.player.facing + this.swayNow();
    const far = { x: o.x + Math.cos(a) * t.range * ts, y: o.y + Math.sin(a) * t.range * ts };
    const wallT = segmentWallsT(o, far, this.blockers) ?? 1;
    const stop = { x: o.x + (far.x - o.x) * wallT, y: o.y + (far.y - o.y) * wallT };
    let hit: Character | null = null;
    let hitT = Infinity;
    let hitAt = stop;
    for (const c of this.allCharacters()) {
      if (c === this.player || !c.alive || this.untouchable(c)) continue;
      const x = segmentCircle(o, stop, c.pos, c.hitRadius);
      if (x && x.tEnter < hitT) (hit = c), (hitT = x.tEnter), (hitAt = x.closest);
    }
    this.taserWire(o, hitAt);
    this.snd.blocked(0.5);
    this.emitNoise({ pos: { ...o }, radius: t.noise * ts, source: 'player' });
    if (!hit) return;
    if (shieldCovers(hit, o)) {
      // The darts hit the riot shield.
      this.floatText(hit.pos, 'SHIELD', '#bfe4ff');
      const se = this.enemies.find((x) => x.guard.char === hit);
      if (se) onAttacked(se.guard, this.player.pos);
      return;
    }
    hit.downFor = Math.max(hit.downFor, t.down);
    this.floatText(hit.pos, 'TASED', '#7fd3ff');
    const e = this.enemies.find((x) => x.guard.char === hit);
    if (e) {
      this.knockedDown.add(hit);
      onAttacked(e.guard, this.player.pos);
      this.shake(e, CONFIG.morale.knockedDown);
    }
    const civ = this.civilians.find((x) => x.civ.char === hit);
    if (civ) frighten(civ.civ, this.reputation, CONFIG.civilians, this.civWorld);
    this.afterHit(hit);
  }

  // ---------------------------------------------------------------- upgrades

  protected useUpgrade(id: string): void {
    if (!this.player.alive || this.resultShown || !this.upgrades.includes(id)) return;
    const u = CONFIG.upgrades;
    const ts = CONFIG.tileSize;
    const say = (t: string, c = '#7fd3ff') => this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, t, c);
    switch (id) {
      case 'kick': {
        const door = this.doors.find((d) => !d.open && Math.hypot(d.door.centre.x - this.player.pos.x, d.door.centre.y - this.player.pos.y) <= CONFIG.doors.interactRadius);
        if (!door) return say('No door to kick', '#bbbbbb');
        if (door.lock === 'security') return say('Reinforced: it will not give', '#bbbbbb');
        this.setDoor(door, true);
        this.shakeCam(120, 0.006, this.player);
        for (const e of this.enemies) {
          const c = e.guard.char;
          if (!c.alive || Math.hypot(c.pos.x - door.door.centre.x, c.pos.y - door.door.centre.y) > u.kick.range * ts) continue;
          c.downFor = u.kick.knockdown;
          this.knockedDown.add(c);
          this.floatText(c.pos, 'DOWN', '#7fd3ff');
          this.shake(e, CONFIG.morale.knockedDown);
        }
        this.emitNoise({ pos: { ...door.door.centre }, radius: u.kick.noise * ts, source: 'player' });
        return;
      }
      case 'decoy': {
        if (this.decoys <= 0) return say('No decoys left', '#bbbbbb');
        this.decoys--;
        const aim = this.aimPoint;
        const o = this.player.pos;
        const d = Math.min(u.decoy.maxRange * ts, Math.hypot(aim.x - o.x, aim.y - o.y));
        const a = Math.atan2(aim.y - o.y, aim.x - o.x);
        const end = { x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d };
        const t = segmentWallsT(o, end, this.blockers);
        const at = t === null ? end : { x: o.x + (end.x - o.x) * t * 0.95, y: o.y + (end.y - o.y) * t * 0.95 };
        this.moment('decoy', at);
        this.time.delayedCall(u.decoy.delay * 1000, () => {
          if (this.resultShown) return;
          this.emitNoise({ pos: at, radius: u.decoy.noise * ts, source: 'impact' });
          this.floatText(at, 'CLANG', '#ffd34d');
        });
        return;
      }
      case 'pulse':
        if (this.pulseCooldown > 0) return say(`Pulse ready in ${Math.ceil(this.pulseCooldown)}s`, '#bbbbbb');
        this.pulseFor = u.pulse.duration;
        this.pulseCooldown = u.pulse.cooldown;
        return;
      case 'slowmo':
        if (this.slowCooldown > 0) return say(`Slow-mo ready in ${Math.ceil(this.slowCooldown)}s`, '#bbbbbb');
        this.slowFor = u.slowmo.duration;
        this.snd.slowmo();
        this.slowCooldown = u.slowmo.cooldown;
        return;
      case 'dressing':
        if (this.dressingUsed) return say('Dressing used', '#bbbbbb');
        if (this.player.wounds.torso <= 0) return say('Nothing to dress', '#bbbbbb');
        this.dressingUsed = true;
        this.player.wounds.torso = 0;
        this.player.wounds.bleed = Math.max(0, this.player.wounds.bleed - 1);
        this.afterHit(this.player);
        return say('Bleeding stopped', '#8fe388');
    }
  }

  /** Your heart: slow when wounded or in slow-mo, racing when badly hurt or down. */
  protected updateHeartbeat(): void {
    // One set of speakers: the heartbeat follows whoever is worst off.
    const hb = CONFIG.sound.heartbeat;
    let fast = false;
    let slow = false;
    for (const p of this.players) {
      const c = p.char;
      if (!c.alive) continue;
      const w = c.wounds;
      const score = w.stomach * hb.stomach + w.torso * hb.torso + (w.arm + w.leg) * hb.limb;
      fast ||= score >= hb.fastAt || c.downFor > 0;
      slow ||= score >= hb.slowAt || this.slowFor > 0;
    }
    setLoop('heart', fast ? 'heartbeat_fast' : slow ? 'heartbeat_slow' : null);
  }

  /** Darkness, rain, the pulse, thermal sight. */
  protected drawModifiers(dt: number): void {
    const ts = CONFIG.tileSize;
    const cam = this.cameras.main;
    const view = cam.worldView;
    const o = this.overlayOrigin();
    const size = this.overlaySize();
    const sx = (x: number) => x - o.x;
    const sy = (y: number) => y - o.y;
    const fx = this.fxGfx;
    fx.clear().setPosition(o.x, o.y);
    if (this.darkRT) {
      const b = CONFIG.modifiers.blackout;
      const rt = this.darkRT;
      rt.setPosition(o.x, o.y);
      rt.clear();
      rt.fill(0x000000, b.darkness);
      const g = this.lightBrush;
      g.clear();
      g.fillStyle(0xffffff, 1);
      for (const p of this.inMission()) g.fillCircle(sx(p.char.pos.x), sy(p.char.pos.y), b.lightRadius * ts);
      this.revealGuardBeams(sx, sy, view);
      const heldBy = (p: PlayerSlot) => (p.char.armed ? (p.guns[p.hand] ?? null) : null);
      for (const p of this.inMission()) {
        if (!heldBy(p)?.stats.flashlight) continue;
        const o = p.char.pos;
        const a = p.char.facing;
        const pts: Vec2[] = [{ x: sx(o.x), y: sy(o.y) }];
        for (let i = 0; i <= 14; i++) {
          const ang = a - 0.35 + (0.7 * i) / 14;
          const end = { x: o.x + Math.cos(ang) * 300, y: o.y + Math.sin(ang) * 300 };
          const t = segmentWallsT(o, end, this.blockers) ?? 1;
          pts.push({ x: sx(o.x + (end.x - o.x) * t), y: sy(o.y + (end.y - o.y) * t) });
        }
        g.fillPoints(pts, true);
      }
      for (const f of this.darkFlashes) {
        g.fillStyle(0xffffff, f.left / f.ms);
        g.fillCircle(sx(f.pos.x), sy(f.pos.y), f.radius);
      }
      this.darkFlashes = this.darkFlashes.filter((f) => (f.left -= dt * 1000) > 0);
      rt.erase(g);
      if (this.beamsDrawn) rt.erase(this.beamRT);
      // Thermal sight shows everyone through the dark.
      if (this.inMission().some((p) => heldBy(p)?.stats.thermal)) {
        for (const c of this.allCharacters()) {
          if (!c.alive || this.isPlayer(c) || !this.seen.has(c)) continue;
          fx.lineStyle(2, 0xff7043, 0.9);
          fx.strokeCircle(sx(c.pos.x), sy(c.pos.y), 12);
        }
      }
    }
    if (this.rainGfx) {
      const r = this.rainGfx;
      r.clear().setPosition(o.x, o.y);
      r.lineStyle(1, levelColor(0x9fb4c7), 0.35);
      const t = this.elapsed;
      // As many drops per screen area however far the camera is zoomed out.
      const drops = Math.round((90 * size.width * size.height) / (CONFIG.view.width * CONFIG.view.height));
      for (let i = 0; i < drops; i++) {
        const x = ((i * 97 + t * 60) % (size.width + 40)) - 20;
        const y = ((i * 53 + t * 700) % (size.height + 40)) - 20;
        r.lineBetween(x, y, x - 4, y + 12);
      }
    }
    // Pulse: everyone nearby, their cones and state, drawn over walls and darkness.
    if (this.pulseFor > 0) {
      const radius = CONFIG.upgrades.pulse.radius * ts;
      for (const e of this.enemies) {
        const c = e.guard.char;
        if (!c.alive || Math.hypot(c.pos.x - this.player.pos.x, c.pos.y - this.player.pos.y) > radius) continue;
        const color = STATE_COLOR[e.guard.state];
        fx.lineStyle(2, color, 0.9);
        fx.strokeCircle(sx(c.pos.x), sy(c.pos.y), 14);
        const a = c.facing;
        const r = e.guard.type.sightRange * 0.5;
        fx.lineStyle(1, color, 0.5);
        fx.lineBetween(sx(c.pos.x), sy(c.pos.y), sx(c.pos.x + Math.cos(a - e.guard.type.fov / 2) * r), sy(c.pos.y + Math.sin(a - e.guard.type.fov / 2) * r));
        fx.lineBetween(sx(c.pos.x), sy(c.pos.y), sx(c.pos.x + Math.cos(a + e.guard.type.fov / 2) * r), sy(c.pos.y + Math.sin(a + e.guard.type.fov / 2) * r));
      }
    }
    if (this.slowFor > 0) {
      fx.fillStyle(0x4fc3f7, 0.08);
      fx.fillRect(0, 0, size.width, size.height);
    }
    void dt;
  }

  // ---------------------------------------------------------------- bodies and evidence

  /**
   * Closets a body can be stashed in: built into the wall, their doors just proud of it. (Dumpsters
   * are cover, drawn with the rest of it in ui/worldArt.ts.)
   */
  protected drawClosets(b: Building): void {
    const ts = CONFIG.tileSize;
    for (const s of b.hideSpots) {
      if (s.kind !== 'closet') continue;
      const front = hideFront(s);
      const [x, y] = [front.x * ts - s.out[0] * 6, front.y * ts - s.out[1] * 6];
      const v = this.thing('closet', x, y, 7.61, turnTo(s.out)) ?? this.add.rectangle(x, y, s.out[0] ? 14 : 28, s.out[0] ? 28 : 14, levelColor(0x2b2118)).setStrokeStyle(1, levelColor(0x8a6a48)).setDepth(7.61);
      v.setMask(this.wallMask);
    }
  }

  /** A body (or someone tied up) nobody is dragging and that is not already stashed. */
  protected draggable(e: EnemyView): boolean {
    const c = e.guard.char;
    if (this.mode === 'range' || this.evidence.hidden.has(c)) return false;
    if (this.players.some((p) => p.dragging === e)) return false;
    return (!c.alive && c.deathCause !== 'escaped') || (c.alive && e.guard.state === 'tied');
  }

  protected startDrag(e: EnemyView): void {
    this.me.dragging = e;
    e.body.setVelocity(0, 0);
    e.body.enable = false; // no bumping into the one you are dragging
  }

  /** Let go of the body where it is. */
  protected dropBody(p: PlayerSlot): void {
    const e = p.dragging;
    if (!e) return;
    p.dragging = null;
    if (e.guard.char.alive && !this.evidence.hidden.has(e.guard.char)) {
      e.body.reset(e.guard.char.pos.x, e.guard.char.pos.y);
      e.body.enable = true;
    }
  }

  /** The body trails behind whoever drags it; doors in the way swing open. */
  protected updateDrag(p: PlayerSlot): void {
    const e = p.dragging;
    if (!e) return;
    const c = e.guard.char;
    const keep = p.char.alive && p.char.downFor <= 0 && isStanding(p.down) && !this.evidence.hidden.has(c) && (!c.alive || e.guard.state === 'tied');
    if (!keep) return this.dropBody(p);
    const swing = Math.min(1, CONFIG.evidence.dragSwing * this.game.loop.delta / 1000);
    let at = dragPosition(p.char.pos, c.pos, CONFIG.evidence.dragGap, p.body.velocity, swing);
    if (!hasLineOfSight(p.char.pos, at, this.blockers)) at = { ...p.char.pos }; // never through a wall
    c.pos = at;
    c.facing = Math.atan2(p.char.pos.y - at.y, p.char.pos.x - at.x);
    e.body.reset(at.x, at.y);
    e.view.setPosition(at.x, at.y).setRotation(c.facing);
    this.openDoorsInWay(p.char.pos, p.body.velocity);
  }

  /** Into the closet: nobody will find this one. */
  protected stashBody(e: EnemyView, spot: Vec2): void {
    this.dropBody(this.me);
    const c = e.guard.char;
    this.evidence.hidden.add(c);
    c.pos = { ...spot };
    e.body.reset(spot.x, spot.y);
    e.body.setVelocity(0, 0);
    e.body.enable = false;
    e.view.setVisible(false);
    e.marker.setVisible(false);
    this.floatText({ x: spot.x, y: spot.y - 14 }, 'STASHED', '#bbbbbb');
  }

  /** Guards look for fallen colleagues: bodies raise the alarm, sleepers get shaken awake. */
  protected updateEvidence(guards: Guard[], dt: number): void {
    // Men asleep in their bunks are not fallen colleagues: nobody shakes them awake.
    const res = scanEvidence(this.sleepers.size ? guards.filter((g) => !this.sleepers.has(g.char)) : guards, this.evidence, this.world, CONFIG.ai, CONFIG.evidence, CONFIG.tileSize, dt);
    for (const f of res.found) {
      const at = { x: f.finder.char.pos.x, y: f.finder.char.pos.y - 18 };
      if (f.kind === 'sleeping') this.floatText(at, '?', '#ffd166');
      else {
        this.bodiesFound++;
        this.floatText(at, f.kind === 'body' ? 'BODY!' : 'INTRUDER!', '#ff5252');
      }
    }
    for (const g of res.woken) {
      this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 14 }, 'WOKEN', '#ffd166');
      this.afterHit(g.char);
    }
  }

  /** Tied up: out of the fight for good, and no blood spilled. */
  protected tieUp(e: EnemyView): void {
    const g = e.guard;
    this.tiedFrom.set(g.char, g.state === 'surrender' ? 'surrender' : 'down');
    if (g.char.armed) this.dropWeapon(g.char);
    g.char.armed = false;
    g.state = 'tied';
    g.char.downFor = 0;
    g.path = [];
    this.floatText(g.char.pos, 'TIED UP', '#cccccc');
    this.afterHit(g.char);
  }

  // ---------------------------------------------------------------- morale and civilians

  /** Lower a guard's morale; they may run or surrender. */
  protected shake(e: EnemyView, amount: number): void {
    if (this.mode === 'range') return; // range targets have no nerves to lose
    if (this.level?.lockdown) return; // nobody surrenders to Joshua
    const g = e.guard;
    const how = shakeMorale(g, amount, this.reputation, CONFIG.morale, this.rng, this.world);
    if (!how) return;
    if (how === 'flee') {
      g.lastKnown ??= { ...this.player.pos }; // they shout about you on the way out
      this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 16 }, 'RUNS', '#ff9f43');
    } else {
      this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 16 }, 'SURRENDERS', '#ffffff');
      this.dropWeapon(g.char);
    }
  }

  /** A fleeing enemy got off the map. */
  protected escaped(e: EnemyView): void {
    if (e.guard.char.deathCause === 'escaped') return;
    e.view.setVisible(false);
    e.marker.setVisible(false);
    e.body.setVelocity(0, 0);
    e.body.enable = false;
    e.guard.char.alive = false; // gone: out of the fight, not dead
    e.guard.char.deathCause = 'escaped';
    if (e.isTarget) failMission(this.mission, 'The target got away');
  }

  /** Someone died: guards who saw it lose heart, civilians who saw it panic. */
  protected witnesses(victim: Character): void {
    const t = CONFIG.tileSize;
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (c === victim || !c.alive) continue;
      if (Math.hypot(c.pos.x - victim.pos.x, c.pos.y - victim.pos.y) > CONFIG.morale.witnessRange * t) continue;
      if (!hasLineOfSight(c.pos, victim.pos, this.blockers)) continue;
      if (victim.team === 'enemy') this.shake(e, CONFIG.morale.allyDeathSeen);
    }
    this.civiliansSee(victim.pos);
  }

  /** Civilians who can see this spot (within witnessRange) panic: someone was just taken down there. */
  protected civiliansSee(at: Vec2): void {
    const range = CONFIG.civilians.witnessRange * CONFIG.tileSize;
    for (const c of this.civilians) {
      const ch = c.civ.char;
      if (!ch.alive || c.civ.state !== 'calm' || ch.downFor > 0 || Math.hypot(ch.pos.x - at.x, ch.pos.y - at.y) > range) continue;
      if (hasLineOfSight(ch.pos, at, this.blockers)) frighten(c.civ, this.reputation, CONFIG.civilians, this.civWorld);
    }
  }

  /** You killed someone: it counts against (or for) your reputation. */
  protected recordKill(victim: Character): void {
    if (victim.team === 'civilian') this.conduct.civilianKills++;
    else if (victim.team === 'enemy') {
      const e = this.enemies.find((x) => x.guard.char === victim);
      if (e && (e.guard.state === 'surrender' || e.guard.state === 'tied') && !e.isTarget) this.conduct.executions++;
      else this.conduct.combatantKills++;
    }
  }

  /** At the end: surrenders you accepted and enemies you took down without killing. */
  protected finalConduct(): Conduct {
    const c = { ...this.conduct };
    for (const e of this.enemies) {
      const ch = e.guard.char;
      if (!ch.alive) continue;
      const tied = this.tiedFrom.get(ch);
      if (e.guard.state === 'surrender' || tied === 'surrender') c.surrenders++;
      else if (tied === 'down' || this.knockedDown.has(ch)) c.nonLethal++;
    }
    return c;
  }

  /**
   * Does this civilian see someone who looks like trouble: a player close by with a weapon out, a
   * long gun that shows, or a body over the shoulder? Weapons concealed, you are just another person.
   */
  protected seesThreat(ch: Character): boolean {
    const range = CONFIG.civilians.threatRange * CONFIG.tileSize;
    return this.players.some(
      (p) =>
        p.char.alive &&
        (p.char.armed || p.meleeOut || !!p.dragging || (!p.char.concealed && (Object.values(p.guns).some((g) => g && !g.stats.concealable) || !!(p.melee && !p.melee.concealable)))) &&
        Math.hypot(p.char.pos.x - ch.pos.x, p.char.pos.y - ch.pos.y) <= range &&
        hasLineOfSight(ch.pos, p.char.pos, this.blockers),
    );
  }

  protected updateCivilianView(c: CivilianView, dt: number): void {
    const ch = c.civ.char;
    if (!ch.alive || c.civ.state === 'escaped') {
      c.body.setVelocity(0, 0);
      if (c.civ.state === 'escaped' && c.view.visible) {
        c.view.setVisible(false);
        c.marker.setVisible(false);
        c.body.enable = false;
      }
      return;
    }
    if (ch.downFor > 0) {
      // Tased or asleep.
      c.body.setVelocity(0, 0);
      c.marker.setPosition(ch.pos.x, ch.pos.y - 22).setText(ch.downFor > CONFIG.gadgets.taser.down ? 'asleep' : 'down');
      return;
    }
    if (c.civ.state === 'calm' && this.seesThreat(ch)) frighten(c.civ, this.reputation, CONFIG.civilians, this.civWorld);
    const out = updateCivilian(c.civ, CONFIG.civilians, this.civWorld, dt);
    out.velocity = { x: out.velocity.x * this.worldScale, y: out.velocity.y * this.worldScale };
    c.body.setVelocity(out.velocity.x, out.velocity.y);
    this.openDoorsInWay(ch.pos, out.velocity);
    if (out.scream) this.snd.scream(this.heard(ch.pos));
    if (out.scream) this.emitNoise({ pos: { ...ch.pos }, radius: CONFIG.civilians.screamRadius * CONFIG.tileSize, source: 'impact' });
    c.view.setPosition(ch.pos.x, ch.pos.y).setRotation(ch.facing);
    c.marker.setPosition(ch.pos.x, ch.pos.y - 22).setText(c.civ.state === 'flee' ? 'SCREAMING' : c.civ.state === 'cower' ? 'cowering' : '');
  }

  protected freeHostage(): void {
    const h = this.hostage!;
    h.freed = true;
    h.ropes.destroy();
    completeStep(this.mission, 'free');
    this.floatText(h.char.pos, 'FREED', '#8fe388');
    this.storyMoment('free');
  }

  /** Redraw someone who was hit (or killed) and apply the consequences of a death. */
  /**
   * A player was hit or treated. In co-op a lethal hit puts them down instead (bleeding out, a
   * teammate can get them up); a lethal hit while down, or bleeding out, ends their mission.
   */
  protected playerHit(slot: PlayerSlot): void {
    const c = slot.char;
    if (this.coop && !c.alive && !slot.down.out) {
      const was = slot.down.downed;
      const r = takeLethalHit(slot.down, CONFIG.coop);
      if (r === 'downed') {
        c.alive = true;
        c.downFor = Math.max(c.downFor, 1);
        slot.aimT = 0;
        slot.sprinting = false;
        slot.holdTime = 0;
        slot.medHold = 0;
        slot.body.setVelocity(0, 0);
        this.floatText({ x: c.pos.x, y: c.pos.y - 24 }, `P${slot.index + 1} DOWN`, '#ff6b6b');
      } else if (r === 'out' && was) {
        this.floatText({ x: c.pos.x, y: c.pos.y - 24 }, `P${slot.index + 1} KILLED`, '#ff5555');
      }
    }
    this.redraw(c, slot.gfx, slot.palette);
    slot.view.setDepth(!c.alive || slot.down.downed ? 2 : 5);
  }

  /** Co-op: downed players bleed out; they stay on the floor until a teammate gets them up. */
  protected updateDowned(dt: number): void {
    if (!this.coop) return;
    for (const p of this.players) {
      if (!p.down.downed) continue;
      p.char.downFor = Math.max(p.char.downFor, 1); // keeps them on the floor
      if (bleed(p.down, dt)) {
        p.char.alive = false;
        p.char.downFor = 0;
        p.char.deathCause = p.char.deathCause ?? 'Bled out';
        this.floatText({ x: p.char.pos.x, y: p.char.pos.y - 24 }, `P${p.index + 1} BLED OUT`, '#ff5555');
        this.playerHit(p);
      }
    }
  }

  /** A teammate got `slot` back on their feet. */
  protected revivePlayer(slot: PlayerSlot): void {
    revive(slot.down);
    slot.char.downFor = 0;
    slot.char.deathCause = null;
    this.floatText({ x: slot.char.pos.x, y: slot.char.pos.y - 24 }, `P${slot.index + 1} UP`, '#8fe388');
    this.playerHit(slot);
  }

  protected afterHit(c: Character): void {
    if (!c.alive && c.deathCause !== 'escaped' && !this.mourned.has(c)) {
      this.mourned.add(c);
      this.witnesses(c);
    } else if (c.alive && c.team === 'enemy' && (c.downFor > 0 || this.enemies.some((e) => e.guard.char === c && e.guard.state === 'tied'))) {
      // Knocked out, tased or tied up, however quietly: a civilian who sees it panics.
      this.civiliansSee(c.pos);
    }
    const civ = this.civilians.find((x) => x.civ.char === c);
    if (civ) {
      this.redraw(c, civ.gfx, CONFIG.colors.civilian);
      if (!c.alive) {
        civ.view.setDepth(2);
        civ.body.setVelocity(0, 0);
        civ.body.enable = false;
        civ.marker.setVisible(false);
      } else {
        frighten(civ.civ, this.reputation, CONFIG.civilians, this.civWorld);
      }
      return;
    }
    const slot = this.slotOf(c);
    if (slot) {
      this.playerHit(slot);
      return;
    }
    if (this.hostage && c === this.hostage.char) {
      this.redraw(c, this.hostage.gfx, CONFIG.colors.hostage);
      if (!c.alive) {
        this.hostage.view.setDepth(2);
        this.hostage.body.setVelocity(0, 0);
        this.hostage.body.enable = false;
        failMission(this.mission, 'The hostage was killed');
      }
      return;
    }
    const e = this.enemies.find((x) => x.guard.char === c);
    if (!e) return;
    this.redraw(c, e.gfx, e.palette);
    if (!c.alive) {
      e.view.setDepth(2);
      e.body.setVelocity(0, 0);
      e.body.enable = false;
      e.marker.setVisible(false);
      if (e.isTarget) {
        completeStep(this.mission, 'kill');
        this.floatText({ x: c.pos.x, y: c.pos.y - 16 }, 'TARGET DOWN', '#c39bd3');
      }
    }
  }

  /**
   * One round leaves the barrel: random within the spread cone, plus the current sway. A shell
   * throws its pellets around that line, each its own projectile.
   */
  protected fireShot(shooter: Character, s: WeaponStats, spreadDeg: number, sway: number): void {
    const fig = this.figures.get(shooter)?.fig;
    if (fig instanceof HumanFigure) fig.kick();
    const half = ((spreadDeg / 2) * Math.PI) / 180;
    const angle = shooter.facing + sway + this.rng.range(-half, half);
    const ts = CONFIG.tileSize;
    const round: RoundInfo = { power: s.power, velocity: s.velocity, armorMul: s.armorMul, bleed: s.bleed, lessLethal: s.lessLethal, tranq: s.tranq, breach: s.breach, blast: s.blast ?? undefined, jingle: s.jingle, range: s.range * ts };
    const cone = ((s.cone / 2) * Math.PI) / 180;
    for (let i = 0; i < s.pellets; i++) {
      const a = s.pellets > 1 ? angle + this.rng.range(-cone, cone) : angle;
      // Pellets fly at slightly different speeds, so a cloud of them reads as a spray.
      const bullet = spawnBullet(shooter, a, s.speed * ts * (s.pellets > 1 ? this.rng.range(0.9, 1.05) : 1), round);
      this.bullets.push(bullet);
      if (i === 0) this.impactNoise.set(bullet, CONFIG.firearms.impactNoise * ts); // one thud per shot, not per pellet
    }
    const byPlayer = this.isPlayer(shooter);
    this.snd.shot(shotSound(s), s.noise, byPlayer ? 1 : this.heard(shooter.pos));
    // Muzzle flash scales with the flash stat (suppressors and flash hiders all but hide it).
    const m = toWorld({ x: CONFIG.bullets.muzzleOffset, y: 0 }, angle);
    const size = 2 + Math.min(1, s.flash / 12) * 5;
    const end = this.muzzleOf(shooter) ?? { x: shooter.pos.x + m.x, y: shooter.pos.y + m.y };
    this.muzzleFlash(end.x, end.y, size);
    const ml = CONFIG.look.lighting.muzzle;
    this.flashLight({ x: shooter.pos.x + m.x, y: shooter.pos.y + m.y }, ml.radius * ts * Math.max(0.15, Math.min(1.2, s.flash / 10)), ml.alpha, ml.ms);
    this.emitNoise({ pos: { ...shooter.pos }, radius: s.noise * ts, source: byPlayer ? 'player' : 'guard' });
    if (byPlayer && this.mode === 'range') this.tally.shots += s.pellets; // accuracy counts pellets for shells
    if (byPlayer) {
      if (s.noise >= CONFIG.heat.loudShotTiles) this.loudShots++;
      // In the dark a muzzle flash gives you away to anyone who can see it.
      if (this.darkRT && s.flash > 0) {
        for (const e of this.enemies) {
          const c = e.guard.char;
          if (!c.alive || Math.hypot(c.pos.x - shooter.pos.x, c.pos.y - shooter.pos.y) > s.flash * ts) continue;
          if (hasLineOfSight(c.pos, shooter.pos, this.blockers)) hearNoise(e.guard, { pos: { ...shooter.pos }, radius: Infinity, source: 'player' }, CONFIG.ai);
        }
      }
    }
  }

  /**
   * Where the muzzle of the gun in `c`'s hands is drawn (its laser's lens, for a beam); null: no gun to be
   * seen. Pressed against a wall the gun pokes into it, and this is where it goes in.
   */
  protected muzzleOf(c: Character, what: 'muzzle' | 'laser' = 'muzzle'): Vec2 | null {
    const f = this.figures.get(c);
    if (!(f?.fig instanceof HumanFigure)) return null;
    const p = f.fig.gunPoint(what, c.pos, f.view.rotation) ?? f.fig.gunPoint('muzzle', c.pos, f.view.rotation);
    if (!p) return null;
    const t = segmentWallsT(c.pos, p, this.blockers) ?? 1;
    return { x: c.pos.x + (p.x - c.pos.x) * t, y: c.pos.y + (p.y - c.pos.y) * t };
  }

  /** Where `c`'s laser starts on its way to `dot`: at the gun, or at `from` if there is no gun to be seen. */
  protected laserFrom(c: Character, dot: Vec2, from: Vec2): Vec2 {
    const p = this.muzzleOf(c, 'laser');
    if (!p) return from;
    return Math.hypot(dot.x - c.pos.x, dot.y - c.pos.y) > Math.hypot(p.x - c.pos.x, p.y - c.pos.y) ? p : dot;
  }

  protected emitNoise(n: Noise): void {
    this.noises.push({ ...n, age: 0 });
    // Sleepers wake to anything loud enough close enough: a shot, a blast, a door kicked in.
    for (const c of this.sleepers) {
      if (!c.alive || Math.hypot(c.pos.x - n.pos.x, c.pos.y - n.pos.y) > n.radius * CONFIG.campaign.sleeperHearing) continue;
      this.sleepers.delete(c);
      c.downFor = Math.min(c.downFor, CONFIG.campaign.sleeperWake);
    }
    for (const e of this.enemies) {
      if (n.mundane && this.ignoresSteps(e.guard, n.pos)) continue;
      hearNoise(e.guard, n, CONFIG.ai);
    }
    if (n.source !== 'impact' && !n.mundane) {
      for (const c of this.civilians) {
        if (Math.hypot(c.civ.char.pos.x - n.pos.x, c.civ.char.pos.y - n.pos.y) <= n.radius) frighten(c.civ, this.reputation, CONFIG.civilians, this.civWorld);
      }
    }
  }

  /** A breaching round hit something: if it is a closed door, the lock goes and the door swings open. */
  protected breachDoor(at: Vec2): void {
    const d = this.doors.find((x) => {
      const r = x.door.rect;
      return !x.open && x.lock !== 'security' && at.x >= r.x - 2 && at.x <= r.x + r.w + 2 && at.y >= r.y - 2 && at.y <= r.y + r.h + 2;
    });
    if (!d) return;
    this.setDoor(d, true);
    this.floatText(d.door.centre, 'BREACHED', '#ffa23d');
    this.emitNoise({ pos: { ...d.door.centre }, radius: CONFIG.firearms.impactNoise * 2 * CONFIG.tileSize, source: 'impact' });
  }

  /**
   * A player's round stopped on a closed door. On the padlock it wears the lock down, and enough
   * breaks it off: the door stays shut but opens now. A security door's lock will not give.
   */
  protected shootLock(b: Bullet, at: Vec2): void {
    if (!this.slotById(b.ownerId)) return;
    const cfg = CONFIG.doors.lock;
    const d = this.doors.find((x) => !x.open && x.lock !== 'none' && hitsLock(at, x.door, cfg));
    if (!d) return;
    const dmg = lockDamage(b.round);
    if (dmg <= 0) return; // rubber, a beanbag or a dart just bounces off
    this.fadeCircle(at.x, at.y, 4, 0xffe08a, 0.9, 2.5, 200);
    if (d.lock === 'security') {
      if (!d.told) this.floatText(d.door.centre, 'REINFORCED: bullets will not open it', '#bbbbbb');
      d.told = true;
      return;
    }
    this.snd.blocked(this.heard(at));
    d.lockHp = (d.lockHp ?? cfg.hp) - dmg;
    if (d.lockHp > 0) return this.floatText(d.door.centre, 'CLANK', '#ffd34d');
    d.lock = 'none';
    this.drawDoor(d);
    this.floatText(d.door.centre, 'LOCK SHOT OFF', '#ffa23d');
  }

  protected updateBullets(dt: number): void {
    const chars = this.allCharacters().filter((c) => !this.untouchable(c));
    for (const b of this.bullets) {
      const from = { ...b.pos };
      for (const ev of stepBullet(b, dt, this.blockers, chars, this.combat, this.rng, (id) => this.nameOf(id))) {
        this.onBulletEvent(b, ev);
      }
      if (this.cams.length) this.bulletVsCameras(b, from);
      this.bulletVsThings(b, from);
    }
    this.bullets = this.bullets.filter((b) => b.alive);
  }

  /** Bullets against whatever else a scene puts in the way (SantaScene's machines and drones). */
  protected bulletVsThings(_b: Bullet, _from: Vec2): void {}

  /** A present stops on something: it goes off there, a touch back towards whoever fired it. */
  protected presentLands(b: Bullet, at: Vec2): void {
    const v = Math.hypot(b.vel.x, b.vel.y) || 1;
    const p = { x: at.x - (b.vel.x / v) * 4, y: at.y - (b.vel.y / v) * 4 };
    const shooter = this.allCharacters().find((c) => c.id === b.ownerId) ?? this.player;
    if (b.round.blast) {
      const { lethal, wound, noise } = b.round.blast;
      this.blastAt(p, { lethalRadius: lethal, woundRadius: wound, noise }, shooter, { self: 'Stood too close to your own present', mate: "A teammate's present", enemy: 'Present' });
    } else if (b.round.jingle) {
      this.flashAt(p, { ...CONFIG.gadgets.flash, radius: b.round.jingle, blindRadius: b.round.jingle / 2 });
    }
  }

  protected onBulletEvent(b: Bullet, ev: BulletEvent): void {
    if ((b.round.blast || b.round.jingle) && ev.type !== 'graze') {
      this.presentLands(b, ev.type === 'expired' ? b.pos : ev.point);
      if (ev.type === 'hit' && !ev.lethal && !ev.target.alive) return; // the blast has dealt with them
    }
    const owner = this.slotById(b.ownerId)?.char ?? null; // a player's round, or null for a guard's
    if (this.mode === 'range' && owner && (ev.type === 'hit' || ev.type === 'blocked') && ev.target.team === 'enemy') {
      const outcome = ev.type === 'blocked' ? 'blocked' : ev.sedate ? 'dart' : ev.knockdown ? 'down' : ev.lethal ? 'kill' : 'wound';
      const distance = Math.hypot(ev.point.x - owner.pos.x, ev.point.y - owner.pos.y) / CONFIG.tileSize;
      tallyHit(this.tally, { distance, zone: ZONE_LABEL[ev.zone.kind], damage: ev.type === 'hit' ? ev.damage : 0, outcome }, CONFIG.range.hitLog);
    }
    if (ev.type === 'wall') {
      this.fadeCircle(ev.point.x, ev.point.y, 3, 0xcfcfcf, 0.8, 2, 180);
      const r = this.impactNoise.get(b);
      if (r) this.emitNoise({ pos: ev.point, radius: r, source: 'impact' });
      if (b.round.breach) this.breachDoor(ev.point);
      else this.shootLock(b, ev.point);
      return;
    }
    if (ev.type === 'graze' || ev.type === 'hit' || ev.type === 'blocked' || ev.type === 'shield') {
      // Shot at, hit or not: a guard knows where it came from.
      const target = this.enemies.find((e) => e.guard.char === ev.target);
      if (owner && target && ev.target.alive) onAttacked(target.guard, owner.pos);
    }
    if (ev.type === 'shield') {
      // A riot shield took it: sparks off the front, nobody hurt.
      this.snd.blocked(this.heard(ev.point));
      this.fadeCircle(ev.point.x, ev.point.y, 4, 0xbfe4ff, 0.9, 2.5, 200);
      this.floatText(ev.point, 'SHIELD', '#bfe4ff');
      return;
    }
    const hitEnemy = ev.type !== 'expired' ? this.enemies.find((e) => e.guard.char === ev.target) : undefined;
    if (ev.type === 'blocked') {
      if (hitEnemy) this.shake(hitEnemy, CONFIG.morale.blocked);
      this.snd.blocked(this.heard(ev.point));
      // The armor took it: sparks, no wound.
      this.fadeCircle(ev.point.x, ev.point.y, 4, 0xffe08a, 0.9, 2.5, 200);
      this.floatText(ev.point, ev.broke ? 'ARMOR BROKE' : 'BLOCKED', '#ffe08a');
      if (this.isPlayer(ev.target)) this.shakeCam(80, 0.004, ev.target);
      return;
    }
    if (ev.type !== 'hit') return;
    const t = ev.target;
    this.snd.hit(this.heard(ev.point));
    if (t.alive && !ev.sedate) this.snd.hurt(this.isPlayer(t) ? 0.8 : this.heard(ev.point));
    this.lastHit = { target: this.nameOf(t.id), res: ev.resolution };
    if (ev.lethal && owner && !this.isPlayer(t)) this.recordKill(t);
    if (ev.sedate) {
      // A dart: no wound, they sleep shortly. A second dart speeds it up.
      const tq = CONFIG.firearms.tranq;
      t.sedate = t.sedate > 0 ? Math.min(t.sedate, tq.delay / 2) : t.downFor > tq.delay ? 0 : tq.delay;
      this.floatText(ev.point, 'DART', '#7fd3ff');
      this.afterHit(t);
      return;
    }
    if (hitEnemy && t.alive) {
      this.shake(hitEnemy, ev.knockdown ? CONFIG.morale.knockedDown : ev.dropWeapon ? CONFIG.morale.disarmed : CONFIG.morale.wounded);
    }
    if (ev.knockdown) {
      if (owner && t.team === 'enemy') this.knockedDown.add(t);
      t.downFor = CONFIG.firearms.knockdown;
      this.floatText(ev.point, 'DOWN', '#7fd3ff');
    } else {
      this.splatter(ev.point, ev.lethal ? 3 : b.round.bleed > 0 ? 1 : 0);
      this.floatText(ev.point, ev.lethal ? `${ZONE_LABEL[ev.zone.kind]}!` : ZONE_LABEL[ev.zone.kind], ev.lethal ? '#ff5555' : '#ffbb55');
    }
    if (ev.dropWeapon) this.dropWeapon(t); // shot out of his hands

    if (this.isPlayer(t)) {
      const s = CONFIG.feedback.hitShake;
      this.shakeCam(s.duration, ev.lethal ? s.intensity * 2 : s.intensity, t);
    }
    this.afterHit(t);
  }

  protected dropWeapon(owner: Character): void {
    let own: PlayerGun | null = null;
    const slot = this.slotOf(owner);
    const enemy = slot ? undefined : this.enemies.find((x) => x.guard.char === owner);
    const guard = enemy?.guard;
    if (slot) {
      own = slot.guns[slot.hand] ?? null;
      delete slot.guns[slot.hand];
      owner.armed = false;
    } else if (!guard || owner.zones) {
      return; // the hostage (or a dog) has nothing to drop
    } else {
      owner.armed = false;
      if (this.drops.some((d) => d.owner === owner)) return; // his gun is on the floor already
    }
    const a = this.rng.range(-Math.PI, Math.PI);
    const d = this.rng.range(18, 30);
    let pos = { x: owner.pos.x + Math.cos(a) * d, y: owner.pos.y + Math.sin(a) * d };
    const ts = CONFIG.tileSize;
    if (this.room.isWall(Math.floor(pos.x / ts), Math.floor(pos.y / ts))) pos = { ...owner.pos };
    const shape = own?.stats.shape ?? enemy?.stats.shape ?? 'pistol';
    const angle = this.rng.range(0, Math.PI);
    const view = this.dropView(pos, angle, shape, own?.build ?? enemy?.build ?? null);
    this.drops.push({ id: this.dropSeq++, angle, tag: dropTag(shape, owner.id, own?.kind), pos, own, view, owner });
    if (guard) guard.weaponAt = { ...pos }; // for second thoughts: he knows where it went
    this.floatText({ x: owner.pos.x, y: owner.pos.y - 14 }, 'DROPPED', '#bbbbbb');
    this.afterHit(owner);
  }

  /** Walk over a dropped gun to take it, if you have an empty slot. */
  protected updatePickups(): void {
    if (!this.player.alive) return;
    const reach = CONFIG.player.pickupRadius;
    const intel = this.intelView;
    if (intel && Math.hypot(intel.x - this.player.pos.x, intel.y - this.player.pos.y) <= CONFIG.player.itemReach) {
      completeStep(this.mission, 'take');
      this.snd.pickup();
      this.floatText({ x: intel.x, y: intel.y }, `${missionType(this.seed.mission).item!.name} secured`, '#8fe388');
      intel.destroy();
      this.intelView = null;
    }
    // Only your own guns can be picked back up (enemy guns are not built for your ammo).
    const i = this.drops.findIndex(
      (d) => d.own && Math.hypot(d.pos.x - this.player.pos.x, d.pos.y - this.player.pos.y) <= reach,
    );
    if (i < 0) return;
    const g = this.drops[i].own!;
    this.snd.pickupGun();
    this.guns[g.kind] = g;
    this.drops[i].view.destroy();
    this.drops.splice(i, 1);
    if (this.me.meleeOut) return; // it goes on your back: the melee weapon stays in your hands
    if (this.hand === g.kind) {
      this.player.armed = true;
      raise(g.gun, g.stats);
      this.redraw(this.player, this.playerGfx, this.me.palette);
    } else {
      this.draw(g.kind);
    }
  }

  protected checkEnd(): void {
    const m = this.mission;
    if (this.coop) return this.checkEndCoop();
    if (m.status === 'active' && !this.player.alive && this.hasRevive && !this.usedRevive) {
      // The revive: you go down, then get back up. Once.
      this.usedRevive = true;
      this.player.alive = true;
      this.player.downFor = CONFIG.safety.reviveDowned;
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, `REVIVED (${this.player.deathCause ?? 'you were hit'})`, '#8fe388');
      this.player.deathCause = null;
      this.playerView.setDepth(5);
      this.afterHit(this.player);
    }
    if (m.status === 'active' && !this.player.alive) {
      this.snd.death();
      setLoop('heart', null);
      failMission(m, this.player.deathCause ?? 'You died');
    }
    if (m.status !== 'active') {
      if (!this.resultShown) this.showResult();
      return;
    }
    if (readyToExtract(m) && !this.exitArmed) {
      this.exitArmed = true;
      this.moment('exit', { x: 0, y: 0 });
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 20 }, this.hostage ? 'Get the hostage to the extraction' : 'Get to the extraction', '#8fe388');
    }
    if (this.hostage) {
      // Rescue: done when the hostage reaches the extraction, wherever you are.
      if (this.exitArmed && this.hostageOut()) {
        extract(m);
        this.showResult();
      }
      return;
    }
    const exit = this.room.exit;
    const p = this.player.pos;
    if (!this.exitArmed || !exit || p.x < exit.x || p.x > exit.x + exit.w || p.y < exit.y || p.y > exit.y + exit.h) return;
    extract(m);
    this.showResult();
  }

  /** Co-op: it fails when nobody is on their feet, and you extract together. */
  protected checkEndCoop(): void {
    const m = this.mission;
    if (m.status === 'active' && !anyoneStanding(this.players.map((p) => p.down))) {
      this.snd.death();
      setLoop('heart', null);
      failMission(m, this.players.every((p) => p.down.out) ? 'Everyone is dead' : 'Nobody left standing');
    }
    if (m.status !== 'active') {
      if (!this.resultShown) this.showResult();
      return;
    }
    const lead = this.standing()[0]?.char ?? this.player;
    if (readyToExtract(m) && !this.exitArmed) {
      this.exitArmed = true;
      this.moment('exit', { x: 0, y: 0 });
      this.floatText({ x: lead.pos.x, y: lead.pos.y - 20 }, this.hostage ? 'Get the hostage to the extraction' : 'Get to the extraction, together', '#8fe388');
    }
    const exit = this.room.exit;
    if (!this.exitArmed || !exit) return;
    const team = this.inMission();
    if (this.hostage) {
      // Rescue: done when the hostage reaches the extraction and nobody is left bleeding out.
      if (this.hostageOut() && team.length && team.every((p) => isStanding(p.down))) {
        extract(m);
        this.showResult();
      }
      return;
    }
    // Everyone still in the mission has to be on the pad (a downed teammate: get them up first).
    if (!team.length || !team.every((p) => isStanding(p.down) && inRect(p.char.pos, exit))) return;
    extract(m);
    this.showResult();
  }

  /** Rescue: the freed hostage is standing on the extraction pad. */
  protected hostageOut(): boolean {
    const h = this.hostage;
    const exit = this.room.exit;
    return !!h && !!exit && h.char.alive && h.freed && inRect(h.char.pos, exit);
  }

  /** The fee on success; a share of it if you aborted at the exit; nothing otherwise. */
  protected missionPay(): { fee: number; total: number } {
    const payMulNow = CONFIG.difficulty[this.seed.difficulty].payMul;
    const bonus = modifierBonus(this.seed.params, CONFIG.modifiers.pay) + this.hazardShare;
    // A run pays what the board offered (faction standing, a rival's bonus and hazard pay are in it).
    const board = this.mode === 'run' ? loadRun()?.active?.fee : undefined;
    const base = board ?? contractFee(this.seed.mission, payMulNow, bonus);
    // Two players: more guards, more pay.
    const mul = coopPayMul(this.players.length, CONFIG.coop.scaling);
    if (this.aborted && this.player.alive) {
      const fee = Math.round(base * CONFIG.safety.abortShare * mul);
      return { fee, total: fee };
    }
    if (this.mission.status !== 'success') return { fee: 0, total: 0 };
    const fee = Math.round(base * mul);
    return { fee, total: fee };
  }

  /** How much attention this job drew: kills, civilians, the alarm, loud shooting. */
  protected missionHeat(): number {
    const h = CONFIG.heat;
    const c = this.finalConduct();
    return (
      (c.combatantKills + c.executions) * h.perKill +
      c.civilianKills * h.perCivilianKill +
      (this.mission.alarmRaised ? h.alarm : 0) +
      this.loudShots * h.perLoudShot
    );
  }

  /** One line for the HUD saying what to do next. */
  protected objectiveHint(): string {
    const m = this.mission;
    if (this.level?.finale && m.status === 'active') {
      if (this.storyEnd === 'spared') return `${FINALE.walkOut} The stairwell is in the south-west corner.`;
      if (!this.storyEnd) return "Reach Baal (his bodyguard has the card)";
    }
    if (this.level?.lockdown && currentStep(m).id === 'clear') return `Let none escape: ${this.enemies.filter((e) => e.guard.char.alive).length} left`;
    if (this.equipment?.fuse != null) return `${hint(m)} ${Math.max(0, this.equipment.fuse).toFixed(1)}s`;
    if (readyToExtract(m) && this.hostage?.escort.running) {
      if (this.hostageOut()) return this.coop ? 'The hostage is out: get your teammate up' : 'The hostage is out';
      return 'The hostage is running for the extraction: cover them';
    }
    const time = this.timeLeft !== null ? `  [${Math.floor(this.timeLeft / 60)}:${String(Math.floor(this.timeLeft % 60)).padStart(2, '0')}]` : '';
    if (currentStep(m).id === 'clear') {
      const left = this.enemies.filter((e) => e.guard.char.alive && e.guard.state !== 'tied' && e.guard.state !== 'surrender').length;
      return `${hint(m)} (${left} left)${time}`;
    }
    return hint(m) + time;
  }

  /** Freeze the world and show success or failure with the payout breakdown. */
  /** What the result screen says (another campaign has its own words). */
  protected resultLines(lines: string[]): string[] {
    return lines;
  }

  protected showResult(): void {
    this.words?.clear();
    this.words = null;
    this.resultShown = true;
    this.revealEveryone();
    this.physics.pause();
    this.holdGfx.clear();
    const m = this.mission;
    const ok = m.status === 'success';
    const pay = this.missionPay();
    setLoop('heart', null);
    if (ok && pay.total > 0) this.snd.cash();
    const guards = this.enemies.filter((e) => !e.isTarget);
    const down = guards.filter((e) => !e.guard.char.alive).length;
    const money = (n: number) => `$${n}`.padStart(7);
    // The campaign: most of the pay goes to the rent, and a job that went wrong can be started again.
    const run = this.mode === 'run' ? loadRun() : null;
    const story = !!run?.campaign;
    const split = run && story ? splitPay(pay.total, cfgFor(run)) : null;
    const payLines = split
      ? [`Contract fee    ${money(pay.fee)}`, `To the rent     ${money(split.rent)}`, `Yours to spend  ${money(split.keep)}`]
      : [`Contract fee    ${money(pay.fee)}`, `Payout          ${money(pay.total)}`];
    const runFooter = ok
      ? 'Enter: back to the board'
      : story
        ? `R: start the job again  |  Enter: ${this.player.alive ? 'go home (the job is back tomorrow)' : 'give up (back to the start of the chapter)'}${this.pad.connected ? '\npad: Y again  |  A go on' : ''}`
        : !this.player.alive
          ? 'Enter: the end of the road'
          : 'Enter: back to the board';
    const lines = [
      ok ? 'MISSION COMPLETE' : this.aborted ? 'MISSION ABORTED' : 'MISSION FAILED',
      `${missionType(this.seed.mission).name} · ${DIFFICULTIES[this.seed.difficulty]}`,
      ok ? '' : m.failReason ?? '',
      '',
      `Time            ${this.elapsed.toFixed(1)}s`,
      `Guards down     ${down}/${guards.length}`,
      `Alarm raised    ${m.alarmRaised ? 'yes' : 'no'}`,
      `Conduct         ${this.conductLine()}`,
      `Reputation      ${this.shiftLine()}`,
      '',
      ...payLines,
      '',
      this.mode === 'run' ? runFooter : `R replay  |  N new mission  |  Esc menu${this.pad.connected || this.coop ? '\npad: A replay  |  Y new mission  |  B menu' : ''}`,
    ];
    this.banner
      .setText(this.resultLines(lines).join('\n'))
      .setAlign('left')
      .setFontSize(18)
      .setColor(ok ? '#8fe388' : '#ff6b6b')
      .setVisible(true);
    this.glassBehind(this.banner);
    if (this.isHost) {
      this.sendSnap(); // the last moment, so guests see how it ended
      this.lastResult = { k: 'result', text: lines.slice(0, -1).join('\n'), color: ok ? '#8fe388' : '#ff6b6b' };
      this.online!.session.relay(this.lastResult);
    }
  }

  protected conductLine(): string {
    const c = this.finalConduct();
    const parts = [
      `${c.combatantKills} killed`,
      c.civilianKills ? `${c.civilianKills} civilians killed` : '',
      c.executions ? `${c.executions} executed` : '',
      c.surrenders ? `${c.surrenders} surrenders` : '',
      c.nonLethal ? `${c.nonLethal} taken down alive` : '',
    ].filter(Boolean);
    return parts.join(', ');
  }

  protected shiftLine(): string {
    const shift = scaleShift(this.finalConduct(), this.mission.status === 'success', CONFIG.morality);
    if (shift === 0) return 'no change';
    return shift > 0 ? `Mercy +${shift}` : `Fear +${-shift}`;
  }

  protected nameOf(id: string): string {
    const slot = this.slotById(id);
    if (slot) return this.coop ? `P${slot.index + 1}` : 'you';
    if (this.hostage && id === this.hostage.char.id) return 'the hostage';
    const e = this.enemies.find((x) => x.guard.char.id === id);
    return e ? `${e.guard.name} (${e.weaponName})` : id;
  }

  // ---------------------------------------------------------------- story levels

  /** A new map: forget the last one's story state (scene instances are reused). */
  protected resetStory(building: Building): void {
    this.storyMap = building.story ?? null;
    this.level = this.storyMap ? (LEVEL_BY_PLAN[this.storyMap.level] ?? null) : null;
    this.joshua = this.mode === 'run' && !!loadRun()?.campaign?.joshua;
    this.sleepers = new Set();
    this.passive = new Set();
    this.provoked = false;
    this.truce = false;
    this.fuseCut = false;
    this.momentsDone = new Set();
    this.barked = new Set();
    this.startReserve = new Map();
    this.baal = null;
    this.baalReached = false;
    this.storyEnd = null;
    this.storyLineText = null;
    this.sceneObjs = [];
    this.sceneOpen = false;
    if (this.sceneKeys) this.input.keyboard?.off('keydown', this.sceneKeys);
    this.sceneKeys = null;
  }

  /** After everyone is placed: the lockdown's alert, Baal, the ammo a locker fills back to. */
  protected setupStory(): void {
    const lv = this.level;
    if (!lv) return;
    for (const p of this.players) for (const g of Object.values(p.guns)) if (g) this.startReserve.set(g.gun, g.gun.reserve);
    if (lv.lockdown) {
      // Jericho locks down: everyone on the floor is armed, hostile, and knows roughly where you are.
      for (const e of this.enemies) hearNoise(e.guard, { pos: { ...this.player.pos }, radius: Infinity, source: 'player' }, CONFIG.ai);
    }
    if (lv.finale) this.baal = this.enemies.find((e) => e.isTarget) ?? null;
    const start = lv.moments?.start;
    if (start) this.talk(start, !!lv.lockdown);
  }

  protected tileCentre(x: number, y: number): Vec2 {
    return { x: (x + 0.5) * CONFIG.tileSize, y: (y + 0.5) * CONFIG.tileSize };
  }

  /** The story room you are standing in (a digit; ',' outdoors; '.' none). */
  /** Somewhere customers may go (a level's publicRooms). A doorway (no room of its own) counts if it opens onto one. */
  protected inPublic(p: Vec2): boolean {
    const pub = this.level?.publicRooms ?? '';
    if (!pub) return false;
    const ok = (room: string) => (room === ',' ? pub.includes('out') : room !== '.' && pub.includes(room));
    if (ok(this.storyRoomAt(p))) return true;
    if (this.storyRoomAt(p) !== '.') return false;
    const ts = CONFIG.tileSize;
    const x = Math.floor(p.x / ts);
    const y = Math.floor(p.y / ts);
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ok(roomAt(this.storyMap!, this.room.cols, x + dx, y + dy)));
  }

  protected storyRoomAt(p: Vec2): string {
    const ts = CONFIG.tileSize;
    return this.storyMap ? roomAt(this.storyMap, this.room.cols, Math.floor(p.x / ts), Math.floor(p.y / ts)) : '.';
  }

  /** On a level with public rooms (a club), standing in one, before any shot or alarm: a customer. */
  protected customer(p: Vec2): boolean {
    if (!this.level?.publicRooms || this.provoked || this.mission.alarmRaised) return false;
    return this.inPublic(p);
  }

  /**
   * Does this guard let you be? Everyone, once Baal is spared. On a level with public rooms (the
   * club), every guard while you are in one, until a shot or the alarm. A bouncer (passive) also
   * in the back rooms, until he sees you there.
   */
  protected letsYouBe(g: Guard): boolean {
    if (this.truce) return true;
    if (!this.level?.publicRooms) return false;
    if (this.provoked || this.mission.alarmRaised) {
      this.passive.clear();
      return false;
    }
    if (g.state !== 'alert' && this.inPublic(this.player.pos)) return true;
    if (!this.passive.has(g)) return false;
    if (guardCanSee(g, this.player.pos, this.world, CONFIG.ai)) {
      this.passive.delete(g);
      return false;
    }
    return true;
  }

  /**
   * Footsteps and door handles (mundane noise) from someone the guards let be are just people
   * moving about: a customer in a public room, near a bouncer letting you be, or after the truce.
   * Not once a shot or the alarm has gone up.
   */
  protected ignoresSteps(g: Guard, at: Vec2): boolean {
    if (g.state === 'alert') return false;
    if (this.truce) return true;
    if (!this.level?.publicRooms || this.provoked || this.mission.alarmRaised) return false;
    return this.customer(at) || this.passive.has(g);
  }

  /** Baal, before you reach him: nothing can hurt him. */
  protected untouchable(c: Character): boolean {
    return !!this.baal && !this.baalReached && c === this.baal.guard.char;
  }

  /** A gun locker within reach, if one is open here and a gun you carry is short of what you came with. */
  protected lockerNear(near: (p: Vec2) => boolean): Vec2 | null {
    const s = this.storyMap;
    if (!s || !s.lockers.length || this.level?.lockersShut) return null;
    const short = Object.values(this.me.guns).some((g) => g && g.gun.reserve < (this.startReserve.get(g.gun) ?? 0));
    if (!short) return null;
    return s.lockers.map(([x, y]) => this.tileCentre(x, y)).find(near) ?? null;
  }

  protected refillAmmo(at: Vec2): void {
    for (const g of Object.values(this.me.guns)) if (g) g.gun.reserve = Math.max(g.gun.reserve, this.startReserve.get(g.gun) ?? 0);
    this.floatText(at, 'AMMO', '#8fe388');
  }

  /** The fuse box (or the generator): the power goes, everyone works by flashlight, and comes to look. */
  protected cutPower(at: Vec2): void {
    if (this.fuseCut) return;
    this.fuseCut = true;
    this.startBlackout();
    this.floatText(at, 'POWER CUT', '#ffd34d');
    this.talk('The lights go out.', true);
    this.emitNoise({ pos: { ...at }, radius: 14 * CONFIG.tileSize, source: 'impact' });
  }

  /** One of the level's lines, once. */
  protected storyMoment(kind: Exclude<keyof Moments, 'enter'>): void {
    const text = this.level?.moments?.[kind];
    if (!text || this.momentsDone.has(kind)) return;
    this.momentsDone.add(kind);
    this.talk(text);
  }

  /** One of the level's lines, in the corner when there is a quiet moment for it (`urgent`: at once). */
  protected talk(text: string, urgent = false): void {
    this.words?.say({ text: fillName(text, this.joshua), color: '#ffe08a', urgent });
  }

  /** The finale's last lines, across the bottom of the screen: the fighting is over by then. */
  protected storyLine(text: string): void {
    this.storyLineText?.destroy();
    const t = this.add
      .text(CONFIG.view.width / 2, CONFIG.view.height - 96, fillName(text, this.joshua), {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: '#ffe08a',
        align: 'center',
        stroke: '#000000',
        strokeThickness: 4,
        wordWrap: { width: 760 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1001);
    this.storyLineText = t;
    this.tweens.add({ targets: t, alpha: 0, delay: 4200, duration: 700, onComplete: () => t.destroy() });
  }

  /** Every frame on a story level: its lines, the bouncers, the guards who know his name, Baal. */
  protected updateStory(): void {
    const lv = this.level;
    const s = this.storyMap;
    if (!lv || !s || this.mission.status !== 'active') return;
    const me = this.player.pos;
    const ts = CONFIG.tileSize;
    if (this.mission.alarmRaised) this.provoked = true;
    const m = lv.moments;
    if (m?.near && s.marks.some(([x, y]) => Math.hypot((x + 0.5) * ts - me.x, (y + 0.5) * ts - me.y) <= CONFIG.campaign.momentRadius * ts)) this.storyMoment('near');
    if (m?.enter && !this.momentsDone.has('enter') && this.storyRoomAt(me) === m.enter.room) {
      this.momentsDone.add('enter');
      const hunted = this.enemies.some((e) => e.guard.char.alive && e.guard.state === 'alert');
      if (!m.enter.unseen || !hunted) this.talk(m.enter.text);
    }
    if (m?.camera && this.cams.some((c) => cameraWorks(c) && Math.hypot(c.pos.x - me.x, c.pos.y - me.y) < 8 * ts && hasLineOfSight(me, c.pos, this.blockers))) {
      this.storyMoment('camera');
    }
    if (this.hostageOut()) this.storyMoment('extract');
    // Once Baal has named him, the guards who spot him know who he is.
    if (this.joshua) {
      for (const e of this.enemies) {
        const g = e.guard;
        if (e.isTarget || g.type.melee || this.barked.has(g) || !g.char.alive || g.state !== 'alert' || !g.seesTarget) continue;
        this.barked.add(g);
        this.floatText({ x: g.char.pos.x, y: g.char.pos.y - 28 }, "It's Joshua!", '#ff7b72');
      }
    }
    if (lv.finale) this.checkBaal();
  }

  /** Walk up to Baal (into his office, or close, in sight of him) and the scene plays. */
  protected checkBaal(): void {
    const b = this.baal;
    if (!b || this.baalReached || !b.guard.char.alive || !this.player.alive) return;
    const me = this.player.pos;
    const at = b.guard.char.pos;
    const close = Math.hypot(at.x - me.x, at.y - me.y) <= CONFIG.campaign.reachRadius * CONFIG.tileSize;
    const inOffice = this.storyRoomAt(me) !== '.' && this.storyRoomAt(me) === this.storyRoomAt(at);
    if (!(close || inOffice) || !hasLineOfSight(me, at, this.blockers)) return;
    this.baalReached = true;
    this.openBaalScene();
  }

  /**
   * The choice. The scale decides, read live so it counts the floor you just crossed: at Fear 60
   * Joshua does not let Baal finish, at Mercy 60 Hoshea lets him finish and lowers the gun, and in
   * between you choose.
   */
  protected openBaalScene(): void {
    const live = applyShift(this.reputation, scaleShift(this.finalConduct(), true, CONFIG.morality), CONFIG.morality);
    const who = finaleDecider(live, CONFIG.campaign);
    const name = (t: string) => fillName(t, this.joshua);
    const pages: { text: string; speaker: string }[] = [];
    const baal = (t: string) => pages.push({ text: `"${name(t)}"`, speaker: 'BAAL' });
    const say = (t: string) => pages.push({ text: name(t), speaker: '' });
    if (who === 'joshua') {
      baal(FINALE.speech[0]);
      say(FINALE.joshua);
    } else {
      FINALE.speech.forEach(baal);
      if (who === 'hoshea') say(FINALE.hoshea);
      else if (!this.joshua) baal(FINALE.envelope);
    }
    this.sceneOpen = true;
    this.physics.pause();
    this.holdGfx.clear();
    let i = 0;
    const show = () => {
      for (const o of this.sceneObjs) o.destroy();
      const { width: W, height: H } = CONFIG.view;
      const p = pages[i];
      const choosing = i === pages.length - 1 && who === 'you';
      const panel = this.add.rectangle(W / 2, H / 2, W - 160, 300, 0x0d1014, 0.94).setStrokeStyle(2, 0xe6d3a3).setScrollFactor(0).setDepth(1002);
      const head = this.add.text(W / 2, H / 2 - 120, p.speaker, { fontFamily: 'monospace', fontSize: '15px', color: '#e6d3a3' }).setOrigin(0.5).setScrollFactor(0).setDepth(1003);
      const body = this.add
        .text(W / 2, H / 2 - 10, p.text, { fontFamily: 'monospace', fontSize: '16px', color: p.speaker ? '#e8ecf1' : '#c9ced6', align: 'center', wordWrap: { width: W - 240 }, lineSpacing: 5 })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(1003);
      const foot = this.add
        .text(W / 2, H / 2 + 122, choosing ? '1  Kill Baal          2  Spare Baal' : 'Enter: next', { fontFamily: 'monospace', fontSize: choosing ? '17px' : '12px', color: choosing ? '#ffd34d' : '#8b93a1' })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(1003);
      this.sceneObjs = [panel, head, body, foot];
    };
    const done = (kill: boolean) => {
      this.input.keyboard?.off('keydown', this.sceneKeys!);
      this.sceneKeys = null;
      for (const o of this.sceneObjs) o.destroy();
      this.sceneObjs = [];
      if (kill) this.killBaal();
      else this.spareBaal();
    };
    this.sceneKeys = (ev: KeyboardEvent) => {
      const last = i === pages.length - 1;
      if (last && who === 'you') {
        if (ev.key === '1' || ev.key.toLowerCase() === 'k') done(true);
        else if (ev.key === '2' || ev.key.toLowerCase() === 's') done(false);
        return;
      }
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      if (!last) {
        i++;
        show();
      } else done(who === 'joshua');
    };
    this.input.keyboard?.on('keydown', this.sceneKeys);
    show();
  }

  /** Baal dies. If he was not Joshua yet, Baal's last word is the name. The epilogue follows at once. */
  protected killBaal(): void {
    const b = this.baal!;
    const lines = this.joshua ? [] : [FINALE.lastWord];
    this.storyEnd = 'killed';
    this.joshua = true;
    const c = b.guard.char;
    if (lines.length) this.storyLine(lines[0]);
    this.time.delayedCall(lines.length ? 1600 : 200, () => {
      this.muzzleFlash(this.player.pos.x, this.player.pos.y, 6);
      this.snd.explosion(0.6);
      c.alive = false;
      this.afterHit(c); // the target is down
      this.time.delayedCall(1400, () => {
        extract(this.mission);
        this.resultShown = true;
        this.reportToRun(); // no result screen: Jericho locks down
      });
    });
    this.sceneOpen = false;
  }

  /** Baal lives. The Rent Roll burns, and nobody raises a gun on the way out. */
  protected spareBaal(): void {
    this.storyEnd = 'spared';
    this.truce = true;
    completeStep(this.mission, 'kill'); // on to the walk out
    this.joshua = false; // sparing him gives him his name back
    FINALE.spared.forEach((t, k) => this.time.delayedCall(k * 4600, () => this.storyLine(t)));
    this.physics.resume();
    this.sceneOpen = false;
  }

  // ---------------------------------------------------------------- online co-op

  /** Host, for a restart or a new map: everyone in the room now, the host first. */
  protected freshOnline(): OnlineGame {
    const on = this.online!;
    const room = on.session.room;
    if (!this.isHost || !room) return on;
    const me = room.players.find((p) => p.id === on.session.id);
    const others = room.players.filter((p) => p.id !== on.session.id && p.connected);
    const slots = [...(me ? [me] : []), ...others].map((p) => ({ id: p.id, name: p.name }));
    return { session: on.session, slots: slots.length ? slots : on.slots, localIndex: 0 };
  }

  protected startMsg(): StartMsg {
    return { k: 'start', seed: formatSeed(this.seed), slots: this.online!.slots };
  }

  /** Last result sent, for a guest who comes back after the mission ended. */
  protected lastResult: ResultMsg | null = null;
  /** Bytes in the last snapshot (F1). */
  protected snapBytes = 0;

  protected setupOnline(): void {
    const on = this.online!;
    const offs: (() => void)[] = [];
    this.lastResult = null;
    if (this.isHost) {
      offs.push(on.session.onRelay((from, data) => this.onHostRelay(from, data)));
      offs.push(
        on.session.onRoom((room) => {
          // Someone dropped: their player stops where they are until they are back.
          on.slots.forEach((s, i) => {
            if (!room?.players.find((p) => p.id === s.id)?.connected) this.players[i]?.remote?.clear();
          });
        }),
      );
      on.session.relay(this.startMsg());
    } else {
      this.physics.pause(); // nothing moves here by itself: the host says where everything is
      this.inputSeq = Date.now(); // newer than anything sent before a restart
      for (const p of this.players) this.netGuns.set(p, { ...p.guns });
      offs.push(on.session.onRelay((from, data) => from === on.slots[0].id && this.onGuestRelay(data)));
      offs.push(
        on.session.onRoom((room) => {
          if (!room) this.guestExit('You are no longer in the room.');
          else if (room.hostId !== on.slots[0].id) this.guestExit('The host left the room.');
        }),
      );
    }
    this.events.once('shutdown', () => offs.forEach((f) => f()));
  }

  /** Host: a guest's input, or a guest asking for the mission. */
  protected onHostRelay(from: string, data: unknown): void {
    const on = this.online!;
    const k = gameKind(data);
    if (k === 'ready') {
      on.session.relay(this.startMsg(), from);
      if (this.lastResult) on.session.relay(this.lastResult, from);
      return;
    }
    const i = on.slots.findIndex((s) => s.id === from);
    if (k !== 'in' || i <= 0) return;
    const msg = readInput(data, { w: this.room.widthPx, h: this.room.heightPx });
    const r = this.players[i]?.remote;
    if (!msg || !r || msg.seq <= r.lastSeq) return;
    r.lastSeq = msg.seq;
    r.held.clear();
    unpackActions(msg.held, r.held);
    unpackActions(msg.pressed, r.pressed);
    r.stick = { x: msg.sx, y: msg.sy };
    r.aim = { x: msg.ax, y: msg.ay };
  }

  /** Host, every frame: a snapshot for the guests every so often. */
  protected hostTick(deltaMs: number): void {
    this.snapClock += deltaMs;
    if (this.snapClock < 1000 / CONFIG.net.snapshotHz) return;
    this.snapClock = 0;
    this.sendSnap();
  }

  protected sendSnap(): void {
    if (this.players.length < 2) {
      this.netFx = [];
      return;
    }
    const snap = this.buildSnap();
    if (this.debugVisible) this.snapBytes = JSON.stringify(snap).length;
    this.online!.session.relay(snap, undefined, true);
  }

  protected snapChar(c: Character): SnapChar {
    return { x: r1(c.pos.x), y: r1(c.pos.y), f: r2(c.facing), d: r2(c.downFor), sd: r2(c.sedate), ...packLook(c) };
  }

  protected snapPlayer(p: PlayerSlot): SnapPlayer {
    const gun = (k: WeaponSlot) => (p.guns[k] ? { ...p.guns[k]!.gun } : null);
    const ar: Record<string, number> = {};
    for (const [z, a] of Object.entries(p.char.armor)) if (a) ar[z] = a.durability;
    return {
      ...this.snapChar(p.char),
      vx: r1(p.body.velocity.x),
      vy: r1(p.body.velocity.y),
      hand: p.hand,
      ...(p.melee ? { ml: p.melee.id, ...(p.meleeOut ? { mo: 1 as const } : {}) } : {}),
      dn: [p.down.downed ? 1 : 0, r1(p.down.bleedFor), p.down.out ? 1 : 0],
      w: { ...p.char.wounds, bleed: r2(p.char.wounds.bleed), zones: [...p.char.wounds.zones] },
      ar,
      guns: { primary: gun('primary'), secondary: gun('secondary') },
      aimT: r2(p.aimT),
      sn: p.sneaking ? 1 : 0,
      sp: p.sprinting ? 1 : 0,
      ax: r1(p.aimPoint.x),
      ay: r1(p.aimPoint.y),
      gl: p.gadgetLeft,
      bl: r2(p.blindFor),
      still: r2(p.stillFor),
      dec: p.decoys,
      dress: p.dressingUsed ? 1 : 0,
      dc: p.char.deathCause,
      ht: r2(p.holdTime),
    };
  }

  protected buildSnap(): SnapMsg {
    const m = this.mission;
    return {
      k: 'snap',
      time: performance.now(),
      el: r2(this.elapsed),
      players: this.players.map((p) => this.snapPlayer(p)),
      guards: this.enemies.map((e) => ({
        ...this.snapChar(e.guard.char),
        st: e.guard.state,
        aw: r2(e.guard.awareness),
        esc: e.guard.char.deathCause === 'escaped' ? 1 : 0,
        ...(this.evidence.hidden.has(e.guard.char) ? { hid: 1 as const } : {}),
        ...(e.guard.gun && e.guard.gun.reloading > 0 ? { rl: r2(1 - e.guard.gun.reloading / e.guard.gun.time) } : {}),
      })),
      civs: this.civilians.map((c) => ({ ...this.snapChar(c.civ.char), st: c.civ.state })),
      hostage: this.hostage ? { ...this.snapChar(this.hostage.char), fr: this.hostage.freed ? 1 : 0, ...(this.hostage.escort.running ? { rn: 1 as const } : {}) } : null,
      doors: this.doors.map((d) => (d.blown ? '4' : d.open ? '1' : d.lock === 'security' ? '3' : d.lock === 'locked' ? '2' : '0')).join(''),
      kc: this.keycard ? [2] : this.keycardDrop ? [1, r1(this.keycardDrop.pos.x), r1(this.keycardDrop.pos.y)] : [0],
      cams: this.cams.map((c) => [r2(c.facing), CAM_STATES.indexOf(c.state), r2(c.awareness)]),
      bullets: this.bullets.map((b) => [r1(b.pos.x), r1(b.pos.y), r1(b.vel.x), r1(b.vel.y), r1(b.traveled), this.slotById(b.ownerId) ? 1 : 0]),
      drops: this.drops.map((d) => [d.id, r1(d.pos.x), r1(d.pos.y), r2(d.angle), d.tag]),
      grenades: this.grenades.map((g) => [g.id, g.kind, r1(g.from.x), r1(g.from.y), r1(g.pos.x), r1(g.pos.y)]),
      mission: { step: m.step, status: m.status, fail: m.failReason, alarm: m.alarmRaised ? 1 : 0 },
      fuse: this.equipment?.fuse != null ? r2(this.equipment.fuse) : null,
      intel: this.intelView ? 1 : 0,
      time_left: this.timeLeft !== null ? r1(this.timeLeft) : null,
      slow: r2(this.slowFor),
      pulse: r2(this.pulseFor),
      fx: this.netFx.splice(0),
    };
  }

  /** Host: back to the lobby, taking the guests along. */
  protected backToLobby(): void {
    this.online?.session.relay({ k: 'lobby' });
    this.scene.start('Menu', { lobby: '' });
  }

  /** Guest: out of the mission, to the lobby (with why, if anything). */
  protected guestExit(notice: string): void {
    if (!this.scene.isActive()) return;
    this.scene.start('Menu', { lobby: notice });
  }

  protected onGuestRelay(data: unknown): void {
    const k = gameKind(data);
    if (k === 'snap') {
      const s = data as SnapMsg;
      if (this.debugVisible) this.snapBytes = JSON.stringify(s).length;
      this.snaps.push(s, performance.now());
    } else if (k === 'start') {
      const r = fromStart(this.online!.session, data as StartMsg);
      if (!r.ok) this.guestExit(r.reason);
      else this.scene.start(r.rivals ? 'Rivals' : 'Game', { seed: r.seed, online: r.online, rivals: r.rivals ?? undefined });
    } else if (k === 'result') {
      this.guestResult(data as ResultMsg);
    } else if (k === 'lobby') {
      this.guestExit('');
    }
  }

  /** The guest's line under the host's result. */
  protected guestWaitLine(): string {
    return `Waiting for the host to pick the next map  |  ${kbName(this.binds.kb.back)}: leave the room`;
  }

  /** Guest: the host's result screen, and how to get out. */
  protected guestResult(m: ResultMsg): void {
    // Catch up first, so the end shows as it happened.
    const now = performance.now() + 10_000;
    for (const s of this.snaps.take(now)) this.applySnap(s, false);
    const last = this.snaps.sample(now);
    if (last) this.applyMotion(last.b, last.b, 0, last.b.time);
    this.drawFrame(0, []);
    this.words?.clear();
    this.words = null;
    this.resultShown = true;
    this.revealEveryone();
    this.holdGfx.clear();
    setLoop('heart', null);
    this.banner
      .setText(`${String(m.text ?? '')}\n\n${this.guestWaitLine()}`)
      .setAlign('left')
      .setFontSize(18)
      .setColor(/^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '#ffffff')
      .setVisible(true);
    this.glassBehind(this.banner);
  }

  /** Guest, every frame: send your controls, then draw the world as the host last described it. */
  protected guestUpdate(deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    const kbOn = this.input.keyboard!.enabled;
    this.kbm.poll(kbOn);
    const slot = this.local;
    this.me = slot;
    slot.pad.poll();
    slot.pad.muted = !kbOn;
    const rs = slot.pad.right();
    if (rs.x !== 0 || rs.y !== 0) {
      slot.padAim = true;
      slot.padAimAngle = Math.atan2(rs.y, rs.x);
    } else if (slot.pad.connected && slot.pad.active() && !slot.padAim) {
      slot.padAim = true;
      slot.padAimAngle = slot.char.facing;
    }
    if (kbOn) {
      if (this.actPressed('back') || (this.resultShown && slot.pad.pressed(PAD.B))) {
        this.online!.session.leave();
        this.guestExit('');
        return;
      }
      if (this.actPressed('mute')) this.drawFloatText({ x: slot.char.pos.x, y: slot.char.pos.y - 24 }, toggleMute() ? 'Sound off' : 'Sound on', '#bbbbbb');
      if (this.actPressed('map')) this.toggleMap();
      this.pendingPressed |= packActions((a) => this.actPressed(a));
    }
    this.snapClock += deltaMs;
    if (this.snapClock >= 1000 / CONFIG.net.inputHz) {
      this.snapClock = 0;
      const aim = this.currentAim();
      const stick = kbOn ? slot.pad.left() : { x: 0, y: 0 };
      const msg: InputMsg = {
        k: 'in',
        seq: ++this.inputSeq,
        held: kbOn ? packActions((a) => this.actHeld(a)) : 0,
        pressed: this.pendingPressed,
        sx: r2(stick.x),
        sy: r2(stick.y),
        ax: r1(aim.x),
        ay: r1(aim.y),
      };
      this.online!.session.relay(msg, undefined, !msg.pressed); // a press is never dropped
      this.pendingPressed = 0;
    }
    if (this.resultShown) return this.animateFigures(dt); // as in update()

    const now = performance.now();
    const at = this.snaps.renderTime(now);
    for (const s of this.snaps.take(now)) this.applySnap(s, at - s.time < 1000);
    const smp = this.snaps.sample(now);
    if (smp) this.applyMotion(smp.a, smp.b, smp.t, at);
    slot.aimPoint = this.currentAim(); // your crosshair follows your hand, not the host's copy of it

    for (const e of this.enemies) {
      const c = e.guard.char;
      e.view.setPosition(c.pos.x, c.pos.y).setRotation(c.facing + (c.alive ? aimSway(this.elapsed, e.stats.sway, c.wounds, CONFIG.wounds, c.swayPhase) : 0));
    }
    for (const c of this.civilians) {
      const ch = c.civ.char;
      if (c.civ.state === 'escaped') {
        c.view.setVisible(false);
        c.marker.setVisible(false);
        continue;
      }
      c.view.setPosition(ch.pos.x, ch.pos.y).setRotation(ch.facing);
      if (ch.alive) {
        const text = ch.downFor > 0 ? (ch.downFor > CONFIG.gadgets.taser.down ? 'asleep' : 'down') : c.civ.state === 'flee' ? 'SCREAMING' : c.civ.state === 'cower' ? 'cowering' : '';
        c.marker.setPosition(ch.pos.x, ch.pos.y - 22).setText(text);
      }
    }
    const h = this.hostage;
    if (h) h.view.setPosition(h.char.pos.x, h.char.pos.y).setRotation(h.char.facing);
    this.updateHeartbeat();
    this.drawGuestHolds();
    this.drawFrame(dt, this.guestBullets);
    this.updateWords(dt);
    this.blindRect.setAlpha(Math.min(1, slot.blindFor / CONFIG.gadgets.flash.blindSeconds) * 0.97);
    if (this.debugVisible) this.drawDebug();
  }

  /** Guest: bullets from the last snapshot, carried on to the moment being drawn. */
  protected guestBullets: BulletLine[] = [];

  /** Guest: everything in a snapshot except smooth movement (see applyMotion). */
  protected applySnap(s: SnapMsg, playFx: boolean): void {
    this.elapsed = s.el;
    s.players.forEach((sp, i) => this.players[i] && this.applyPlayer(this.players[i], sp));
    s.guards.forEach((sg, i) => {
      const e = this.enemies[i];
      if (!e) return;
      const c = e.guard.char;
      this.applyChar(c, sg);
      e.guard.state = sg.st as GuardState;
      e.guard.awareness = sg.aw;
      if (e.guard.gun) e.guard.gun.reloading = sg.rl === undefined ? 0 : Math.max(0.001, (1 - sg.rl) * e.guard.gun.time);
      if (sg.hid) this.evidence.hidden.add(c);
      if (sg.esc && e.view.visible) {
        c.deathCause = 'escaped';
        e.view.setVisible(false);
        e.marker.setVisible(false);
      }
      this.netLook(c, '', () => {
        this.redraw(c, e.gfx, e.palette);
        e.view.setDepth(c.alive ? 5 : 2);
        if (!c.alive) e.marker.setVisible(false);
      });
    });
    s.civs.forEach((sc, i) => {
      const v = this.civilians[i];
      if (!v) return;
      this.applyChar(v.civ.char, sc);
      v.civ.state = sc.st as Civilian['state'];
      this.netLook(v.civ.char, '', () => {
        this.redraw(v.civ.char, v.gfx, CONFIG.colors.civilian);
        v.view.setDepth(v.civ.char.alive ? 5 : 2);
        if (!v.civ.char.alive) v.marker.setVisible(false);
      });
    });
    const h = this.hostage;
    if (h && s.hostage) {
      this.applyChar(h.char, s.hostage);
      if (s.hostage.fr && !h.freed) {
        h.freed = true;
        h.ropes.destroy();
      }
      h.escort.running = s.hostage.rn === 1;
      this.netLook(h.char, '', () => {
        this.redraw(h.char, h.gfx, CONFIG.colors.hostage);
        h.view.setDepth(h.char.alive ? 5 : 2);
      });
    }
    let doorsMoved = false;
    this.doors.forEach((d, i) => {
      const code = s.doors[i] ?? '0';
      const open = code === '1' || code === '4';
      const lock = code === '2' ? 'locked' : code === '3' ? 'security' : 'none';
      const blown = code === '4';
      if (d.open === open && d.lock === lock && d.blown === blown) return;
      if (d.open !== open) doorsMoved = true;
      d.open = open;
      d.lock = lock;
      d.blown = blown;
      this.drawDoor(d);
    });
    const kc = s.kc ?? [0];
    if (kc[0] !== 0 && this.keycardBadge) {
      this.keycardBadge.destroy();
      this.keycardBadge = null;
      this.keycardCarrier = null;
    }
    if (kc[0] === 1 && !this.keycardDrop) {
      const pos = { x: kc[1], y: kc[2] };
      this.keycardDrop = { pos, view: this.keycardView(pos) };
    } else if (kc[0] !== 1 && this.keycardDrop) {
      this.keycardDrop.view.destroy();
      this.keycardDrop = null;
    }
    this.keycard = kc[0] === 2;
    if (doorsMoved) this.updateBlockers();
    (s.cams ?? []).forEach(([f, st, aw], i) => {
      const c = this.cams[i];
      if (!c) return;
      c.facing = f;
      c.state = CAM_STATES[st] ?? c.state;
      c.awareness = aw;
    });
    // Dropped guns and grenades, matched by id.
    const dropIds = new Set(s.drops.map((d) => d[0]));
    for (const [id, d] of this.netDrops) {
      if (dropIds.has(id)) continue;
      d.view.destroy();
      this.netDrops.delete(id);
    }
    for (const [id, x, y, angle, tag] of s.drops) {
      if (this.netDrops.has(id)) continue;
      const pos = { x, y };
      const { shape, owner, kind } = readDropTag(tag);
      const slot = this.slotById(owner);
      const build = (slot ? this.netGuns.get(slot)?.[kind]?.build : this.enemies.find((e) => e.guard.char.id === owner)?.build) ?? null;
      this.netDrops.set(id, { id, angle, tag, pos, own: null, view: this.dropView(pos, angle, shape, build) });
    }
    const nadeIds = new Set(s.grenades.map((g) => g[0]));
    for (const [id, v] of this.netGrenades) {
      if (nadeIds.has(id)) continue;
      v.destroy();
      this.netGrenades.delete(id);
    }
    for (const [id, kind, fx, fy, tx, ty] of s.grenades) {
      if (this.netGrenades.has(id)) continue;
      const v = this.grenadeView(kind as Grenade['kind'], { x: fx, y: fy }, { x: tx, y: ty });
      this.netGrenades.set(id, v);
    }
    const m = this.mission;
    m.step = s.mission.step;
    m.status = s.mission.status as Mission['status'];
    m.failReason = s.mission.fail;
    m.alarmRaised = !!s.mission.alarm;
    if (this.equipment) {
      this.equipment.fuse = s.fuse;
      this.equipment.fuseText.setText(s.fuse !== null && s.fuse > 0 ? s.fuse.toFixed(1) : '');
    }
    if (!s.intel && this.intelView) {
      this.intelView.destroy();
      this.intelView = null;
    }
    this.timeLeft = s.time_left;
    this.slowFor = s.slow;
    this.pulseFor = s.pulse;
    if (playFx) for (const e of s.fx) this.playFx(e);
  }

  /** Guest: a body's state from a snapshot. */
  protected applyChar(c: Character, s: SnapChar): void {
    c.pos = { x: s.x, y: s.y };
    c.facing = s.f;
    c.alive = !!s.a;
    c.armed = !!s.arm;
    c.downFor = s.d;
    c.sedate = s.sd;
    c.wounds.zones = s.z ? s.z.split(',') : [];
  }

  protected applyPlayer(p: PlayerSlot, s: SnapPlayer): void {
    this.applyChar(p.char, s);
    Object.assign(p.char.wounds, s.w, { zones: [...(s.w?.zones ?? [])] });
    for (const [z, dur] of Object.entries(s.ar ?? {})) {
      const a = p.char.armor[z as keyof Character['armor']];
      if (a) a.durability = dur;
    }
    p.hand = s.hand === 'primary' ? 'primary' : 'secondary';
    p.melee = s.ml ? (MELEE_BY_ID[s.ml] ?? null) : null;
    p.meleeOut = !!s.mo && !!p.melee;
    const made = this.netGuns.get(p) ?? {};
    for (const k of WEAPON_SLOTS) {
      const st = s.guns?.[k];
      if (!st) {
        delete p.guns[k]; // dropped
        continue;
      }
      const g = p.guns[k] ?? made[k];
      if (!g) continue;
      Object.assign(g.gun, st);
      p.guns[k] = g;
    }
    p.down.downed = !!s.dn[0];
    p.down.bleedFor = s.dn[1];
    p.down.out = !!s.dn[2];
    p.aimT = s.aimT;
    p.sneaking = !!s.sn;
    p.sprinting = !!s.sp;
    if (p !== this.local) p.aimPoint = { x: s.ax, y: s.ay };
    p.gadgetLeft = s.gl;
    p.blindFor = s.bl;
    p.stillFor = s.still;
    p.decoys = s.dec;
    p.dressingUsed = !!s.dress;
    p.char.deathCause = s.dc;
    p.body.velocity.set(s.vx, s.vy); // the crosshair widens while moving
    this.netHold.set(p, s.ht);
    this.netLook(p.char, `${p.hand}|${p.meleeOut ? 1 : 0}|${p.down.downed ? 1 : 0}`, () => {
      this.redraw(p.char, p.gfx, p.palette);
      p.view.setDepth(!p.char.alive || p.down.downed ? 2 : 5);
    });
  }

  /** Guest: redraw a body when how it looks has changed. */
  protected netLook(c: Character, extra: string, draw: () => void): void {
    const key = `${c.alive ? 1 : 0}${c.armed ? 1 : 0}|${c.wounds.zones.join(',')}|${extra}`;
    if (this.netLooks.get(c) === key) return;
    this.netLooks.set(c, key);
    draw();
  }

  /** Guest: everyone moves smoothly between two snapshots; bullets carry on from the first. */
  protected applyMotion(a: SnapMsg, b: SnapMsg, t: number, renderTime: number): void {
    const move = (c: Character, sa: SnapChar | undefined, sb: SnapChar | undefined) => {
      if (!sa || !sb) return;
      c.pos = lerpPos({ x: sa.x, y: sa.y }, { x: sb.x, y: sb.y }, t);
      c.facing = lerpAngle(sa.f, sb.f, t);
    };
    this.players.forEach((p, i) => move(p.char, a.players[i], b.players[i]));
    this.enemies.forEach((e, i) => move(e.guard.char, a.guards[i], b.guards[i]));
    this.civilians.forEach((c, i) => move(c.civ.char, a.civs[i], b.civs[i]));
    if (this.hostage) move(this.hostage.char, a.hostage ?? undefined, b.hostage ?? undefined);
    const ahead = Math.max(0, Math.min(0.2, (renderTime - a.time) / 1000));
    this.guestBullets = [];
    for (const [x, y, vx, vy, traveled, mine] of a.bullets) {
      const from = { x, y };
      const pos = { x: x + vx * ahead, y: y + vy * ahead };
      if (segmentWallsT(from, pos, this.blockers) !== null) continue; // it has hit something by now
      this.guestBullets.push({ pos, vel: { x: vx, y: vy }, traveled: traveled + Math.hypot(vx, vy) * ahead, mine: !!mine });
    }
  }

  /** Guest: hold-to-use rings (from each player's hold time) and the downed players' bleed-out rings. */
  protected drawGuestHolds(): void {
    const g = this.holdGfx;
    g.clear();
    for (const p of this.players) {
      if (p.down.downed) {
        const t = p.down.bleedFor / CONFIG.coop.bleedOutSeconds;
        g.lineStyle(3, 0xff4d4d, 0.9);
        g.beginPath();
        g.arc(p.char.pos.x, p.char.pos.y, 15, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
        g.strokePath();
      }
      const held = this.netHold.get(p) ?? 0;
      const act = this.as(p, () => this.interaction());
      if (!act) continue;
      if (held > 0) {
        g.lineStyle(4, 0xffffff, 0.9);
        g.beginPath();
        g.arc(act.at.x, act.at.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.min(1, held / act.seconds) * Math.PI * 2);
        g.strokePath();
      } else if (p === this.local) {
        g.lineStyle(2, 0xffffff, 0.35);
        g.strokeCircle(act.at.x, act.at.y, 20);
      }
    }
  }

  /** Online: how your teammates are doing, for the team line. */
  protected teamLines(): string {
    if (!this.online) return '';
    const mates = this.players.filter((p) => p !== this.local);
    if (!mates.length) return '';
    const room = this.online.session.room;
    return (
      '\n' +
      mates
        .map((p) => {
          const id = this.online!.slots[p.index]?.id;
          const away = room && !room.players.find((q) => q.id === id)?.connected;
          const st = p.down.out || !p.char.alive ? 'KILLED' : p.down.downed ? `DOWN ${Math.ceil(p.down.bleedFor)}s` : 'ok';
          return `P${p.index + 1} ${p.name}: ${st}${away ? ' (disconnected)' : ''}`;
        })
        .join('   ')
    );
  }

  // ---- effects: played here and, when hosting, recorded for the guests

  /** `me` takes a step: loud for yourself, quieter for a teammate further off (online). */
  protected footstep(vol: number): void {
    this.rec(['stp', this.me.index, vol]);
    this.playStep(this.me.index, vol);
  }
  protected playStep(index: number, vol: number): void {
    const who = this.players[index];
    if (!who) return;
    const me = this.local.char.pos;
    sfx.step(who === this.local || !this.online ? vol : vol * atDistance(Math.hypot(who.char.pos.x - me.x, who.char.pos.y - me.y)));
  }

  protected rec(e: FxEvent): void {
    if (this.isHost && this.players.length > 1 && this.netFx.length < 400) this.netFx.push(e);
  }

  /** Guest: play an effect the host recorded. */
  protected playFx(e: FxEvent): void {
    switch (e[0]) {
      case 'ft':
        return this.drawFloatText({ x: e[1], y: e[2] }, String(e[3]), String(e[4]));
      case 'sfx': {
        const f = (sfx as unknown as Record<string, unknown>)[e[1]];
        if (typeof f === 'function' && Object.prototype.hasOwnProperty.call(sfx, e[1])) (f as (...a: unknown[]) => void).apply(sfx, Array.isArray(e[2]) ? e[2] : []);
        return;
      }
      case 'c':
        return this.drawFadeCircle(e[1], e[2], e[3], e[4], e[5], e[6], e[7]);
      case 'mz':
        return this.drawMuzzle(e[1], e[2], e[3]);
      case 'li':
        return this.flashLight({ x: e[1], y: e[2] }, e[3], e[4], e[5], e[6]);
      case 'sh':
        this.cameras.main.shake(e[1], e[2]);
        return;
      case 'sp':
        return this.splatter({ x: e[1], y: e[2] }, e[3]);
      case 'st':
        return this.drawStain(e[1], e[2], e[3], e[4], e[5]);
      case 'wi':
        return this.drawWire({ x: e[1], y: e[2] }, { x: e[3], y: e[4] });
      case 'sw':
        return this.drawSwing({ x: e[1], y: e[2] }, e[3], e[4], e[5]);
      case 'ev':
        return this.playMoment(e[1], { x: e[2], y: e[3] });
      case 'stp':
        return this.playStep(e[1], e[2]);
    }
  }

  /** A circle that fades (and grows) away: puffs, sparks, blasts. */
  protected fadeCircle(x: number, y: number, r: number, color: number, alpha: number, scale: number, ms: number): void {
    this.rec(['c', r1(x), r1(y), r1(r), color, alpha, scale, ms]);
    this.drawFadeCircle(x, y, r, color, alpha, scale, ms);
  }
  protected drawFadeCircle(x: number, y: number, r: number, color: number, alpha: number, scale: number, ms: number): void {
    const parts = [this.add.circle(x, y, r, color, alpha).setDepth(7)];
    // A blast is hotter in the middle, and its heart dies first.
    if (r >= CONFIG.tileSize * 0.75) parts.push(this.add.circle(x, y, r * 0.6, 0xffffff, alpha * 0.45).setDepth(7));
    parts.forEach((o, i) => this.tweens.add({ targets: o, alpha: 0, scale, duration: i ? ms * 0.6 : ms, onComplete: () => o.destroy() }));
  }

  protected muzzleFlash(x: number, y: number, size: number): void {
    this.rec(['mz', r1(x), r1(y), r1(size)]);
    this.drawMuzzle(x, y, size);
  }
  protected drawMuzzle(x: number, y: number, size: number): void {
    const flash = this.add.graphics().setDepth(7);
    muzzleStar(flash, x, y, size);
    this.time.delayedCall(CONFIG.feedback.muzzleFlashMs, () => flash.destroy());
  }

  /** Shake the view: a hit shakes only the view of the player hit (`who`) on a split screen; a blast shakes every view. */
  protected shakeCam(ms: number, intensity: number, who?: Character): void {
    this.rec(['sh', ms, intensity]);
    if (!this.split) return void this.cameras.main.shake(ms, intensity);
    for (const v of this.views) if (!who || v.slot.char === who) v.cam.shake(ms, intensity);
  }

  /** A scorch mark or stain on the floor. */
  protected stain(x: number, y: number, r: number, color: number, alpha: number): void {
    this.rec(['st', r1(x), r1(y), r1(r), color, alpha]);
    this.drawStain(x, y, r, color, alpha);
  }
  protected drawStain(x: number, y: number, r: number, color: number, alpha: number): void {
    scorch(this.stainGfx, x, y, r, color, alpha);
  }

  protected taserWire(a: Vec2, b: Vec2): void {
    this.rec(['wi', r1(a.x), r1(a.y), r1(b.x), r1(b.y)]);
    this.drawWire(a, b);
  }
  protected drawWire(a: Vec2, b: Vec2): void {
    const wire = this.add.graphics().setDepth(7);
    wire.lineStyle(1, 0x7fd3ff, 0.9);
    wire.lineBetween(a.x, a.y, b.x, b.y);
    this.tweens.add({ targets: wire, alpha: 0, duration: 300, onComplete: () => wire.destroy() });
  }

  /** A one-off change to the scene (a charge planted, the exit opening...). */
  protected moment(name: string, at: Vec2): void {
    this.rec(['ev', name, r1(at.x), r1(at.y)]);
    this.playMoment(name, at);
  }
  protected playMoment(name: string, at: Vec2): void {
    const eq = this.equipment;
    switch (name) {
      case 'plant':
        if (!eq) return;
        if (eq.view instanceof Phaser.GameObjects.Image) return void eq.view.setFrame(thingFrame('machine-armed'));
        eq.view.setStrokeStyle(3, 0xff3333);
        this.add.circle(eq.pos.x + 7, eq.pos.y - 7, 4, 0xff3333).setDepth(4);
        return;
      case 'detonate':
        if (!eq) return;
        eq.fuseText.setText('');
        if (eq.view instanceof Phaser.GameObjects.Image) return void eq.view.setFrame(thingFrame('machine-burnt'));
        eq.view.setFillStyle(0x222222).setStrokeStyle(2, 0x000000);
        return;
      case 'bug':
        if (!this.thing('bug', at.x, at.y, ON_DESK)) this.add.circle(at.x, at.y, 3, 0x7fd3ff).setDepth(ON_DESK);
        return;
      case 'decoy': {
        const dot = this.thing('decoy', at.x, at.y, 4) ?? this.add.circle(at.x, at.y, 4, 0xffd34d).setDepth(4);
        this.time.delayedCall(CONFIG.upgrades.decoy.delay * 1000, () => dot.destroy());
        return;
      }
      case 'exit':
        if (this.exitPad) this.tweens.add({ targets: this.exitPad, alpha: { from: 1, to: 0.6 }, yoyo: true, repeat: -1, duration: 700 });
        return;
    }
  }

  /** A gun lying on the floor (`build` null: which one is not known, so a plain one of its shape). */
  protected dropView(pos: Vec2, angle: number, shape: WeaponStats['shape'], build: Build | null): Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image {
    if (this.stage) {
      // Only its place: the 3D gun lying there follows it.
      const spot = this.add.rectangle(pos.x, pos.y, 12, 4, 0, 0).setRotation(angle).setDepth(3);
      follow3D(this.stage, spot, lyingGun(build ?? starterBuild(shape)), 0, true);
      return spot;
    }
    return this.textures.exists(ART_KEYS.guns) && GUN_SPRITES.includes(shape)
      ? this.add.image(pos.x, pos.y, ART_KEYS.guns, GUN_SPRITES.indexOf(shape)).setScale(1 / ART_RES).setRotation(angle).setDepth(3)
      : this.add.rectangle(pos.x, pos.y, 12, 4, CONFIG.colors.weapon).setStrokeStyle(1, 0xaaaaaa).setRotation(angle).setDepth(3);
  }

  // ---------------------------------------------------------------- drawing

  /** Draw a character's body zones in its local frame, bottom layer first, wounded zones in red. */
  protected redraw(c: Character, g: Phaser.GameObjects.Graphics, palette: Palette): void {
    g.clear();
    if (this.figureFor(c, g, palette)) return this.redrawFigure(c, g);
    const sorted = [...(c.zones?.defs ?? ZONES)].sort((a, b) => a.layer - b.layer);
    const dead = !c.alive;
    footShadow(g); // under everyone
    if (c.shield && !(c.shield.up && !dead)) this.drawShield(g, c.shield.arc, false); // let go of: on the floor beside them
    for (const z of sorted) {
      if (z.kind === 'head' && !dead && !c.zones && (c.armed || this.slotOf(c)?.meleeOut)) this.drawGun(g, c);
      const hurt = c.wounds.zones.includes(z.id);
      const color = hurt ? CONFIG.colors.wounded : levelColor(dead ? CONFIG.colors.dead : palette[z.kind]);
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
    if (c.shield && c.shield.up && !dead) this.drawShield(g, c.shield.arc, true);
    if (dead) {
      pool(this.stainGfx, c.pos.x + this.rng.range(-3, 3), c.pos.y + this.rng.range(-3, 3), 16, CONFIG.colors.blood, 0.6);
    }
  }

  /** A riot shield: a curved slab across the front while held, lying flat beside them once dropped. */
  protected drawShield(g: Phaser.GameObjects.Graphics, arc: number, up: boolean): void {
    if (!up) {
      g.fillStyle(levelColor(CONFIG.colors.riotShield), 0.7);
      g.lineStyle(2, levelColor(CONFIG.colors.riotShieldEdge), 1);
      g.fillRect(-10, 13, 24, 6);
      g.strokeRect(-10, 13, 24, 6);
      return;
    }
    const h = arc / 2;
    g.lineStyle(9, levelColor(CONFIG.colors.riotShieldEdge), 1);
    g.beginPath();
    g.arc(0, 0, 16, -h, h);
    g.strokePath();
    g.lineStyle(6, levelColor(CONFIG.colors.riotShield), 1);
    g.beginPath();
    g.arc(0, 0, 16, -h, h);
    g.strokePath();
  }

  /**
   * The 3D model `c` is drawn as, made on first use: a player in their own look, anyone else in the
   * look their palette picks. It follows the container `g` is in. Null without the 3D view (the zone
   * shapes are drawn instead).
   */
  protected figureFor(c: Character, g: Phaser.GameObjects.Graphics, palette: Palette): AnyFigure | null {
    const known = this.figures.get(c);
    if (known) return known.fig;
    const view = g.parentContainer;
    if (!this.stage || !view) return null;
    const slot = this.slotOf(c);
    const look = LOOKS[slot ? this.playerLook(slot) : this.lookRow(c, palette)] ?? LOOKS[0];
    const fig = c.zones?.defs === DOG_ZONES ? new DogFigure(this.stage) : new HumanFigure(this.stage, look, Math.floor(hash(c.id, 11) * 1e6));
    this.figures.set(c, { fig, view });
    view.once(Phaser.GameObjects.Events.DESTROY, () => {
      fig.destroy();
      this.figures.delete(c);
    });
    return fig;
  }

  /** The model standing at `at` (whoever swung there), if any. */
  protected figureAt(at: Vec2): AnyFigure | null {
    for (const [c, f] of this.figures) if (Math.abs(c.pos.x - at.x) < 1.5 && Math.abs(c.pos.y - at.y) < 1.5) return f.fig;
    return null;
  }

  /** Which row a player wears. */
  protected playerLook(slot: PlayerSlot): number {
    return slot.index % 4;
  }

  /** Which row of the people sheet (data/looks.ts) someone in `palette` wears. */
  protected lookRow(c: Character, palette: Palette): number {
    const C = CONFIG.colors;
    if (palette === C.target) return LOOK_ROW.target;
    if (palette === C.hostage) return LOOK_ROW.hostage;
    if (palette === C.civilian) return LOOK_ROW[CIVILIAN_LOOKS[Math.floor(hash(c.id, 7) * CIVILIAN_LOOKS.length)]];
    for (const [id, p] of Object.entries(C.enemyRoles)) if (p === palette) return LOOK_ROW[id === 'shield' ? 'riot' : id] ?? LOOK_ROW.grunt;
    for (const [id, p] of Object.entries(C.enemyTiers)) if (p === palette) return LOOK_ROW[id] ?? LOOK_ROW.grunt;
    return LOOK_ROW.grunt;
  }

  /** How someone lies or stands: dead, knocked down, tied up, hands up, cowering, or on their feet. */
  protected poseOf(c: Character): FigurePose {
    if (!c.alive) return 'dead';
    const slot = this.slotOf(c);
    if (slot) return slot.down.downed ? 'down' : 'stand';
    if (c.downFor > 0) return 'down';
    const guard = this.enemies.find((e) => e.guard.char === c)?.guard;
    if (guard?.state === 'tied') return 'tied';
    if (guard?.state === 'surrender') return 'surrender';
    if (this.hostage?.char === c && !this.hostage.freed) return 'tied';
    if (this.civilians.find((v) => v.civ.char === c)?.civ.state === 'cower') return 'cower';
    return 'stand';
  }

  /** What `c` is doing, as their 3D model shows it. */
  protected actOf(c: Character): Act {
    const slot = this.slotOf(c);
    let hold: Hold = 'none';
    let build: Build | null = null;
    let aim = 0;
    let reload: ReloadLook | null = null;
    if (slot) {
      const held = slot.guns[slot.hand];
      if (slot.meleeOut && slot.melee) hold = slot.melee.lethal ? 'knife' : 'blunt';
      else if (c.armed && held) {
        hold = held.stats.shape;
        build = held.build;
        reload = reloadLook(held.gun, held.stats);
        aim = slot.aimT;
      }
    } else if (c.armed) {
      const e = this.enemies.find((x) => x.guard.char === c);
      if (e && !e.guard.type.melee) {
        hold = e.stats.shape;
        build = e.build;
        const gun = e.guard.gun;
        if (gun && gun.reloading > 0) reload = reloadLook({ ...GUARD_GUN, reloading: gun.reloading, reloadOf: gun.time }, e.stats);
        const s = e.guard.state;
        aim = s === 'alert' ? 1 : s === 'suspicious' || s === 'search' ? 0.4 : 0;
      }
    }
    return {
      pose: this.poseOf(c),
      hold,
      gun: build,
      aim,
      sneak: !!slot?.sneaking,
      sprint: !!slot?.sprinting,
      reload,
      hurt: c.wounds.zones,
      shield: c.shield ? { arc: c.shield.arc, up: c.shield.up && c.alive && c.downFor <= 0 } : null,
      badge: this.keycardCarrier?.guard.char === c ? CONFIG.colors.keycard : null,
    };
  }

  /** Each frame: everyone's 3D model follows their body and takes the pose of what they are doing. */
  protected animateFigures(dt: number): void {
    for (const [c, f] of this.figures) f.fig.update(dt, f.view, this.actOf(c));
    for (const d of this.doors) d.fig?.update(dt);
  }

  /** The end: the result screen shows everyone, also those you never saw (so they take their pose now). */
  protected revealEveryone(): void {
    this.revealAll = true;
    this.updateVision();
    this.animateFigures(0);
  }

  /**
   * Someone drawn in 3D (their pose, gun, shield and wounds are worked out each frame by actOf):
   * only the soft shadow under them and the blood where they fell are drawn here.
   */
  protected redrawFigure(c: Character, g: Phaser.GameObjects.Graphics): void {
    const dead = !c.alive;
    if (!dead) footShadow(g);
    if (dead) {
      pool(this.stainGfx, c.pos.x + this.rng.range(-3, 3), c.pos.y + this.rng.range(-3, 3), 16, CONFIG.colors.blood, 0.6);
    }
  }

  /** The gun in hand: longer for a rifle, in your chosen finish. */
  protected drawGun(g: Phaser.GameObjects.Graphics, c: Character): void {
    let color: number = CONFIG.colors.weapon;
    let length = 11;
    const slot = this.slotOf(c);
    if (slot?.meleeOut && slot.melee) {
      // The melee weapon: a short blade, a baton or a sap, held out in front.
      g.fillStyle(slot.melee.color, 1);
      g.lineStyle(1, 0x000000, 0.6);
      g.fillRect(10, slot.melee.lethal ? -1 : -1.5, slot.melee.length, slot.melee.lethal ? 2 : 3);
      g.strokeRect(10, slot.melee.lethal ? -1 : -1.5, slot.melee.length, slot.melee.lethal ? 2 : 3);
      return;
    }
    if (slot) {
      const held = slot.guns[slot.hand];
      if (held) {
        color = COSMETIC[cosmeticIn(held.build, 'finish').id]?.color ?? color;
        length = held.stats.shape === 'rifle' ? 8 + held.stats.oal * 0.45 : 9;
      }
    } else {
      const e = this.enemies.find((x) => x.guard.char === c);
      if (e) length = e.stats.shape === 'rifle' ? 8 + e.stats.oal * 0.45 : 10;
    }
    g.fillStyle(color, 1);
    g.lineStyle(1, 0x000000, 0.6);
    g.fillRect(10, -1.5, length, 3);
    g.strokeRect(10, -1.5, length, 3);
  }

  /** Blood drips behind anyone bleeding from limb wounds (it never kills). */
  protected drawBleeding(dt: number): void {
    for (const c of this.allCharacters()) {
      if (!c.alive || c.wounds.bleed <= 0) continue;
      if (this.rng.next() < Math.min(1, c.wounds.bleed * 0.8 * dt)) {
        pool(this.stainGfx, c.pos.x + this.rng.range(-5, 5), c.pos.y + this.rng.range(-5, 5), this.rng.range(1, 2.5), CONFIG.colors.blood, 0.6);
      }
    }
  }

  /**
   * Laser: a dot where you aim, which guards within a few tiles can see and come to check.
   * Flashlight: a cone of light ahead (only a visual until dark missions arrive).
   */
  protected drawLaserAndLight(): void {
    this.lightGfx.clear();
    this.forEachPlayer(() => this.drawPlayerLight());
  }

  /** `me`'s laser dot and flashlight beam. */
  protected drawPlayerLight(): void {
    const g = this.lightGfx;
    this.beamPoly = null;
    const held = this.held;
    if (!held || !this.player.alive) return;
    const o = this.player.pos;
    const a = this.player.facing + this.swayNow();
    if (held.stats.flashlight && this.lightMap) {
      const fl = CONFIG.look.lighting.flashlight;
      const ts = CONFIG.tileSize;
      // The cone's edge (rays behind you have zero reach and collapse onto you), with you first.
      const cone = visionPolygon(o, a, { fov: fl.fov, range: fl.range * ts, nearRadius: 0, rayStep: 0.03 }, nearbyBlockers(o, fl.range * ts, this.blockers));
      this.beamPoly = [{ ...o }, ...cone.filter((p) => Math.hypot(p.x - o.x, p.y - o.y) > 1)];
    }
    if (held.stats.flashlight && !this.lightMap) {
      const pts: Vec2[] = [o];
      for (let i = 0; i <= 12; i++) {
        const ang = a - 0.35 + (0.7 * i) / 12;
        const end = { x: o.x + Math.cos(ang) * 260, y: o.y + Math.sin(ang) * 260 };
        const t = segmentWallsT(o, end, this.blockers) ?? 1;
        pts.push({ x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t });
      }
      g.fillStyle(levelColor(0xfff6c8), 0.08);
      g.fillPoints(pts, true);
    }
    if (held.stats.laser) {
      const end = { x: o.x + Math.cos(a) * 900, y: o.y + Math.sin(a) * 900 };
      const t = segmentWallsT(o, end, this.blockers) ?? 1;
      const dot = { x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t };
      const from = this.laserFrom(this.player, dot, o);
      g.lineStyle(1, 0xff2a2a, 0.35);
      g.lineBetween(from.x, from.y, dot.x, dot.y);
      g.fillStyle(0xff2a2a, 0.9);
      g.fillCircle(dot.x, dot.y, 2.5);
      // Guards who can see the dot close by come to check where it comes from.
      const seen = CONFIG.firearms.laserSeen * CONFIG.tileSize;
      for (const e of this.enemies) {
        const c = e.guard.char;
        if (!c.alive || e.guard.state === 'alert' || Math.hypot(c.pos.x - dot.x, c.pos.y - dot.y) > seen) continue;
        if (!guardCanSee(e.guard, dot, this.world, CONFIG.ai, 1)) continue; // the dot is a light
        hearNoise(e.guard, { pos: { ...o }, radius: Infinity, source: 'player' }, CONFIG.ai);
      }
    }
  }

  /** "?" / "!" over guards and an awareness bar while they are noticing you. Always visible. */
  protected drawIndicators(): void {
    const g = this.indicatorGfx;
    g.clear();
    for (const e of this.enemies) {
      const gd = e.guard;
      const p = gd.char.pos;
      e.marker.setPosition(p.x, p.y - 26);
      if (this.mode === 'range') {
        const d = Math.hypot(p.x - this.player.pos.x, p.y - this.player.pos.y) / CONFIG.tileSize;
        e.marker.setText(`${d.toFixed(1)} t`).setColor('#d8dde6').setFontSize(11).setVisible(gd.char.alive);
        continue;
      }
      if (!gd.char.alive || !e.view.visible) continue;
      if (isBroken(gd) || gd.char.downFor > 0) {
        const [word, color] = OUT_MARK[gd.state] ?? OUT_MARK.tied!;
        const text = gd.char.downFor > 0 && gd.state !== 'tied' ? (gd.char.downFor > CONFIG.gadgets.taser.down ? 'ASLEEP' : 'DOWN') : word;
        e.marker.setText(text).setColor(color).setFontSize(11);
        continue;
      }
      const mark = gd.state === 'alert' ? '!' : gd.state === 'suspicious' || gd.state === 'search' ? '?' : '';
      if (e.isTarget && !mark) {
        // The assassination target is marked so you know who to look for.
        e.marker.setText('TARGET').setColor('#c39bd3').setFontSize(11);
      } else {
        e.marker.setText(mark).setColor(gd.state === 'alert' ? '#ff4040' : '#ffd34d').setFontSize(16);
      }
      if (gd.state !== 'alert' && gd.awareness > 0) {
        g.fillStyle(0x000000, 0.6);
        g.fillRect(p.x - 12, p.y - 19, 24, 4);
        g.fillStyle(gd.awareness >= CONFIG.ai.suspiciousThreshold ? 0xffd34d : 0xdddddd, 1);
        g.fillRect(p.x - 11, p.y - 18, 22 * gd.awareness, 2);
      }
    }
  }

  protected splatter(p: Vec2, amount: number): void {
    this.rec(['sp', r1(p.x), r1(p.y), amount]);
    for (let i = 0; i < 3 * amount; i++) {
      drop(this.stainGfx, p.x, p.y, p.x + this.rng.range(-8, 8), p.y + this.rng.range(-8, 8), this.rng.range(1, 3), CONFIG.colors.blood, 0.7);
    }
  }

  protected floatText(p: Vec2, text: string, color: string): void {
    this.rec(['ft', r1(p.x), r1(p.y), text, color]);
    this.drawFloatText(p, text, color);
  }

  protected drawFloatText(p: Vec2, text: string, color: string): void {
    const t = this.add
      .text(p.x, p.y - 10, text, { fontFamily: 'monospace', fontSize: '11px', color, stroke: '#000000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({ targets: t, y: p.y - 30, alpha: 0, duration: CONFIG.feedback.floatTextMs, onComplete: () => t.destroy() });
  }

  /** The bullets in flight, as tracers to draw. */
  protected bulletLines(): BulletLine[] {
    return this.bullets.map((b) => ({ pos: b.pos, vel: b.vel, traveled: b.traveled, mine: !!this.slotById(b.ownerId) }));
  }

  protected drawBullets(list: BulletLine[]): void {
    const g = this.bulletGfx;
    g.clear();
    for (const b of list) {
      const speed = Math.hypot(b.vel.x, b.vel.y);
      if (!speed) continue;
      const len = Math.min(CONFIG.bullets.tracerLength, b.traveled);
      const color = b.mine ? CONFIG.colors.bullet : CONFIG.colors.enemyBullet;
      g.lineStyle(2, color, 1);
      g.lineBetween(b.pos.x, b.pos.y, b.pos.x - (b.vel.x / speed) * len, b.pos.y - (b.vel.y / speed) * len);
    }
  }

  /** Crosshair whose gap shows the current spread (including arm-wound penalties). */
  protected drawCrosshair(aim: Vec2): void {
    const g = this.crosshair;
    g.clear();
    const dist = Math.hypot(aim.x - this.player.pos.x, aim.y - this.player.pos.y);
    // The gap is the half-width of the cone at the cursor. A ring fills while the aim settles
    // (white) or while reloading (yellow).
    const spread = ((this.spreadNow() / 2) * Math.PI) / 180;
    const gap = Math.max(4, Math.tan(spread) * dist);
    const g0 = this.held;
    if (this.aimT > 0 && this.aimT < 1 && g0) {
      g.lineStyle(1, 0xffffff, 0.5);
      g.beginPath();
      g.arc(aim.x, aim.y, gap + 12, -Math.PI / 2, -Math.PI / 2 + this.aimT * Math.PI * 2);
      g.strokePath();
    }
    if (g0 && g0.gun.reloading > 0) {
      const total = Math.max(0.01, g0.gun.reloadOf || g0.stats.reload);
      g.lineStyle(2, 0xffd34d, 0.9);
      g.beginPath();
      g.arc(aim.x, aim.y, gap + 12, -Math.PI / 2, -Math.PI / 2 + Math.max(0, 1 - g0.gun.reloading / total) * Math.PI * 2);
      g.strokePath();
    }
    if (this.me.down.out) return; // out of the mission: no crosshair
    const color = !this.player.alive || this.me.down.downed ? 0x777777 : this.player.armed || this.me.meleeOut ? (this.coop ? this.me.mark : 0xffffff) : 0xff6b6b;
    g.lineStyle(2, color, 0.9);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.lineBetween(aim.x + dx * gap, aim.y + dy * gap, aim.x + dx * (gap + 7), aim.y + dy * (gap + 7));
    }
    g.fillStyle(color, 0.9);
    g.fillCircle(aim.x, aim.y, 1.5);
  }

  /**
   * A small body diagram above the HUD: each zone coloured by its wounds (green fine, yellow hurt,
   * red badly hurt), with a ring showing the armor on it (dark when broken).
   */
  protected drawBodyDiagram(): void {
    const g = this.bodyGfx;
    g.clear();
    // Solo: bottom left above the HUD. Co-op: above each player's own panel. A split screen: the
    // bottom right corner of their view (above the panel it would cover too much of a small view).
    const anchor = this.coop ? this.hudAnchor(this.me) : { x: 8, right: false };
    const right = anchor.right;
    const view = this.views.find((v) => v.slot === this.me);
    const x = view ? view.rect.x + view.rect.w - 30 : right ? anchor.x - 22 : anchor.x + 22;
    const y = view ? view.rect.y + view.rect.h - 42 : this.coop ? this.hud.y - this.hud.height - 38 : CONFIG.view.height - 92;
    const w = this.player.wounds;
    const hurt = (pts: number) => (pts <= 0 ? 0x4caf50 : pts < 3 ? 0xffd34d : 0xff4d4d);
    const armor = (zone: 'head' | 'chest' | 'arm' | 'leg') => {
      const a = this.player.armor[zone];
      return a ? (a.durability > 0 ? 0x7fd3ff : 0x555555) : null;
    };
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(x - 22, y - 30, 44, 64, 4);
    const part = (color: number, ring: number | null, draw: () => void, stroke: () => void) => {
      g.fillStyle(color, 1);
      draw();
      if (ring !== null) {
        g.lineStyle(2, ring, 1);
        stroke();
      }
    };
    // Dead: mark the zone that killed you. A death with no head or chest hit (a grenade, say) shows on the head.
    const dead = !this.player.alive;
    const chestKill = dead && w.zones.includes('chest');
    const headKill = dead && (w.zones.includes('head') || (!chestKill && w.stomach < CONFIG.wounds.stomach.lethalHits));
    part(headKill ? 0xff4d4d : 0x4caf50, armor('head'), () => g.fillCircle(x, y - 20, 6), () => g.strokeCircle(x, y - 20, 7));
    // Someone who can take a chest shot: red when the next one would kill.
    const chestNext = !!this.player.chestWound && w.torso > 0 && chestKills(w, this.player.chestWound, CONFIG.wounds);
    part(chestKill || chestNext ? 0xff4d4d : hurt(w.torso), armor('chest'), () => g.fillRect(x - 7, y - 12, 14, 9), () => g.strokeRect(x - 8, y - 13, 16, 20));
    // The gut: yellow after one hit, red when the next one would kill.
    const gutLeft = CONFIG.wounds.stomach.lethalHits - w.stomach;
    part(w.stomach <= 0 ? 0x4caf50 : gutLeft > 1 ? 0xffd34d : 0xff4d4d, null, () => g.fillRect(x - 7, y - 2, 14, 8), () => undefined);
    part(hurt(w.arm), armor('arm'), () => (g.fillRect(x - 14, y - 11, 5, 16), g.fillRect(x + 9, y - 11, 5, 16)), () => (g.strokeRect(x - 15, y - 12, 7, 18), g.strokeRect(x + 8, y - 12, 7, 18)));
    part(hurt(w.leg), armor('leg'), () => (g.fillRect(x - 7, y + 8, 6, 18), g.fillRect(x + 1, y + 8, 6, 18)), () => (g.strokeRect(x - 8, y + 7, 15, 20)));
  }

  /** Floor plans (recon): the building from above, with entrances and the objective room. */
  protected drawMap(): void {
    const g = this.mapGfx;
    g.clear();
    if (!this.mapOpen) return;
    const ts = CONFIG.tileSize;
    const W = CONFIG.view.width;
    const H = CONFIG.view.height;
    const scale = Math.min((W - 80) / this.room.widthPx, (H - 80) / this.room.heightPx);
    const ox = (W - this.room.widthPx * scale) / 2;
    const oy = (H - this.room.heightPx * scale) / 2;
    g.fillStyle(0x000000, 0.85);
    g.fillRect(ox - 10, oy - 10, this.room.widthPx * scale + 20, this.room.heightPx * scale + 20);
    g.fillStyle(0x6e7480, 1);
    for (const r of this.room.walls) g.fillRect(ox + r.x * scale, oy + r.y * scale, r.w * scale, r.h * scale);
    const obj = this.objectiveRoomRect;
    if (obj) {
      g.lineStyle(2, 0xffd34d, 1);
      g.strokeRect(ox + obj.x * scale, oy + obj.y * scale, obj.w * scale, obj.h * scale);
    }
    for (const d of this.room.doors) {
      const outside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.room.isOutdoors(d.col + dx, d.row + dy));
      g.fillStyle(outside ? 0x2ecc71 : 0x8d6e63, 1);
      g.fillRect(ox + d.rect.x * scale, oy + d.rect.y * scale, ts * scale, ts * scale);
    }
    for (const p of this.players) {
      if (!p.char.alive) continue;
      g.fillStyle(p.index === 0 ? 0x4fc3f7 : p.mark, 1);
      g.fillCircle(ox + p.char.pos.x * scale, oy + p.char.pos.y * scale, 4);
    }
  }

  /** A player's panel once they are out of the mission (Rivals on a split screen: who their view watches now). */
  protected outLine(_p: PlayerSlot): string {
    return 'KILLED';
  }

  /** An upgrade on the HUD: its key, and how it is doing. Empty if there is nothing to press. */
  protected upgradeLabel(id: string): string {
    if (id === 'kick') return 'F kick';
    if (id === 'decoy') return `T decoy x${this.decoys}`;
    if (id === 'pulse') return this.pulseCooldown > 0 ? `X pulse ${Math.ceil(this.pulseCooldown)}s` : 'X pulse';
    if (id === 'slowmo') return this.slowFor > 0 ? 'Z SLOW-MO' : this.slowCooldown > 0 ? `Z slow ${Math.ceil(this.slowCooldown)}s` : 'Z slow-mo';
    if (id === 'dressing') return this.dressingUsed ? '' : 'H dressing';
    return '';
  }

  protected updateHud(): void {
    const w = this.player.wounds;
    const guards = this.enemies.filter((e) => !e.isTarget);
    const alive = guards.filter((e) => e.guard.char.alive).length;
    const alarm = (this.mission.alarmRaised ? 'ALARM RAISED' : 'no alarm') + (this.keycard ? '  |  KEYCARD' : '');
    const g = this.guns[this.hand];
    const name = this.hand === 'primary' ? `1 ${SLOT_LABEL.primary}` : `2 ${SLOT_LABEL.secondary}`;
    const melee = this.me.melee;
    const gunLine = this.me.meleeOut && melee
      ? `3 Melee ${melee.name}  ${melee.lethal ? 'lethal' : 'knocks out'}${this.meleeCooldown > 0 ? '  ...' : ''}`
      : g
      ? `${name} ${g.stats.caliber.name} ${AMMO_VARIANTS[g.stats.ammo].short}  ${g.gun.mag}${g.gun.spare ? `+${g.gun.spare}` : ''}/${g.gun.reserve}` +
        `  ${firingMode(g.gun, g.stats).toUpperCase()}${g.gun.reloading > 0 ? '  RELOADING' : g.gun.readyLeft > 0 ? '  raising' : ''}`
      : `${name}: DROPPED  [walk over it]`;
    const shadow = (this.lightGrid || this.darkRT) && this.lightLevel(this.player.pos) < CONFIG.look.lighting.seen.shadowBelow;
    const move = `${this.sprinting ? 'sprint' : this.sneaking ? 'sneak' : 'walk'}${shadow ? ' (in shadow)' : ''}${this.player.concealed ? ' · concealed' : ''}`;
    const armor = Object.entries(this.player.armor)
      .map(([zone, a]) => `${zone[0].toUpperCase()}${ARMOR_BY_ID[a!.id]?.tier ?? "?"}${a!.durability > 0 ? `(${a!.durability}/${a!.max})` : '(broken)'}`)
      .join(' ');
    // Upgrades you can use, with charges and cooldowns.
    const up = this.upgrades
      .map((id) => this.upgradeLabel(id))
      .filter(Boolean);
    if (melee && !this.me.meleeOut) up.unshift(`${kbName(this.binds.kb.bayonet)} ${melee.name.toLowerCase()}`);
    if (this.gadget) {
      const gname = GADGET[this.gadget].name;
      up.unshift(this.gadget === 'medkit' ? `G ${gname} x${this.gadgetLeft} (hold)` : this.gadget === 'taser' ? `G taser ${this.gadgetLeft} shots` : `G ${gname} x${this.gadgetLeft}`);
    }
    if (this.mode === 'range') {
      const t = this.tally;
      const armorName = this.targetArmor ? `tier ${this.targetArmor} armor` : 'no armor';
      this.hud.setText(
        [
          `${gunLine}  |  ${move}`,
          `targets: ${armorName}, ${TARGET_FACINGS[this.targetFacing].name}  |  shots ${t.shots}  hits ${t.hits} (${Math.round(accuracy(t) * 100)}%)  kills ${t.kills}`,
          ...t.log,
        ].join('\n'),
      );
      return;
    }
    if (this.coop) {
      const p = this.me;
      const state = p.down.out ? this.outLine(p) : p.down.downed ? `DOWN - bleeding out ${Math.ceil(p.down.bleedFor)}s` : move;
      this.hud.setText(
        [
          `P${p.index + 1}${p.name ? ` ${p.name}` : ''}  ${state}`,
          gunLine,
          `arm ${w.arm} leg ${w.leg}${w.torso ? ` torso ${w.torso}` : ''}${w.stomach ? ` GUT ${w.stomach}/${CONFIG.wounds.stomach.lethalHits}` : ''}`,
          ...(armor ? [`armor ${armor}`] : []),
          ...(up.length ? [up.join('  ')] : []),
        ].join('\n'),
      );
      // Only when it changes: a new colour draws the text again and sends it to the graphics card.
      const color = p.down.out ? '#888888' : p.down.downed ? '#ff8a80' : '#d8dde6';
      if (this.hud.style.color !== color) this.hud.setColor(color);
      if (p === this.local) this.teamHud?.setText(`guards ${alive}/${guards.length}  |  ${alarm}  |  > ${this.objectiveHint()}\n${this.seedLine}${this.teamLines()}`);
      return;
    }
    this.hud.setText(
      `${gunLine}  |  ${move}  |  arm ${w.arm} leg ${w.leg}${w.torso ? ` torso ${w.torso}` : ''}${w.stomach ? ` GUT ${w.stomach}/${CONFIG.wounds.stomach.lethalHits}` : ''}${armor ? `  |  armor ${armor}` : ''}\n` +
        `guards ${alive}/${guards.length}  |  ${alarm}  |  > ${this.objectiveHint()}` +
        (up.length ? `\n${up.join('  ')}` : ''),
    );
  }

  protected setDebug(visible: boolean): void {
    this.debugVisible = visible;
    this.debugText.setVisible(visible);
    this.debugGfx.setVisible(visible);
    if (visible) this.drawDebug();
    else this.debugGfx.clear();
  }

  protected drawDebug(): void {
    const b = this.playerBody;
    const hit = this.lastHit
      ? `${this.lastHit.target}: ${this.lastHit.res.candidates.map((c) => `${c.id} ${c.weight.toFixed(0)}`).join(', ') || 'none'}`
      : '-';
    // Buildings can hold dozens of guards, so list only the ones that are not calm.
    const counts: Record<string, number> = {};
    for (const e of this.enemies) {
      const st = e.guard.char.alive ? e.guard.state : 'dead';
      counts[st] = (counts[st] ?? 0) + 1;
    }
    const states = [
      `  ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`,
      ...this.enemies
        .filter((e) => e.guard.char.alive && e.guard.state !== 'idle' && e.guard.state !== 'patrol')
        .slice(0, 8)
        .map((e) => {
          const g = e.guard;
          const tactic = g.coverSpot ? ` cover:${g.coverPhase}` : g.bound ? ` squad:${g.bound}` : '';
          return `  ${g.name.padEnd(20)} ${g.state.padEnd(10)} aw ${g.awareness.toFixed(2)} morale ${Math.round(g.morale)}${tactic}`;
        }),
    ];
    this.debugText.setText(
      [
        `FPS   ${this.game.loop.actualFps.toFixed(0)}`,
        `seed  ${formatSeed(this.seed)}`,
        `music ${musicNow().title}`,
        ...(this.online
          ? [`net   ${this.isHost ? 'host' : `guest P${this.local.index + 1}`}  ping ${Math.round(this.online.session.rtt)} ms  snapshot ${this.snapBytes} bytes at ${CONFIG.net.snapshotHz}/s`]
          : []),
        `map   ${this.room.cols}x${this.room.rows} tiles, ${this.room.doors.length} doors (${this.doors.filter((d) => d.open).length} open)`,
        `pos   ${b.center.x.toFixed(0)}, ${b.center.y.toFixed(0)}`,
        `gun   ${this.held ? `${this.held.stats.noise.toFixed(1)} tiles noise, spread ${this.spreadNow().toFixed(1)} deg, range ${this.held.stats.range.toFixed(0)}, ${Math.round(this.held.stats.velocity)} m/s, damage ${Math.round(this.held.stats.damage)}` : '-'}`,
        `last hit candidates (visible area)`,
        `  ${hit}`,
        `guards`,
        ...states,
      ].join('\n'),
    );
    const g = this.debugGfx;
    g.clear();
    for (const c of [...this.players.map((p) => p.char), ...this.enemies.map((e) => e.guard.char)]) {
      if (!c.alive) continue;
      g.lineStyle(1, 0x00ff00, 0.6);
      g.strokeCircle(c.pos.x, c.pos.y, c.hitRadius);
    }
    for (const e of this.enemies) {
      const gd = e.guard;
      if (!gd.char.alive) continue;
      const color = STATE_COLOR[gd.state];
      this.drawCone(g, gd, color);
      g.lineStyle(1, color, 0.35);
      g.strokeCircle(gd.char.pos.x, gd.char.pos.y, CONFIG.ai.closeSenseRadius);
      // Planned path.
      if (gd.path.length) {
        g.lineStyle(1, color, 0.6);
        g.beginPath();
        g.moveTo(gd.char.pos.x, gd.char.pos.y);
        for (const p of gd.path) g.lineTo(p.x, p.y);
        g.strokePath();
      }
      if (gd.lastKnown && (gd.state === 'alert' || gd.state === 'search')) {
        g.lineStyle(2, 0xff4040, 0.8);
        g.strokeCircle(gd.lastKnown.x, gd.lastKnown.y, 6);
      }
      // Tactics: cover (square) and where they lean out to shoot (dot); squad bound (ring).
      if (gd.coverSpot) {
        g.lineStyle(1, 0x4fc3f7, 0.9);
        g.strokeRect(gd.coverSpot.cover.x - 6, gd.coverSpot.cover.y - 6, 12, 12);
        g.lineBetween(gd.coverSpot.cover.x, gd.coverSpot.cover.y, gd.coverSpot.peek.x, gd.coverSpot.peek.y);
        g.fillStyle(0x4fc3f7, 0.9);
        g.fillCircle(gd.coverSpot.peek.x, gd.coverSpot.peek.y, 3);
      }
      if (gd.bound) {
        g.lineStyle(2, gd.bound === 'move' ? 0x8fe388 : 0xb39ddb, 0.9);
        g.strokeCircle(gd.char.pos.x, gd.char.pos.y, gd.char.hitRadius + 5);
      }
      for (const pl of this.inMission()) {
        if (!guardCanSee(gd, pl.char.pos, this.world, CONFIG.ai)) continue;
        g.lineStyle(1, 0xff3333, 0.9);
        g.lineBetween(gd.char.pos.x, gd.char.pos.y, pl.char.pos.x, pl.char.pos.y);
      }
    }
    // Noise rings fade out over their display time.
    for (const n of this.noises) {
      const a = 1 - n.age / CONFIG.noise.debugDisplayMs;
      const color = n.source === 'player' ? 0x4fc3f7 : n.source === 'guard' ? 0xff7043 : 0xcccccc;
      g.lineStyle(2, color, 0.8 * a);
      g.strokeCircle(n.pos.x, n.pos.y, n.radius);
    }
    // Objective spot, on every mission type.
    const obj = this.room.objective;
    if (obj) {
      g.lineStyle(2, 0xffd34d, 0.9);
      g.strokeCircle(obj.x, obj.y, 10);
      g.lineBetween(obj.x - 14, obj.y, obj.x + 14, obj.y);
      g.lineBetween(obj.x, obj.y - 14, obj.x, obj.y + 14);
    }
    // How far each player's shot carries.
    this.forEachPlayer((p) => {
      if (!this.held || !p.char.alive) return;
      g.lineStyle(1, 0x4fc3f7, 0.25);
      g.strokeCircle(p.char.pos.x, p.char.pos.y, this.held.stats.noise * CONFIG.tileSize);
    });
  }

  /** Vision cone clipped against walls with a fan of rays. */
  protected drawCone(g: Phaser.GameObjects.Graphics, gd: Guard, color: number): void {
    const rays = 28;
    const { fov, sightRange } = gd.type;
    const o = gd.char.pos;
    const pts: Vec2[] = [o];
    for (let i = 0; i <= rays; i++) {
      const a = gd.char.facing - fov / 2 + (fov * i) / rays;
      const end = { x: o.x + Math.cos(a) * sightRange, y: o.y + Math.sin(a) * sightRange };
      const t = segmentWallsT(o, end, this.blockers) ?? 1;
      pts.push({ x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t });
    }
    g.fillStyle(color, 0.12);
    g.fillPoints(pts, true);
    g.lineStyle(1, color, 0.4);
    g.strokePoints(pts, true);
  }

  /**
   * Lighting and screen filters. The light map is skipped in a blackout (the darkness overlay does
   * that job). The HUD gets its own camera so the grade, grain and vignette leave it readable.
   */
  protected setupLook(building: Building): void {
    const ts = CONFIG.tileSize;
    if (!this.darkRT && this.wantsLightMap()) {
      const isFloor = (x: number, y: number) => {
        const c = Math.floor(x / ts);
        const r = Math.floor(y / ts);
        return c >= 0 && r >= 0 && c < this.room.cols && r < this.room.rows && !this.room.isWall(c, r);
      };
      // Furniture does not block the ceiling lights: its shadows would show through the fog and
      // give away furniture you have not seen. Building walls and outdoor cover do.
      const owner = (x: number, y: number) => building.rooms.some((r) => {
        const { cellW, cellH } = CONFIG.building;
        const [mx, my] = originOf(building);
        const c = Math.floor(x / ts);
        const rr = Math.floor(y / ts);
        return c > mx + r.cx * cellW && c < mx + (r.cx + r.w) * cellW && rr > my + r.cy * cellH && rr < my + (r.cy + r.h) * cellH;
      });
      const occluders = this.room.walls.filter((w) => !owner(w.x + w.w / 2, w.y + w.h / 2));
      const lights = staticLights(building, this.seed.base, occluders, isFloor);
      this.buildLightGrid(lights);
      this.lightMap = new LightMap(
        this,
        { width: this.room.widthPx, height: this.room.heightPx },
        this.worldCams(),
        (x, y) => this.room.isOutdoors(Math.floor(x / ts), Math.floor(y / ts)),
        ts,
        lights,
        5.9,
      );
    }
    for (const cam of this.worldCams()) applyGrade(cam, this.gradeSettings());
    hudCamera(this, HUD_DEPTH);
  }

  /** The moving lights a camera's picture shows: the glow, sight and flashlight of the players whose eyes it sees through. */
  protected liveLights(cam: Phaser.Cameras.Scene2D.Camera): LiveLights {
    const view = this.views.find((v) => v.cam === cam);
    const lit = this.viewersFor(view ? this.viewFocus(view) : this.cameraFocus());
    const seeing = lit.filter((p) => p.visionPoly);
    return {
      you: lit.map((p) => p.char.pos),
      beams: lit.flatMap((p) => (p.beamPoly ? [p.beamPoly] : [])),
      views: seeing.map((p) => p.visionPoly!),
      eyes: seeing.map((p) => p.char.pos),
    };
  }

  protected beamsDrawn = false;

  /**
   * Guards' flashlight beams in a blackout: you see them sweep the rooms, but only the lit floor
   * you have a line of sight to (within your normal view, as if the lights were on). A beam
   * round a corner or behind a closed door stays hidden. Leaves the result in beamRT.
   */
  protected revealGuardBeams(sx: (x: number) => number, sy: (y: number) => number, view: Phaser.Geom.Rectangle): void {
    const bg = this.beamBrush;
    bg.clear();
    bg.fillStyle(0xffffff, 0.75);
    let any = false;
    for (const e of this.enemies) {
      const c = e.guard.char;
      const fl = e.guard.flashlight;
      if (!fl || !c.alive || c.downFor > 0 || e.guard.state === 'tied' || e.guard.escaped) continue;
      // Skip beams that cannot reach the screen.
      if (c.pos.x + fl.range < view.x || c.pos.x - fl.range > view.right || c.pos.y + fl.range < view.y || c.pos.y - fl.range > view.bottom) continue;
      const beam = this.beamFrom(c.pos, c.facing, fl.fov, fl.range);
      bg.fillPoints(beam.map((p) => ({ x: sx(p.x), y: sy(p.y) })), true);
      any = true;
    }
    this.beamsDrawn = any;
    if (!any) return;
    // Where each of you could see if it were light: your cone and the ring around you, cut by walls.
    const v = CONFIG.vision;
    const ts = CONFIG.tileSize;
    const sg = this.sightBrush;
    sg.clear();
    sg.fillStyle(0xffffff, 1);
    for (const p of this.inMission()) {
      const cfg: VisionConfig = { fov: (v.fov * Math.PI) / 180, range: v.range * ts, nearRadius: v.nearRadius * ts, rayStep: (v.rayStepDeg * Math.PI) / 180 };
      const poly = visionPolygon(p.char.pos, p.char.facing, cfg, nearbyBlockers(p.char.pos, cfg.range + ts, this.blockers));
      sg.fillPoints(poly.map((q) => ({ x: sx(q.x), y: sy(q.y) })), true);
    }
    // beams minus (everything minus sight) = beams within sight
    this.unseenRT.clear().fill(0xffffff, 1).erase(sg);
    this.beamRT.clear().draw(bg).erase(this.unseenRT);
  }

  /**
   * How lit a spot is for guards trying to see you there, 0..1: the room lights (or moonlight
   * outside), a blackout's gloom, a lit flashlight in your hands, a muzzle flash or blast.
   */
  protected lightLevel(p: Vec2): number {
    const L = CONFIG.look.lighting.seen;
    const ts = CONFIG.tileSize;
    for (const pl of this.players) {
      if (!pl.char.alive || !pl.char.armed || !pl.guns[pl.hand]?.stats.flashlight) continue;
      if (Math.hypot(pl.char.pos.x - p.x, pl.char.pos.y - p.y) < ts) return L.flashlight;
    }
    let v: number;
    if (this.darkRT) v = CONFIG.modifiers.blackout.ambientLight;
    else if (this.lightGrid) {
      const c = Math.floor(p.x / ts);
      const r = Math.floor(p.y / ts);
      v = c >= 0 && r >= 0 && c < this.room.cols && r < this.room.rows ? this.lightGrid[r * this.room.cols + c] : L.outdoor;
    } else return 1;
    if (this.recentLights.length) {
      this.recentLights = this.recentLights.filter((f) => f.until > this.elapsed);
      for (const f of this.recentLights) if (Math.hypot(f.pos.x - p.x, f.pos.y - p.y) <= f.radius) return 1;
    }
    return v;
  }

  /** The light grid: ambient indoors or outside, brightened under each working light (cut by walls). */
  protected buildLightGrid(lights: StaticLight[]): void {
    const L = CONFIG.look.lighting.seen;
    const ts = CONFIG.tileSize;
    const { cols, rows } = this.room;
    const grid = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = { x: (c + 0.5) * ts, y: (r + 0.5) * ts };
        let v: number = this.room.isOutdoors(c, r) ? L.outdoor : L.indoor;
        for (const l of lights) {
          const d = Math.hypot(l.pos.x - p.x, l.pos.y - p.y);
          if (d >= l.radius || !pointInPolygon(p, l.poly)) continue;
          v = Math.max(v, Math.min(L.lamp, 1.5 * (1 - d / l.radius)));
        }
        grid[r * cols + c] = v;
      }
    }
    this.lightGrid = grid;
  }

  /** A flashlight cone from `o`, cut off by walls and closed doors: `o` first, then the far edge. */
  protected beamFrom(o: Vec2, facing: number, fov: number, range: number): Vec2[] {
    const pts: Vec2[] = [{ ...o }];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const ang = facing - fov / 2 + (fov * i) / n;
      const end = { x: o.x + Math.cos(ang) * range, y: o.y + Math.sin(ang) * range };
      const t = segmentWallsT(o, end, this.blockers) ?? 1;
      pts.push({ x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t });
    }
    return pts;
  }

  /** A blast lights up the area for a moment. */
  protected blastLight(p: Vec2, color = 0xffc070): void {
    const b = CONFIG.look.lighting.blast;
    this.flashLight(p, b.radius * CONFIG.tileSize, b.alpha, b.ms, color);
  }

  /** A short-lived light: into the light map, or through the blackout darkness. */
  protected flashLight(p: Vec2, radius: number, alpha: number, ms: number, color = 0xffd9a0): void {
    this.rec(['li', r1(p.x), r1(p.y), r1(radius), alpha, ms, color]);
    this.recentLights.push({ pos: { ...p }, radius, until: this.elapsed + ms / 1000 + 0.25 });
    if (this.lightMap) this.lightMap.flash(p, radius, alpha, ms, color);
    else if (this.darkRT) this.darkFlashes.push({ pos: { ...p }, radius: radius * 0.8, ms, left: ms });
  }

  protected drawFloor(art: boolean): void {
    const ts = CONFIG.tileSize;
    const g = this.add.graphics().setDepth(0.2);
    if (art) {
      // The cel-shaded floors carry their own seams (tiles, boards, carpet squares): no grid over them.
      this.drawPads(g);
      return;
    }
    g.fillStyle(levelColor(CONFIG.colors.outdoor), 1);
    g.fillRect(0, 0, this.room.widthPx, this.room.heightPx);
    g.fillStyle(levelColor(CONFIG.colors.floor), 1);
    for (let r = 0; r < this.room.rows; r++) {
      for (let c = 0; c < this.room.cols; c++) if (!this.room.isOutdoors(c, r)) g.fillRect(c * ts, r * ts, ts, ts);
    }
    g.lineStyle(1, 0xffffff, 0.04);
    for (let c = 0; c <= this.room.cols; c++) g.lineBetween(c * ts, 0, c * ts, this.room.heightPx);
    for (let r = 0; r <= this.room.rows; r++) g.lineBetween(0, r * ts, this.room.widthPx, r * ts);
    this.drawPads(g);
  }

  protected drawPads(g: Phaser.GameObjects.Graphics): void {
    const ts = CONFIG.tileSize;
    // Start: a faint blue square. Extraction: a green pad, dim until you have been inside.
    const s = this.room.spawn;
    g.fillStyle(CONFIG.colors.player.chest, 0.15);
    g.fillRect(s.x - ts / 2, s.y - ts / 2, ts, ts);
    const exit = this.room.exit;
    if (exit) {
      this.exitPad = this.add
        .rectangle(exit.x + exit.w / 2, exit.y + exit.h / 2, exit.w, exit.h, CONFIG.exit.color, 0.4)
        .setStrokeStyle(2, CONFIG.exit.color)
        .setDepth(1)
        .setAlpha(0.3);
      this.exitLabel = this.add
        .text(exit.x + exit.w / 2, exit.y - 4, 'EXTRACT', {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#2ecc71',
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(8);
    }
  }

  /**
   * Closed: the door tile fills the gap, like a wall tile. Open: the panel swung against the wall,
   * seen edge-on. Without the art sheets, plain shapes.
   */
  protected drawDoor(d: DoorView): void {
    const g = d.gfx;
    const r = d.door.rect;
    const ts = CONFIG.tileSize;
    const thick = 6;
    g.clear();
    d.fig?.set(d.open, d.blown, d.lock === 'security');
    if (d.blown) {
      // Off its hinges: splinters in the gap.
      d.img?.setVisible(false);
      g.fillStyle(levelColor(0x3a2e26), 0.9);
      for (const [dx, dy, w, h] of [[4, 6, 7, 3], [18, 20, 5, 3], [12, 13, 3, 6], [24, 8, 4, 2]]) g.fillRect(r.x + dx, r.y + dy, w, h);
      return;
    }
    if (d.fig) return this.drawLock(d);
    if (d.img) {
      if (d.lock === 'security') d.img.setTint(CONFIG.colors.securityDoor);
      else d.img.clearTint();
      // Seen from above, a door is a plank: closed, it spans the gap; open, it lies along the wall
      // next to the gap. A strip of the door texture with a dark edge.
      const v = d.door.inVerticalWall;
      const len = d.open ? ts - 4 : ts;
      const w = d.open ? 5 : thick;
      const box = d.open
        ? v
          ? { x: r.x + ts - w, y: r.y - ts + 4, w, h: len }
          : { x: r.x - ts + 4, y: r.y + ts - w, w: len, h: w }
        : v
          ? { x: r.x + (ts - w) / 2, y: r.y, w, h: len }
          : { x: r.x, y: r.y + (ts - w) / 2, w: len, h: w };
      d.img
        .setRotation(v ? 0 : Math.PI / 2)
        .setPosition(box.x + box.w / 2, box.y + box.h / 2)
        .setDisplaySize(w, len); // the frame stands upright; rotation lays it flat in a horizontal wall
      g.lineStyle(1, levelColor(0x1a1410), 1);
      g.strokeRect(box.x - 0.5, box.y - 0.5, box.w + 1, box.h + 1);
      this.drawLock(d);
      return;
    }
    if (!d.open) {
      g.fillStyle(levelColor(0x5a4a40), 1);
      g.lineStyle(1, levelColor(0x1a1410), 1);
      if (d.door.inVerticalWall) {
        g.fillRect(r.x + (ts - thick) / 2, r.y, thick, ts);
        g.strokeRect(r.x + (ts - thick) / 2, r.y, thick, ts);
      } else {
        g.fillRect(r.x, r.y + (ts - thick) / 2, ts, thick);
        g.strokeRect(r.x, r.y + (ts - thick) / 2, ts, thick);
      }
    } else {
      g.fillStyle(levelColor(0x5a4a40), 0.6);
      if (d.door.inVerticalWall) g.fillRect(r.x + ts - thick / 2, r.y - ts + 4, thick / 2, ts - 4);
      else g.fillRect(r.x - ts + 4, r.y + ts - thick / 2, ts - 4, thick / 2);
    }
    this.drawLock(d);
  }
}
