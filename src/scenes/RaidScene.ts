import Phaser from 'phaser';
// A desert extraction raid (EXTRACTION.md). Built on the mission scene, so movement, guns,
// armor, body zones, noise, the guard AI and morale are exactly the base game's. What is added:
// the wasteland map, factions and bosses, loot containers and the backpack, the extraction call,
// heat, the time of day, sandstorms, reinforcements and the raid result.
import { CONFIG } from '../config';
import { ARMOR_BY_ID } from '../data/armor';
import { AMMO_VARIANTS } from '../data/calibers';
import { ENEMY_TYPES } from '../data/enemies';
import { ENEMY_WEAPONS } from '../data/enemyLoadouts';
import { ENEMY_TIERS } from '../data/enemyTiers';
import { LOOT_BY_ID } from '../data/extraction/loot';
import { BOSSES, FACTIONS_X, POI_BY_ID, WEATHER, type FactionId } from '../data/extraction/world';
import { makeAlert, isBroken, type AiWorld, type Noise } from '../logic/ai';
import { armorSet } from '../logic/armor';
import type { Building } from '../logic/building';
import type { Character } from '../logic/character';
import { stepBullet } from '../logic/combat';
import { findCover } from '../logic/cover';
import { segmentWallsT } from '../logic/geometry';
import { factionArmor, factionType, newWaves, stepWaves } from '../logic/extraction/enemies';
import { drink, heatEffects, heatRate, raidCloses, stepHeat, stormPhase, type HeatState } from '../logic/extraction/hazards';
import { ammoFor, ammoItem, armorItem, itemName, itemSlots, itemValue, loadSpeedMul, presetBuild, slotsUsed, weaponItem, type Item } from '../logic/extraction/items';
import { rollContainer } from '../logic/extraction/loot';
import { bossDrop, generateRaidMap, type Container, type RaidMap } from '../logic/extraction/raidMap';
import {
  backpackCapacity,
  canteenCapacity,
  finishRaid,
  forecastFor,
  raidMapConfig,
  raidParams,
  type Forecast,
  type Loadout,
  type XRun,
} from '../logic/extraction/run';
import { totalRounds } from '../logic/firearm';
import { mergeWalls } from '../logic/room';
import type { Squad, SquadMember } from '../logic/extraction/raidMap';
import { buildWorldArt, type WorldArt } from '../ui/worldArt';
import { LIGHT_KEY, RAID_DESERT_KEY, type GradeSettings } from '../ui/look';
import type { VisionConfig } from '../logic/vision';
import { findPath } from '../logic/pathfinding';
import { Rng, parseSeed } from '../logic/rng';
import type { Kit } from '../logic/kit';
import type { Vec2 } from '../logic/movement';
import type { Rect } from '../logic/room';
import { baseCode } from '../logic/seed';
import { WEAPON_SLOTS, computeStats, starterBuild, type WeaponStats } from '../logic/weapons';
import { loadXRun, saveXRun } from '../ui/extractionStore';
import { sfx, setLoop } from '../ui/sfx';
import { GameScene, type EnemyView } from './GameScene';

/** A container: always known, drawn only while its chunk is loaded. */
interface ContainerView {
  c: Container;
  view: Phaser.GameObjects.Rectangle | null;
  searched: boolean;
}

interface EnemyMeta {
  faction: FactionId;
  preset: string;
  boss?: string;
  bodied: boolean;
  flashCooldown: number;
  member?: string; // key into members (map squads), unset for reinforcements
}

/** A squad member from the map: spawned while its chunk is loaded, unless dead. */
interface MemberState {
  squad: Squad;
  m: SquadMember;
  ev: EnemyView | null;
  gone: boolean; // dead or escaped: never spawns again
}

/** What a loaded chunk has built. */
interface LoadedChunk {
  art: WorldArt | null;
  walls: Phaser.GameObjects.Rectangle[];
  rects: Rect[];
}

type RaidAct =
  | { kind: 'search'; at: Vec2; seconds: number; cv: ContainerView }
  | { kind: 'open'; at: Vec2; seconds: number; cv: ContainerView }
  | { kind: 'call'; at: Vec2; seconds: number }
  | { kind: 'refill'; at: Vec2; seconds: number }
  | { kind: 'stall'; at: Vec2; seconds: number }
  | { kind: 'tie'; at: Vec2; seconds: number; who: EnemyView };

/** Stall stock: bandages, and a box of ammo for each of your guns. */
const STALL_MARKUP = 1.3;
const BUCKET = 8; // tiles per spatial bucket for walls

export class RaidScene extends GameScene {
  private run!: XRun;
  private map!: RaidMap;
  private forecast!: Forecast;
  private loadoutIn!: Loadout;
  private pack: Item[] = [];
  private containers: ContainerView[] = [];
  private meta = new Map<EnemyView, EnemyMeta>();
  private wallGroup!: Phaser.Physics.Arcade.StaticGroup;
  private doorGroup!: Phaser.Physics.Arcade.StaticGroup;
  private heat: HeatState = { heat: 0, stroke: false };
  private closeAt = Infinity;
  private stormOn = false;
  private stormWarned = false;
  private called = false;
  private pickupLeft = 0;
  private flare: Phaser.GameObjects.Arc | null = null;
  private outcome: 'extracted' | 'died' | null = null;
  private raidCause = '';
  private waves = newWaves();
  private loudSeen = 0;
  private panel: { kind: 'loot' | 'stall'; cv?: ContainerView; col: 0 | 1; sel: number } | null = null;
  private panelText!: Phaser.GameObjects.Text;
  private discovered = new Set<string>();
  private banked = 0;
  private holdLatch = false;
  private activeSet = new Set<EnemyView>();
  private activeTimer = 0;
  private buckets = new Map<number, Rect[]>();
  private closedDoors = new Set<number>();
  private hazeRect!: Phaser.GameObjects.Rectangle;
  private mapLabels: Phaser.GameObjects.Text[] = [];
  private bandagesUsed = 0;
  private sipsTaken = 0;
  private zoneGfx!: Phaser.GameObjects.Graphics;
  private rng2!: Rng; // raid-only randomness (loot on bodies, waves)
  private devFrames = 0;
  private members = new Map<string, MemberState>();
  private loaded = new Map<number, LoadedChunk>();
  private loadedWalls: Rect[] = [];
  private streamTimer = 0;
  private wallMask: Phaser.Display.Masks.GeometryMask | null = null;
  private artOk = false;
  private hazeRT: Phaser.GameObjects.RenderTexture | null = null;
  private hazeBrush: Phaser.GameObjects.Image | null = null;
  private dustGfx!: Phaser.GameObjects.Graphics;
  private dust: { x: number; y: number; len: number; speed: number }[] = [];
  private gust = { next: 0, until: 0, start: 0 };
  private vis = 40; // tiles you can see right now

  constructor() {
    super('Raid');
  }

  // ---------------------------------------------------------------- setup

  init(): void {
    const run = loadXRun();
    if (!run || !run.raidActive) throw new Error('no raid in progress');
    this.run = run;
    this.forecast = forecastFor(run.runSeed, run.day);
    // Dev-only: ?time=midday (dawn, dusk, night) to look at the raid in a given light.
    const devTime = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('time') : null;
    if (devTime && devTime in CONFIG.extraction.time) this.forecast = { ...this.forecast, time: devTime as Forecast['time'] };
    // Dev-only: ?weather=dusty (clear, hot, scorching, windy), ?storm=20 (seconds after the drop).
    const devWeather = import.meta.env.DEV ? WEATHER.find((w) => w.id === new URLSearchParams(window.location.search).get('weather')) : undefined;
    if (devWeather) this.forecast = { ...this.forecast, weather: devWeather };
    const devStorm = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('storm') : null;
    if (devStorm) this.forecast = { ...this.forecast, stormAt: Number(devStorm) };
    this.map = generateRaidMap(raidParams(run), raidMapConfig());
    const params = this.forecast.time === 'night' ? ['BLKT'] : [];
    super.init({ mode: 'raid', seed: { base: baseCode(parseSeed(this.map.seed)), difficulty: 'MDM', mission: 'SSNT', params } });
    this.loadoutIn = structuredClone(run.loadout);
    this.pack = structuredClone(run.loadout.pack);
    this.kit = this.synthKit(this.loadoutIn);
    this.reputation = run.morality;
    this.recon = ['plans']; // M shows the raid map
    this.containers = [];
    this.meta = new Map();
    this.heat = { heat: 0, stroke: false };
    this.closeAt = raidCloses(CONFIG.extraction.raid.minutes, this.forecast.stormAt, CONFIG.extraction.storm);
    this.stormOn = false;
    this.stormWarned = false;
    this.called = false;
    this.pickupLeft = 0;
    this.flare = null;
    this.outcome = null;
    this.raidCause = '';
    this.waves = newWaves();
    this.loudSeen = 0;
    this.panel = null;
    this.discovered = new Set();
    this.banked = 0;
    this.holdLatch = false;
    this.activeSet = new Set();
    this.activeTimer = 0;
    this.closedDoors = new Set();
    this.mapLabels = [];
    this.bandagesUsed = 0;
    this.sipsTaken = 0;
    this.rng2 = new Rng(parseSeed(`${this.map.seed}|raid-rng`));
    this.devFrames = 0;
    this.members = new Map();
    this.loaded = new Map();
    this.loadedWalls = [];
    this.streamTimer = 0;
    this.wallMask = null;
    for (const sq of this.map.squads) sq.members.forEach((m, i) => this.members.set(`${sq.id}:${i}`, { squad: sq, m, ev: null, gone: false }));
    this.hazeRT = null;
    this.hazeBrush = null;
    this.dust = [];
    const gv = CONFIG.extraction.visibility.gusts;
    this.gust = { next: this.rng2.range(gv.every[0], gv.every[1]), until: 0, start: 0 };
    this.vis = CONFIG.extraction.visibility.clear;
    this.buildBuckets();
  }

  /** The base game's kit shape, made from what you carry in. */
  private synthKit(l: Loadout): Kit {
    const ammo: Record<string, number> = {};
    for (const it of l.pack) if (it.kind === 'ammo') ammo[it.id] = (ammo[it.id] ?? 0) + (it.rounds ?? 0);
    const owned: Record<string, number> = {};
    const equipped: Kit['armor']['equipped'] = {};
    for (const [zone, it] of Object.entries(l.armor)) {
      if (!it) continue;
      owned[it.id] = it.durability ?? ARMOR_BY_ID[it.id].durability;
      equipped[zone as keyof typeof equipped] = it.id;
    }
    const medkits = l.pack.filter((it) => it.kind === 'loot' && it.id === 'medkit').length;
    return {
      owned: [],
      builds: { primary: l.primary?.build ?? starterBuild('rifle'), secondary: l.secondary?.build ?? starterBuild('pistol') },
      secondarySlot: true, // the raid's own loadout decides what is carried (see loadGuns)
      ammo,
      armor: { owned, equipped },
      cosmetics: [],
      suppressorShots: {},
      gadgets: medkits ? { medkit: medkits } : {},
      gadget: medkits ? 'medkit' : null,
    };
  }

  protected makeBuilding(): Building {
    const m = this.map;
    const [sx, sy] = m.spawn;
    return {
      data: { id: m.seed, rows: m.rows, guards: [], civilians: [] },
      cols: m.grid,
      rows: m.grid,
      rooms: [],
      links: [],
      doors: [],
      entrances: [],
      objectiveRoom: -1,
      hideSpots: [],
      type: 'raid',
      typeName: 'Wasteland',
      size: 'Large',
      objective: [sx, sy],
      depth: new Map(),
      spawn: [sx, sy],
      exit: [sx, sy],
    };
  }

  // ---------------------------------------------------------------- streaming the world

  /** No whole-map art: chunks are built as you get near them. */
  protected buildArt(_building: Building, wallMask: Phaser.Display.Masks.GeometryMask): void {
    this.wallMask = wallMask;
    this.artOk = true;
  }

  protected staticWalls(): Rect[] {
    return [];
  }

  protected wantsLightMap(): boolean {
    return false; // daylight; night uses the blackout darkness
  }

  protected gradeSettings(): GradeSettings {
    const L = CONFIG.extraction.look;
    return this.forecast.time === 'night' ? L.nightGrade : L.grade;
  }

  protected drawFloor(): void {
    // Each chunk brings its own floor.
  }

  private chunkKey(cx: number, cy: number): number {
    return cy * 1000 + cx;
  }

  private chunkOf(p: Vec2): [number, number] {
    const size = this.map.chunk * CONFIG.tileSize;
    return [Math.floor(p.x / size), Math.floor(p.y / size)];
  }

  /** Build what is near you, release what is far away. */
  private updateStreaming(force = false): void {
    const X = CONFIG.extraction.raid;
    const [pcx, pcy] = this.chunkOf(this.player.pos);
    const G = this.map.grid;
    let changed = false;
    for (let cy = pcy - X.loadChunks; cy <= pcy + X.loadChunks; cy++) {
      for (let cx = pcx - X.loadChunks; cx <= pcx + X.loadChunks; cx++) {
        if (cx < 0 || cy < 0 || cx >= G || cy >= G || this.loaded.has(this.chunkKey(cx, cy))) continue;
        this.loadChunk(cx, cy);
        changed = true;
      }
    }
    for (const key of [...this.loaded.keys()]) {
      const cx = key % 1000;
      const cy = Math.floor(key / 1000);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cy - pcy)) > X.unloadChunks) {
        this.unloadChunk(cx, cy);
        changed = true;
      }
    }
    if (changed || force) {
      this.loadedWalls = [...this.loaded.values()].flatMap((l) => l.rects);
      this.updateBlockers();
      this.refreshActive();
    }
  }

  private loadChunk(cx: number, cy: number): void {
    const ts = CONFIG.tileSize;
    const C = this.map.chunk;
    const x0 = cx * C;
    const y0 = cy * C;
    const rows = this.map.rows.slice(y0, y0 + C).map((r) => r.slice(x0, x0 + C));
    // Walls: merged within the chunk, with physics bodies.
    const grid = rows.map((r) => [...r].map((c) => c === '#' || c === '%'));
    const rects = mergeWalls(grid).map((r) => ({ x: (r.x + x0) * ts, y: (r.y + y0) * ts, w: r.w * ts, h: r.h * ts }));
    const walls = rects.map((w) => {
      const o = this.add.rectangle(w.x + w.w / 2, w.y + w.h / 2, w.w, w.h, CONFIG.colors.wall).setDepth(4).setVisible(!this.artOk);
      if (this.wallMask) o.setMask(this.wallMask);
      this.wallGroup.add(o);
      return o;
    });
    let art: WorldArt | null = null;
    if (this.artOk && this.wallMask) {
      const local = rects.map((r) => ({ x: r.x - x0 * ts, y: r.y - y0 * ts, w: r.w, h: r.h }));
      const sub = { ...this.makeBuilding(), data: { id: `${this.map.seed}-${cx}-${cy}`, rows, guards: [], civilians: [] } };
      art = buildWorldArt(this, sub, `${this.map.seed}-${cx}-${cy}`, this.wallMask, local, 7.6, {
        desertKey: RAID_DESERT_KEY,
        ground: CONFIG.extraction.look.ground,
      });
      for (const layer of [art.floor, art.decals, art.walls, art.props]) layer.setPosition(x0 * ts, y0 * ts);
      art.shadows.setPosition(x0 * ts, y0 * ts);
      // Warm sand: tint the outdoor ground by the time of day.
      const sand = CONFIG.extraction.look.sand[this.forecast.time] ?? 0xffffff;
      art.floor.forEachTile((t) => {
        const ch = rows[t.y]?.[t.x];
        if (ch === ',' || ch === '%' || ch === 'P') t.tint = sand;
      });
    }
    this.loaded.set(this.chunkKey(cx, cy), { art, walls, rects });
    // Containers and squad members in this chunk.
    for (const cv of this.containers) if (!cv.view && this.inChunk(cv.c.tile, cx, cy)) this.drawContainer(cv);
    const armorRng = new Rng(parseSeed(`${this.map.seed}|enemy-kit-${cx}-${cy}`));
    for (const [key, st] of this.members) {
      if (st.ev || st.gone || !this.inChunk(st.m.tile, cx, cy)) continue;
      st.ev = this.spawnMember(key, st, armorRng);
    }
  }

  private unloadChunk(cx: number, cy: number): void {
    const l = this.loaded.get(this.chunkKey(cx, cy));
    if (!l) return;
    if (l.art) {
      const map = l.art.floor.tilemap;
      l.art.shadows.destroy();
      map.destroy();
    }
    for (const w of l.walls) {
      this.wallGroup.remove(w, true, true);
    }
    for (const cv of this.containers) {
      if (cv.view && this.inChunk(cv.c.tile, cx, cy)) {
        cv.view.destroy();
        cv.view = null;
      }
    }
    // Calm, unhurt people go back into the map data (they come back when you do); the dead leave
    // only their body.
    const size = this.map.chunk * CONFIG.tileSize;
    for (const e of [...this.enemies]) {
      const c = e.guard.char;
      if (Math.floor(c.pos.x / size) !== cx || Math.floor(c.pos.y / size) !== cy) continue;
      const calm = c.alive && (e.guard.state === 'idle' || e.guard.state === 'patrol') && c.wounds.zones.length === 0;
      const dead = !c.alive;
      if (calm || dead) this.despawn(e, dead);
    }
    this.loaded.delete(this.chunkKey(cx, cy));
  }

  private inChunk(t: [number, number], cx: number, cy: number): boolean {
    const C = this.map.chunk;
    return Math.floor(t[0] / C) === cx && Math.floor(t[1] / C) === cy;
  }

  private despawn(e: EnemyView, gone: boolean): void {
    const m = this.meta.get(e);
    if (m?.member) {
      const st = this.members.get(m.member);
      if (st) {
        st.ev = null;
        st.gone = gone || st.gone;
      }
    }
    e.view.destroy();
    e.marker.destroy();
    e.proxy.destroy();
    this.enemies = this.enemies.filter((x) => x !== e);
    this.activeSet.delete(e);
    this.meta.delete(e);
  }

  private spawnMember(key: string, st: MemberState, rng: Rng): EnemyView {
    const ts = CONFIG.tileSize;
    const centre = (t: [number, number]): Vec2 => ({ x: (t[0] + 0.5) * ts, y: (t[1] + 0.5) * ts });
    const s = st.squad;
    const pos = centre(st.m.tile);
    const route = s.route.length ? [pos, ...s.route.slice(1).map((t) => ({ x: centre(t).x + (pos.x - centre(s.route[0]).x), y: centre(t).y + (pos.y - centre(s.route[0]).y) }))] : [];
    const safeRoute = route.filter((p) => !this.room.isWall(Math.floor(p.x / ts), Math.floor(p.y / ts)));
    const e = this.spawnRaider(s.faction, pos, (st.m.facing * Math.PI) / 180, safeRoute.length > 1 ? safeRoute : [], rng, st.m.boss);
    this.meta.get(e)!.member = key;
    return e;
  }

  protected loadGuns(): void {
    super.loadGuns();
    if (!this.loadoutIn.primary) delete this.guns.primary;
    if (!this.loadoutIn.secondary) delete this.guns.secondary;
  }

  protected createPlayer(walls: Phaser.Physics.Arcade.StaticGroup): void {
    super.createPlayer(walls);
    if (!this.guns.primary) this.hand = 'secondary';
    const w = this.player.wounds;
    const carried = this.run.wounds;
    w.arm = carried.arm;
    w.leg = carried.leg;
    w.torso = carried.torso;
    w.stomach = carried.stomach;
    w.bleed = carried.torso * 0.5 + carried.stomach * 0.5;
    if (carried.arm) w.zones.push('armR');
    if (carried.leg) w.zones.push('legL');
    if (carried.stomach) w.zones.push('stomach');
  }

  // ---------------------------------------------------------------- enemies

  /** Squads are spawned chunk by chunk (updateStreaming); here only the groups they collide with. */
  protected createEnemies(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    this.wallGroup = walls;
    this.doorGroup = doorBlocks;
  }

  private spawnRaider(factionId: FactionId, pos: Vec2, facing: number, route: Vec2[], rng: Rng, bossId?: string): EnemyView {
    const f = FACTIONS_X[factionId];
    const boss = bossId ? BOSSES[bossId] : undefined;
    const type = factionType(ENEMY_TYPES.guard, f);
    const armorIds = boss ? boss.armor : factionArmor(f, rng);
    const preset = boss ? boss.weapon : rng.weighted(f.weapons, ([, w]) => w)[0];
    const weapon = { name: ENEMY_WEAPONS[preset].name, stats: computeStats(presetBuild(preset)) };
    const palette = CONFIG.colors.enemyTiers[f.tier] ?? CONFIG.colors.enemy;
    const name = boss ? boss.name : `${f.name} ${this.enemies.length + 1}`;
    const e = this.spawnEnemy({ pos, facing, route }, type, name, palette, !!boss, this.wallGroup, this.doorGroup, { armor: armorSet(armorIds.map((id) => ({ id }))), weapon });
    e.guard.char.stomachHits = ENEMY_TIERS[f.tier].stomachHits + (boss ? 1 : 0);
    e.guard.morale = Math.min(100, (f.nerve ?? ENEMY_TIERS[f.tier].nerve.base) + rng.range(-8, 8));
    this.meta.set(e, { faction: factionId, preset, ...(bossId ? { boss: bossId } : {}), bodied: false, flashCooldown: 0 });
    // Spawned after the raid began: give them tonight's flashlight and today's storm.
    if (this.darkRT) {
      const fl = CONFIG.modifiers.blackout.guardFlashlight;
      e.guard.type = { ...e.guard.type, sightRange: e.guard.type.sightRange * CONFIG.modifiers.blackout.sightMul };
      e.guard.flashlight = { fov: (fl.fov * Math.PI) / 180, range: fl.range * CONFIG.tileSize };
    }
    return e;
  }

  /** Squads only wake when you are within a couple of chunks (or they are already in a fight). */
  protected updateEnemy(e: EnemyView, dt: number): void {
    if (!this.activeSet.has(e) && e.guard.char.alive) {
      e.body.setVelocity(0, 0);
      e.view.setPosition(e.guard.char.pos.x, e.guard.char.pos.y);
      return;
    }
    super.updateEnemy(e, dt);
  }

  private refreshActive(): void {
    const X = CONFIG.extraction.raid;
    const range = X.activeChunks * X.chunkTiles * CONFIG.tileSize;
    const p = this.player.pos;
    const d = (e: EnemyView) => Math.hypot(e.guard.char.pos.x - p.x, e.guard.char.pos.y - p.y);
    const near = this.enemies
      .filter((e) => e.guard.char.alive && d(e) <= range * 1.5)
      .sort((a, b) => d(a) - d(b))
      .slice(0, X.maxActive);
    this.activeSet = new Set(near);
  }

  // ---------------------------------------------------------------- the world: performance

  /** Walls bucketed by area, so bullets only test the walls near them. */
  private buildBuckets(): void {
    this.buckets = new Map();
  }

  private bucketKey(bx: number, by: number): number {
    return by * 10000 + bx;
  }

  private ensureBuckets(): void {
    if (this.buckets.size || !this.room) return;
    const size = BUCKET * CONFIG.tileSize;
    for (const w of this.room.walls) {
      for (let by = Math.floor(w.y / size); by <= Math.floor((w.y + w.h) / size); by++) {
        for (let bx = Math.floor(w.x / size); bx <= Math.floor((w.x + w.w) / size); bx++) {
          const k = this.bucketKey(bx, by);
          const list = this.buckets.get(k);
          if (list) list.push(w);
          else this.buckets.set(k, [w]);
        }
      }
    }
  }

  private wallsNear(a: Vec2, b: Vec2): Rect[] {
    this.ensureBuckets();
    const size = BUCKET * CONFIG.tileSize;
    const out = new Set<Rect>();
    for (let by = Math.floor((Math.min(a.y, b.y) - 32) / size); by <= Math.floor((Math.max(a.y, b.y) + 32) / size); by++) {
      for (let bx = Math.floor((Math.min(a.x, b.x) - 32) / size); bx <= Math.floor((Math.max(a.x, b.x) + 32) / size); bx++) {
        for (const w of this.buckets.get(this.bucketKey(bx, by)) ?? []) out.add(w);
      }
    }
    for (const d of this.doors) if (!d.open) out.add(d.door.rect);
    return [...out];
  }

  protected updateBullets(dt: number): void {
    const chars = this.allCharacters();
    for (const b of this.bullets) {
      const end = { x: b.pos.x + b.vel.x * dt, y: b.pos.y + b.vel.y * dt };
      for (const ev of stepBullet(b, dt, this.wallsNear(b.pos, end), chars, this.combat, this.rng, (id) => this.nameOf(id))) this.onBulletEvent(b, ev);
    }
    this.bullets = this.bullets.filter((b) => b.alive);
  }

  /** Flashlight beams (night): only for guards near the screen, and only against walls near them. */
  protected beamFrom(o: Vec2, facing: number, fov: number, range: number): Vec2[] {
    const v = this.cameras.main.worldView;
    if (o.x < v.x - range || o.x > v.right + range || o.y < v.y - range || o.y > v.bottom + range) return [{ ...o }];
    const walls = this.wallsNear({ x: o.x - range, y: o.y - range }, { x: o.x + range, y: o.y + range });
    const pts: Vec2[] = [{ ...o }];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const ang = facing - fov / 2 + (fov * i) / n;
      const end = { x: o.x + Math.cos(ang) * range, y: o.y + Math.sin(ang) * range };
      const t = segmentWallsT(o, end, walls) ?? 1;
      pts.push({ x: o.x + (end.x - o.x) * t, y: o.y + (end.y - o.y) * t });
    }
    return pts;
  }

  protected updateBlockers(): void {
    this.blockers = [...(this.loadedWalls ?? []), ...this.doors.filter((d) => !d.open).map((d) => d.door.rect)];
    this.closedDoors = new Set(this.doors.filter((d) => !d.open).map((d) => d.door.row * 100000 + d.door.col));
  }

  /** Line of sight by walking the tiles between two points (the map is tile-aligned). */
  private tileLos(a: Vec2, b: Vec2): boolean {
    const ts = CONFIG.tileSize;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.ceil(dist / (ts / 3));
    for (let i = 1; i < steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps;
      const c = Math.floor(x / ts);
      const r = Math.floor(y / ts);
      if (this.room.isWall(c, r) || this.closedDoors.has(r * 100000 + c)) return false;
    }
    return true;
  }

  protected makeAiWorld(): AiWorld {
    const base = super.makeAiWorld();
    const ts = CONFIG.tileSize;
    const clearance = CONFIG.pathfinding.clearance;
    return {
      ...base,
      los: (a, b) => this.tileLos(a, b),
      findPath: (from, to) => findPath(this.room, this.loadedWalls, ts, from, to, clearance),
      findCover: (from, threat, radius) =>
        findCover(from, threat, radius, {
          tileSize: ts,
          isFloor: (c, r) => c >= 0 && r >= 0 && c < this.room.cols && r < this.room.rows && !this.room.isWall(c, r),
          los: (a, b) => this.tileLos(a, b),
          reachable: (a, b) => !!findPath(this.room, this.loadedWalls, ts, a, b, clearance),
        }),
    };
  }

  // ---------------------------------------------------------------- loot, the zone, wells and the stall

  protected createObjective(): void {
    const ts = CONFIG.tileSize;
    const z = this.map.zone;
    this.zoneGfx = this.add.graphics().setDepth(1.5);
    this.zoneGfx.lineStyle(3, 0x8fe388, 0.8).strokeRect(z.x * ts, z.y * ts, z.w * ts, z.h * ts);
    this.zoneGfx.fillStyle(0x8fe388, 0.08).fillRect(z.x * ts, z.y * ts, z.w * ts, z.h * ts);
    for (const c of this.map.containers) this.containers.push({ c, view: null, searched: false });
    for (const [x, y] of this.map.wells) {
      this.add.circle((x + 0.5) * ts, (y + 0.5) * ts, 10, 0x4fa3d1, 0.9).setStrokeStyle(2, 0x1d4e6b).setDepth(2);
    }
    if (this.map.stall) {
      const [x, y] = this.map.stall;
      this.add.rectangle((x + 0.5) * ts, (y + 0.5) * ts, 20, 20, 0x5fb39b, 0.9).setStrokeStyle(2, 0xffffff).setDepth(2);
    }
    this.panelText = this.add
      .text(CONFIG.view.width - 8, 60, '', { fontFamily: 'monospace', fontSize: '13px', color: '#e8ecf1', backgroundColor: '#000000cc' })
      .setPadding(10, 8, 10, 8)
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1002)
      .setVisible(false);
    this.hazeRect = this.add.rectangle(0, 0, CONFIG.view.width, CONFIG.view.height, 0xc8a165, 0).setOrigin(0).setScrollFactor(0).setDepth(978);
    for (const p of this.map.pois) {
      this.mapLabels.push(
        this.add.text(0, 0, POI_BY_ID[p.id].name, { fontFamily: 'monospace', fontSize: '11px', color: '#ffd34d' }).setScrollFactor(0).setDepth(992).setVisible(false),
      );
    }
    // Rumors bought for today.
    const rumorRng = new Rng(parseSeed(`${this.map.seed}|rumor`));
    if (this.run.rumors.includes('scout') && this.map.pois.length) this.discovered.add(rumorRng.pick(this.map.pois).id);
    this.updateStreaming(true);
  }

  private addContainerView(c: Container): ContainerView {
    const cv: ContainerView = { c, view: null, searched: false };
    this.containers.push(cv);
    this.drawContainer(cv);
    return cv;
  }

  private drawContainer(cv: ContainerView): void {
    const ts = CONFIG.tileSize;
    const c = cv.c;
    const color = c.kind === 'locked' ? 0x6d4c41 : c.kind === 'body' ? 0x3e2723 : 0x9c7a54;
    cv.view = this.add
      .rectangle((c.tile[0] + 0.5) * ts, (c.tile[1] + 0.5) * ts, c.kind === 'body' ? 14 : 18, c.kind === 'body' ? 14 : 18, color, c.kind === 'body' ? 0.6 : 1)
      .setStrokeStyle(2, c.kind === 'locked' ? 0xffd34d : 0x2b1d12)
      .setDepth(c.kind === 'body' ? 2.5 : 2)
      .setAlpha(cv.searched ? (c.items.length ? 0.85 : 0.35) : 1);
  }

  private cvPos(cv: ContainerView): Vec2 {
    const ts = CONFIG.tileSize;
    return { x: (cv.c.tile[0] + 0.5) * ts, y: (cv.c.tile[1] + 0.5) * ts };
  }

  protected createCivilians(): void {
    // Nobody lives out here.
  }

  protected setupModifiers(rooms: number): void {
    super.setupModifiers(rooms);
    setLoop('ambience', null);
  }

  protected showBriefing(): void {
    const f = this.forecast;
    const site = this.map.site.name;
    const small = this.map.grid < CONFIG.extraction.raid.grid ? '  (small map: tier 1 only)' : '';
    const text = this.add
      .text(
        CONFIG.view.width / 2,
        70,
        `DAY ${this.run.day}: ${site.toUpperCase()}${small}\n${f.weather.name} · ${f.time}\n` +
          'Scavenge, then come back here. Hold E in the green zone to call the pickup.',
        { fontFamily: 'monospace', fontSize: '15px', color: '#ffffff', align: 'center', backgroundColor: '#000000aa' },
      )
      .setPadding(16, 10, 16, 10)
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.tweens.add({ targets: text, alpha: 0, delay: 5000, duration: 600, onComplete: () => text.destroy() });
  }

  // ---------------------------------------------------------------- input

  protected setupInput(): void {
    super.setupInput();
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    kb.addKey(K.UP).on('down', () => this.panelMove(0, -1));
    kb.addKey(K.DOWN).on('down', () => this.panelMove(0, 1));
    kb.addKey(K.LEFT).on('down', () => this.panelMove(-1, 0));
    kb.addKey(K.RIGHT).on('down', () => this.panelMove(1, 0));
    kb.addKey(K.SPACE).on('down', () => this.panelAct(false));
    kb.addKey(K.ENTER).on('down', () => this.panelAct(true));
    kb.addKey(K.H).on('down', () => this.drinkCanteen());
    kb.addKey(K.U).on('down', () => this.useBandage());
    kb.addKey(K.F).on('down', () => this.fastPickup());
  }

  protected walkAway(): void {
    if (this.resultShown) return;
    if (this.panel) {
      this.closePanel();
      return;
    }
    if (this.elapsed - this.escArmedAt > 2) {
      this.escArmedAt = this.elapsed;
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, 'Esc again to abandon the raid (counts as dying)', '#ffa23d');
      return;
    }
    this.endRaid('died', 'Abandoned the raid');
  }

  // ---------------------------------------------------------------- interactions

  protected interaction(): ReturnType<GameScene['interaction']> {
    const a = this.raidAct();
    return a ? { kind: 'raid', at: a.at, seconds: a.seconds } : null;
  }

  private raidAct(): RaidAct | null {
    if (!this.player.alive || this.outcome) return null;
    const ts = CONFIG.tileSize;
    const reach = CONFIG.extraction.raid.interactTiles * ts;
    const p = this.player.pos;
    const near = (q: Vec2) => Math.hypot(q.x - p.x, q.y - p.y) <= reach;
    const tile = (t: [number, number]): Vec2 => ({ x: (t[0] + 0.5) * ts, y: (t[1] + 0.5) * ts });
    const who = this.enemies.find((e) => e.guard.char.alive && e.guard.state !== 'tied' && (e.guard.state === 'surrender' || e.guard.char.downFor > 0) && near(e.guard.char.pos));
    if (who) return { kind: 'tie', at: who.guard.char.pos, seconds: CONFIG.morale.tieSeconds, who };
    const cv = this.containers
      .filter((x) => x.view && near(this.cvPos(x)))
      .sort((a, b) => Math.hypot(this.cvPos(a).x - p.x, this.cvPos(a).y - p.y) - Math.hypot(this.cvPos(b).x - p.x, this.cvPos(b).y - p.y))[0];
    if (cv) return cv.searched ? { kind: 'open', at: this.cvPos(cv), seconds: 0.05, cv } : { kind: 'search', at: this.cvPos(cv), seconds: CONFIG.extraction.raid.searchSeconds, cv };
    if (this.map.stall && near(tile(this.map.stall))) return { kind: 'stall', at: tile(this.map.stall), seconds: 0.05 };
    const well = this.map.wells.find((w) => near(tile(w)));
    if (well && this.canteens().length) return { kind: 'refill', at: tile(well), seconds: 1.5 };
    if (!this.called && this.inZone()) return { kind: 'call', at: { ...p }, seconds: CONFIG.extraction.raid.callSeconds };
    return null;
  }

  protected updateObjective(dt: number): void {
    const act = this.raidAct();
    this.holdGfx.clear();
    if (!this.interactHeld()) this.holdLatch = false;
    if (act && this.interactHeld() && !this.holdLatch) {
      this.holdTime += dt;
      const t = Math.min(1, this.holdTime / act.seconds);
      this.holdGfx.lineStyle(4, 0xffffff, 0.9);
      this.holdGfx.beginPath();
      this.holdGfx.arc(act.at.x, act.at.y, 20, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      this.holdGfx.strokePath();
      if (t >= 1) {
        this.holdTime = 0;
        this.holdLatch = true;
        this.doAct(act);
      }
    } else {
      this.holdTime = 0;
      if (act) this.holdGfx.lineStyle(2, 0xffffff, 0.35).strokeCircle(act.at.x, act.at.y, 20);
    }
    // Walking off closes the panel.
    if (this.panel) {
      const at = this.panel.cv ? this.cvPos(this.panel.cv) : this.map.stall ? { x: (this.map.stall[0] + 0.5) * CONFIG.tileSize, y: (this.map.stall[1] + 0.5) * CONFIG.tileSize } : this.player.pos;
      if (Math.hypot(at.x - this.player.pos.x, at.y - this.player.pos.y) > CONFIG.extraction.raid.interactTiles * CONFIG.tileSize * 1.6) this.closePanel();
    }
  }

  private doAct(act: RaidAct): void {
    switch (act.kind) {
      case 'tie':
        this.tieUp(act.who);
        break;
      case 'search':
      case 'open': {
        const cv = act.cv;
        if (cv.c.kind === 'locked' && !cv.searched) {
          const key = this.pack.findIndex((it) => it.kind === 'loot' && it.id === 'key');
          if (key < 0) {
            this.floatText({ x: this.cvPos(cv).x, y: this.cvPos(cv).y - 16 }, 'Locked: a boss carries the key', '#ffd34d');
            return;
          }
          this.pack.splice(key, 1);
          this.floatText({ x: this.cvPos(cv).x, y: this.cvPos(cv).y - 16 }, 'Unlocked', '#ffd34d');
        }
        cv.searched = true;
        cv.view?.setAlpha(cv.c.items.length ? 0.85 : 0.35);
        sfx.latch?.();
        this.openPanel('loot', cv);
        break;
      }
      case 'stall':
        this.openPanel('stall');
        break;
      case 'refill':
        for (const c of this.canteens()) c.sips = canteenCapacity(this.run);
        this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 20 }, 'Canteen filled', '#4fa3d1');
        break;
      case 'call':
        this.callPickup();
        break;
    }
  }

  // ---------------------------------------------------------------- the loot panel

  private openPanel(kind: 'loot' | 'stall', cv?: ContainerView): void {
    this.panel = { kind, cv, col: 0, sel: 0 };
    this.renderPanel();
  }

  private closePanel(): void {
    this.panel = null;
    this.panelText.setVisible(false);
  }

  private stallStock(): { name: string; price: number; item: () => Item }[] {
    const out: { name: string; price: number; item: () => Item }[] = [
      { name: 'Bandages', price: Math.round(LOOT_BY_ID.bandage.value * STALL_MARKUP), item: () => ({ uid: this.uid(), kind: 'loot', id: 'bandage' }) },
    ];
    for (const g of Object.values(this.guns)) {
      if (!g) continue;
      const key = ammoFor(g.build);
      const rounds = g.stats.caliber.family === 'shotgun' ? 12 : 30;
      const probe: Item = { uid: '', kind: 'ammo', id: key, rounds };
      out.push({ name: `${rounds} rds ${g.stats.caliber.name} ${AMMO_VARIANTS[g.build.ammo]?.short ?? ''}`, price: Math.round(itemValue(probe) * STALL_MARKUP), item: () => ammoItem(this.run, key, rounds) });
    }
    return out;
  }

  private panelLists(): { left: string[]; right: string[] } {
    const pack = this.pack.map((it) => `${itemName(it).slice(0, 28).padEnd(28)} ${String(itemSlots(it))}s  $${itemValue(it)}`);
    if (!this.panel) return { left: [], right: pack };
    if (this.panel.kind === 'stall') {
      return {
        left: this.stallStock().map((s) => `${s.name.padEnd(28)} $${s.price}`),
        right: this.pack.map((it) => `${itemName(it).slice(0, 28).padEnd(28)} sell $${Math.round(itemValue(it) * CONFIG.extraction.smugglerBuyRate)}`),
      };
    }
    const items = this.panel.cv?.c.items ?? [];
    return { left: items.map((it) => `${itemName(it).slice(0, 28).padEnd(28)} ${String(itemSlots(it))}s  $${itemValue(it)}`), right: pack };
  }

  private renderPanel(): void {
    const p = this.panel;
    if (!p) return;
    const { left, right } = this.panelLists();
    const cap = backpackCapacity(this.run);
    const used = slotsUsed(this.pack);
    const title = p.kind === 'stall' ? `SMUGGLERS' STALL  (cash $${Math.floor(this.run.cash)}, banked today $${this.banked})` : p.cv?.c.kind === 'body' ? 'BODY' : p.cv?.c.kind === 'locked' ? 'LOCKED CACHE' : 'CRATE';
    const mark = (col: number, i: number) => (p.col === col && p.sel === i ? '>' : ' ');
    const lines = [
      title,
      '',
      p.kind === 'stall' ? 'For sale:' : 'In here:',
      ...(left.length ? left.map((l, i) => `${mark(0, i)} ${l}`) : ['  (empty)']),
      '',
      `Backpack ${used}/${cap} slots${used > CONFIG.extraction.freeSlots ? `  (-${Math.round((1 - loadSpeedMul(used, CONFIG.extraction.freeSlots, CONFIG.extraction.slotSpeedPenalty)) * 100)}% speed)` : ''}:`,
      ...(right.length ? right.map((l, i) => `${mark(1, i)} ${l}`) : ['  (empty)']),
      '',
      p.kind === 'stall' ? 'Arrows choose  Space buy / sell  Esc close' : 'Arrows choose  Space take / drop  Enter take all  Esc close',
    ];
    this.panelText.setText(lines.join('\n')).setVisible(true);
  }

  private panelMove(dx: number, dy: number): void {
    const p = this.panel;
    if (!p) return;
    const { left, right } = this.panelLists();
    if (dx) {
      p.col = dx < 0 ? 0 : 1;
      p.sel = 0;
    }
    const len = p.col === 0 ? left.length : right.length;
    p.sel = len ? (p.sel + dy + len) % len : 0;
    this.renderPanel();
  }

  private panelAct(all: boolean): void {
    const p = this.panel;
    if (!p || this.resultShown) return;
    const cap = backpackCapacity(this.run);
    if (p.kind === 'stall') {
      if (p.col === 0) {
        const s = this.stallStock()[p.sel];
        if (!s) return;
        if (this.run.cash < s.price) return this.say('Not enough cash');
        const it = s.item();
        if (slotsUsed(this.pack) + itemSlots(it) > cap) return this.say('Backpack full');
        this.run.cash -= s.price;
        this.takeItem(it);
        saveXRun(this.run);
      } else {
        const it = this.pack[p.sel];
        if (!it || it.loaner) return;
        const price = Math.round(itemValue(it) * CONFIG.extraction.smugglerBuyRate);
        this.pack.splice(p.sel, 1);
        // Banked on the spot: safe even if you die on the way back.
        this.run.cash += price;
        this.banked += price;
        saveXRun(this.run);
        sfx.cash();
      }
      this.panelMove(0, 0);
      return;
    }
    const items = p.cv?.c.items;
    if (!items) return;
    if (p.col === 0 || all) {
      const take = all ? [...items] : items[p.sel] ? [items[p.sel]] : [];
      for (const it of take) {
        if (slotsUsed(this.pack) + itemSlots(it) > cap) {
          this.say('Backpack full');
          break;
        }
        items.splice(items.indexOf(it), 1);
        this.takeItem(it);
      }
    } else {
      // Drop from the backpack into the container.
      const it = this.pack[p.sel];
      if (it && !it.loaner) {
        this.pack.splice(p.sel, 1);
        items.push(it);
        this.dropFromGun(it);
      }
    }
    sfx.gear?.();
    this.panelMove(0, 0);
  }

  /** Into the backpack. Ammo for a gun you carry goes straight into its reserve. */
  private takeItem(it: Item): void {
    this.pack.push(it);
    if (it.kind === 'ammo') {
      for (const g of Object.values(this.guns)) if (g && ammoFor(g.build) === it.id) g.gun.reserve += it.rounds ?? 0;
    }
    if (it.kind === 'loot' && it.id === 'medkit') {
      if (!this.gadget) this.gadget = 'medkit';
      if (this.gadget === 'medkit') this.gadgetLeft += 1;
    }
    if (it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'mapFragment') {
      for (const p of this.map.pois) this.discovered.add(p.id);
      this.say('The map fragment shows every POI (M)');
    }
  }

  private dropFromGun(it: Item): void {
    if (it.kind === 'ammo') {
      for (const g of Object.values(this.guns)) if (g && ammoFor(g.build) === it.id) g.gun.reserve = Math.max(0, g.gun.reserve - (it.rounds ?? 0));
    }
    if (it.kind === 'loot' && it.id === 'medkit' && this.gadget === 'medkit') this.gadgetLeft = Math.max(0, this.gadgetLeft - 1);
  }

  private say(text: string): void {
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, text, '#ffd34d');
  }

  private uid(): string {
    this.run.nextUid += 1;
    return `r${this.run.nextUid.toString(36)}`;
  }

  // ---------------------------------------------------------------- canteen, bandages

  private canteens(): Item[] {
    return this.pack.filter((it) => it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen');
  }

  private drinkCanteen(): void {
    const c = this.canteens().find((x) => (x.sips ?? 0) > 0);
    if (!c) return this.say(this.canteens().length ? 'Canteen empty: find a well' : 'No canteen');
    c.sips = (c.sips ?? 0) - 1;
    this.sipsTaken++;
    this.heat = drink(this.heat, CONFIG.extraction.heat);
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 20 }, `Sip (${c.sips} left)`, '#4fa3d1');
  }

  private useBandage(): void {
    const i = this.pack.findIndex((it) => it.kind === 'loot' && it.id === 'bandage');
    if (i < 0) return this.say('No bandages');
    this.pack.splice(i, 1);
    this.bandagesUsed++;
    this.player.wounds.bleed = 0;
    this.player.wounds.torso = Math.max(0, this.player.wounds.torso - 1);
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 20 }, 'Bandaged', '#8fe388');
  }

  // ---------------------------------------------------------------- extraction

  private inZone(): boolean {
    const ts = CONFIG.tileSize;
    const z = this.map.zone;
    const p = this.player.pos;
    return p.x >= z.x * ts && p.x <= (z.x + z.w) * ts && p.y >= z.y * ts && p.y <= (z.y + z.h) * ts;
  }

  private zoneCentre(): Vec2 {
    const ts = CONFIG.tileSize;
    const z = this.map.zone;
    return { x: (z.x + z.w / 2) * ts, y: (z.y + z.h / 2) * ts };
  }

  private callPickup(): void {
    const X = CONFIG.extraction.raid;
    this.called = true;
    this.pickupLeft = X.pickupSeconds;
    const c = this.zoneCentre();
    this.flare?.destroy();
    this.flare = this.add.circle(c.x, c.y, 14, 0xff4040, 0.9).setDepth(6);
    this.tweens.add({ targets: this.flare, scale: { from: 0.8, to: 1.6 }, alpha: { from: 0.95, to: 0.4 }, yoyo: true, repeat: -1, duration: 500 });
    this.blastLight?.(c, 0xff5050);
    sfx.event('flare');
    // The flare draws every squad nearby.
    const r = X.flareRadius * CONFIG.tileSize;
    for (const e of this.enemies) {
      if (!e.guard.char.alive || isBroken(e.guard) || e.guard.type.neutral) continue;
      if (Math.hypot(e.guard.char.pos.x - c.x, e.guard.char.pos.y - c.y) <= r) makeAlert(e.guard, c, false);
    }
    this.refreshActive();
    this.say(`Pickup called: ${X.pickupSeconds}s. F: fast pickup ($${CONFIG.extraction.fastPickupPrice})`);
  }

  private fastPickup(): void {
    if (!this.called || this.outcome) return;
    const X = CONFIG.extraction;
    if (this.pickupLeft <= X.raid.fastPickupSeconds) return;
    if (this.run.cash < X.fastPickupPrice) return this.say(`Fast pickup costs $${X.fastPickupPrice}`);
    this.run.cash -= X.fastPickupPrice;
    saveXRun(this.run);
    this.pickupLeft = X.raid.fastPickupSeconds;
    this.say('Fast pickup paid');
    sfx.cash();
  }

  // ---------------------------------------------------------------- the frame

  /** Dev-only (?auto=die|extract): play out a raid's end without input, for headless checks. */
  private devAuto(): void {
    if (!import.meta.env.DEV) return;
    const auto = new URLSearchParams(window.location.search).get('auto');
    if (!auto) return;
    this.devFrames += 1;
    if (this.resultShown) {
      if (this.devFrames > 0) this.devFrames = -3; // a few frames on the result, then report
      else if (this.devFrames === 0) this.reportToRun();
      return;
    }
    if (this.devFrames < 20) return;
    if (auto === 'die' && this.player.alive) {
      this.player.wounds.arm = 1;
      this.player.alive = false;
      this.player.deathCause = 'Dev: shot in the chest';
    }
    if (auto === 'extract') {
      // Search the nearest crate, take everything, then call and wait out the pickup.
      const cv = this.containers.find((c) => !c.searched && c.view);
      if (cv && !this.called) {
        cv.searched = true;
        this.openPanel('loot', cv);
        this.panelAct(true);
        this.closePanel();
        this.callPickup();
        this.pickupLeft = 0.5;
      }
    }
  }

  update(time: number, deltaMs: number): void {
    super.update(time, deltaMs);
    this.devAuto();
    if (this.resultShown) return;
    const dt = Math.min(deltaMs, 100) / 1000;
    this.streamTimer -= dt;
    if (this.streamTimer <= 0) {
      this.streamTimer = 0.3;
      this.updateStreaming();
    }
    this.activeTimer -= dt;
    if (this.activeTimer <= 0) {
      this.activeTimer = 0.4;
      this.refreshActive();
      this.discover();
    }
    this.updateHeat(dt);
    this.updateStorm();
    this.updateVisibility(dt);
    this.updateBodies();
    this.updateWaves(dt);
    this.enemyFlashbangs(dt);
    if (this.called) {
      this.pickupLeft -= dt;
      if (this.pickupLeft <= 0) {
        this.called = false;
        this.flare?.destroy();
        this.flare = null;
        if (this.player.alive && this.inZone()) {
          this.endRaid('extracted');
          return;
        }
        this.say('The truck left without you. Call again.');
      }
    }
    if (this.elapsed >= this.closeAt && !this.outcome) this.endRaid('died', this.stormOn ? 'Lost in the sandstorm when the pickups stopped' : 'Left behind when the raid closed');
    if (this.panel) this.renderPanel();
  }

  private discover(): void {
    const ts = CONFIG.tileSize;
    const reach = CONFIG.extraction.raid.chunkTiles * ts;
    for (const p of this.map.pois) {
      const c = { x: (p.rect.x + p.rect.w / 2) * ts, y: (p.rect.y + p.rect.h / 2) * ts };
      if (Math.hypot(c.x - this.player.pos.x, c.y - this.player.pos.y) <= reach) this.discovered.add(p.id);
    }
  }

  private updateHeat(dt: number): void {
    const X = CONFIG.extraction;
    const ts = CONFIG.tileSize;
    const p = this.player.pos;
    const c = Math.floor(p.x / ts);
    const r = Math.floor(p.y / ts);
    const W = this.map.rows[0].length;
    const shade = this.map.shade[r * W + c] === 1 || this.map.rows[r]?.[c] === '.' || this.map.rows[r]?.[c] === 'D';
    const noHeat = this.map.noHeat.some((h) => c >= h.x && c < h.x + h.w && r >= h.y && r < h.y + h.h);
    const speed = Math.hypot(this.playerBody.velocity.x, this.playerBody.velocity.y);
    const armorTier = Math.max(0, ...Object.values(this.player.armor).map((a) => (a ? (ARMOR_BY_ID[a.id]?.tier ?? 0) : 0)));
    const rate = heatRate(
      {
        moving: speed < 10 ? 'still' : this.sprinting ? 'sprint' : 'walk',
        shade,
        noHeat,
        timeMul: X.time[this.forecast.time].heat,
        weatherMul: this.forecast.weather.heat,
        scorchingMidday: !!this.forecast.weather.scorching && this.forecast.time === 'midday',
        armorTier,
      },
      X.heat,
    );
    const wasStroke = this.heat.stroke;
    this.heat = stepHeat(this.heat, rate, dt, X.heat);
    if (this.heat.stroke && !wasStroke) {
      this.say('HEATSTROKE: find shade, drink (H)');
      sfx.event('heat_warning');
    }
    const fx = heatEffects(this.heat, X.heat);
    this.hazeRect.setFillStyle(0xffe0b0, 1);
    this.hazeRect.setAlpha(fx.blur ? 0.22 + 0.05 * Math.sin(this.elapsed * 3) : 0);
  }

  protected extraSpeedMul(): number {
    const X = CONFIG.extraction;
    const fx = heatEffects(this.heat, X.heat);
    let mul = loadSpeedMul(slotsUsed(this.pack), X.freeSlots, X.slotSpeedPenalty) * fx.speedMul;
    if (this.sprinting && fx.sprintShare < 1) {
      const s = CONFIG.player.sprintMul;
      mul *= (1 + (s - 1) * fx.sprintShare) / s; // tired: less of the sprint bonus
    }
    return mul;
  }

  protected extraSwayMul(): number {
    return heatEffects(this.heat, CONFIG.extraction.heat).swayMul;
  }

  protected extraVisionMul(): number {
    // Night (the blackout rules): what your light shows, cut by the storm.
    return this.stormOn ? CONFIG.extraction.storm.sightMul : 1;
  }

  /**
   * Out in the open you see all round you; walls still hide what is behind them. How far depends
   * on the weather, the time of day, dust gusts and storms. At night the blackout rules apply.
   */
  protected visionCfg(): VisionConfig {
    if (this.darkRT) return super.visionCfg();
    const ts = CONFIG.tileSize;
    return { fov: Math.PI * 2, range: this.vis * ts, nearRadius: this.vis * ts, rayStep: (2 * Math.PI) / 180 };
  }

  /** Tiles you can see right now. */
  private visibility(): number {
    const V = CONFIG.extraction.visibility;
    let v = (V.weather[this.forecast.weather.id] ?? V.clear) * (V.time[this.forecast.time] ?? 1);
    // A dust gust: rolls in, hangs, clears.
    if (this.elapsed < this.gust.until) {
      const g = V.gusts;
      const k = Math.min(1, (this.elapsed - this.gust.start) / g.ramp, (this.gust.until - this.elapsed) / g.ramp);
      v *= 1 - (1 - g.mul) * Math.max(0, k);
    }
    if (this.stormOn) v = Math.min(v, V.storm);
    if (this.heat.stroke) v *= 0.75;
    return Math.max(3, v);
  }

  private updateVisibility(dt: number): void {
    const V = CONFIG.extraction.visibility;
    // Gusts on windy, dusty and scorching days.
    if ((V.gustWeather as readonly string[]).includes(this.forecast.weather.id) && this.elapsed >= this.gust.next) {
      const len = this.rng2.range(V.gusts.last[0], V.gusts.last[1]);
      this.gust = { start: this.elapsed, until: this.elapsed + len, next: this.elapsed + len + this.rng2.range(V.gusts.every[0], V.gusts.every[1]) };
      this.say('A dust gust rolls in');
    }
    this.vis = this.visibility();
    // Guards squint into the same dust.
    if (!this.darkRT) {
      const share = Math.max(V.guardMin, Math.min(1, this.vis / V.clear));
      for (const e of this.enemies) e.guard.type.sightRange = e.baseSight * share;
    }
    this.drawHaze(dt);
  }

  /** Sandy haze past what you can see, and dust blowing across the screen in wind and storms. */
  private drawHaze(dt: number): void {
    const V = CONFIG.extraction.visibility;
    const { width: W, height: H } = CONFIG.view;
    const ts = CONFIG.tileSize;
    if (!this.hazeRT) {
      this.hazeRT = this.add.renderTexture(0, 0, W, H).setOrigin(0).setScrollFactor(0).setDepth(977);
      this.hazeBrush = this.make.image({ key: this.textures.exists(LIGHT_KEY) ? LIGHT_KEY : '__WHITE' }, false);
      this.dustGfx = this.add.graphics().setScrollFactor(0).setDepth(977.5);
    }
    const rt = this.hazeRT;
    rt.clear();
    const thick = 1 - Math.min(1, this.vis / V.clear);
    if (thick > 0.02 && !this.darkRT) {
      rt.fill(V.haze, V.hazeMax * Math.min(1, 0.35 + thick));
      const cam = this.cameras.main;
      const p = { x: this.player.pos.x - cam.worldView.x, y: this.player.pos.y - cam.worldView.y };
      const brush = this.hazeBrush!;
      const size = (brush.width || 128) as number;
      brush.setScale((this.vis * ts * 2.4) / size).setPosition(p.x, p.y);
      rt.erase(brush);
      rt.erase(brush); // twice: a clear middle with a soft edge
    }
    // Blowing dust.
    const blowing = this.stormOn ? 1 : this.elapsed < this.gust.until ? 0.6 : this.forecast.weather.id === 'windy' || this.forecast.weather.id === 'dusty' ? 0.25 : 0;
    const g = this.dustGfx;
    g.clear();
    const want = Math.round(140 * blowing);
    while (this.dust.length < want) this.dust.push({ x: Math.random() * W, y: Math.random() * H, len: 6 + Math.random() * 18, speed: 220 + Math.random() * 260 });
    this.dust.length = Math.min(this.dust.length, want);
    g.lineStyle(1, 0xe8cf98, 0.35 + 0.3 * blowing);
    for (const d of this.dust) {
      d.x += d.speed * dt;
      d.y += d.speed * 0.18 * dt;
      if (d.x > W + 20) {
        d.x = -20;
        d.y = Math.random() * H;
      }
      if (d.y > H) d.y = 0;
      g.lineBetween(d.x, d.y, d.x - d.len, d.y - d.len * 0.18);
    }
  }

  private updateStorm(): void {
    const X = CONFIG.extraction;
    const phase = stormPhase(this.elapsed, this.forecast.stormAt, X.storm);
    if (phase === 'warning' && !this.stormWarned) {
      this.stormWarned = true;
      this.banner.setText('SANDSTORM IN 60 SECONDS\nThe pickups stop 3 minutes after it hits').setFontSize(18).setColor('#ffd34d').setVisible(true);
      this.time.delayedCall(3500, () => !this.resultShown && this.banner.setVisible(false));
      sfx.event('wind');
      sfx.event('heat_warning');
    }
    if (phase === 'storm' && !this.stormOn) {
      this.stormOn = true;
      this.say('The sandstorm hits: you can barely see');
      sfx.event('sandstorm');
      setLoop('ambience', 'sandstorm');
    }
  }

  protected emitNoise(n: Noise): void {
    super.emitNoise(this.stormOn ? { ...n, radius: n.radius * CONFIG.extraction.storm.noiseMul } : n);
  }

  protected fireShot(shooter: Character, s: WeaponStats, spreadDeg: number, sway: number): void {
    super.fireShot(shooter, s, this.stormOn ? spreadDeg * CONFIG.extraction.storm.spreadMul : spreadDeg, sway);
  }

  /** The dead (and the tied) can be searched: their gun, their armor, what they carried. */
  private updateBodies(): void {
    const ts = CONFIG.tileSize;
    for (const e of this.enemies) {
      const m = this.meta.get(e);
      if (!m || m.bodied) continue;
      const c = e.guard.char;
      const dead = !c.alive && c.deathCause !== 'escaped';
      if (!dead && e.guard.state !== 'tied') continue;
      m.bodied = true;
      const f = FACTIONS_X[m.faction];
      const items: Item[] = [];
      const gun = weaponItem(this.run, presetBuild(m.preset), ENEMY_WEAPONS[m.preset].name);
      items.push(gun);
      items.push(ammoItem(this.run, ammoFor(gun.build!), this.rng2.int(10, 40)));
      for (const piece of Object.values(c.armor)) if (piece && piece.durability > 0) items.push(armorItem(this.run, piece.id, piece.durability));
      items.push(...rollContainer(f.loot, 1, this.rng2, this.run));
      if (m.boss) items.push(...bossDrop(m.boss, this.run));
      const tile: [number, number] = [Math.floor(c.pos.x / ts), Math.floor(c.pos.y / ts)];
      this.addContainerView({ id: `body${this.containers.length}`, tile, items, kind: 'body' });
    }
  }

  private updateWaves(dt: number): void {
    void dt;
    const X = CONFIG.extraction;
    if (this.elapsed < X.raid.calmSeconds) return;
    const anyAlert = this.enemies.some((e) => e.guard.char.alive && e.guard.state === 'alert' && !e.guard.type.neutral);
    const loud = this.loudShots - this.loudSeen;
    this.loudSeen = this.loudShots;
    const size = stepWaves(this.waves, anyAlert, loud, this.elapsed, X.reinforcements);
    if (size > 0) this.sendWave(size);
  }

  /**
   * A squad comes in from the direction of the nearest map edge, just outside what you can see
   * (the map edge itself is not loaded on a map this size), heading for where you were last heard.
   */
  private sendWave(size: number): void {
    const ts = CONFIG.tileSize;
    const W = this.room.cols;
    const H = this.room.rows;
    const p = this.player.pos;
    const pc = Math.floor(p.x / ts);
    const pr = Math.floor(p.y / ts);
    const dirs: [number, number, number][] = [
      [-1, 0, pc],
      [1, 0, W - pc],
      [0, -1, pr],
      [0, 1, H - pr],
    ];
    const [dx, dy] = dirs.sort((a, b) => a[2] - b[2])[0];
    const reach = Math.round(this.map.chunk * 0.6);
    const ex = Math.max(2, Math.min(W - 3, pc + dx * reach));
    const ey = Math.max(2, Math.min(H - 3, pr + dy * reach));
    const ring = CONFIG.extraction.rings[CONFIG.extraction.rings.length - 1];
    const ids = Object.keys(ring.factions);
    const faction = this.rng2.weighted(ids, (k) => ring.factions[k]) as FactionId;
    let spawned = 0;
    for (let i = 0; i < size * 8 && spawned < size; i++) {
      const c = Math.max(1, Math.min(W - 2, ex + this.rng2.int(-5, 5)));
      const r = Math.max(1, Math.min(H - 2, ey + this.rng2.int(-5, 5)));
      if (this.room.isWall(c, r)) continue;
      const e = this.spawnRaider(faction, { x: (c + 0.5) * ts, y: (r + 0.5) * ts }, 0, [], this.rng2);
      makeAlert(e.guard, { ...p }, false);
      spawned++;
    }
    if (spawned) this.say(`Reinforcements: ${FACTIONS_X[faction].name} (${spawned})`);
    this.refreshActive();
  }

  /** The Miners' Syndicate throw flashbangs at where they last saw you. */
  private enemyFlashbangs(dt: number): void {
    const ts = CONFIG.tileSize;
    for (const e of this.enemies) {
      const m = this.meta.get(e);
      const g = e.guard;
      if (!m || !g.type.flashbangs || !g.char.alive || !this.activeSet.has(e)) continue;
      m.flashCooldown = Math.max(0, m.flashCooldown - dt);
      if (g.state !== 'alert' || g.seesTarget || !g.lastKnown || m.flashCooldown > 0) continue;
      const d = Math.hypot(g.lastKnown.x - g.char.pos.x, g.lastKnown.y - g.char.pos.y);
      if (d > 9 * ts || d < 3 * ts) continue;
      m.flashCooldown = 14;
      const view = this.add.circle(g.char.pos.x, g.char.pos.y, 4, 0xe0e0e0).setStrokeStyle(1, 0x000000).setDepth(6);
      const at = { ...g.lastKnown };
      this.tweens.add({ targets: view, x: at.x, y: at.y, duration: 450, ease: 'Quad.easeOut' });
      this.grenades.push({ id: this.grenadeSeq++, from: { ...g.char.pos }, kind: 'flash', pos: at, fuse: CONFIG.gadgets.flash.fuse, view, thrower: g.char });
    }
  }

  // ---------------------------------------------------------------- HUD and map

  protected updateHud(): void {
    const X = CONFIG.extraction;
    const g = this.guns[this.hand];
    const name = this.hand === 'primary' ? '1 Primary' : '2 Secondary';
    const gunLine = g
      ? `${name} ${g.stats.caliber.name} ${AMMO_VARIANTS[g.stats.ammo]?.short ?? ''}  ${g.gun.mag}${g.gun.spare ? `+${g.gun.spare}` : ''}/${g.gun.reserve}${g.gun.reloading > 0 ? '  RELOADING' : ''}`
      : `${name}: none`;
    const w = this.player.wounds;
    const heat = Math.round(this.heat.heat);
    const heatTag = this.heat.stroke ? ' HEATSTROKE' : heat >= X.heat.swayAt ? ' shaky' : heat >= X.heat.tiredAt ? ' tired' : '';
    const used = slotsUsed(this.pack);
    const cap = backpackCapacity(this.run);
    const slow = used > X.freeSlots ? ` -${Math.round((1 - loadSpeedMul(used, X.freeSlots, X.slotSpeedPenalty)) * 100)}% speed` : '';
    const sips = this.canteens().reduce((s, c) => s + (c.sips ?? 0), 0);
    const bandages = this.pack.filter((it) => it.kind === 'loot' && it.id === 'bandage').length;
    const left = Math.max(0, this.closeAt - this.elapsed);
    const clock = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    const storm = this.stormOn ? '  SANDSTORM' : this.run.rumors.includes('storm') ? (this.forecast.stormAt !== null ? `  storm ~${Math.round(this.forecast.stormAt / 60)} min` : '  no storm') : '';
    const extract = this.called
      ? `PICKUP IN ${Math.ceil(this.pickupLeft)}s${this.inZone() ? '' : ' (get in the zone!)'}${this.pickupLeft > X.raid.fastPickupSeconds ? '  F fast' : ''}`
      : this.inZone()
        ? 'Hold E to call the pickup'
        : 'Extraction: the green zone at the centre';
    const loot = this.pack.filter((it) => !this.loadoutIn.pack.some((b) => b.uid === it.uid)).reduce((s, it) => s + itemValue(it), 0);
    this.hud.setText(
      [
        `${gunLine}  |  arm ${w.arm} leg ${w.leg}${w.stomach ? ` GUT ${w.stomach}` : ''}${w.bleed > 0 ? ' bleeding (U bandage)' : ''}`,
        `HEAT ${heat}/100${heatTag}  |  canteen ${sips} sips (H)  |  bandages ${bandages}  |  pack ${used}/${cap}${slow}  |  found $${loot}`,
        `${clock} left  |  ${this.forecast.time} · ${this.forecast.weather.name}${storm}  |  sight ${Math.round(this.vis)} tiles${this.elapsed < this.gust.until ? ' (gust)' : ''}  |  ${extract}  |  M map`,
      ].join('\n'),
    );
  }

  protected drawMap(): void {
    const g = this.mapGfx;
    g.clear();
    for (const l of this.mapLabels) l.setVisible(false);
    if (!this.mapOpen) return;
    const ts = CONFIG.tileSize;
    const W = this.room.widthPx;
    const H = this.room.heightPx;
    const size = Math.min(CONFIG.view.width - 80, CONFIG.view.height - 80);
    const scale = size / Math.max(W, H);
    const ox = (CONFIG.view.width - W * scale) / 2;
    const oy = (CONFIG.view.height - H * scale) / 2;
    g.fillStyle(0x000000, 0.85).fillRect(ox - 10, oy - 10, W * scale + 20, H * scale + 20);
    const C = this.map.chunk * ts;
    const ringColor = [0x2e4a2e, 0x3d4a2a, 0x4d3d22, 0x4d2622];
    for (const ch of this.map.chunks) {
      g.fillStyle(ringColor[Math.min(3, ch.ring)], 0.9).fillRect(ox + ch.cx * C * scale, oy + ch.cy * C * scale, C * scale - 1, C * scale - 1);
    }
    const z = this.map.zone;
    g.lineStyle(2, 0x8fe388, 1).strokeRect(ox + z.x * ts * scale, oy + z.y * ts * scale, z.w * ts * scale, z.h * ts * scale);
    this.map.pois.forEach((p, i) => {
      if (!this.discovered.has(p.id)) return;
      g.lineStyle(2, 0xffd34d, 1).strokeRect(ox + p.rect.x * ts * scale, oy + p.rect.y * ts * scale, p.rect.w * ts * scale, p.rect.h * ts * scale);
      this.mapLabels[i].setPosition(ox + p.rect.x * ts * scale + 3, oy + p.rect.y * ts * scale + 3).setText(`${POI_BY_ID[p.id].name} (T${POI_BY_ID[p.id].tier})`).setVisible(true);
    });
    // Rumors: patrols around the site, a boss.
    if (this.run.rumors.includes('patrol')) {
      g.fillStyle(0xff9f43, 1);
      for (const s of this.map.squads.filter((x) => x.ring === 1 && !x.poi)) for (const m of s.members) g.fillCircle(ox + (m.tile[0] + 0.5) * ts * scale, oy + (m.tile[1] + 0.5) * ts * scale, 2.5);
    }
    if (this.run.rumors.includes('boss')) {
      const s = this.map.squads.find((x) => x.members.some((m) => m.boss));
      const b = s?.members.find((m) => m.boss);
      if (b) {
        g.fillStyle(0xff4040, 1).fillCircle(ox + (b.tile[0] + 0.5) * ts * scale, oy + (b.tile[1] + 0.5) * ts * scale, 5);
      }
    }
    for (const cv of this.containers) {
      if (!cv.searched) continue;
      const p = this.cvPos(cv);
      g.fillStyle(0x888888, 1).fillRect(ox + p.x * scale - 1, oy + p.y * scale - 1, 2, 2);
    }
    g.fillStyle(0x4fc3f7, 1).fillCircle(ox + this.player.pos.x * scale, oy + this.player.pos.y * scale, 4);
  }

  // ---------------------------------------------------------------- the end

  protected checkEnd(): void {
    if (this.outcome) return;
    if (!this.player.alive) {
      sfx.death();
      setLoop('heart', null);
      this.endRaid('died', this.player.deathCause ?? 'Killed in the wasteland');
    }
  }

  private endRaid(outcome: 'extracted' | 'died', cause = ''): void {
    if (this.outcome) return;
    this.outcome = outcome;
    this.raidCause = cause;
    this.closePanel();
    this.resultShown = true;
    this.revealAll = true;
    this.updateVision();
    this.physics.pause();
    this.holdGfx.clear();
    setLoop('heart', null);
    const ok = outcome === 'extracted';
    if (ok) sfx.cash();
    const found = this.pack.filter((it) => !this.loadoutIn.pack.some((b) => b.uid === it.uid));
    const value = found.reduce((s, it) => s + itemValue(it), 0);
    const c = this.finalConduct();
    const cleared = this.poisCleared();
    const lines = [
      ok ? 'EXTRACTED' : 'YOU DIED',
      ok ? `${this.map.site.name}` : cause,
      '',
      `Loot carried    $${value}${ok ? '' : '  (lost)'}`,
      `POIs cleared    ${cleared}`,
      `Kills           ${c.combatantKills}${c.surrenders ? `   surrenders ${c.surrenders}` : ''}`,
      `Time            ${Math.floor(this.elapsed / 60)}:${String(Math.floor(this.elapsed % 60)).padStart(2, '0')}`,
      this.banked ? `Banked at stall $${this.banked}` : '',
      '',
      ok ? 'Enter: back to Redwell' : 'Enter: wake up at the clinic',
    ].filter((l) => l !== '');
    this.banner.setText(lines.join('\n')).setAlign('left').setFontSize(18).setColor(ok ? '#8fe388' : '#ff6b6b').setVisible(true);
    this.glassBehind(this.banner);
  }

  private poisCleared(): number {
    return this.map.pois.filter((p) => {
      const mine = this.containers.filter((cv) => cv.c.poi === p.id && cv.c.kind === 'crate');
      return mine.length > 0 && mine.every((cv) => cv.searched);
    }).length;
  }

  /** Enter on the result: write the raid back to the run and go home. */
  protected reportToRun(): void {
    const run = this.run;
    const out = this.loadoutAfter();
    const w = this.player.wounds;
    finishRaid(run, {
      extracted: this.outcome === 'extracted',
      cause: this.raidCause,
      loadout: out,
      wounds: { arm: w.arm, leg: w.leg, torso: w.torso, stomach: w.stomach },
      conduct: this.finalConduct(),
      banked: 0, // already paid into the run at the stall
      kills: this.finalConduct().combatantKills,
      poisCleared: this.poisCleared(),
      seconds: this.elapsed,
    });
    run.lastRaid && (run.lastRaid.banked = this.banked);
    saveXRun(run);
    this.scene.start('XHub');
  }

  /** The kit as it comes out: worn armor, the rounds left, medkits and bandages used, what you found. */
  private loadoutAfter(): Loadout {
    const l = structuredClone(this.loadoutIn);
    for (const kind of WEAPON_SLOTS) if (l[kind] && !this.guns[kind]) l[kind] = null; // dropped and left behind
    for (const [zone, it] of Object.entries(l.armor)) {
      const worn = this.player.armor[zone as keyof typeof this.player.armor];
      if (it && worn) it.durability = Math.max(0, worn.durability);
    }
    let pack = [...this.pack];
    // Ammo: what is left in the guns replaces the boxes for it (two guns on the same ammo add up).
    const left = new Map<string, number>();
    for (const kind of WEAPON_SLOTS) {
      const g = this.guns[kind];
      const w = l[kind];
      if (!g || !w?.build) continue;
      const key = ammoFor(w.build);
      left.set(key, (left.get(key) ?? 0) + totalRounds(g.gun));
    }
    for (const [key, n] of left) {
      const first = pack.find((it) => it.kind === 'ammo' && it.id === key);
      pack = pack.filter((it) => !(it.kind === 'ammo' && it.id === key));
      if (n > 0) pack.push({ ...(first ?? ammoItem(this.run, key, 0)), rounds: n });
    }
    // Medkits used from the gadget slot.
    let used = this.gadget === 'medkit' ? this.gadgetUsed : 0;
    pack = pack.filter((it) => {
      if (used > 0 && it.kind === 'loot' && it.id === 'medkit') {
        used--;
        return false;
      }
      return true;
    });
    l.pack = pack;
    return l;
  }
}
