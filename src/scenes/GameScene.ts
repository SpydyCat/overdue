import Phaser from 'phaser';
import { buildingFor } from '../buildingFor';
import type { Building } from '../logic/building';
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
import { firingMode, newGun, raise, startReload, totalRounds, updateGun, type GunState } from '../logic/firearm';
import { applyUsage, cosmeticIn, gadgetUses, kitStats, loadoutRounds, newKit, wornArmor, type Kit, type KitUsage } from '../logic/kit';
import { SLOT_LABEL, WEAPON_SLOTS, computeStats, recipeBuild, starterBuild, weightSpeedMul, type Build, type WeaponSlot, type WeaponStats } from '../logic/weapons';
import { deriveSeed, formatSeed, parseSeedString, randomSeedInfo, type SeedInfo } from '../logic/seed';
import { openSeedPrompt } from '../ui/seedPrompt';
import { continueRun, loadRun, payMul, RUN_CFG } from '../ui/runStore';
import { abandonMission, finishMission, kitOf, modifierBonus, woundsOf, type RunState } from '../logic/run';
import {
  guardCanSee,
  isBroken,
  lineOfFireClear,
  hearNoise,
  makeGuard,
  onAttacked,
  propagateAlerts,
  shareContacts,
  coordinateSquads,
  updateGuard,
  type AiWorld,
  type Guard,
  type GuardState,
  type Noise,
} from '../logic/ai';
import { visibleAreas, type HitResolution, type ZoneDef } from '../logic/body';
import { makeCharacter, type Character } from '../logic/character';
import { PlayerSlot, type CoopPlayer } from './playerSlot';
import { anyoneStanding, bleed, coopPayMul, framePoint, isStanding, leashVelocity, pickTarget, revive, takeLethalHit } from '../logic/coop';
import { newEscort, updateEscort, type Escort } from '../logic/escort';
import {
  brief,
  completeStep,
  contractFee,
  currentStep,
  extract,
  failMission,
  hint,
  payout,
  raiseAlarm,
  readyToExtract,
  startMission,
  type Mission,
} from '../logic/mission';
import { spawnBullet, stepBullet, type Bullet, type BulletEvent, type CombatConfig, type RoundInfo } from '../logic/combat';
import { hasLineOfSight, segmentCircle, segmentWallsT, toWorld } from '../logic/geometry';
import { stepVelocity, type MoveInput, type Vec2 } from '../logic/movement';
import { stickAimPoint } from '../logic/input';
import { KbMouse, PAD, PadReader, type PadButton, type PadKeyMap } from '../ui/controls';
import type { ActionId, Bindings } from '../logic/bindings';
import { kbName, loadBindings, padName } from '../ui/bindingsStore';
import { findPath } from '../logic/pathfinding';
import { parseRoom, type Door, type Rect, type Room } from '../logic/room';
import { Rng } from '../logic/rng';
import { canSee, nearbyBlockers, visionPolygon, type VisionConfig } from '../logic/vision';
import { aimSway, applyHit, canSprint, stumble, useMedkit, woundedMoveParams, woundSpreadMul } from '../logic/wounds';
import { resolveHit } from '../logic/body';
import { atDistance, setLoop, sfx, stopAllLoops, toggleMute } from '../ui/sfx';
import { shotSound } from '../data/sounds';
import { SHEETS, WEAPON_ICON, WEAPON_SHEET } from '../data/art';
import { applyGrade, artReady, gradeSheets, LightMap, preloadArt, type GradeSettings } from '../ui/look';
import { buildWorldArt, staticLights } from '../ui/worldArt';
import { RANGE_LAYOUT, RANGE_TARGETS, TARGET_FACINGS, type RangeTargetData } from '../data/range';
import { ARMOR_ZONES } from '../data/armor';
import { accuracy, newTally, rangeBuilding, tallyHit, targetTiles, type RangeTally } from '../logic/range';
import { loadRangeKit, saveRangeKit } from '../ui/profileStore';
import { openWorkbench } from '../ui/workbench';
import { preloadUi, uiBox } from '../ui/uiKit';

/** Objects at or above this depth are HUD: drawn by a second camera, without the screen filters. */
const HUD_DEPTH = 986;
import { frighten, makeCivilian, updateCivilian, type Civilian, type CivilianWorld } from '../logic/civilian';
import { noConduct, scaleShift, shakeMorale, startingMorale, type Conduct } from '../logic/morale';

export type Palette = { chest: number; stomach: number; arm: number; leg: number; head: number };

const ZONES = CONFIG.body.zones as unknown as ZoneDef[];
const AREAS = visibleAreas(ZONES, CONFIG.body.areaSampleStep); // computed once per page load
const ZONE_LABEL: Record<string, string> = { head: 'HEAD', chest: 'CHEST', stomach: 'GUT', arm: 'ARM', leg: 'LEG' };

/** The firing range is not a contract: this seed only names it (and seeds its combat randomness). */
const RANGE_SEED: SeedInfo = { base: 'RANGE', difficulty: 'ESY', mission: 'SSNT', params: [] };

export type SceneMode = 'single' | 'run' | 'range' | 'raid';

/** A thrown grenade, in the air or on the floor, until it goes off. */
interface Grenade {
  kind: 'frag' | 'flash';
  pos: Vec2; // where it lands
  fuse: number; // s left
  view: Phaser.GameObjects.Arc;
  thrower: Character;
}
const STATE_COLOR: Record<GuardState, number> = {
  idle: 0x6fdc6f,
  patrol: 0x6fdc6f,
  suspicious: 0xffd34d,
  search: 0xffa23d,
  alert: 0xff4040,
  flee: 0xff9f43,
  surrender: 0xffffff,
  tied: 0x888888,
};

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
  stats: WeaponStats;
  baseSight: number; // sight range before a blackout cuts it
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
  view: Phaser.GameObjects.Rectangle;
  fuse: number | null; // s left once planted
  fuseText: Phaser.GameObjects.Text;
}

interface DroppedWeapon {
  pos: Vec2;
  own: PlayerGun | null; // yours can be picked up again; enemy guns just lie there
  view: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;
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
}

/** Doors draw with the walls: above the fog, so a closed door reads as a door and not fogged floor. */
const DOOR_DEPTH = 7.6;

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

  /** Local co-op: who is playing, kept so a restart or a new seed keeps the same players. */
  protected coopSetup: CoopPlayer[] | null = null;
  /** Which player each guard is after (co-op). */
  protected guardTargets = new Map<Guard, string>();

  protected get coop(): boolean {
    return this.players.length > 1;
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

  /** Run `fn` once per player with `me` set to them, then point `me` back at the first player. */
  protected forEachPlayer(fn: (slot: PlayerSlot) => void): void {
    for (const slot of this.players) {
      this.me = slot;
      fn(slot);
    }
    this.me = this.players[0];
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
  protected rainGfx: Phaser.GameObjects.Graphics | null = null;
  protected fxGfx!: Phaser.GameObjects.Graphics; // pulse outlines, thermal, decoys
  protected mapOpen = false;
  protected mapGfx!: Phaser.GameObjects.Graphics;
  protected objectiveRoomRect: Rect | null = null;
  protected civWorld!: CivilianWorld;
  /** Fear (-100) to Professionalism (+100): your reputation, which shapes how people react. */
  protected reputation = 0;
  protected conduct: Conduct = noConduct();
  protected knockedDown = new Set<Character>(); // enemies you have knocked down at some point
  protected mourned = new Set<Character>(); // deaths already witnessed
  protected tiedFrom = new Map<Character, 'surrender' | 'down'>();
  protected bullets: Bullet[] = [];
  protected impactNoise = new WeakMap<Bullet, number>(); // px radius where the bullet lands
  protected drops: DroppedWeapon[] = [];
  protected noises: NoiseRing[] = [];
  protected camTarget!: Phaser.GameObjects.Zone;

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

  init(data: { seed?: SeedInfo; mode?: SceneMode; recon?: string[]; coop?: CoopPlayer[] }): void {
    // Fresh slots each mission: the scene object itself is reused on restart. Co-op is for
    // single maps and co-op runs; the keyboard player in co-op reads no pad (the pads belong to others).
    const coopMode = (data.mode ?? 'single') === 'single' || (data.mode === 'run' && !!loadRun()?.coop);
    this.coopSetup = data.coop && data.coop.length > 1 && coopMode ? data.coop : null;
    this.players = this.coopSetup ? this.coopSetup.map((c, i) => new PlayerSlot(i, c.keyboard, c.keyboard ? -1 : c.pad)) : [new PlayerSlot(0)];
    this.me = this.players[0];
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
    this.seen = new Set();
    this.revealAll = false;
    this.rainGfx = null;
    this.mapOpen = false;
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
    this.reputation = this.mode === 'run' ? (loadRun()?.morality ?? 0) : 0;
    this.conduct = noConduct();
    this.knockedDown = new Set();
    this.mourned = new Set();
    this.tiedFrom = new Map();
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
    preloadArt(this);
    preloadUi(this);
  }

  create(): void {
    gradeSheets(this);
    this.lightMap = null;
    this.beamPoly = null;
    this.darkFlashes = [];
    this.combat = {
      zones: ZONES,
      areas: AREAS,
      impactRadius: CONFIG.body.impactRadius,
      impactScatter: CONFIG.body.impactScatter,
      wounds: CONFIG.wounds,
      ballistics: CONFIG.ballistics,
    };
    const building = this.makeBuilding();
    this.objectiveRoomRect = null;
    const r = building.rooms[building.objectiveRoom];
    if (r) {
      // Floor plans recon marks the objective room.
      const b = CONFIG.building;
      const ts = CONFIG.tileSize;
      const x = (b.outdoorMargin + r.cx * b.cellW) * ts;
      const y = (b.outdoorMargin + r.cy * b.cellH) * ts;
      this.objectiveRoomRect = { x, y, w: (r.w * b.cellW + 1) * ts, h: (r.h * b.cellH + 1) * ts };
    }
    this.room = parseRoom(building.data, CONFIG.tileSize);
    this.world = this.makeAiWorld();
    this.physics.world.setBounds(0, 0, this.room.widthPx, this.room.heightPx);

    const art = artReady(this);
    this.drawFloor(art);
    if (this.mode === 'range') this.drawRangeMarks();
    this.stainGfx = this.add.graphics().setDepth(1);

    this.wallMaskGfx = this.make.graphics({}, false);
    const wallMask = this.wallMaskGfx.createGeometryMask();
    // With the art sheets, floors, walls, furniture and cover are tiles; the rectangles below are
    // only the physics bodies. Without them (files missing) the rectangles are the art.
    if (art) this.buildArt(building, wallMask);
    const walls = this.physics.add.staticGroup();
    for (const w of this.staticWalls()) {
      walls.add(this.add.rectangle(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h, CONFIG.colors.wall).setDepth(4).setMask(wallMask).setVisible(!art));
    }
    // Outdoor cover is already in the wall bodies; paint it so it reads as cars and bins, not building.
    for (const c of art ? [] : this.room.cover) {
      this.add
        .rectangle(c.x + c.w / 2, c.y + c.h / 2, c.w - 2, c.h - 2, CONFIG.colors.cover)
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
    }

    this.bulletGfx = this.add.graphics().setDepth(6);
    this.lightGfx = this.add.graphics().setDepth(3);
    this.indicatorGfx = this.add.graphics().setDepth(8);
    this.holdGfx = this.add.graphics().setDepth(9);
    this.forEachPlayer((p) => (p.crosshair = this.add.graphics().setDepth(950)));
    // Fog over everything you cannot see: walls and floor stay readable, people are hidden.
    this.fogRect = this.add.rectangle(0, 0, this.room.widthPx, this.room.heightPx, 0x000000, CONFIG.vision.fog).setOrigin(0).setDepth(7.5);
    this.fogMaskGfx = this.make.graphics({}, false);
    const fogMask = this.fogMaskGfx.createGeometryMask();
    fogMask.setInvertAlpha(true);
    this.fogRect.setMask(fogMask);
    this.input.setDefaultCursor('none');

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.room.widthPx, this.room.heightPx);
    this.camTarget = this.add.zone(this.player.pos.x, this.player.pos.y, 1, 1);
    cam.startFollow(this.camTarget, true, CONFIG.camera.lerp, CONFIG.camera.lerp);
    cam.setDeadzone(CONFIG.camera.deadzone.width, CONFIG.camera.deadzone.height);

    this.setupInput();
    this.createHud();
    this.setupModifiers(building.rooms.length);
    this.setupLook(building);
    this.setDebug(this.debugVisible);
    this.showBriefing();
  }

  /** The map to play on. The raid scene builds a wasteland instead. */
  protected makeBuilding(): Building {
    return this.mode === 'range' ? rangeBuilding() : buildingFor(this.seed, this.players.length);
  }

  /** World art for the whole map. The raid scene builds it chunk by chunk instead. */
  protected buildArt(building: Building, wallMask: Phaser.Display.Masks.GeometryMask): void {
    buildWorldArt(this, building, this.seed.base, wallMask, this.room.walls, 7.6);
  }

  /** Walls that get physics bodies up front (the raid scene streams its own). */
  protected staticWalls(): Rect[] {
    return this.room.walls;
  }

  /** The painted light map covers the whole map, so huge maps (raids) go without. */
  protected wantsLightMap(): boolean {
    return this.mode !== 'range';
  }

  protected gradeSettings(): GradeSettings {
    return CONFIG.look.grade;
  }

  /** Extra multipliers the raid scene applies (load, heat); 1 here. */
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
    if (params.includes('BLKT')) {
      // Guards see less far in the dark; each gets its own copy of their type to change.
      // Guards carry flashlights: far sight along the beam, very little outside it.
      const fl = CONFIG.modifiers.blackout.guardFlashlight;
      for (const e of this.enemies) {
        e.guard.type = { ...e.guard.type, sightRange: e.guard.type.sightRange * CONFIG.modifiers.blackout.sightMul };
        e.guard.flashlight = { fov: (fl.fov * Math.PI) / 180, range: fl.range * CONFIG.tileSize };
      }
      this.darkRT = this.add.renderTexture(0, 0, CONFIG.view.width, CONFIG.view.height).setOrigin(0).setScrollFactor(0).setDepth(980);
      this.lightBrush = this.make.graphics({}, false);
    }
    if (params.includes('RAIN')) this.rainGfx = this.add.graphics().setScrollFactor(0).setDepth(979);
    setLoop('ambience', params.includes('RAIN') ? 'rain' : null);
    this.events.once('shutdown', stopAllLoops);
  }

  protected showBriefing(): void {
    const title =
      this.mode === 'range'
        ? 'FIRING RANGE\nTab: build your weapons (every part free) and save presets'
        : `${missionType(this.seed.mission).name.toUpperCase()}\n${brief(this.mission)}`;
    const text = this.add
      .text(CONFIG.view.width / 2, 70, title, {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffffff',
        align: 'center',
      })
      .setPadding(18, 12, 18, 12)
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    const glass = this.glassBehind(text);
    this.tweens.add({
      targets: [text, glass],
      alpha: 0,
      delay: CONFIG.mission.briefingMs,
      duration: 600,
      onComplete: () => (text.destroy(), glass.destroy()),
    });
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
    this.scene.restart({ seed, coop: this.coopSetup ?? undefined });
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
      const hasArt = this.textures.exists(SHEETS.d.key) && this.textures.get(SHEETS.d.key).has('door-edge');
      const img = hasArt ? this.add.image(0, 0, SHEETS.d.key, 'door-edge').setDepth(DOOR_DEPTH).setTint(0xb4aeaa) : null;
      const view: DoorView = { door, open: false, block, gfx, img };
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
    switch (type.kind) {
      case 'wipeout':
        break;
      case 'plant': {
        // The spot is marked faintly so you know where to put it.
        const mark = this.add.circle(at.x, at.y, 10, 0xffffff, 0).setStrokeStyle(1, 0x7fd3ff, 0.7).setDepth(3);
        this.tweens.add({ targets: mark, scale: 1.5, alpha: 0.2, yoyo: true, repeat: -1, duration: 900 });
        break;
      }
      case 'intel': {
        const item = type.item!;
        const glint = this.add.circle(0, 0, 12, 0xffffff, 0).setStrokeStyle(1, 0xffffff, 0.6);
        const thing = this.add.rectangle(0, 0, 12, 9, item.color).setStrokeStyle(1, 0x000000, 0.8);
        this.intelView = this.add.container(at.x, at.y, [glint, thing]).setDepth(3);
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
        const view = this.add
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

  protected updateBlockers(): void {
    this.blockers = [...this.room.walls, ...this.doors.filter((d) => !d.open).map((d) => d.door.rect)];
  }

  /** Sound volume for something at a point, by distance from you. */
  protected heard(at: Vec2): number {
    const near = this.nearestPlayer(at) ?? this.player;
    return atDistance(Math.hypot(at.x - near.pos.x, at.y - near.pos.y));
  }

  protected setDoor(d: DoorView, open: boolean): void {
    if (d.open !== open) sfx.door(open, this.heard(d.door.centre));
    if (d.open === open) return;
    d.open = open;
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
    if (!best) return;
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
      findPath: (from, to) => findPath(this.room, this.room.walls, ts, from, to, clearance),
      exitPoint: (from) => this.nearestExit(from),
      findCover: (from, threat, radius) =>
        findCover(from, threat, radius, {
          tileSize: ts,
          isFloor: (c, r) => c >= 0 && r >= 0 && c < this.room.cols && r < this.room.rows && !this.room.isWall(c, r),
          los: (a, b) => hasLineOfSight(a, b, this.blockers),
          reachable: (a, b) => !!findPath(this.room, this.room.walls, ts, a, b, clearance),
        }),
      randomFloorNear: (c, r) => {
        for (let i = 0; i < 20; i++) {
          const p = { x: c.x + this.rng.range(-r, r), y: c.y + this.rng.range(-r, r) };
          const col = Math.floor(p.x / ts);
          const row = Math.floor(p.y / ts);
          if (this.room.isWall(col, row)) continue;
          const centre = { x: (col + 0.5) * ts, y: (row + 0.5) * ts };
          if (findPath(this.room, this.room.walls, ts, c, centre, clearance)) return centre;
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

  /** Your two guns from the kit (or the starter guns on a single map), loaded and ready. */
  protected loadGuns(): void {
    const kit = this.kit ?? newKit(CONFIG.shop);
    const carried = loadoutRounds(kit);
    for (const kind of WEAPON_SLOTS) {
      const build = this.kit ? kit.builds[kind] : starterBuild(kind);
      const stats = this.kit ? kitStats(kit, kind) : computeStats(build);
      if (this.upgrades.includes('quick')) {
        const q = CONFIG.upgrades.quickMul;
        stats.reload *= q;
        stats.ready *= q;
        if (stats.swapReload !== null) stats.swapReload *= q;
        if (stats.perRoundReload !== null) stats.perRoundReload *= q;
      }
      if (this.upgrades.includes('steady')) stats.woundSway *= CONFIG.upgrades.steadyMul;
      const rounds = this.mode === 'range' ? CONFIG.range.rounds : this.kit ? carried[kind] : CONFIG.firearms.singleMapRounds;
      this.guns[kind] = { kind, build, stats, gun: newGun(stats, rounds), startRounds: rounds, supShots: 0 };
    }
  }

  /** Guards: each one's tier (from the building) sets how they fight, what they carry and their colours. */
  protected createEnemies(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    const base = ENEMY_TYPES[CONFIG.enemy.type];
    const kit = ENEMY_KITS[this.seed.difficulty];
    this.room.guards.forEach((spawn, i) => {
      if (!isTier(spawn.tier)) {
        this.spawnEnemy(spawn, base, `Guard ${i + 1}`, CONFIG.colors.enemy, false, walls, doorBlocks);
        return;
      }
      const tier = ENEMY_TIERS[spawn.tier];
      const armor = armorSet(tierArmor(kit, tier).map((id) => ({ id })));
      const weapon = this.enemyWeapon(tierWeapons(kit, tier, isSidearmPreset));
      const palette = CONFIG.colors.enemyTiers[tier.id] ?? CONFIG.colors.enemy;
      const e = this.spawnEnemy(spawn, tierType(base, tier), `${tier.name} ${i + 1}`, palette, false, walls, doorBlocks, { armor, weapon });
      e.guard.char.stomachHits = tier.stomachHits;
      e.guard.morale = tierMorale(tier, this.rng);
    });
  }

  /** A weapon from the difficulty's enemy kit (or a tier's own list), built from the same parts as yours. */
  protected enemyWeapon(weapons: [string, number][] = ENEMY_KITS[this.seed.difficulty].weapons): { name: string; stats: WeaponStats } {
    const preset = ENEMY_WEAPONS[this.rng.weighted(weapons, ([, w]) => w)[0]];
    return { name: preset.name, stats: computeStats(recipeBuild(preset)) };
  }

  protected spawnEnemy(
    spawn: { pos: Vec2; facing: number; route: Vec2[] },
    type: EnemyTypeData,
    name: string,
    palette: Palette,
    isTarget: boolean,
    walls: Phaser.Physics.Arcade.StaticGroup,
    doorBlocks: Phaser.Physics.Arcade.StaticGroup,
    loadout?: { armor: ArmorSet; weapon: { name: string; stats: WeaponStats } },
  ): EnemyView {
    const e = CONFIG.enemy;
    const id = `enemy${this.enemies.length}`;
    const armor = loadout?.armor ?? armorSet(ENEMY_KITS[this.seed.difficulty].armor.map((id) => ({ id })));
    const char = makeCharacter(id, 'enemy', spawn.pos, spawn.facing, e.hitRadius, this.rng.range(0, Math.PI * 2), armor);
    const weapon = loadout?.weapon ?? this.enemyWeapon();
    const rpm = weapon.stats.mode === 'auto' ? weapon.stats.autoRate : weapon.stats.rate;
    const guard = makeGuard(char, name, type, 60 / rpm, spawn.route);
    guard.morale = startingMorale(CONFIG.morale, this.rng);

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
    const ev: EnemyView = { guard, view, gfx, body, proxy, marker, palette, isTarget, weaponName: weapon.name, stats: weapon.stats, baseSight: type.sightRange };
    this.enemies.push(ev);
    return ev;
  }

  // ---------------------------------------------------------------- the firing range

  /** Unarmed dummies at set distances, wearing the range's chosen armor tier. */
  protected createTargets(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    const ts = CONFIG.tileSize;
    const unarmed = { name: 'none', stats: computeStats(starterBuild('secondary')) };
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
    openWorkbench(
      { kit, wallet: { cash: 0, day: Infinity }, run: null },
      () => saveRangeKit(kit),
      () => {
        this.benchOpen = false;
        kb.enabled = true;
        kb.resetKeys();
        this.input.setDefaultCursor('none');
        saveRangeKit(kit);
        this.loadGuns();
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
    } else if (this.mode === 'single') {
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
    if (!this.interaction()) this.toggleNearestDoor();
  }

  protected toggleMap(): void {
    if (this.recon.includes('plans')) this.mapOpen = !this.mapOpen;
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
    return (this.me.keyboard && this.kbm.held(this.binds.kb[a])) || (p !== null && this.pad.held(p as PadButton));
  }
  /** Was it pressed this frame? */
  protected actPressed(a: ActionId): boolean {
    const p = this.binds.pad[a];
    return (this.me.keyboard && this.kbm.pressed(this.binds.kb[a])) || (p !== null && this.pad.pressed(p as PadButton));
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
  }

  /** One player's presses this frame (`me` is that player). */
  protected handlePlayerActions(slot: PlayerSlot, kbOn: boolean): void {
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
        else if (pad.pressed(PAD.MENU) || pad.pressed(PAD.B) || did('back')) this.scene.start('Menu');
      } else if (this.mode === 'run') {
        if (pad.pressed(PAD.A) || pad.pressed(PAD.MENU)) this.reportToRun();
      }
      return;
    }
    if (did('back')) {
      if (this.mode === 'run' || this.mode === 'raid') this.walkAway();
      else this.scene.start('Menu');
      return;
    }
    if (!isStanding(slot.down)) return; // downed: on the floor until someone helps
    if (did('interact')) this.interactPressed();
    if (did('reload')) this.reload();
    if (did('swap')) this.draw(this.hand === 'primary' ? 'secondary' : 'primary');
    if (did('primary')) this.draw('primary');
    if (did('secondary')) this.draw('secondary');
    // The bayonet and the kick may share a button: a stab if there is someone to stab, else a kick.
    const stabbed = did('bayonet') && this.bayonetStab();
    if (did('kick') && !stabbed) this.useUpgrade('kick');
    if (did('gadget')) this.useGadget();
    if (did('fireMode')) this.toggleFireMode();
    if (did('sneak')) this.sneaking = !this.sneaking;
    if (did('decoy')) this.useUpgrade('decoy');
    if (did('pulse')) this.useUpgrade('pulse');
    if (did('slowmo')) this.useUpgrade('slowmo');
    if (did('dressing')) this.useUpgrade('dressing');
    if (did('map')) this.toggleMap();
    if (did('mute')) this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, toggleMute() ? 'Sound off' : 'Sound on', '#bbbbbb');
    if (did('fire')) this.shotBuffer = 0.12;
  }

  /** The aim point for this frame: the mouse, or a point out along the right stick. */
  protected currentAim(): Vec2 {
    // A pad-only player always aims with the stick.
    if (this.me.keyboard && !this.padAim) return this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const c = CONFIG.input;
    const dist = c.padAimDistance + (c.padAimDistanceAiming - c.padAimDistance) * this.aimT;
    return stickAimPoint(this.player.pos, this.padAimAngle, dist);
  }

  // ---------------------------------------------------------------- your guns

  protected get held(): PlayerGun | null {
    const g = this.guns[this.hand];
    return g && this.player.armed ? g : null;
  }

  /** Switch weapons: the new one has to be raised before it fires. */
  protected draw(kind: WeaponSlot): void {
    if (!this.player.alive || this.hand === kind) return;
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

  protected reload(): void {
    const g = this.held;
    if (!g || !this.player.alive) return;
    if (startReload(g.gun, g.stats)) {
      sfx.reload();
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
      const res = resolveHit(ZONES, AREAS, { x: 0, y: 0 }, CONFIG.body.impactRadius, this.rng);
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
    for (const g of Object.values(this.guns)) {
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
      abandonMission(run, RUN_CFG, payMul);
    }
    if (run) continueRun(this, run);
    else this.scene.start('Menu');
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
        ...(p2 ? { partner: { died: died(p2), wounds: carry(p2.char) } } : {}) },
      RUN_CFG,
      payMul,
      CONFIG.morality,
    );
    continueRun(this, run);
  }

  protected createHud(): void {
    const style = { fontFamily: 'monospace', fontSize: '13px', color: '#d8dde6', backgroundColor: '#000000aa' };
    if (this.coop) {
      // One panel per player in the bottom corners (P1 left, P2 right), smaller to fit both.
      const small = { ...style, fontSize: '11px' };
      this.forEachPlayer((p) => {
        const right = p.index % 2 === 1;
        p.hud = this.add
          .text(right ? CONFIG.view.width - 8 : 8, CONFIG.view.height - 8, '', { ...small, align: right ? 'right' : 'left' })
          .setPadding(6, 4, 6, 4)
          .setOrigin(right ? 1 : 0, 1)
          .setScrollFactor(0)
          .setDepth(1000);
        p.bodyGfx = this.add.graphics().setScrollFactor(0).setDepth(1000);
      });
      // Under the key help, which spans the top of the screen.
      this.teamHud = this.add.text(8, 58, '', small).setPadding(6, 4, 6, 4).setScrollFactor(0).setDepth(1000);
    } else {
      this.teamHud = null;
      this.hud = this.add.text(8, CONFIG.view.height - 8, '', style).setPadding(6, 4, 6, 4).setOrigin(0, 1).setScrollFactor(0).setDepth(1000);
      this.bodyGfx = this.add.graphics().setScrollFactor(0).setDepth(1000);
    }
    this.mapGfx = this.add.graphics().setScrollFactor(0).setDepth(990);
    this.blindRect = this.add.rectangle(0, 0, CONFIG.view.width, CONFIG.view.height, 0xffffff, 1).setOrigin(0).setScrollFactor(0).setDepth(989).setAlpha(0);
    // Help from your bindings, so it stays true after you rebind.
    const k = (a: ActionId) => kbName(this.binds.kb[a]);
    const pd = (a: ActionId) => padName(this.binds.pad[a]);
    const moveKeys = [k('moveUp'), k('moveLeft'), k('moveDown'), k('moveRight')];
    const move = moveKeys.every((n) => n.length === 1) ? moveKeys.join('') : moveKeys.join('/');
    const esc = k('back');
    const keysHelp =
      this.mode === 'run'
        ? `${esc} x2 walk away`
        : this.mode === 'raid'
          ? `H drink  U bandage  F fast pickup | arrows + Space loot | ${k('map')} map | ${esc} x2 abandon`
          : this.mode === 'range'
            ? `Tab workbench | T target armor  Y turn targets | Bksp reset | ${esc} menu`
            : `Bksp restart | ${esc} menu`;
    this.add
      .text(
        CONFIG.view.width - 8,
        8,
        `${move} move  ${k('sprint')} sprint  ${k('sneak')} sneak | ${k('fire')} shoot  ${k('aim')} aim  ${k('reload')} reload  ${k('fireMode')} mode  ${k('bayonet')} bayonet  ${k('gadget')} gadget | ${k('primary')}/${k('secondary')}/${k('swap')} weapon | ${k('interact')} door / hold ${k('interact')} use\n${keysHelp} | F1 debug\n` +
          `Pad: LS move  RS aim  ${pd('fire')} shoot  ${pd('aim')} aim  ${pd('sprint')} sprint  ${pd('sneak')} sneak | ${pd('interact')} use  ${pd('reload')} reload  ${pd('swap')} swap  ${pd('bayonet')} stab  ${pd('kick')} kick  ${pd('gadget')} gadget  ${pd('fireMode')} mode | ${pd('map')} map  ${pd('back')} back`,
        { align: 'right', fontFamily: 'monospace', fontSize: '11px', color: '#888888' },
      )
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    const s = this.seed;
    this.seedLine = `SEED ${formatSeed(s)}  ${DIFFICULTIES[s.difficulty]} · ${missionType(s.mission).name}`;
    if (!this.coop) this.add
      .text(
        CONFIG.view.width - 8,
        CONFIG.view.height - 8,
        this.mode === 'range' ? 'FIRING RANGE\nunlimited ammo' : this.mode === 'raid' ? 'DESERT RAID\nRedwell wasteland' :
        `SEED ${formatSeed(s)}\n${DIFFICULTIES[s.difficulty]} · ${missionType(s.mission).name}` +
          (s.params.length ? `\n${s.params.map((p) => MISSION_PARAMS[p]).join(' · ')}` : '') +
          (this.mode === 'run' ? `  |  Day ${loadRun()?.day ?? '?'}` : '  |  Enter: type seed  N: new'),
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
    if (!this.benchOpen) this.handleActions();
    if (this.resultShown || this.benchOpen) return; // world frozen on the result screen and at the range bench
    const dt = Math.min(deltaMs, 100) / 1000;
    this.elapsed += dt;

    this.forEachPlayer((p) => {
      p.char.pos = { x: p.body.center.x, y: p.body.center.y };
      p.aimPoint = this.currentAim();
    });
    const aim = this.aimPoint; // the first player's: the camera still follows them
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
    for (const c of this.civilians) this.updateCivilianView(c, wdt);
    const guards = this.enemies.map((e) => e.guard);
    propagateAlerts(guards, CONFIG.ai.allyAlertRadius, this.rng);
    shareContacts(guards, CONFIG.ai.shareRadius);
    coordinateSquads(guards, this.world, CONFIG.ai, wdt);
    if (this.enemies.some((e) => e.guard.char.alive && e.guard.state === 'alert')) {
      raiseAlarm(this.mission);
      if (!this.alarmSounded) {
        this.alarmSounded = true;
        sfx.alarm();
      }
    }
    this.updateObjective(wdt);
    this.updateGadget(dt, wdt);
    this.checkWipeout();
    this.updateBullets(wdt);
    this.forEachPlayer((p) => isStanding(p.down) && this.updatePickups());
    this.noises = this.noises.filter((n) => (n.age += deltaMs) < CONFIG.noise.debugDisplayMs);

    this.forEachPlayer((p) => {
      p.view.setPosition(p.char.pos.x, p.char.pos.y);
      p.view.setRotation(p.char.facing + this.swayNow());
    });
    // Aiming pushes the camera further along your aim; scopes push it further still.
    if (this.coop) {
      // One screen for both: the middle of everyone still in the mission, no look-ahead
      // (it would push the other player off screen).
      const here = this.inMission().map((p) => p.char.pos);
      const at = framePoint(here.length ? here : this.players.map((p) => p.char.pos));
      this.camTarget.setPosition(at.x, at.y);
    } else {
      const held = this.held;
      const look = this.aimT > 0 && held ? CONFIG.camera.aimLookAhead + (CONFIG.firearms.aimLook * (1 + held.stats.zoom) - CONFIG.camera.aimLookAhead) * this.aimT : CONFIG.camera.aimLookAhead;
      this.camTarget.setPosition(
        this.player.pos.x + (aim.x - this.player.pos.x) * look,
        this.player.pos.y + (aim.y - this.player.pos.y) * look,
      );
    }

    this.updateVision();
    this.drawBleeding(dt);
    this.drawLaserAndLight();
    const lit = this.inMission();
    this.lightMap?.update(
      this.cameras.main,
      dt * 1000,
      lit.map((p) => p.char.pos),
      lit.flatMap((p) => (p.beamPoly ? [p.beamPoly] : [])),
      lit.flatMap((p) => (p.visionPoly ? [p.visionPoly] : [])),
    );
    this.drawBullets();
    this.drawIndicators();
    this.forEachPlayer(() => this.drawBodyDiagram());
    this.drawMap();
    this.drawModifiers(dt);
    this.forEachPlayer((p) => this.drawCrosshair(p.aimPoint));
    this.forEachPlayer(() => this.updateHud());
    this.checkEnd();
    if (this.debugVisible) this.drawDebug();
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
   * Hide everyone nobody can see and cut every player's view out of the fog (co-op: what either of
   * you sees). F1, the result screen and a mission with nobody left in it show all.
   */
  protected updateVision(): void {
    const viewers = this.inMission();
    const all = this.debugVisible || this.revealAll || !viewers.length;
    const ts = CONFIG.tileSize;
    for (const p of this.players) p.visionPoly = null;
    const eyes = all
      ? []
      : viewers.map((p) =>
          this.as(p, () => {
            const cfg = this.visionCfg();
            const o = p.char.pos;
            return { p, o, f: p.char.facing, cfg, near: nearbyBlockers(o, cfg.range + ts, this.blockers) };
          }),
        );
    const seeAt = (pos: Vec2, r: number) => all || eyes.some((e) => canSee(e.o, e.f, pos, r, e.cfg, e.near));
    const see = (c: Character) => seeAt(c.pos, c.hitRadius);
    this.seen.clear();
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (c.deathCause === 'escaped') continue;
      const v = see(c);
      if (v) this.seen.add(c);
      e.view.setVisible(v);
      e.marker.setVisible(v && c.alive);
    }
    for (const cv of this.civilians) {
      const c = cv.civ.char;
      if (cv.civ.state === 'escaped') continue;
      const v = see(c);
      if (v) this.seen.add(c);
      cv.view.setVisible(v);
      cv.marker.setVisible(v && c.alive);
    }
    if (this.hostage) {
      const v = see(this.hostage.char);
      if (v) this.seen.add(this.hostage.char);
      this.hostage.view.setVisible(v);
    }
    for (const d of this.drops) d.view.setVisible(seeAt(d.pos, 4));
    this.fogRect.setVisible(!all);
    const g = this.fogMaskGfx;
    const wg = this.wallMaskGfx;
    g.clear();
    wg.clear();
    wg.fillStyle(0xffffff, 1);
    if (all) {
      wg.fillRect(0, 0, this.room.widthPx, this.room.heightPx);
      return;
    }
    g.fillStyle(0xffffff, 1);
    const closedDoors = new Set<number>();
    for (const dv of this.doors) {
      if (!dv.open) closedDoors.add(Math.floor(dv.door.rect.y / ts) * this.room.cols + Math.floor(dv.door.rect.x / ts));
    }
    const shown = new Set<number>();
    for (const e of eyes) {
      const poly = visionPolygon(e.o, e.f, e.cfg, e.near);
      e.p.visionPoly = poly;
      g.fillPoints(poly, true);
      // Walls and closed doors: every such tile a sight line ends on is shown whole (plus what lies
      // inside the view, such as open doors), so they never show up half drawn.
      wg.fillPoints(poly, true);
      const o = e.o;
      for (const p of poly) {
        const d = Math.hypot(p.x - o.x, p.y - o.y) || 1;
        const c = Math.floor((p.x + ((p.x - o.x) / d) * 2) / ts);
        const r = Math.floor((p.y + ((p.y - o.y) / d) * 2) / ts);
        const k = r * this.room.cols + c;
        if (shown.has(k) || !(this.room.isWall(c, r) || closedDoors.has(k))) continue;
        shown.add(k);
        wg.fillRect(c * ts, r * ts, ts, ts);
      }
    }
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
      stick: this.pad.left(),
    };
    const moving = input.up || input.down || input.left || input.right || input.stick!.x !== 0 || input.stick!.y !== 0;
    const g = this.held;
    const aimHeld = this.actHeld('aim');
    const wasSprinting = this.sprinting;
    // A torso wound (bleeding) or a gut shot stops you sprinting until it is treated.
    this.sprinting = moving && this.actHeld('sprint') && !aimHeld && canSprint(this.player.wounds);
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
    const base = { ...pc, maxSpeed: pc.maxSpeed * mode * weight * aimMul * this.armorPen.speedMul * this.extraSpeedMul() };
    const params = woundedMoveParams(base, this.player.wounds, CONFIG.wounds);
    // Read back the body velocity so wall collisions (which zero it) are respected.
    const v = stepVelocity(this.playerBody.velocity, input, params, dt);
    const kick = stumble(v, this.player.wounds, CONFIG.wounds, this.rng, dt);
    let vel = { x: v.x + (kick?.x ?? 0), y: v.y + (kick?.y ?? 0) };
    if (this.coop) {
      // One screen: you cannot wander off further than the camera can show you both.
      const others = this.inMission().filter((p) => p !== this.me).map((p) => p.char.pos);
      vel = leashVelocity(this.player.pos, vel, others, CONFIG.coop.leash, dt);
    }
    this.playerBody.setVelocity(vel.x, vel.y);
    const speed = Math.hypot(v.x, v.y);
    this.stillFor = speed < 10 ? this.stillFor + dt : 0;

    // ---- footsteps make noise, louder when sprinting and in heavy armor
    if (speed > 20) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = pc.footsteps.interval;
        sfx.step(this.sneaking ? 0.3 : this.sprinting ? 1.2 : 0.7);
        let tiles = (this.sprinting ? pc.footsteps.sprint : this.sneaking ? pc.footsteps.sneak : pc.footsteps.walk) * this.armorPen.noiseMul;
        if (this.upgrades.includes('silent')) tiles *= CONFIG.upgrades.silentMul;
        if (this.seed.params.includes('RAIN')) tiles *= CONFIG.modifiers.rain.footstepMul;
        this.emitNoise({ pos: { ...this.player.pos }, radius: tiles * CONFIG.tileSize, source: 'player' });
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
    if (!g) return;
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
      sfx.empty();
      if (startReload(g.gun, g.stats)) sfx.reload();
      else this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 22 }, 'EMPTY', '#ff6b6b');
    }
  }

  protected updateEnemy(e: EnemyView, dt: number): void {
    if (this.mode === 'range') return this.updateTarget(e, dt);
    const g = e.guard;
    if (!g.char.alive) {
      e.body.setVelocity(0, 0);
      return;
    }
    const speedMul = CONFIG.wounds.leg.speedMulPerPoint ** g.char.wounds.leg * CONFIG.wounds.stomach.speedMulPerHit ** g.char.wounds.stomach;
    if (this.darkRT) {
      // In a blackout, a lit flashlight gives you away from further off.
      const lit = this.players.some((p) => p.char.alive && p.char.armed && p.guns[p.hand]?.stats.flashlight);
      const base = e.baseSight;
      g.type.sightRange = Math.max(base * CONFIG.modifiers.blackout.sightMul, lit ? CONFIG.modifiers.blackout.flashlightSpot * CONFIG.tileSize : 0);
    }
    const out = updateGuard(g, this.guardTarget(g), this.world, CONFIG.ai, dt, speedMul);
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
    const sway = aimSway(this.elapsed, e.stats.sway, g.char.wounds, CONFIG.wounds, g.char.swayPhase);
    if (out.fire) {
      const spread = e.stats.spread * woundSpreadMul(g.char.wounds, CONFIG.wounds) + (g.type.extraSpread * 180) / Math.PI;
      this.fireShot(g.char, e.stats, spread, sway);
    }
    e.view.setPosition(g.char.pos.x, g.char.pos.y);
    e.view.setRotation(g.char.facing + sway);
  }

  /**
   * Who a guard is after. Solo: you. Co-op: a player it can see (the nearest), else the one it
   * was after, else the nearest. Downed players are left alone; with nobody standing, nobody.
   */
  protected guardTarget(g: Guard): { pos: Vec2; alive: boolean } {
    if (!this.coop) return this.player;
    const standing = this.standing().map((p) => p.char);
    const t = pickTarget(g.char.pos, standing, (c) => guardCanSee(g, c.pos, this.world, CONFIG.ai), this.guardTargets.get(g) ?? null);
    if (!t) return { pos: { ...this.player.pos }, alive: false };
    this.guardTargets.set(g, t.id);
    return t;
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
      ...this.enemies.map((e) => e.guard.char),
      ...this.civilians.map((c) => c.civ.char),
      ...(this.hostage ? [this.hostage.char] : []),
    ];
  }

  // ---------------------------------------------------------------- objectives

  /** What holding E would do right now, if anything. */
  protected interaction(): { kind: 'plant' | 'untie' | 'tie' | 'bug' | 'abort' | 'raid' | 'revive'; at: Vec2; seconds: number; who?: EnemyView; mate?: PlayerSlot } | null {
    if (!this.player.alive || this.mission.status !== 'active' || !isStanding(this.me.down)) return null;
    const near = (p: Vec2) => Math.hypot(p.x - this.player.pos.x, p.y - this.player.pos.y) <= CONFIG.mission.interactRadius;
    // Co-op: a downed teammate within reach comes first.
    const mate = this.players.find(
      (p) => p !== this.me && p.down.downed && Math.hypot(p.char.pos.x - this.player.pos.x, p.char.pos.y - this.player.pos.y) <= CONFIG.coop.reviveRadius * CONFIG.tileSize,
    );
    if (mate) return { kind: 'revive', at: mate.char.pos, seconds: CONFIG.coop.reviveSeconds, mate };
    const step = currentStep(this.mission).id;
    // Standing on the extraction pad before the job is done: hold E to abort for part of the fee.
    const exit = this.room.exit;
    if (exit && !readyToExtract(this.mission)) {
      const pad = { x: exit.x + exit.w / 2, y: exit.y + exit.h / 2 };
      if (Math.abs(this.player.pos.x - pad.x) <= exit.w / 2 + 4 && Math.abs(this.player.pos.y - pad.y) <= exit.h / 2 + 4) {
        return { kind: 'abort', at: pad, seconds: CONFIG.safety.abortSeconds };
      }
    }
    if (step === 'bug' && this.room.objective && near(this.room.objective)) {
      return { kind: 'bug', at: this.room.objective, seconds: CONFIG.mission.bugSeconds };
    }
    if (step === 'plant' && this.equipment && near(this.equipment.pos)) {
      return { kind: 'plant', at: this.equipment.pos, seconds: CONFIG.mission.plantSeconds };
    }
    if (step === 'free' && this.hostage && this.hostage.char.alive && near(this.hostage.char.pos)) {
      return { kind: 'untie', at: this.hostage.char.pos, seconds: CONFIG.mission.untieSeconds };
    }
    // Tie up an enemy who has surrendered or is knocked down.
    const who = this.enemies.find(
      (e) => e.guard.char.alive && e.guard.state !== 'tied' && (e.guard.state === 'surrender' || e.guard.char.downFor > 0) && near(e.guard.char.pos),
    );
    if (who) return { kind: 'tie', at: who.guard.char.pos, seconds: CONFIG.morale.tieSeconds, who };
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

  /** The planted charge's fuse and the freed hostage following you. */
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
      const speedMul = CONFIG.wounds.leg.speedMulPerPoint ** h.char.wounds.leg;
      const lead = this.nearestPlayer(h.char.pos, this.standing()) ?? this.player;
      const v = updateEscort(h.escort, h.char.pos, lead.pos, this.world.findPath, {
        ...CONFIG.mission.hostage,
        waypointReach: CONFIG.ai.waypointReach,
      }, speedMul);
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
    eq.view.setStrokeStyle(3, 0xff3333);
    this.add.circle(eq.pos.x + 7, eq.pos.y - 7, 4, 0xff3333).setDepth(4);
    this.floatText(eq.pos, 'CHARGE SET', '#ff5555');
  }

  /** The blast: loud, and it kills anyone in the open nearby, you included. */
  protected detonate(eq: EquipmentView): void {
    const r = CONFIG.mission.blastRadius;
    const flash = this.add.circle(eq.pos.x, eq.pos.y, r, 0xffc04d, 0.8).setDepth(7);
    this.tweens.add({ targets: flash, alpha: 0, scale: 1.4, duration: 450, onComplete: () => flash.destroy() });
    this.cameras.main.shake(350, 0.02);
    this.blastLight(eq.pos);
    sfx.explosion(this.heard(eq.pos));
    this.stainGfx.fillStyle(0x111111, 0.7);
    this.stainGfx.fillCircle(eq.pos.x, eq.pos.y, r * 0.6);
    eq.view.setFillStyle(0x222222).setStrokeStyle(2, 0x000000);
    eq.fuseText.setText('');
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
  }

  protected plantBug(): void {
    const at = this.room.objective!;
    completeStep(this.mission, 'bug');
    this.add.circle(at.x, at.y, 3, 0x7fd3ff).setDepth(3);
    this.floatText(at, 'BUG PLANTED', '#7fd3ff');
  }

  /** Wipe out: done when nobody in the building is still able and willing to fight. */
  protected checkWipeout(): void {
    if (currentStep(this.mission).id !== 'clear') return;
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
  }

  /** Grenade fuses, your flashbang glare, and holding G with a medkit. */
  protected updateGadget(dt: number, wdt: number): void {
    for (const g of this.grenades) {
      g.fuse -= wdt;
      if (g.fuse <= 0) this.burst(g);
    }
    this.grenades = this.grenades.filter((g) => g.fuse > 0);
    this.forEachPlayer(() => this.updatePlayerGadget(dt));
    // One screen: it whites out for whoever is most dazzled.
    const blind = Math.max(...this.players.map((p) => p.blindFor));
    this.blindRect.setAlpha(Math.min(1, blind / CONFIG.gadgets.flash.blindSeconds) * 0.97);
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
    const view = this.add
      .circle(o.x, o.y, 4, kind === 'frag' ? 0x556b2f : 0xe0e0e0)
      .setStrokeStyle(1, 0x000000)
      .setDepth(6);
    this.tweens.add({ targets: view, x: at.x, y: at.y, duration: (reach / (c.throwSpeed * ts)) * 1000, ease: 'Quad.easeOut' });
    this.grenades.push({ kind, pos: at, fuse: c[kind].fuse, view, thrower: this.player });
    this.gadgetLeft--;
    this.gadgetUsed++;
  }

  /** A grenade goes off. Walls (and closed doors) shield whoever is behind them. */
  protected burst(g: Grenade): void {
    g.view.destroy();
    const ts = CONFIG.tileSize;
    const p = g.pos;
    const inSight = (c: Character, r: number) => Math.hypot(c.pos.x - p.x, c.pos.y - p.y) <= r && hasLineOfSight(p, c.pos, this.blockers);
    if (g.kind === 'frag') {
      const f = CONFIG.gadgets.frag;
      const flash = this.add.circle(p.x, p.y, f.lethalRadius * ts, 0xffc04d, 0.8).setDepth(7);
      this.tweens.add({ targets: flash, alpha: 0, scale: 1.6, duration: 400, onComplete: () => flash.destroy() });
      this.cameras.main.shake(260, 0.014);
      this.blastLight(p);
      sfx.explosion(this.heard(p));
      this.stainGfx.fillStyle(0x111111, 0.6);
      this.stainGfx.fillCircle(p.x, p.y, f.lethalRadius * ts * 0.5);
      for (const c of this.allCharacters()) {
        if (!c.alive || !inSight(c, f.woundRadius * ts)) continue;
        const e = this.enemies.find((x) => x.guard.char === c);
        if (Math.hypot(c.pos.x - p.x, c.pos.y - p.y) <= f.lethalRadius * ts) {
          c.alive = false;
          c.deathCause = c === g.thrower ? 'Caught in your own grenade' : this.isPlayer(c) ? "A teammate's grenade" : 'Grenade';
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
            onAttacked(e.guard, g.thrower.pos);
            this.shake(e, CONFIG.morale.wounded);
          }
        }
        this.afterHit(c);
      }
      this.emitNoise({ pos: p, radius: f.noise * ts, source: 'impact' });
      return;
    }
    // Flashbang: everyone who can see it is stunned. Nobody is hurt.
    const f = CONFIG.gadgets.flash;
    const flash = this.add.circle(p.x, p.y, f.radius * ts, 0xffffff, 0.7).setDepth(7);
    this.tweens.add({ targets: flash, alpha: 0, duration: 500, onComplete: () => flash.destroy() });
    this.blastLight(p, 0xffffff);
    sfx.flashbang(this.heard(p));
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
      if (c === this.player || !c.alive) continue;
      const x = segmentCircle(o, stop, c.pos, c.hitRadius);
      if (x && x.tEnter < hitT) (hit = c), (hitT = x.tEnter), (hitAt = x.closest);
    }
    const wire = this.add.graphics().setDepth(7);
    wire.lineStyle(1, 0x7fd3ff, 0.9);
    wire.lineBetween(o.x, o.y, hitAt.x, hitAt.y);
    this.tweens.add({ targets: wire, alpha: 0, duration: 300, onComplete: () => wire.destroy() });
    sfx.blocked(0.5);
    this.emitNoise({ pos: { ...o }, radius: t.noise * ts, source: 'player' });
    if (!hit) return;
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
        this.setDoor(door, true);
        this.cameras.main.shake(120, 0.006);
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
        const dot = this.add.circle(at.x, at.y, 4, 0xffd34d).setDepth(4);
        this.time.delayedCall(u.decoy.delay * 1000, () => {
          if (this.resultShown) return;
          this.emitNoise({ pos: at, radius: u.decoy.noise * ts, source: 'impact' });
          this.floatText(at, 'CLANG', '#ffd34d');
          dot.destroy();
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
        sfx.slowmo();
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
    const sx = (x: number) => x - view.x;
    const sy = (y: number) => y - view.y;
    const fx = this.fxGfx;
    fx.clear();
    if (this.darkRT) {
      const b = CONFIG.modifiers.blackout;
      const rt = this.darkRT;
      rt.clear();
      rt.fill(0x000000, b.darkness);
      const g = this.lightBrush;
      g.clear();
      g.fillStyle(0xffffff, 1);
      for (const p of this.inMission()) g.fillCircle(sx(p.char.pos.x), sy(p.char.pos.y), b.lightRadius * ts);
      // Guards' flashlight beams: you see them sweep the rooms (light shows through the dark,
      // so a beam behind a doorway warns you before the guard rounds the corner).
      for (const e of this.enemies) {
        const c = e.guard.char;
        const fl = e.guard.flashlight;
        if (!fl || !c.alive || c.downFor > 0 || e.guard.state === 'tied' || e.guard.escaped) continue;
        const beam = this.beamFrom(c.pos, c.facing, fl.fov, fl.range);
        g.fillStyle(0xffffff, 0.75);
        g.fillPoints(beam.map((p) => ({ x: sx(p.x), y: sy(p.y) })), true);
        g.fillStyle(0xffffff, 1);
      }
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
      r.clear();
      r.lineStyle(1, 0x9fb4c7, 0.35);
      const t = this.elapsed;
      for (let i = 0; i < 90; i++) {
        const x = ((i * 97 + t * 60) % (CONFIG.view.width + 40)) - 20;
        const y = ((i * 53 + t * 700) % (CONFIG.view.height + 40)) - 20;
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
      fx.fillRect(0, 0, CONFIG.view.width, CONFIG.view.height);
    }
    void dt;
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
    for (const c of this.civilians) {
      const ch = c.civ.char;
      if (!ch.alive || Math.hypot(ch.pos.x - victim.pos.x, ch.pos.y - victim.pos.y) > CONFIG.civilians.witnessRange * t) continue;
      if (hasLineOfSight(ch.pos, victim.pos, this.blockers)) frighten(c.civ, this.reputation, CONFIG.civilians, this.civWorld);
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
    const out = updateCivilian(c.civ, CONFIG.civilians, this.civWorld, dt);
    out.velocity = { x: out.velocity.x * this.worldScale, y: out.velocity.y * this.worldScale };
    c.body.setVelocity(out.velocity.x, out.velocity.y);
    this.openDoorsInWay(ch.pos, out.velocity);
    if (out.scream) sfx.scream(this.heard(ch.pos));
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
    const half = ((spreadDeg / 2) * Math.PI) / 180;
    const angle = shooter.facing + sway + this.rng.range(-half, half);
    const ts = CONFIG.tileSize;
    const round: RoundInfo = { power: s.power, velocity: s.velocity, armorMul: s.armorMul, bleed: s.bleed, lessLethal: s.lessLethal, tranq: s.tranq, breach: s.breach, range: s.range * ts };
    const cone = ((s.cone / 2) * Math.PI) / 180;
    for (let i = 0; i < s.pellets; i++) {
      const a = s.pellets > 1 ? angle + this.rng.range(-cone, cone) : angle;
      // Pellets fly at slightly different speeds, so a cloud of them reads as a spray.
      const bullet = spawnBullet(shooter, a, s.speed * ts * (s.pellets > 1 ? this.rng.range(0.9, 1.05) : 1), round);
      this.bullets.push(bullet);
      if (i === 0) this.impactNoise.set(bullet, CONFIG.firearms.impactNoise * ts); // one thud per shot, not per pellet
    }
    const byPlayer = this.isPlayer(shooter);
    sfx.shot(shotSound(s), s.noise, byPlayer ? 1 : this.heard(shooter.pos));
    // Muzzle flash scales with the flash stat (suppressors and flash hiders all but hide it).
    const m = toWorld({ x: CONFIG.bullets.muzzleOffset, y: 0 }, angle);
    const size = 2 + Math.min(1, s.flash / 12) * 5;
    const flash = this.add.circle(shooter.pos.x + m.x, shooter.pos.y + m.y, size, 0xfff1a8, 0.9).setDepth(7);
    const ml = CONFIG.look.lighting.muzzle;
    this.flashLight({ x: shooter.pos.x + m.x, y: shooter.pos.y + m.y }, ml.radius * ts * Math.max(0.15, Math.min(1.2, s.flash / 10)), ml.alpha, ml.ms);
    this.time.delayedCall(CONFIG.feedback.muzzleFlashMs, () => flash.destroy());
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


  protected emitNoise(n: Noise): void {
    this.noises.push({ ...n, age: 0 });
    for (const e of this.enemies) hearNoise(e.guard, n, CONFIG.ai);
    if (n.source !== 'impact') {
      for (const c of this.civilians) {
        if (Math.hypot(c.civ.char.pos.x - n.pos.x, c.civ.char.pos.y - n.pos.y) <= n.radius) frighten(c.civ, this.reputation, CONFIG.civilians, this.civWorld);
      }
    }
  }

  /** A breaching round hit something: if it is a closed door, the lock goes and the door swings open. */
  protected breachDoor(at: Vec2): void {
    const d = this.doors.find((x) => {
      const r = x.door.rect;
      return !x.open && at.x >= r.x - 2 && at.x <= r.x + r.w + 2 && at.y >= r.y - 2 && at.y <= r.y + r.h + 2;
    });
    if (!d) return;
    this.setDoor(d, true);
    this.floatText(d.door.centre, 'BREACHED', '#ffa23d');
    this.emitNoise({ pos: { ...d.door.centre }, radius: CONFIG.firearms.impactNoise * 2 * CONFIG.tileSize, source: 'impact' });
  }

  protected updateBullets(dt: number): void {
    const chars = this.allCharacters();
    for (const b of this.bullets) {
      for (const ev of stepBullet(b, dt, this.blockers, chars, this.combat, this.rng, (id) => this.nameOf(id))) {
        this.onBulletEvent(b, ev);
      }
    }
    this.bullets = this.bullets.filter((b) => b.alive);
  }

  protected onBulletEvent(b: Bullet, ev: BulletEvent): void {
    const owner = this.slotById(b.ownerId)?.char ?? null; // a player's round, or null for a guard's
    if (this.mode === 'range' && owner && (ev.type === 'hit' || ev.type === 'blocked') && ev.target.team === 'enemy') {
      const outcome = ev.type === 'blocked' ? 'blocked' : ev.sedate ? 'dart' : ev.knockdown ? 'down' : ev.lethal ? 'kill' : 'wound';
      const distance = Math.hypot(ev.point.x - owner.pos.x, ev.point.y - owner.pos.y) / CONFIG.tileSize;
      tallyHit(this.tally, { distance, zone: ZONE_LABEL[ev.zone.kind], damage: ev.type === 'hit' ? ev.damage : 0, outcome }, CONFIG.range.hitLog);
    }
    if (ev.type === 'wall') {
      const puff = this.add.circle(ev.point.x, ev.point.y, 3, 0xcfcfcf, 0.8).setDepth(7);
      this.tweens.add({ targets: puff, alpha: 0, scale: 2, duration: 180, onComplete: () => puff.destroy() });
      const r = this.impactNoise.get(b);
      if (r) this.emitNoise({ pos: ev.point, radius: r, source: 'impact' });
      if (b.round.breach) this.breachDoor(ev.point);
      return;
    }
    if (ev.type === 'graze' || ev.type === 'hit' || ev.type === 'blocked') {
      // Shot at, hit or not: a guard knows where it came from.
      const target = this.enemies.find((e) => e.guard.char === ev.target);
      if (owner && target && ev.target.alive) onAttacked(target.guard, owner.pos);
    }
    const hitEnemy = ev.type !== 'expired' ? this.enemies.find((e) => e.guard.char === ev.target) : undefined;
    if (ev.type === 'blocked') {
      if (hitEnemy) this.shake(hitEnemy, CONFIG.morale.blocked);
      sfx.blocked(this.heard(ev.point));
      // The armor took it: sparks, no wound.
      const spark = this.add.circle(ev.point.x, ev.point.y, 4, 0xffe08a, 0.9).setDepth(7);
      this.tweens.add({ targets: spark, alpha: 0, scale: 2.5, duration: 200, onComplete: () => spark.destroy() });
      this.floatText(ev.point, ev.broke ? 'ARMOR BROKE' : 'BLOCKED', '#ffe08a');
      if (this.isPlayer(ev.target)) this.cameras.main.shake(80, 0.004);
      return;
    }
    if (ev.type !== 'hit') return;
    const t = ev.target;
    sfx.hit(this.heard(ev.point));
    if (t.alive && !ev.sedate) sfx.hurt(this.isPlayer(t) ? 0.8 : this.heard(ev.point));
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
    if (ev.dropWeapon && t.armed) this.dropWeapon(t);

    if (this.isPlayer(t)) {
      const s = CONFIG.feedback.hitShake;
      this.cameras.main.shake(s.duration, ev.lethal ? s.intensity * 2 : s.intensity);
    }
    this.afterHit(t);
  }

  protected dropWeapon(owner: Character): void {
    let own: PlayerGun | null = null;
    const slot = this.slotOf(owner);
    if (slot) {
      own = slot.guns[slot.hand] ?? null;
      delete slot.guns[slot.hand];
      owner.armed = false;
    } else if (!this.enemies.some((x) => x.guard.char === owner)) {
      return; // the hostage has nothing to drop
    }
    const a = this.rng.range(-Math.PI, Math.PI);
    const d = this.rng.range(18, 30);
    let pos = { x: owner.pos.x + Math.cos(a) * d, y: owner.pos.y + Math.sin(a) * d };
    const ts = CONFIG.tileSize;
    if (this.room.isWall(Math.floor(pos.x / ts), Math.floor(pos.y / ts))) pos = { ...owner.pos };
    const kind = own?.stats.shape ?? this.enemies.find((x) => x.guard.char === owner)?.stats.shape ?? 'pistol';
    const angle = this.rng.range(0, Math.PI);
    const view = this.textures.exists(WEAPON_SHEET.key)
      ? this.add.image(pos.x, pos.y, WEAPON_SHEET.key, String(WEAPON_ICON[kind])).setRotation(angle).setDepth(3)
      : this.add.rectangle(pos.x, pos.y, 12, 4, CONFIG.colors.weapon).setStrokeStyle(1, 0xaaaaaa).setRotation(angle).setDepth(3);
    this.drops.push({ pos, own, view });
    this.floatText({ x: owner.pos.x, y: owner.pos.y - 14 }, 'DROPPED', '#bbbbbb');
    this.afterHit(owner);
  }

  /** Walk over a dropped gun to take it, if you have an empty slot. */
  protected updatePickups(): void {
    if (!this.player.alive) return;
    const reach = CONFIG.player.pickupRadius;
    const intel = this.intelView;
    if (intel && Math.hypot(intel.x - this.player.pos.x, intel.y - this.player.pos.y) <= reach) {
      completeStep(this.mission, 'take');
      sfx.pickup();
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
    sfx.pickupGun();
    this.guns[g.kind] = g;
    this.drops[i].view.destroy();
    this.drops.splice(i, 1);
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
      sfx.death();
      setLoop('heart', null);
      failMission(m, this.player.deathCause ?? 'You died');
    }
    if (m.status !== 'active') {
      if (!this.resultShown) this.showResult();
      return;
    }
    if (readyToExtract(m) && !this.exitArmed) {
      this.exitArmed = true;
      if (this.exitPad) this.tweens.add({ targets: this.exitPad, alpha: { from: 1, to: 0.6 }, yoyo: true, repeat: -1, duration: 700 });
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 20 }, 'Get to the extraction', '#8fe388');
    }
    const exit = this.room.exit;
    const p = this.player.pos;
    if (!this.exitArmed || !exit || p.x < exit.x || p.x > exit.x + exit.w || p.y < exit.y || p.y > exit.y + exit.h) return;
    if (this.hostage && !this.hostageWithYou()) return; // the HUD says to wait
    extract(m);
    this.showResult();
  }

  /** Co-op: it fails when nobody is on their feet, and you extract together. */
  protected checkEndCoop(): void {
    const m = this.mission;
    if (m.status === 'active' && !anyoneStanding(this.players.map((p) => p.down))) {
      sfx.death();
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
      if (this.exitPad) this.tweens.add({ targets: this.exitPad, alpha: { from: 1, to: 0.6 }, yoyo: true, repeat: -1, duration: 700 });
      this.floatText({ x: lead.pos.x, y: lead.pos.y - 20 }, 'Get to the extraction, together', '#8fe388');
    }
    const exit = this.room.exit;
    if (!this.exitArmed || !exit) return;
    // Everyone still in the mission has to be on the pad (a downed teammate: get them up first).
    const onPad = (p: Vec2) => p.x >= exit.x && p.x <= exit.x + exit.w && p.y >= exit.y && p.y <= exit.y + exit.h;
    const team = this.inMission();
    if (!team.length || !team.every((p) => isStanding(p.down) && onPad(p.char.pos))) return;
    if (this.hostage && !this.hostageWithYou()) return; // the HUD says to wait
    extract(m);
    this.showResult();
  }

  protected hostageWithYou(): boolean {
    const h = this.hostage;
    if (!h || !h.char.alive) return false;
    return this.inMission().some((p) => Math.hypot(h.char.pos.x - p.char.pos.x, h.char.pos.y - p.char.pos.y) <= CONFIG.mission.hostage.extractRadius);
  }

  /** The fee on success; a share of it if you aborted at the exit; nothing otherwise. */
  protected missionPay(): { fee: number; total: number } {
    const payMulNow = CONFIG.difficulty[this.seed.difficulty].payMul;
    const bonus = modifierBonus(this.seed.params, CONFIG.modifiers.pay);
    if (this.aborted && this.player.alive) {
      const fee = Math.round(contractFee(this.seed.mission, payMulNow, bonus) * CONFIG.safety.abortShare * coopPayMul(this.players.length, CONFIG.coop.scaling));
      return { fee, total: fee };
    }
    const total = payout(this.mission, payMulNow, bonus);
    // Two players: more guards, more pay.
    const mul = coopPayMul(this.players.length, CONFIG.coop.scaling);
    return mul === 1 ? total : { fee: Math.round(total.fee * mul), total: Math.round(total.total * mul) };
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
    if (this.equipment?.fuse != null) return `${hint(m)} ${Math.max(0, this.equipment.fuse).toFixed(1)}s`;
    if (readyToExtract(m) && this.hostage && !this.hostageWithYou()) return 'Wait for the hostage to catch up';
    const time = this.timeLeft !== null ? `  [${Math.floor(this.timeLeft / 60)}:${String(Math.floor(this.timeLeft % 60)).padStart(2, '0')}]` : '';
    if (currentStep(m).id === 'clear') {
      const left = this.enemies.filter((e) => e.guard.char.alive && e.guard.state !== 'tied' && e.guard.state !== 'surrender').length;
      return `${hint(m)} (${left} left)${time}`;
    }
    return hint(m) + time;
  }

  /** Freeze the world and show success or failure with the payout breakdown. */
  protected showResult(): void {
    this.resultShown = true;
    this.revealAll = true;
    this.updateVision();
    this.physics.pause();
    this.holdGfx.clear();
    const m = this.mission;
    const ok = m.status === 'success';
    const pay = this.missionPay();
    setLoop('heart', null);
    if (ok && pay.total > 0) sfx.cash();
    const guards = this.enemies.filter((e) => !e.isTarget);
    const down = guards.filter((e) => !e.guard.char.alive).length;
    const money = (n: number) => `$${n}`.padStart(7);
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
      `Contract fee    ${money(pay.fee)}`,
      `Payout          ${money(pay.total)}`,
      '',
      this.mode === 'run'
        ? !this.player.alive
          ? 'Enter: the end of the road'
          : 'Enter: back to the board'
        : `R replay  |  N new mission  |  Esc menu${this.pad.connected || this.coop ? '\npad: A replay  |  Y new mission  |  B menu' : ''}`,
    ];
    this.banner
      .setText(lines.join('\n'))
      .setAlign('left')
      .setFontSize(18)
      .setColor(ok ? '#8fe388' : '#ff6b6b')
      .setVisible(true);
    this.glassBehind(this.banner);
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
    return shift > 0 ? `Professionalism +${shift}` : `Fear +${-shift}`;
  }

  protected nameOf(id: string): string {
    const slot = this.slotById(id);
    if (slot) return this.coop ? `P${slot.index + 1}` : 'you';
    if (this.hostage && id === this.hostage.char.id) return 'the hostage';
    const e = this.enemies.find((x) => x.guard.char.id === id);
    return e ? `${e.guard.name} (${e.weaponName})` : id;
  }

  // ---------------------------------------------------------------- drawing

  /** Draw a character's body zones in its local frame, bottom layer first, wounded zones in red. */
  protected redraw(c: Character, g: Phaser.GameObjects.Graphics, palette: Palette): void {
    g.clear();
    const sorted = [...ZONES].sort((a, b) => a.layer - b.layer);
    const dead = !c.alive;
    g.fillStyle(0x000000, 0.3); // a soft shadow under everyone
    g.fillCircle(1, 1, 14);
    for (const z of sorted) {
      if (z.kind === 'head' && c.armed && !dead) this.drawGun(g, c);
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

  /** The gun in hand: longer for a rifle, in your chosen finish. */
  protected drawGun(g: Phaser.GameObjects.Graphics, c: Character): void {
    let color: number = CONFIG.colors.weapon;
    let length = 11;
    const slot = this.slotOf(c);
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
        this.stainGfx.fillStyle(CONFIG.colors.blood, 0.6);
        this.stainGfx.fillCircle(c.pos.x + this.rng.range(-5, 5), c.pos.y + this.rng.range(-5, 5), this.rng.range(1, 2.5));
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
      g.fillStyle(0xfff6c8, 0.08);
      g.fillPoints(pts, true);
    }
    if (held.stats.laser) {
      const end = { x: o.x + Math.cos(a) * 900, y: o.y + Math.sin(a) * 900 };
      const t = segmentWallsT(o, end, this.blockers) ?? 1;
      const dot = { x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t };
      g.lineStyle(1, 0xff2a2a, 0.35);
      g.lineBetween(o.x, o.y, dot.x, dot.y);
      g.fillStyle(0xff2a2a, 0.9);
      g.fillCircle(dot.x, dot.y, 2.5);
      // Guards who can see the dot close by come to check where it comes from.
      const seen = CONFIG.firearms.laserSeen * CONFIG.tileSize;
      for (const e of this.enemies) {
        const c = e.guard.char;
        if (!c.alive || e.guard.state === 'alert' || Math.hypot(c.pos.x - dot.x, c.pos.y - dot.y) > seen) continue;
        if (!guardCanSee(e.guard, dot, this.world, CONFIG.ai)) continue;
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
        const text = gd.char.downFor > 0 && gd.state !== 'tied' ? (gd.char.downFor > CONFIG.gadgets.taser.down ? 'ASLEEP' : 'DOWN') : gd.state === 'flee' ? 'RUNNING' : gd.state === 'surrender' ? 'HANDS UP' : 'TIED';
        e.marker.setText(text).setColor(gd.state === 'flee' ? '#ff9f43' : '#ffffff').setFontSize(11);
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
    this.stainGfx.fillStyle(CONFIG.colors.blood, 0.7);
    for (let i = 0; i < 3 * amount; i++) {
      this.stainGfx.fillCircle(p.x + this.rng.range(-8, 8), p.y + this.rng.range(-8, 8), this.rng.range(1, 3));
    }
  }

  protected floatText(p: Vec2, text: string, color: string): void {
    const t = this.add
      .text(p.x, p.y - 10, text, { fontFamily: 'monospace', fontSize: '11px', color, stroke: '#000000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({ targets: t, y: p.y - 30, alpha: 0, duration: CONFIG.feedback.floatTextMs, onComplete: () => t.destroy() });
  }

  protected drawBullets(): void {
    const g = this.bulletGfx;
    g.clear();
    for (const b of this.bullets) {
      const speed = Math.hypot(b.vel.x, b.vel.y);
      const len = Math.min(CONFIG.bullets.tracerLength, b.traveled);
      const color = this.slotById(b.ownerId) ? CONFIG.colors.bullet : CONFIG.colors.enemyBullet;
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
      const total = Math.max(0.01, g0.stats.reload);
      g.lineStyle(2, 0xffd34d, 0.9);
      g.beginPath();
      g.arc(aim.x, aim.y, gap + 12, -Math.PI / 2, -Math.PI / 2 + Math.max(0, 1 - g0.gun.reloading / total) * Math.PI * 2);
      g.strokePath();
    }
    if (this.me.down.out) return; // out of the mission: no crosshair
    const color = !this.player.alive || this.me.down.downed ? 0x777777 : this.player.armed ? (this.coop ? this.me.mark : 0xffffff) : 0xff6b6b;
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
    // Solo: bottom left above the HUD. Co-op: above each player's own panel.
    const right = this.coop && this.me.index % 2 === 1;
    const x = right ? CONFIG.view.width - 30 : 30;
    const y = this.coop ? this.hud.y - this.hud.height - 38 : CONFIG.view.height - 92;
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
    part(chestKill ? 0xff4d4d : hurt(w.torso), armor('chest'), () => g.fillRect(x - 7, y - 12, 14, 9), () => g.strokeRect(x - 8, y - 13, 16, 20));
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

  protected updateHud(): void {
    const w = this.player.wounds;
    const guards = this.enemies.filter((e) => !e.isTarget);
    const alive = guards.filter((e) => e.guard.char.alive).length;
    const alarm = this.mission.alarmRaised ? 'ALARM RAISED' : 'no alarm';
    const g = this.guns[this.hand];
    const name = this.hand === 'primary' ? `1 ${SLOT_LABEL.primary}` : `2 ${SLOT_LABEL.secondary}`;
    const gunLine = g
      ? `${name} ${g.stats.caliber.name} ${AMMO_VARIANTS[g.stats.ammo].short}  ${g.gun.mag}${g.gun.spare ? `+${g.gun.spare}` : ''}/${g.gun.reserve}` +
        `  ${firingMode(g.gun, g.stats).toUpperCase()}${g.gun.reloading > 0 ? '  RELOADING' : g.gun.readyLeft > 0 ? '  raising' : ''}`
      : `${name}: DROPPED  [walk over it]`;
    const move = this.sprinting ? 'sprint' : this.sneaking ? 'sneak' : 'walk';
    const armor = Object.entries(this.player.armor)
      .map(([zone, a]) => `${zone[0].toUpperCase()}${ARMOR_BY_ID[a!.id]?.tier ?? "?"}${a!.durability > 0 ? `(${a!.durability}/${a!.max})` : '(broken)'}`)
      .join(' ');
    // Upgrades you can use, with charges and cooldowns.
    const up = this.upgrades
      .map((id) => {
        if (id === 'kick') return 'F kick';
        if (id === 'decoy') return `T decoy x${this.decoys}`;
        if (id === 'pulse') return this.pulseCooldown > 0 ? `X pulse ${Math.ceil(this.pulseCooldown)}s` : 'X pulse';
        if (id === 'slowmo') return this.slowFor > 0 ? 'Z SLOW-MO' : this.slowCooldown > 0 ? `Z slow ${Math.ceil(this.slowCooldown)}s` : 'Z slow-mo';
        if (id === 'dressing') return this.dressingUsed ? '' : 'H dressing';
        return '';
      })
      .filter(Boolean);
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
      const state = p.down.out ? 'KILLED' : p.down.downed ? `DOWN - bleeding out ${Math.ceil(p.down.bleedFor)}s` : move;
      this.hud.setText(
        [
          `P${p.index + 1}  ${state}`,
          gunLine,
          `arm ${w.arm} leg ${w.leg}${w.torso ? ` torso ${w.torso}` : ''}${w.stomach ? ` GUT ${w.stomach}/${CONFIG.wounds.stomach.lethalHits}` : ''}`,
          ...(armor ? [`armor ${armor}`] : []),
          ...(up.length ? [up.join('  ')] : []),
        ].join('\n'),
      );
      this.hud.setColor(p.down.out ? '#888888' : p.down.downed ? '#ff8a80' : '#d8dde6');
      if (p.index === 0) this.teamHud?.setText(`guards ${alive}/${guards.length}  |  ${alarm}  |  > ${this.objectiveHint()}\n${this.seedLine}`);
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
        const { cellW, cellH, outdoorMargin: m } = CONFIG.building;
        const c = Math.floor(x / ts);
        const rr = Math.floor(y / ts);
        return c > m + r.cx * cellW && c < m + (r.cx + r.w) * cellW && rr > m + r.cy * cellH && rr < m + (r.cy + r.h) * cellH;
      });
      const occluders = this.room.walls.filter((w) => !owner(w.x + w.w / 2, w.y + w.h / 2));
      const lights = staticLights(building, this.seed.base, occluders, isFloor);
      this.lightMap = new LightMap(
        this,
        { width: this.room.widthPx, height: this.room.heightPx },
        (x, y) => this.room.isOutdoors(Math.floor(x / ts), Math.floor(y / ts)),
        ts,
        lights,
        5.9,
      );
    }
    const main = this.cameras.main;
    applyGrade(main, this.gradeSettings());
    const hud = this.cameras.add(0, 0, CONFIG.view.width, CONFIG.view.height);
    const split = () => {
      for (const o of this.children.list) o.cameraFilter = (o as unknown as { depth: number }).depth >= HUD_DEPTH ? main.id : hud.id;
    };
    split();
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, split);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.PRE_RENDER, split));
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
    if (this.lightMap) this.lightMap.flash(p, radius, alpha, ms, color);
    else if (this.darkRT) this.darkFlashes.push({ pos: { ...p }, radius: radius * 0.8, ms, left: ms });
  }

  protected drawFloor(art: boolean): void {
    const ts = CONFIG.tileSize;
    const g = this.add.graphics().setDepth(0.2);
    if (art) {
      // Faint seams so distances read on the plain tiles.
      g.lineStyle(1, 0x000000, 0.18);
      for (let c = 0; c <= this.room.cols; c++) g.lineBetween(c * ts, 0, c * ts, this.room.heightPx);
      for (let r = 0; r <= this.room.rows; r++) g.lineBetween(0, r * ts, this.room.widthPx, r * ts);
      this.drawPads(g);
      return;
    }
    g.fillStyle(CONFIG.colors.outdoor, 1);
    g.fillRect(0, 0, this.room.widthPx, this.room.heightPx);
    g.fillStyle(CONFIG.colors.floor, 1);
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
      this.add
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
    if (d.img) {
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
      g.lineStyle(1, 0x1a1410, 1);
      g.strokeRect(box.x - 0.5, box.y - 0.5, box.w + 1, box.h + 1);
      return;
    }
    if (!d.open) {
      g.fillStyle(0x5a4a40, 1);
      g.lineStyle(1, 0x1a1410, 1);
      if (d.door.inVerticalWall) {
        g.fillRect(r.x + (ts - thick) / 2, r.y, thick, ts);
        g.strokeRect(r.x + (ts - thick) / 2, r.y, thick, ts);
      } else {
        g.fillRect(r.x, r.y + (ts - thick) / 2, ts, thick);
        g.strokeRect(r.x, r.y + (ts - thick) / 2, ts, thick);
      }
    } else {
      g.fillStyle(0x5a4a40, 0.6);
      if (d.door.inVerticalWall) g.fillRect(r.x + ts - thick / 2, r.y - ts + 4, thick / 2, ts - 4);
      else g.fillRect(r.x - ts + 4, r.y + ts - thick / 2, ts - 4, thick / 2);
    }
  }
}
