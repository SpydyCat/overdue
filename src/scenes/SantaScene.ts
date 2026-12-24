import Phaser from 'phaser';
import { santaBuilding } from '../buildingFor';
import { ART_RES } from '../art3d';
import { CONFIG } from '../config';
import { ENEMY_TYPES } from '../data/enemies';
import { ENEMY_TIERS } from '../data/enemyTiers';
import { LOOK_ROW } from '../data/looks';
import type { MusicId } from '../data/music';
import { SANTA_CHOICE, SANTA_JOBS, SANTA_JOB_BY_ID, SANTA_SPEAKERS, script, type SantaJob, type SantaLine } from '../data/santaCampaign';
import { SANTA_LEVEL_BY_CODE, SANTA_LEVEL_BY_PLAN, type SantaLevel, type SantaStep } from '../data/santaLevels';
import type { MachineKind } from '../data/santaMachines';
import { hearNoise, isBroken, makeAlert, type Guard } from '../logic/ai';
import type { Building } from '../logic/building';
import { makeCharacter, type Character } from '../logic/character';
import type { Bullet } from '../logic/combat';
import { tierType } from '../logic/enemyTier';
import { hasLineOfSight, segmentCircle, segmentWallsT } from '../logic/geometry';
import { supplyAmmo } from '../logic/kit';
import { completeStep, raiseAlarm } from '../logic/mission';
import type { Vec2 } from '../logic/movement';
import type { Rect } from '../logic/room';
import type { SeedInfo } from '../logic/seed';
import { footprint, type PickupKind, type SantaProps } from '../logic/santaPlan';
import {
  addSpirit,
  claimRadius,
  finishSantaJob,
  giftDamage,
  hookTarget,
  hurtMachine,
  inBeam,
  leadPoint,
  machineRadius,
  makeDrone,
  makeMachine,
  onClaim,
  santaAid,
  shielded,
  stepDrone,
  stepHazard,
  working,
  type Drone,
  type Hazard,
  type Machine,
  type SantaEnding,
  type SantaResult,
} from '../logic/santa';
import type { ThingName } from '../art3d/things';
import { loadRun, saveRun } from '../ui/runStore';
import { hush } from '../ui/sfx';
import { GameScene } from './GameScene';

type Groups = [Phaser.Physics.Arcade.StaticGroup, Phaser.Physics.Arcade.StaticGroup];
type EnemyView = GameScene['enemies'][number];
type Palette = EnemyView['palette'];
type PlayerSlot = GameScene['players'][number];
type GameData = Parameters<GameScene['init']>[0];

interface MachineView {
  m: Machine;
  view: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  /** Counts attacks, so a machine with several can take turns. */
  turn: number;
  /** Seconds since it was last hurt, and since it was built. */
  sinceHurt: number;
  age: number;
}
interface Pickup {
  kind: PickupKind;
  pos: Vec2;
  view: Phaser.GameObjects.Image | Phaser.GameObjects.Arc;
}
interface Boss {
  e: EnemyView;
  lives: number;
  waiting: boolean;
  /** Seconds until he is back up (0: he is up). */
  recovering: number;
  throwIn: number;
  spot: number;
  falls: number;
}

const S = CONFIG.santa;
/** Santa's own abilities take the keys of the upgrades they replace: hook, dash, Silent Night, dressings. */
const SANTA_UPGRADES = ['kick', 'pulse', 'slowmo', 'dressing'];
const LOOKS_OF_SOLDIERS = ['idf0', 'idf1', 'idf2', 'idf3'];
const ORANGE = 0xffa630;
const RED = 0xff3b30;
const HUD = 990;

/** The seed a job is played with: its hand-built map, harder as the campaign goes on. */
export function santaSeed(job: number): SeedInfo {
  const spec = SANTA_LEVEL_BY_PLAN[SANTA_JOBS[job].id];
  return { base: spec.code, difficulty: job < 2 ? 'ESY' : job < 7 ? 'MDM' : 'HRD', mission: 'SSNT', params: [] };
}

/**
 * A mission of Santa Vs the IDF: the game's own missions (guards, stealth, wounds, weapons, armour,
 * the HUD) on hand-built maps, with machines, drones, attacks that warn before they land, and Santa's
 * hook, dash and Silent Night on top. Rules without a canvas are in logic/santa.ts.
 */
export class SantaScene extends GameScene {
  protected spec!: SantaLevel;
  protected job!: SantaJob;
  protected props!: SantaProps;
  protected groups: Groups | null = null;
  protected machines: MachineView[] = [];
  protected pickups: Pickup[] = [];
  protected drones: { d: Drone; view: Phaser.GameObjects.Image | Phaser.GameObjects.Arc }[] = [];
  protected droneSeq = 0;
  protected sparedOnce = new Set<Character>();
  protected hazards: Hazard[] = [];
  protected beamHit = new Set<Hazard>();
  protected boss: Boss | null = null;
  protected stepAt = 0;
  protected stepFor = 0;
  protected waveIn = 0;
  protected waveSeq = 0;
  protected taken: Record<PickupKind, number> = { sack: 0, evidence: 0, cookies: 0, memory: 0 };
  protected broken: Partial<Record<MachineKind, number>> = {};
  protected spirit = 0;
  protected dashFor = 0;
  protected dashWait = 0;
  protected dashDir: Vec2 = { x: 1, y: 0 };
  protected hookWait = 0;
  protected pullSelf: { to: Vec2; t: number } | null = null;
  protected pulling: { e: EnemyView; t: number }[] = [];
  protected empIn = 0;
  protected darkFor = 0;
  protected hushed = false;
  protected painted = false;
  protected orbitalIn = 0;
  protected repairIn = 0;
  protected onClaimFor = 0;
  protected rage = 0;
  protected calmMecha = 0;
  protected chatterIn = 0;
  protected talk: SantaLine[] = [];
  protected talkText: Phaser.GameObjects.Text | null = null;
  protected talkName: Phaser.GameObjects.Text | null = null;
  protected talkFor = 0;
  /** Seconds the briefing box is up. */
  protected readonly briefFor = (CONFIG.mission.briefingMs + CONFIG.campaign.briefExtraMs) / 1000 + 0.6;
  protected fxTop!: Phaser.GameObjects.Graphics;
  protected ground!: Phaser.GameObjects.Graphics;
  protected bars!: Phaser.GameObjects.Graphics;
  protected barText!: Phaser.GameObjects.Text;
  protected convoyDone = false;
  protected chosen: SantaEnding | null = null;
  protected dialog: { objs: Phaser.GameObjects.GameObject[]; keys: (e: KeyboardEvent) => void; click: () => void } | null = null;
  /** When the last one closed: the key that closed it does nothing else. */
  protected dialogShut = -999;
  /** Whoever is behind what falls from the sky: nobody on the map. */
  protected sky!: Character;
  /** Built this frame by the hook, for the candy cane drawn between you and what it caught. */
  protected caneTo: { pos: () => Vec2; left: number } | null = null;

  constructor() {
    super('Santa');
  }

  init(data: GameData): void {
    const seed = data.seed ?? santaSeed(loadRun()?.santa?.job ?? 0);
    this.spec = SANTA_LEVEL_BY_CODE[seed.base];
    this.job = SANTA_JOB_BY_ID[this.spec.plan];
    super.init({ seed, mode: 'run', recon: [] });
    this.upgrades = [...new Set([...this.upgrades.filter((u) => !SANTA_UPGRADES.includes(u)), ...SANTA_UPGRADES])];
    this.mission.objective = {
      ...this.mission.objective,
      brief: this.job.brief,
      steps: [
        { id: 'santa', hint: this.spec.steps[0].hint },
        { id: 'extract', hint: 'Get to the way out' },
      ],
    };
    this.groups = null;
    this.machines = [];
    this.pickups = [];
    this.drones = [];
    this.droneSeq = 0;
    this.sparedOnce = new Set();
    this.hazards = [];
    this.beamHit = new Set();
    this.boss = null;
    this.stepAt = -1;
    this.stepFor = 0;
    this.waveIn = 0;
    this.waveSeq = 0;
    this.taken = { sack: 0, evidence: 0, cookies: 0, memory: 0 };
    this.broken = {};
    this.spirit = S.spirit.start;
    this.dashFor = 0;
    this.dashWait = 0;
    this.hookWait = 0;
    this.pullSelf = null;
    this.pulling = [];
    this.empIn = S.emp.every;
    this.darkFor = 0;
    this.hushed = false;
    this.painted = false;
    this.orbitalIn = 14;
    this.repairIn = this.spec.rules?.repair?.every ?? 0;
    this.onClaimFor = 0;
    this.rage = 0;
    this.calmMecha = 0;
    this.chatterIn = 9;
    this.talk = [];
    this.talkText = null;
    this.talkName = null;
    this.talkFor = 0;
    this.convoyDone = false;
    this.chosen = null;
    this.dialog = null;
    this.caneTo = null;
    this.sky = makeCharacter('sky', 'enemy', { x: 0, y: 0 }, 0, 0, 0, {});
  }

  create(): void {
    super.create();
    // Under the fog's edge for the ground marks, over it for anything that is about to hurt you.
    this.ground = this.add.graphics().setDepth(1.6);
    this.fxTop = this.add.graphics().setDepth(8.6);
    this.bars = this.add.graphics().setDepth(HUD).setScrollFactor(0);
    this.barText = this.add
      .text(CONFIG.view.width / 2, 46, '', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', align: 'center', stroke: '#000000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(HUD + 1);
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => !this.resultShown && !this.sceneOpen && this.time.now - this.dialogShut > 200 && this.useUpgrade('pulse'));
    this.events.once('shutdown', () => hush(false));
    this.nextStep();
  }

  // ---------------------------------------------------------------- the map and what stands on it

  protected makeBuilding(): Building {
    const { building, props } = santaBuilding(this.seed.base);
    this.props = props;
    return building;
  }

  /** The base looks a level up in the main story: this one's notes are elsewhere. */
  protected resetStory(building: Building): void {
    super.resetStory(building);
    this.level = this.spec;
  }

  /** Machines block the ground they stand on (not sight or shots). */
  protected staticWalls(): Rect[] {
    const ts = CONFIG.tileSize;
    const blocked = new Set<string>();
    // Without glass on the map `solid` is the walls list itself: machines must not end up in that.
    this.room.solid = [...this.room.solid];
    for (const { kind, tile } of this.props.machines) {
      if (kind === 'truck') continue;
      const tiles = footprint(kind, tile);
      for (const [x, y] of tiles) blocked.add(`${x},${y}`);
      const [x0, y0] = tiles[0];
      const n = Math.sqrt(tiles.length);
      this.room.solid.push({ x: x0 * ts, y: y0 * ts, w: n * ts, h: n * ts });
    }
    const wall = this.room.isWall;
    this.room.isWall = (c, r) => blocked.has(`${c},${r}`) || wall(c, r);
    return super.staticWalls();
  }

  protected createEnemies(...groups: Groups): void {
    this.groups = groups;
    super.createEnemies(...groups);
    this.createBoss(groups);
  }

  protected createObjective(): void {
    const ts = CONFIG.tileSize;
    this.props.machines.forEach(({ kind, tile }, i) => {
      const m = makeMachine(i, kind, this.tileCentre(...tile));
      const view = this.thing(m.data.art, m.pos.x, m.pos.y, kind === 'truck' ? 4.6 : 4.2) ?? this.add.rectangle(m.pos.x, m.pos.y, m.data.size * ts, m.data.size * ts, 0x555555).setDepth(4.2);
      if (view instanceof Phaser.GameObjects.Image) view.setScale((kind === 'truck' ? 1.9 : m.data.size === 3 ? 3 : 1.15) / ART_RES);
      this.machines.push({ m, view, turn: 0, sinceHurt: 99, age: 0 });
    });
    for (const { kind, tile } of this.props.pickups) {
      if (kind === 'memory' && loadRun()?.santa?.memories.includes(this.job.id)) continue;
      const pos = this.tileCentre(...tile);
      const art: Record<PickupKind, ThingName> = { sack: 'sack', evidence: 'documents', cookies: 'cookies', memory: 'memory' };
      const view = this.thing(art[kind], pos.x, pos.y, 3) ?? this.add.circle(pos.x, pos.y, 8, 0xffd34d).setDepth(3);
      this.pickups.push({ kind, pos, view });
    }
    if (this.props.sleigh) {
      const at = this.tileCentre(...this.props.sleigh);
      const v = this.thing('sleigh', at.x, at.y, 2.2, 0.3);
      v?.setScale(2.6 / ART_RES);
      this.stain(at.x + 40, at.y + 6, 30, 0x111111, 0.5);
    }
  }

  protected createBoss([walls, doorBlocks]: Groups): void {
    const b = this.spec.boss;
    if (!b || !this.props.boss.length) return;
    const spot = this.props.boss.length > 1 ? 2 : 0;
    const pos = this.tileCentre(...this.props.boss[spot]);
    const type = { ...tierType(ENEMY_TYPES[CONFIG.enemy.type], ENEMY_TIERS[b.tier as keyof typeof ENEMY_TIERS]), nerve: { breakMul: 0, scaleMul: 0 } };
    const e = this.spawnEnemy({ pos, facing: Math.PI / 2, route: [] }, type, b.name, { ...CONFIG.colors.target }, false, walls, doorBlocks, {
      armor: {},
      weapon: this.enemyWeapon([[b.weapon, 1]]),
    });
    e.guard.morale = 100;
    this.boss = { e, lives: b.lives, waiting: !!b.waits, recovering: 0, throwIn: 3, spot, falls: 0 };
  }

  protected lookRow(c: Character, palette: Palette): number {
    if (this.boss?.e.guard.char === c || (!this.boss && c.id === `enemy${this.room.guards.length}` && this.spec.boss)) return LOOK_ROW[this.spec.boss!.look];
    const row = super.lookRow(c, palette);
    const plain = [LOOK_ROW.grunt, LOOK_ROW.tweaker, LOOK_ROW.wage, LOOK_ROW.merc];
    if (!plain.includes(row)) return row;
    const n = [...c.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
    return LOOK_ROW[LOOKS_OF_SOLDIERS[n % LOOKS_OF_SOLDIERS.length]];
  }

  protected playerLook(_slot: PlayerSlot): number {
    return this.painted ? LOOK_ROW.rebrand : LOOK_ROW.santa;
  }

  // ---------------------------------------------------------------- briefing, music, HUD

  protected briefingText(): string {
    const n = SANTA_JOBS.indexOf(this.job) + 1;
    return `${n}  ·  ${this.job.title.toUpperCase()}\n${this.job.brief}\n\n${this.job.tip}`;
  }

  protected cornerText(): string {
    return `SANTA VS THE IDF\n${SANTA_JOBS.indexOf(this.job) + 1}/${SANTA_JOBS.length}  ${this.job.title}`;
  }

  protected longBriefing(): boolean {
    return true;
  }

  protected musicFor(fight: boolean): MusicId | null {
    // With the last tower down the sound comes back, and so does the music.
    if (this.spec.rules?.silence && !this.anyWorking('emitter')) return 'santa-claus';
    return this.job.music[fight ? 'fight' : 'calm'];
  }

  protected upgradeLabel(id: string): string {
    if (id === 'kick') return this.hookWait > 0 ? `F hook ${Math.ceil(this.hookWait)}s` : 'F hook';
    if (id === 'pulse') return this.dashWait > 0 ? `Space dash ${Math.ceil(this.dashWait)}s` : 'Space dash';
    if (id === 'slowmo') return this.spirit >= S.spirit.max ? 'Z SILENT NIGHT' : `Z spirit ${Math.floor(this.spirit)}%`;
    return super.upgradeLabel(id);
  }

  protected objectiveHint(): string {
    if (this.mission.step > 0 || this.mission.status !== 'active') return super.objectiveHint();
    const step = this.step;
    if (!step) return super.objectiveHint();
    const g = step.goal;
    if (g.kind === 'break') {
      const all = this.machines.filter((x) => g.machines.includes(x.m.kind));
      const left = all.filter((x) => working(x.m)).length;
      return all.length > 1 ? `${step.hint} (${all.length - left}/${all.length})` : step.hint;
    }
    if (g.kind === 'take') return `${step.hint} (${Math.min(g.n, this.taken[g.what])}/${g.n})`;
    return step.hint;
  }

  // ---------------------------------------------------------------- steps of the job

  protected get step(): SantaStep | null {
    return this.spec.steps[this.stepAt] ?? null;
  }

  protected nextStep(): void {
    this.stepAt++;
    this.stepFor = 0;
    const s = this.step;
    if (!s) {
      completeStep(this.mission, 'santa');
      if (this.spec.extract) this.say(this.spec.extract);
      return;
    }
    this.waveIn = s.wave ? (s.wave.first ?? s.wave.every) : 0;
    if (s.say) this.say(s.say);
    if (s.goal.kind === 'choice') this.time.delayedCall(1600, () => this.openChoice());
  }

  protected stepDone(s: SantaStep): boolean {
    const g = s.goal;
    if (g.kind === 'break') return g.machines.every((k) => !this.anyWorking(k));
    if (g.kind === 'take') return this.taken[g.what] >= g.n;
    if (g.kind === 'boss') return !this.boss || this.boss.lives <= 0;
    if (g.kind === 'convoy') return this.convoyDone;
    return this.chosen !== null;
  }

  protected updateObjective(dt: number): void {
    super.updateObjective(dt);
    if (this.mission.status !== 'active') return;
    this.stepFor += dt;
    const s = this.step;
    if (s && this.stepDone(s)) this.nextStep();
    this.updateRules(dt);
    this.updateMachines(dt);
    this.updateBoss(dt);
    this.updateDrones(dt);
    this.updateHazards(dt);
    this.updateMoves(dt);
    this.updateSantaPickups();
    this.updateWaves(dt);
    this.updateTalk(dt);
    this.updateChatter(dt);
    // Letting someone live is worth more Christmas Spirit than the other thing.
    for (const e of this.enemies) {
      const g = e.guard;
      if (!g.char.alive || (g.state !== 'tied' && g.state !== 'surrender') || this.sparedOnce.has(g.char)) continue;
      this.sparedOnce.add(g.char);
      this.addSpirit(S.spirit.perSpared);
    }
  }

  // ---------------------------------------------------------------- people talking

  /** Lines one after another at the bottom of the screen. New ones wait their turn. */
  protected say(lines: SantaLine[]): void {
    this.talk.push(...lines);
  }

  protected updateTalk(dt: number): void {
    if (this.talkFor > 0) {
      this.talkFor -= dt;
      if (this.talkFor > 0) return;
      this.talkText?.destroy();
      this.talkName?.destroy();
      this.talkText = this.talkName = null;
    }
    // Not over the briefing.
    if (this.elapsed < 1.5) return;
    const l = this.talk.shift();
    if (!l) return;
    const who = SANTA_SPEAKERS[l.who];
    const { width: W, height: H } = CONFIG.view;
    const text = this.add
      .text(W / 2, H - 92, l.text, { fontFamily: 'monospace', fontSize: '15px', color: '#f1f3f7', align: 'center', stroke: '#000000', strokeThickness: 4, wordWrap: { width: 720 }, fontStyle: who.name ? 'normal' : 'italic' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(1001);
    this.talkText = text;
    this.talkName = who.name
      ? this.add
          .text(W / 2, H - 110, who.name, { fontFamily: 'monospace', fontSize: '13px', color: who.color, stroke: '#000000', strokeThickness: 4 })
          .setOrigin(0.5, 0)
          .setScrollFactor(0)
          .setDepth(1001)
      : null;
    this.talkFor = 1.6 + l.text.length * 0.045;
  }

  /** Now and then a soldier who has not noticed you says what is on his mind. */
  protected updateChatter(dt: number): void {
    this.chatterIn -= dt;
    if (this.chatterIn > 0 || !this.spec.chatter.length) return;
    this.chatterIn = this.rng.range(11, 19);
    const ts = CONFIG.tileSize;
    const near = this.enemies.filter((e) => {
      const g = e.guard;
      return e !== this.boss?.e && g.char.alive && g.char.downFor <= 0 && !isBroken(g) && g.state !== 'alert' && g.state !== 'tied' && !g.type.melee && Math.hypot(g.char.pos.x - this.player.pos.x, g.char.pos.y - this.player.pos.y) < 11 * ts && hasLineOfSight(g.char.pos, this.player.pos, this.blockers);
    });
    if (!near.length) return;
    const e = near[Math.floor(this.rng.next() * near.length)];
    const line = this.spec.chatter[this.waveSeq++ % this.spec.chatter.length];
    this.bubble(e.guard.char, line.text);
  }

  /** Words over someone's head that follow them. */
  protected bubble(c: Character, text: string, color = '#dfe6cf'): void {
    const t = this.add
      .text(c.pos.x, c.pos.y - 22, text, { fontFamily: 'monospace', fontSize: '11px', color, align: 'center', stroke: '#000000', strokeThickness: 3, wordWrap: { width: 190 } })
      .setOrigin(0.5, 1)
      .setDepth(8.8);
    const ms = 1800 + text.length * 45;
    this.tweens.add({ targets: t, alpha: 0, delay: ms, duration: 400, onUpdate: () => t.setPosition(c.pos.x, c.pos.y - 22), onComplete: () => t.destroy() });
    const follow = this.time.addEvent({ delay: 33, repeat: Math.ceil(ms / 33), callback: () => (t.active ? t.setPosition(c.pos.x, c.pos.y - 22) : follow.remove()) });
  }

  // ---------------------------------------------------------------- the rules of each level

  protected anyWorking(kind: MachineKind): boolean {
    return this.machines.some((x) => x.m.kind === kind && working(x.m));
  }

  protected updateRules(dt: number): void {
    const r = this.spec.rules ?? {};
    const me = this.player.pos;
    const ts = CONFIG.tileSize;
    // ---- EMP: a hum, then the lights and the HUD go
    if (this.darkFor > 0) {
      this.darkFor -= dt;
      if (this.darkFor <= 0) for (const e of this.enemies) e.guard.type.sightRange = e.baseSight;
    }
    if (r.emp && this.anyWorking('pylon')) {
      const before = this.empIn;
      this.empIn -= dt;
      if (before > S.emp.hum && this.empIn <= S.emp.hum) {
        this.floatText({ x: me.x, y: me.y - 30 }, 'THE PYLONS HUM', '#b98cff');
        this.snd.slowmo();
      }
      if (this.empIn <= 0) this.empPulse();
    }
    // ---- silence near the towers
    if (r.silence) {
      const now = this.machines.some((x) => x.m.kind === 'emitter' && working(x.m) && Math.hypot(x.m.pos.x - me.x, x.m.pos.y - me.y) <= S.silenceRadius * ts);
      if (now !== this.hushed) {
        this.hushed = now;
        hush(now);
        this.floatText({ x: me.x, y: me.y - 30 }, now ? '...' : 'SOUND', '#b98cff');
      }
    }
    // ---- the rebranding rigs
    if (r.paint) {
      const rig = this.machines.find((x) => x.m.kind === 'sprayer' && working(x.m) && Math.hypot(x.m.pos.x - me.x, x.m.pos.y - me.y) <= S.paint.radius * ts && hasLineOfSight(x.m.pos, me, this.blockers));
      if (rig && !this.painted) this.repaint(true);
      if (this.painted) {
        this.spirit = addSpirit(this.spirit, -S.paint.drain * dt, S.spirit.max);
        // The dye works (room 6) has a vat of red.
        if (this.storyRoomAt(me) === '6' || !this.anyWorking('sprayer')) this.repaint(false);
      }
    }
    // ---- the laser in orbit
    if (r.orbital && r.orbital.while.some((k) => this.anyWorking(k)) && this.mission.alarmRaised) {
      this.orbitalIn -= dt;
      if (this.orbitalIn <= 0) {
        this.orbitalIn = r.orbital.every;
        const a = this.rng.range(-Math.PI, Math.PI);
        const o = S.orbital;
        // Without its spotters it only guesses: slower on its feet.
        const speed = o.speed * ts * (this.anyWorking('spotter') ? 1 : 0.6);
        this.hazards.push({ kind: 'orbital', pos: { x: me.x + Math.cos(a) * 5 * ts, y: me.y + Math.sin(a) * 5 * ts }, t: 0, follow: o.follow, warn: o.lock, speed, lethal: o.lethal, wound: o.wound, label: 'ORBITAL LASER' });
        this.snd.slowmo();
      }
    }
    // ---- the booth mends the most damaged launcher
    if (r.repair && this.anyWorking('booth') && !this.anyWorking('radar')) {
      this.repairIn -= dt;
      if (this.repairIn <= 0) {
        this.repairIn = r.repair.every;
        const hurt = this.machines.filter((x) => x.m.kind === 'launcher' && working(x.m) && x.m.hp < x.m.max).sort((a, b) => a.m.hp - b.m.hp)[0];
        if (hurt) {
          hurt.m.hp = Math.min(hurt.m.max, hurt.m.hp + hurt.m.max * r.repair.share);
          this.floatText(hurt.m.pos, 'REPAIRED UNDER WARRANTY', '#8ee0a0');
        }
      }
    }
    // ---- supply lines mend the vending machine
    if (r.restock) {
      const lines = this.machines.filter((x) => x.m.kind === 'belt' && working(x.m)).length;
      for (const x of this.machines) if (x.m.kind === 'vending' && working(x.m)) x.m.hp = Math.min(x.m.max, x.m.hp + r.restock.perSecond * lines * dt);
    }
    // ---- claimed ground
    if (r.claims) {
      const claims = this.claims();
      if (onClaim(me, claims, ts)) {
        this.onClaimFor += dt;
        if (this.onClaimFor >= S.claim.seconds) {
          this.onClaimFor = S.claim.seconds * 0.4;
          this.strike(me, 'TRESPASSING');
        }
      } else this.onClaimFor = Math.max(0, this.onClaimFor - dt * 2);
    }
    // ---- he winds the machine up while you hesitate
    if (r.hesitate && this.anyWorking('mecha')) {
      this.calmMecha += dt;
      if (this.calmMecha >= S.hesitate && this.rage < 3) {
        this.calmMecha = 0;
        this.rage++;
        this.say(script(['hardliner: He is WAITING! Never wait! Turn it UP!', 'hardliner: Again! Harder! Why does it have a dial if we are not going to turn it?', 'hardliner: All of it! ALL of it! Until there is nothing left to be careful about!'][this.rage - 1]));
      }
    }
  }

  protected claims(): { pos: Vec2; radius: number }[] {
    return this.machines.filter((x) => x.m.kind === 'claim' && working(x.m)).map((x) => ({ pos: x.m.pos, radius: claimRadius(x.age, S.claim) }));
  }

  protected empPulse(): void {
    this.empIn = S.emp.every;
    this.darkFor = S.emp.dark;
    this.fadeCircle(this.player.pos.x, this.player.pos.y, 60, 0xb98cff, 0.4, 12, 500);
    this.snd.flashbang(0.4);
    for (const d of [...this.drones]) this.dropDrone(d, true);
    for (const e of this.enemies) e.guard.type = { ...e.guard.type, sightRange: e.baseSight * 0.35 };
  }

  protected extraVisionMul(): number {
    return super.extraVisionMul() * (this.darkFor > 0 ? 0.4 : 1);
  }

  /** Painted black: the soldiers take you for theirs. Red again: they do not. */
  protected repaint(on: boolean): void {
    if (this.painted === on) return;
    this.painted = on;
    const c = this.player;
    this.figures.get(c)?.fig.destroy();
    this.figures.delete(c);
    this.redraw(c, this.playerGfx, this.me.palette);
    this.floatText({ x: c.pos.x, y: c.pos.y - 30 }, on ? 'REBRANDED' : 'RED AGAIN', on ? '#9aa3ad' : '#ff8f85');
    this.fadeCircle(c.pos.x, c.pos.y, 16, on ? 0x111111 : 0xa3211e, 0.8, 2.4, 500);
  }

  protected letsYouBe(g: Guard): boolean {
    if (this.boss && g === this.boss.e.guard && this.boss.waiting) return true;
    if (this.painted && !this.provoked && g.state !== 'alert') return true;
    return super.letsYouBe(g);
  }

  /** Near a silence tower nothing carries. */
  protected emitNoise(n: Parameters<GameScene['emitNoise']>[0]): void {
    const r = S.silenceRadius * CONFIG.tileSize;
    if (this.spec.rules?.silence && this.machines.some((x) => x.m.kind === 'emitter' && working(x.m) && Math.hypot(x.m.pos.x - n.pos.x, x.m.pos.y - n.pos.y) <= r)) return;
    super.emitNoise(n);
  }

  // ---------------------------------------------------------------- machines

  protected label(m: Machine): string {
    return this.spec.names?.[m.kind] ?? m.data.name;
  }

  protected isShielded(m: Machine): boolean {
    if (m.kind === 'podium' && this.spec.podiumNeeds && this.taken.evidence < this.spec.podiumNeeds) return true;
    return shielded(m, this.machines.map((x) => x.m), this.spec.shields ?? {});
  }

  protected updateMachines(dt: number): void {
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    for (const x of this.machines) {
      const m = x.m;
      x.sinceHurt += dt;
      if (!working(m)) continue;
      x.age += dt;
      if (m.kind === 'truck') {
        this.updateTruck(x, dt);
        continue;
      }
      const d = m.data;
      if (!d.attack || !this.player.alive) continue;
      const gap = Math.hypot(me.x - m.pos.x, me.y - m.pos.y);
      const sees = gap < (d.range ?? 0) * ts && (d.attack === 'beam' ? hasLineOfSight(m.pos, me, this.blockers) : true);
      if (sees && (d.attack === 'beam' || d.attack === 'mecha')) {
        m.facing = Phaser.Math.Angle.RotateTo(m.facing, Math.atan2(me.y - m.pos.y, me.x - m.pos.x), 1.6 * dt);
        x.view.setRotation(m.facing);
      }
      // Quiet until somebody has raised the alarm: you can still walk up to them.
      // The machine in the square is awake already.
      if ((!this.mission.alarmRaised && m.kind !== 'mecha') || !sees || this.elapsed < 4 || this.isShieldedAttack(m)) continue;
      m.cooldown -= dt * (d.attack === 'mecha' ? 1 + 0.35 * this.rage : 1);
      if (m.cooldown > 0) continue;
      m.cooldown = d.every!;
      x.turn++;
      this.machineAttack(x);
    }
  }

  /** A launcher under the dome's radar only fires once the radar can no longer do it better. */
  protected isShieldedAttack(m: Machine): boolean {
    return m.kind === 'core' && this.isShielded(m);
  }

  protected machineAttack(x: MachineView): void {
    const m = x.m;
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    const vel = this.playerBody.velocity;
    const lead = (share: number) => leadPoint(me, vel, S.strike.warn, share);
    switch (m.data.attack) {
      case 'rocket':
        this.fadeCircle(m.pos.x, m.pos.y, 10, ORANGE, 0.8, 2.4, 300);
        this.strike(lead(0.5), 'ROCKET', m.pos);
        return;
      case 'volley':
        for (let i = 0; i < 3; i++) this.time.delayedCall(i * 420, () => working(m) && !this.resultShown && this.strike(leadPoint(this.player.pos, this.playerBody.velocity, S.strike.warn, 0.35 * i), 'INTERCEPTOR', m.pos));
        return;
      case 'beam':
        this.beam(m.pos, Math.atan2(me.y - m.pos.y, me.x - m.pos.x), 'DESIGNATOR');
        return;
      case 'drones': {
        const n = Math.min(m.kind === 'radar' ? 2 : 1, 4 - this.drones.length);
        for (let i = 0; i < n; i++) this.launchDrone({ x: m.pos.x + (i ? 24 : -24), y: m.pos.y });
        return;
      }
      case 'soldiers': {
        const alive = this.enemies.filter((e) => e.guard.char.alive && !isBroken(e.guard) && e.guard.state !== 'tied').length;
        if (alive >= 7) return;
        this.floatText({ x: m.pos.x, y: m.pos.y - 56 }, 'THUNK', '#8ee0a0');
        this.snd.latch();
        this.reinforce({ x: m.pos.x + (x.turn % 2 ? -1 : 1) * ts, y: m.pos.y + 2.4 * ts }, x.turn % 3 ? 'grunt' : 'merc');
        if (x.turn % 2) this.strike(lead(0.4), 'COMPLIMENTARY MISSILE', m.pos);
        return;
      }
      case 'mecha': {
        const share = m.hp / m.max;
        const t = x.turn % (share < 0.66 ? 3 : 2);
        if (t === 0) for (let i = 0; i < 3; i++) this.time.delayedCall(i * 380, () => working(m) && !this.resultShown && this.strike(leadPoint(this.player.pos, this.playerBody.velocity, S.strike.warn, 0.3 * i), 'MANDATE', m.pos));
        else if (t === 1) {
          const a = Math.atan2(me.y - m.pos.y, me.x - m.pos.x);
          this.beam(m.pos, a, 'VETO');
          if (share < 0.66) for (const off of [-0.32, 0.32]) this.beam(m.pos, a + off, 'VETO');
        } else for (let i = 0; i < Math.min(2, 3 - this.drones.length); i++) this.launchDrone({ x: m.pos.x + (i ? 40 : -40), y: m.pos.y });
        if (share < 0.33 && x.turn % 2) {
          const o = S.orbital;
          this.hazards.push({ kind: 'orbital', pos: { x: m.pos.x, y: m.pos.y }, t: 0, follow: o.follow, warn: o.lock, speed: o.speed * ts, lethal: o.lethal, wound: o.wound, label: 'EMERGENCY POWERS' });
        }
      }
    }
  }

  protected hitMachine(x: MachineView, damage: number, by: 'bullet' | 'blast', at: Vec2): void {
    const m = x.m;
    if (!working(m) || m.data.friendly) return;
    const res = hurtMachine(m, damage, by, this.isShielded(m));
    if (res === 'shield' || res === 'bounce') {
      this.fadeCircle(at.x, at.y, 5, 0x7fe6e0, 0.9, 2.6, 220);
      if (x.sinceHurt > 0.8) this.floatText({ x: m.pos.x, y: m.pos.y - 20 * m.data.size }, res === 'shield' ? 'SHIELDED' : 'PRESENTS ONLY', '#7fe6e0');
      x.sinceHurt = Math.min(x.sinceHurt, 0);
      return;
    }
    x.sinceHurt = 0;
    // Nobody sleeps through that.
    if (m.data.size === 3 || res === 'broke') raiseAlarm(this.mission);
    if (m.kind === 'mecha') {
      this.calmMecha = 0;
      if (this.rage) this.rage = Math.max(0, this.rage - 1);
    }
    this.tweens.add({ targets: x.view, alpha: { from: 0.45, to: 1 }, duration: 140 });
    if (res === 'broke') this.breakMachine(x);
  }

  protected breakMachine(x: MachineView): void {
    const m = x.m;
    const ts = CONFIG.tileSize;
    this.fadeCircle(m.pos.x, m.pos.y, m.data.size * ts * 0.7, 0xffc04d, 0.9, 1.8, 450);
    this.blastLight(m.pos);
    this.snd.explosion(this.heard(m.pos));
    this.shakeCam(260, 0.012);
    this.stain(m.pos.x, m.pos.y, m.data.size * ts * 0.6, 0x111111, 0.6);
    this.emitNoise({ pos: { ...m.pos }, radius: 18 * ts, source: 'impact' });
    if (x.view instanceof Phaser.GameObjects.Image) {
      const wreck = this.thing('wreck', m.pos.x, m.pos.y, 4.1, this.rng.range(0, 6));
      if (wreck) {
        wreck.setScale(x.view.scale);
        x.view.destroy();
        x.view = wreck;
      }
    } else x.view.setFillStyle(0x222222);
    this.floatText({ x: m.pos.x, y: m.pos.y - 18 }, m.kind === 'vending' ? 'OUT OF ORDER' : 'DESTROYED', '#8fe388');
    this.addSpirit(S.spirit.perMachine);
    const n = (this.broken[m.kind] = (this.broken[m.kind] ?? 0) + 1);
    const lines = this.spec.onBreak?.[m.kind];
    // One line per machine of the kind; if there is only one of it, it gets them all.
    if (lines) this.say(this.machines.filter((o) => o.m.kind === m.kind).length === 1 ? lines : lines.slice(n - 1, n));
    if (this.spec.rules?.gear && m.kind === 'node') this.stripArmor();
    if (m.kind === 'mecha') {
      this.hazards = [];
      for (const d of [...this.drones]) this.dropDrone(d, true);
      for (const e of this.enemies) if (e.guard.char.alive && e.guard.state !== 'tied') e.guard.state = 'surrender';
    }
    if (this.boss?.waiting) {
      const w = this.spec.boss!.waits;
      if (w === 'projector' && !this.anyWorking('projector')) this.boss.waiting = false;
      if (w === 'podium' && m.kind === 'podium') {
        // Out of answers: he puts his hands up. He was never going to fight.
        this.boss.waiting = false;
        this.boss.e.guard.char.armed = false;
        this.boss.e.guard.state = 'surrender';
      }
      if (!this.boss.waiting && this.boss.lives > 0) makeAlert(this.boss.e.guard, this.player.pos, true);
    }
  }

  /** Nothing more is coming in: what the soldiers on the ground were sent stops being theirs. */
  protected stripArmor(): void {
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (!c.alive || !Object.keys(c.armor).length) continue;
      c.armor = {};
      this.floatText({ x: c.pos.x, y: c.pos.y - 18 }, 'RECALLED', '#8ee0a0');
    }
  }

  // ---------------------------------------------------------------- bullets and blasts on them

  protected bulletVsThings(b: Bullet, from: Vec2): void {
    if (!b.alive) return;
    const ts = CONFIG.tileSize;
    const mine = !!this.slotById(b.ownerId);
    if (mine) {
      for (const v of this.drones) {
        if (!segmentCircle(from, b.pos, v.d.pos, 0.42 * ts)) continue;
        b.alive = false;
        this.dropDrone(v);
        return;
      }
    }
    for (const x of this.machines) {
      if (!working(x.m)) continue;
      const hit = segmentCircle(from, b.pos, x.m.pos, machineRadius(x.m, ts) * (x.m.kind === 'truck' ? 1.3 : 0.95));
      if (!hit) continue;
      // Somebody standing against it still fires past it: a round has to have come from outside.
      if (b.traveled < machineRadius(x.m, ts) && !mine) continue;
      if (x.m.data.friendly && mine) continue;
      b.alive = false;
      this.fadeCircle(hit.closest.x, hit.closest.y, 4, 0xffe08a, 0.9, 2.4, 180);
      if (mine) {
        this.snd.blocked(this.heard(x.m.pos));
        if (b.round.blast || b.round.jingle) this.presentLands(b, hit.closest);
        else this.hitMachine(x, (b.round.power * b.round.velocity) / 100, 'bullet', hit.closest);
      } else if (x.m.data.friendly) this.hurtTruck(x, ((b.round.power * b.round.velocity) / 100) * x.m.data.bulletMul);
      return;
    }
  }

  protected presentLands(b: Bullet, at: Vec2): void {
    if (this.spec.rules?.confiscate && this.anyWorking('scanner') && this.slotById(b.ownerId)) {
      this.floatText(at, 'CONFISCATED', '#9fd0ff');
      this.fadeCircle(at.x, at.y, 6, 0x9fd0ff, 0.7, 2, 260);
      return;
    }
    super.presentLands(b, at);
  }

  protected blastAt(...args: Parameters<GameScene['blastAt']>): void {
    super.blastAt(...args);
    const [p, f, thrower] = args;
    if (!this.isPlayer(thrower)) return;
    const ts = CONFIG.tileSize;
    for (const x of this.machines) {
      if (!working(x.m)) continue;
      const dmg = giftDamage(x.m, p, { lethal: f.lethalRadius, wound: f.woundRadius }, ts, S.giftDamage);
      if (dmg > 0 && hasLineOfSight(p, x.m.pos, this.blockers)) this.hitMachine(x, dmg, 'blast', p);
    }
    for (const v of [...this.drones]) if (Math.hypot(v.d.pos.x - p.x, v.d.pos.y - p.y) <= f.woundRadius * ts) this.dropDrone(v);
  }

  // ---------------------------------------------------------------- the truck

  protected updateTruck(x: MachineView, dt: number): void {
    const ts = CONFIG.tileSize;
    const m = x.m;
    const exit = this.room.exit!;
    const goal = exit.x + exit.w / 2;
    if (this.convoyDone) return;
    const scan = this.machines.find((o) => o.m.kind === 'scanner' && working(o.m) && Math.abs(o.m.pos.x - m.pos.x) <= 1.6 * ts);
    if (scan) {
      this.hurtTruck(x, 900 * dt);
      if (x.turn++ % 30 === 0) this.floatText({ x: m.pos.x, y: m.pos.y - 22 }, 'CONFISCATING', '#9fd0ff');
    }
    const near = Math.hypot(this.player.pos.x - m.pos.x, this.player.pos.y - m.pos.y) <= S.truck.near * ts;
    const threat = this.enemies.some((e) => {
      const g = e.guard;
      // Not the one who is still pretending to be on your side: nothing can move him yet.
      return !(e === this.boss?.e && this.boss.waiting) && g.char.alive && g.char.armed && g.state === 'alert' && !isBroken(g) && g.char.downFor <= 0 && Math.hypot(g.char.pos.x - m.pos.x, g.char.pos.y - m.pos.y) <= S.truck.threat * ts && hasLineOfSight(g.char.pos, m.pos, this.blockers);
    });
    if (near && !threat) {
      m.pos.x = Math.min(goal, m.pos.x + S.truck.speed * ts * dt);
      x.view.setPosition(m.pos.x, m.pos.y);
    }
    if (this.boss?.waiting && this.spec.boss!.waits === 'betrayal' && m.pos.x > this.boss.e.guard.char.pos.x) {
      this.boss.waiting = false;
      this.provoked = true;
      this.passive.clear();
      this.say(script(`opposition: This is far enough. You have to understand my position. My position is wherever they are standing.
        yusuf: He was on our side for eleven minutes. That's a record.`));
      makeAlert(this.boss.e.guard, this.player.pos, true);
      this.reinforceFromEdge('grunt');
      this.reinforceFromEdge('grunt');
    }
    if (m.pos.x >= goal) this.convoyDone = true;
  }

  protected hurtTruck(x: MachineView, damage: number): void {
    if (this.convoyDone || !working(x.m)) return;
    x.m.hp = Math.max(0, x.m.hp - damage);
    x.sinceHurt = 0;
    if (x.m.hp > 0) return;
    this.breakMachine(x);
    this.mission.status = 'failed';
    this.mission.failReason = 'The presents never made it';
  }

  // ---------------------------------------------------------------- drones

  protected launchDrone(at: Vec2): void {
    const d = makeDrone(this.droneSeq++, at);
    const view = this.thing('drone', at.x, at.y, 8.4) ?? this.add.circle(at.x, at.y, 9, 0x222222).setDepth(8.4);
    this.drones.push({ d, view });
    if (!this.hushed && this.drones.length === 1) this.say(script('soldier: (radio) Bird is up. Bird is up. It has a name. It is called Kevin.'));
  }

  protected updateDrones(dt: number): void {
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    for (const v of [...this.drones]) {
      const sees = hasLineOfSight(v.d.pos, me, this.blockers) && this.player.alive;
      const res = stepDrone(v.d, dt, me, sees, S.drone, ts);
      v.view.setPosition(v.d.pos.x, v.d.pos.y).setRotation(v.d.angle);
      if (res === 'locked') this.snd.latch();
      if (res === 'fly' && v.d.t > S.drone.blind) this.dropDrone(v);
      if (res !== 'boom') {
        // A dive ends at the first wall it meets.
        if (v.d.phase !== 'dive' || !this.room.walls.some((w) => v.d.pos.x > w.x && v.d.pos.x < w.x + w.w && v.d.pos.y > w.y && v.d.pos.y < w.y + w.h)) continue;
      }
      this.removeDrone(v);
      super.blastAt(v.d.pos, { lethalRadius: S.drone.lethal, woundRadius: S.drone.wound, noise: S.drone.noise }, this.skyAt(v.d.pos), { self: '', mate: 'Bomb drone', enemy: 'Bomb drone' });
    }
  }

  protected removeDrone(v: SantaScene['drones'][number]): void {
    v.view.destroy();
    this.drones.splice(this.drones.indexOf(v), 1);
  }

  /** Shot down (or switched off): it falls where it is, and pops. */
  protected dropDrone(v: SantaScene['drones'][number], quiet = false): void {
    this.removeDrone(v);
    this.fadeCircle(v.d.pos.x, v.d.pos.y, 9, 0xffc04d, 0.8, 1.8, 300);
    this.stain(v.d.pos.x, v.d.pos.y, 8, 0x111111, 0.5);
    this.snd.blocked(this.heard(v.d.pos));
    if (!quiet) {
      this.floatText(v.d.pos, 'DOWN', '#8fe388');
      this.addSpirit(S.spirit.perKill / 3);
    }
  }

  protected skyAt(pos: Vec2): Character {
    this.sky.pos = { ...pos };
    return this.sky;
  }

  // ---------------------------------------------------------------- attacks that warn first

  /** A ring on the ground, then a blast in it. `from` draws the missile's arc. */
  protected strike(at: Vec2, label: string, from?: Vec2): void {
    const s = S.strike;
    this.hazards.push({ kind: 'strike', pos: { ...at }, t: 0, warn: s.warn, lethal: s.lethal, wound: s.wound, label });
    if (from) {
      const dot = this.add.circle(from.x, from.y, 4, ORANGE).setDepth(8.7);
      this.tweens.add({ targets: dot, x: at.x, y: at.y, duration: s.warn * 1000, ease: 'Sine.easeIn', onComplete: () => dot.destroy() });
      this.tweens.add({ targets: dot, scale: { from: 1, to: 2.6 }, yoyo: true, duration: s.warn * 500 });
    }
  }

  protected beam(from: Vec2, angle: number, label: string): void {
    const ts = CONFIG.tileSize;
    const b = S.beam;
    const far = { x: from.x + Math.cos(angle) * b.range * ts, y: from.y + Math.sin(angle) * b.range * ts };
    const t = segmentWallsT(from, far, this.room.walls) ?? 1;
    this.hazards.push({ kind: 'beam', from: { ...from }, angle, length: b.range * ts * t, t: 0, warn: b.warn, fire: b.fire, width: b.width * ts, label });
  }

  protected updateHazards(dt: number): void {
    const me = this.player;
    this.hazards = this.hazards.filter((h) => {
      const phase = stepHazard(h, dt, me.pos);
      if (phase === 'fire') {
        if (h.kind === 'beam') {
          if (me.alive && !this.beamHit.has(h) && inBeam(h, me.pos, me.hitRadius * 0.6)) {
            this.beamHit.add(h);
            this.burnt(h.label);
          }
        } else {
          super.blastAt(h.pos, { lethalRadius: h.lethal, woundRadius: h.wound, noise: S.strike.noise }, this.skyAt(h.pos), { self: '', mate: h.label, enemy: 'Friendly fire' });
        }
      }
      if (phase === 'over') this.beamHit.delete(h);
      return phase !== 'over';
    });
  }

  /** A beam: not instant death, but nobody takes three. */
  protected burnt(label: string): void {
    const c = this.player;
    c.wounds.stomach++;
    c.wounds.bleed += 1;
    if (!c.wounds.zones.includes('stomach')) c.wounds.zones.push('stomach');
    if (c.wounds.stomach >= CONFIG.wounds.stomach.lethalHits) {
      c.alive = false;
      c.deathCause = label;
    }
    this.floatText({ x: c.pos.x, y: c.pos.y - 18 }, 'BURNT', '#ff5555');
    this.shakeCam(220, 0.014, c);
    this.snd.hurt(0.8);
    this.afterHit(c);
  }

  // ---------------------------------------------------------------- the boss who gets back up

  protected untouchable(c: Character): boolean {
    const b = this.boss;
    if (b && c === b.e.guard.char && (b.waiting || b.recovering > 0 || (b.lives <= 0 && this.spec.boss!.lives === 0))) return true;
    return super.untouchable(c);
  }

  protected isBoss(c: Character): boolean {
    return !!this.boss && c === this.boss.e.guard.char;
  }

  /** Put down with somewhere left to go: he is not dead, he is on his way back. */
  protected bossFalls(): void {
    const b = this.boss!;
    const c = b.e.guard.char;
    const spec = this.spec.boss!;
    c.alive = true;
    c.deathCause = null;
    c.downFor = 0;
    c.sedate = 0;
    Object.assign(c.wounds, { arm: 0, leg: 0, torso: 0, stomach: 0, bleed: 0, zones: [] });
    b.lives--;
    this.addSpirit(S.spirit.perKill * 2);
    if (spec.falls[b.falls]) this.say([spec.falls[b.falls]]);
    b.falls++;
    b.recovering = S.recover;
    this.fadeCircle(c.pos.x, c.pos.y, 18, 0x222222, 0.9, 2.6, 700);
    this.snd.flashbang(0.5);
    // Up the chimney, and out of the one furthest from you.
    const spots = this.props.boss.map((t, i) => ({ i, pos: this.tileCentre(...t) })).filter((s) => s.i !== b.spot || this.props.boss.length === 1);
    const me = this.player.pos;
    spots.sort((p, q) => Math.hypot(q.pos.x - me.x, q.pos.y - me.y) - Math.hypot(p.pos.x - me.x, p.pos.y - me.y));
    if (this.props.boss.length > 1) {
      b.spot = spots[0].i;
      b.e.body.reset(spots[0].pos.x, spots[0].pos.y);
      c.pos = { ...spots[0].pos };
    }
    b.e.view.setVisible(false);
    b.e.marker.setVisible(false);
    this.hazards = this.hazards.filter((h) => h.kind !== 'strike');
  }

  protected recordKill(victim: Character): void {
    if (this.isBoss(victim) && this.boss!.lives > 1) return;
    super.recordKill(victim);
    if (victim.team === 'enemy') this.addSpirit(S.spirit.perKill);
  }

  protected afterHit(c: Character): void {
    if (this.isBoss(c) && !c.alive) {
      if (this.boss!.lives > 1) return this.bossFalls();
      this.boss!.lives = 0;
      this.hazards = [];
    }
    super.afterHit(c);
  }

  protected dropWeapon(owner: Character): void {
    if (this.isBoss(owner)) return; // he has another
    super.dropWeapon(owner);
  }

  protected updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    const spec = this.spec.boss!;
    const g = b.e.guard;
    const c = g.char;
    if (spec.lives === 0) {
      b.e.body.setVelocity(0, 0);
      return;
    }
    if (b.lives <= 0 || !c.alive) return;
    if (g.state === 'tied') {
      // Tied up alive counts as a fall; on his last one it is over.
      if (b.lives > 1) {
        g.state = 'alert';
        this.tiedFrom.delete(c);
        return this.bossFalls();
      }
      b.lives = 0;
      this.hazards = [];
      return;
    }
    if (b.recovering > 0) {
      b.recovering -= dt;
      b.e.body.setVelocity(0, 0);
      if (b.recovering > 0) return;
      b.e.view.setVisible(true);
      b.e.marker.setVisible(true);
      this.redraw(c, b.e.gfx, b.e.palette);
      this.fadeCircle(c.pos.x, c.pos.y, 18, 0x222222, 0.9, 2.6, 600);
      makeAlert(g, this.player.pos, true);
      b.throwIn = 1.6;
      return;
    }
    if (b.waiting) {
      b.e.body.setVelocity(0, 0);
      return;
    }
    if (g.state !== 'alert') hearNoise(g, { pos: { ...this.player.pos }, radius: Infinity, source: 'player' }, CONFIG.ai);
    const t = spec.throws;
    if (!t || c.downFor > 0) return;
    b.throwIn -= dt;
    if (b.throwIn > 0 || Math.hypot(c.pos.x - this.player.pos.x, c.pos.y - this.player.pos.y) > 18 * CONFIG.tileSize) return;
    b.throwIn = t.every;
    for (let i = 0; i < t.count; i++) this.time.delayedCall(i * 350, () => !this.resultShown && b.recovering <= 0 && b.lives > 0 && this.strike(leadPoint(this.player.pos, this.playerBody.velocity, S.strike.warn, 0.4 * i), t.label, c.pos));
  }

  protected updateEnemy(e: EnemyView, dt: number): void {
    const b = this.boss;
    if (b && e === b.e && (b.waiting || b.recovering > 0)) {
      e.body.setVelocity(0, 0);
      e.view.setPosition(e.guard.char.pos.x, e.guard.char.pos.y).setRotation(e.guard.char.facing);
      return;
    }
    if (this.pulling.some((p) => p.e === e)) return;
    super.updateEnemy(e, dt);
  }

  // ---------------------------------------------------------------- reinforcements

  protected updateWaves(dt: number): void {
    const w = this.step?.wave;
    if (!w || !this.mission.alarmRaised || !this.props.waves.length) return;
    this.waveIn -= dt;
    if (this.waveIn > 0) return;
    this.waveIn = w.every;
    const alive = this.enemies.filter((e) => e.guard.char.alive && !isBroken(e.guard) && e.guard.state !== 'tied').length;
    const n = Math.min(w.count, w.max - alive);
    for (let i = 0; i < n; i++) this.reinforceFromEdge(this.waveTier(w.tiers[this.waveSeq % w.tiers.length]));
  }

  /** While the supply nodes stand, whoever comes is dressed for it. */
  protected waveTier(tier: string): string {
    if (!this.spec.rules?.gear) return tier;
    const left = this.machines.filter((x) => x.m.kind === 'node' && working(x.m)).length;
    return left >= 3 ? 'merc' : left === 2 ? 'grunt' : 'wage';
  }

  /** From the way in that is furthest from you, or at least out of your sight. */
  protected reinforceFromEdge(tier: string): void {
    const me = this.player.pos;
    const ways = this.props.waves.map((t) => this.tileCentre(...t));
    const far = (p: Vec2) => Math.hypot(p.x - me.x, p.y - me.y);
    const hidden = ways.filter((p) => far(p) > 10 * CONFIG.tileSize && !hasLineOfSight(p, me, this.blockers));
    const pick = hidden.length ? hidden[this.waveSeq % hidden.length] : [...ways].sort((a, b) => far(b) - far(a))[0];
    this.reinforce({ x: pick.x + this.rng.range(-8, 8), y: pick.y + this.rng.range(-8, 8) }, tier);
  }

  protected reinforce(pos: Vec2, tier: string): void {
    if (!this.groups) return;
    this.waveSeq++;
    const e = this.placeGuard({ pos, facing: Math.atan2(this.player.pos.y - pos.y, this.player.pos.x - pos.x), route: [], tier }, this.enemies.length, ...this.groups);
    if (this.darkFor > 0) e.guard.type = { ...e.guard.type, sightRange: e.baseSight * 0.35 };
    hearNoise(e.guard, { pos: { ...this.player.pos }, radius: Infinity, source: 'player' }, CONFIG.ai);
  }

  // ---------------------------------------------------------------- what Santa can do

  protected addSpirit(by: number): void {
    const before = this.spirit;
    this.spirit = addSpirit(this.spirit, by, S.spirit.max);
    if (before < S.spirit.max && this.spirit >= S.spirit.max) this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 30 }, 'SILENT NIGHT READY (Z)', '#ffe08a');
  }

  protected useUpgrade(id: string): void {
    if (!SANTA_UPGRADES.includes(id) || id === 'dressing') return super.useUpgrade(id);
    if (!this.player.alive || this.resultShown || this.sceneOpen || this.player.downFor > 0) return;
    if (id === 'kick') this.throwHook();
    else if (id === 'pulse') this.dash();
    else this.silentNight();
  }

  /** The candy cane: whoever it catches lands at your feet; a wall or a crate, and you land at its. */
  protected throwHook(): void {
    const h = S.hook;
    if (this.hookWait > 0) return;
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    const angle = Math.atan2(this.aimPoint.y - me.y, this.aimPoint.x - me.x);
    // A shut door within arm's reach: the cane is also a very good crowbar.
    const door = this.doors.find((d) => !d.open && d.lock !== 'security' && Math.hypot(d.door.centre.x - me.x, d.door.centre.y - me.y) <= CONFIG.doors.interactRadius);
    this.hookWait = h.cooldown;
    this.snd.swing();
    this.emitNoise({ pos: { ...me }, radius: h.noise * ts, source: 'player' });
    const clear = (p: Vec2) => hasLineOfSight(me, p, this.blockers);
    const people = this.enemies.filter((e) => e.guard.char.alive && !this.untouchable(e.guard.char)).map((e) => ({ pos: e.guard.char.pos, e }));
    const got = hookTarget(me, angle, h.range * ts, h.aimWidth * ts, people, clear);
    if (got) {
      const c = got.e.guard.char;
      if (c.shield) c.shield = null as never; // it comes away on the hook
      this.pulling.push({ e: got.e, t: 0 });
      c.downFor = Math.max(c.downFor, h.stun);
      this.knockedDown.add(c);
      this.caneTo = { pos: () => c.pos, left: 0.35 };
      this.floatText({ x: c.pos.x, y: c.pos.y - 18 }, 'HOOKED', '#ff8f85');
      this.redraw(c, got.e.gfx, got.e.palette);
      this.afterHit(c);
      return;
    }
    const drone = hookTarget(me, angle, h.range * ts, h.aimWidth * ts, this.drones.map((v) => ({ pos: v.d.pos, v })), clear);
    if (drone) {
      const at = { ...drone.pos };
      this.caneTo = { pos: () => at, left: 0.25 };
      this.dropDrone(drone.v);
      return;
    }
    if (door) {
      this.setDoor(door, true);
      this.caneTo = { pos: () => door.door.centre, left: 0.2 };
      this.emitNoise({ pos: { ...door.door.centre }, radius: CONFIG.upgrades.kick.noise * ts, source: 'player' });
      return;
    }
    const far = { x: me.x + Math.cos(angle) * h.range * ts, y: me.y + Math.sin(angle) * h.range * ts };
    const t = segmentWallsT(me, far, [...this.blockers, ...this.room.solid]);
    if (t === null || t * h.range < 1.6) {
      this.caneTo = { pos: () => far, left: 0.12 };
      this.hookWait = 0.6;
      return;
    }
    const at = { x: me.x + (far.x - me.x) * t, y: me.y + (far.y - me.y) * t };
    this.pullSelf = { to: at, t: 0 };
    this.caneTo = { pos: () => at, left: 0.5 };
  }

  protected dash(): void {
    if (this.dashWait > 0 || this.me.dragging) return;
    const v = this.playerBody.velocity;
    const speed = Math.hypot(v.x, v.y);
    this.dashDir = speed > 20 ? { x: v.x / speed, y: v.y / speed } : { x: Math.cos(this.player.facing), y: Math.sin(this.player.facing) };
    this.dashFor = S.dash.time;
    this.dashWait = S.dash.cooldown;
    this.pullSelf = null;
    this.snd.gear();
    this.fadeCircle(this.player.pos.x, this.player.pos.y, 9, 0xe0b84a, 0.6, 2.2, 260);
    this.emitNoise({ pos: { ...this.player.pos }, radius: S.dash.noise * CONFIG.tileSize, source: 'player' });
  }

  /** Christmas Spirit, all of it at once: everyone near stops, sits down, and listens. */
  protected silentNight(): void {
    if (this.spirit < S.spirit.max) {
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, `Spirit ${Math.floor(this.spirit)}%`, '#bbbbbb');
      return;
    }
    this.spirit = 0;
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    this.fadeCircle(me.x, me.y, S.spirit.radius * ts, 0xffe08a, 0.35, 1, 900);
    this.blastLight(me, 0xffe9b0);
    this.floatText({ x: me.x, y: me.y - 30 }, 'SILENT NIGHT', '#ffe08a');
    this.snd.slowmo();
    for (const e of this.enemies) {
      const c = e.guard.char;
      if (!c.alive || e.guard.state === 'tied' || this.untouchable(c) || Math.hypot(c.pos.x - me.x, c.pos.y - me.y) > S.spirit.radius * ts) continue;
      c.downFor = Math.max(c.downFor, S.spirit.stun);
      this.knockedDown.add(c);
      this.floatText({ x: c.pos.x, y: c.pos.y - 14 }, '...', '#ffe08a');
      this.afterHit(c);
    }
    for (const v of [...this.drones]) this.dropDrone(v, true);
    for (const x of this.machines) x.m.cooldown = Math.max(x.m.cooldown, S.spirit.stun);
  }

  protected updatePlayer(dt: number, aim: Vec2): void {
    super.updatePlayer(dt, aim);
    this.dashWait = Math.max(0, this.dashWait - dt);
    this.hookWait = Math.max(0, this.hookWait - dt);
    if (this.dashFor > 0) {
      this.dashFor -= dt;
      const speed = CONFIG.player.maxSpeed * S.dash.mul * CONFIG.wounds.leg.speedMulPerPoint ** this.player.wounds.leg;
      this.playerBody.setVelocity(this.dashDir.x * speed, this.dashDir.y * speed);
    } else if (this.pullSelf) {
      const p = this.pullSelf;
      p.t += dt;
      const dx = p.to.x - this.player.pos.x;
      const dy = p.to.y - this.player.pos.y;
      const d = Math.hypot(dx, dy);
      const stuck = p.t > 0.12 && this.playerBody.blocked.none === false;
      if (d < CONFIG.tileSize * 0.75 || p.t > 0.7 || stuck) this.pullSelf = null;
      else this.playerBody.setVelocity((dx / d) * S.hook.selfSpeed * CONFIG.tileSize, (dy / d) * S.hook.selfSpeed * CONFIG.tileSize);
    }
  }

  /** People on the end of the hook, and the cane itself. */
  protected updateMoves(dt: number): void {
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    if (this.caneTo && (this.caneTo.left -= dt) <= 0) this.caneTo = null;
    this.pulling = this.pulling.filter((p) => {
      p.t += dt;
      const c = p.e.guard.char;
      const dx = me.x - c.pos.x;
      const dy = me.y - c.pos.y;
      const d = Math.hypot(dx, dy);
      if (!c.alive || d <= S.hook.landAt * ts || p.t > 0.6) {
        p.e.body.setVelocity(0, 0);
        return false;
      }
      p.e.body.setVelocity((dx / d) * S.hook.pullSpeed * ts, (dy / d) * S.hook.pullSpeed * ts);
      p.e.view.setPosition(c.pos.x, c.pos.y);
      return true;
    });
  }

  // ---------------------------------------------------------------- pickups

  protected updateSantaPickups(): void {
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    for (const p of [...this.pickups]) {
      if (Math.hypot(p.pos.x - me.x, p.pos.y - me.y) > S.pickupReach * ts) continue;
      if (p.kind === 'cookies') {
        const w = this.player.wounds;
        if (w.stomach + w.torso + w.arm + w.leg <= 0) continue; // left for when you need them
        let n = S.cookies.points;
        for (const z of ['stomach', 'torso', 'leg', 'arm'] as const) {
          const k = Math.min(n, w[z]);
          w[z] -= k;
          n -= k;
        }
        w.bleed = 0;
        this.floatText({ x: me.x, y: me.y - 24 }, 'MILK AND COOKIES', '#ffe08a');
        this.afterHit(this.player);
      }
      this.pickups.splice(this.pickups.indexOf(p), 1);
      p.view.destroy();
      this.taken[p.kind]++;
      this.snd.pickup();
      if (p.kind === 'sack') {
        this.restock();
        if (this.painted) this.repaint(false);
      }
      if (p.kind === 'memory') {
        this.addSpirit(S.spirit.perMemory);
        this.openDialog([{ who: 'narration', text: this.job.memory.title.toUpperCase() }, ...this.job.memory.lines], null);
      }
      const goal = this.step?.goal;
      const lines = this.spec.onTake;
      if (lines && (p.kind === 'evidence' || p.kind === 'sack') && (goal?.kind !== 'take' || goal.what === p.kind)) this.say(lines.slice(this.taken[p.kind] - 1, this.taken[p.kind]));
    }
  }

  /** A sack of presents is also a sack of ammunition. */
  protected restock(): void {
    for (const g of Object.values(this.guns)) {
      if (!g) continue;
      const more = Math.max(2, Math.ceil(g.stats.capacity * 1.5));
      g.gun.reserve += more;
    }
    this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 34 }, 'RESTOCKED', '#8fe388');
  }

  // ---------------------------------------------------------------- dialogs that stop the clock

  /** Pages of talk with the world stopped. `choices` waits for 1 or 2 on the last page. */
  protected openDialog(lines: SantaLine[], choices: { key: string; label: string; act: () => void }[] | null): void {
    if (this.sceneOpen || this.resultShown) return;
    this.sceneOpen = true;
    this.physics.pause();
    const { width: W, height: H } = CONFIG.view;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const put = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth & Phaser.GameObjects.GameObject>(o: T, d: number): T => {
      o.setScrollFactor(0).setDepth(d);
      objs.push(o);
      return o;
    };
    put(this.add.rectangle(W / 2, H / 2, W, H, 0x05060a, 0.86), 1003);
    let y = Math.max(60, H / 2 - lines.length * 28);
    for (const l of lines) {
      const who = SANTA_SPEAKERS[l.who];
      if (who.name) {
        const n = put(this.add.text(W / 2, y, who.name, { fontFamily: 'monospace', fontSize: '12px', color: who.color }).setOrigin(0.5, 0), 1004);
        y += n.height + 1;
      }
      const t = put(this.add.text(W / 2, y, l.text, { fontFamily: 'monospace', fontSize: '15px', color: who.name ? '#ffffff' : '#c9ced8', align: 'center', wordWrap: { width: 700 }, lineSpacing: 3, fontStyle: who.name ? 'normal' : 'italic' }).setOrigin(0.5, 0), 1004);
      y += t.height + 12;
    }
    y += 10;
    const close = (act?: () => void) => {
      if (!this.dialog) return;
      objs.forEach((o) => o.destroy());
      this.input.keyboard?.off('keydown', keys);
      this.input.off('pointerdown', click);
      this.dialog = null;
      this.dialogShut = this.time.now;
      this.sceneOpen = false;
      this.physics.resume();
      act?.();
    };
    const openedAt = this.time.now;
    const keys = (e: KeyboardEvent) => {
      if (this.time.now - openedAt < 350) return;
      if (choices) {
        const c = choices.find((x) => x.key === e.key);
        if (c) close(c.act);
      } else if (['Enter', ' ', 'e', 'E', 'Escape'].includes(e.key)) close();
    };
    const click = () => !choices && this.time.now - openedAt > 350 && close();
    if (choices) {
      for (const c of choices) {
        const t = put(this.add.text(W / 2, y, `${c.key}   ${c.label}`, { fontFamily: 'monospace', fontSize: '17px', color: '#ffe08a', backgroundColor: '#1b1d22' }).setPadding(14, 8, 14, 8).setOrigin(0.5, 0), 1004);
        t.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.time.now - openedAt > 350 && close(c.act));
        y += t.height + 10;
      }
    } else put(this.add.text(W / 2, Math.min(H - 26, y), 'Enter', { fontFamily: 'monospace', fontSize: '12px', color: '#7c8491' }).setOrigin(0.5, 0), 1004);
    this.dialog = { objs, keys, click };
    this.sceneObjs = objs;
    this.input.keyboard?.on('keydown', keys);
    this.input.on('pointerdown', click);
    this.sceneKeys = keys;
    this.shotBuffer = 0;
  }

  /** The last scene: both answers are always there, and neither is marked. */
  protected openChoice(): void {
    if (this.chosen || this.resultShown || !this.player.alive) return;
    if (this.sceneOpen) {
      this.time.delayedCall(500, () => this.openChoice());
      return;
    }
    this.openDialog(SANTA_CHOICE.lines, [
      { ...SANTA_CHOICE.spare, act: () => this.choose('spare') },
      { ...SANTA_CHOICE.kill, act: () => this.choose('kill') },
    ]);
  }

  protected choose(e: SantaEnding): void {
    this.chosen = e;
    if (e === 'spare') return;
    this.snd.shot('shot_rifle', 16);
    this.cameras.main.flash(120, 255, 255, 255);
  }

  // ---------------------------------------------------------------- the end of a job

  protected santaResult(): SantaResult {
    const c = this.finalConduct();
    return {
      job: this.job.id,
      success: this.mission.status === 'success',
      memory: this.taken.memory > 0,
      machines: this.machines.filter((x) => !working(x.m) && !x.m.data.friendly).length,
      spared: c.surrenders + c.nonLethal,
      killed: c.combatantKills + c.executions + c.civilianKills,
    };
  }

  protected showResult(): void {
    this.talk = [];
    this.talkText?.destroy();
    this.talkName?.destroy();
    this.talkText = this.talkName = null;
    hush(false);
    super.showResult();
  }

  protected resultLines(): string[] {
    const r = this.santaResult();
    const aid = santaAid(r, S);
    const last = this.job === SANTA_JOBS[SANTA_JOBS.length - 1];
    return [
      r.success ? 'DELIVERED' : 'NOT TONIGHT',
      this.job.title,
      r.success ? '' : (this.mission.failReason ?? ''),
      '',
      `Time            ${this.elapsed.toFixed(1)}s`,
      `Machines down   ${r.machines}/${this.machines.filter((x) => !x.m.data.friendly).length}`,
      `Soldiers        ${r.killed} killed, ${r.spared} let live`,
      `Rudolph         ${r.memory || loadRun()?.santa?.memories.includes(r.job) ? 'remembered' : 'something of his is still out there'}`,
      '',
      ...(r.success ? [`Aid             ${aid}`, ''] : []),
      r.success ? (last ? 'Enter: morning' : 'Enter: back to the crash site') : 'R: try again  |  Enter: back to the crash site',
    ];
  }

  protected canRestartJob(): boolean {
    return this.resultShown && this.mission.status !== 'success';
  }

  protected restartJob(): void {
    this.keepMemory();
    this.scene.restart({ seed: this.seed });
  }

  /** A memory found on a job that went wrong is still found. */
  protected keepMemory(): void {
    const run = loadRun();
    if (!run?.santa || this.mission.status === 'success') return;
    finishSantaJob(run.santa, { ...this.santaResult(), success: false }, S);
    saveRun(run);
  }

  protected walkAway(): void {
    if (this.resultShown || this.sceneOpen || this.time.now - this.dialogShut < 200) return;
    if (this.elapsed - this.escArmedAt > 2) {
      this.escArmedAt = this.elapsed;
      this.floatText({ x: this.player.pos.x, y: this.player.pos.y - 24 }, 'Esc again to go back to the crash site', '#ffa23d');
      return;
    }
    this.keepMemory();
    this.scene.start('SantaHub');
  }

  protected reportToRun(): void {
    const run = loadRun();
    if (!run?.santa) {
      this.scene.start('Menu');
      return;
    }
    if (this.mission.status !== 'success') {
      this.keepMemory();
      this.scene.start('SantaHub');
      return;
    }
    this.applyKitUsage(run);
    run.cash += finishSantaJob(run.santa, this.santaResult(), S);
    run.day++;
    supplyAmmo(run.kit, S.ammoBoxes);
    if (this.chosen) run.santa.ending = this.chosen;
    saveRun(run);
    if (this.chosen) this.scene.start('SantaEnd', { ending: this.chosen });
    else this.scene.start('SantaHub');
  }

  // ---------------------------------------------------------------- drawing

  protected drawFrame(...args: Parameters<GameScene['drawFrame']>): void {
    super.drawFrame(...args);
    if (!this.fxTop) return;
    // Up the chimney: not there to be seen, whoever is looking.
    if (this.boss && this.boss.recovering > 0) this.boss.e.view.setVisible(false);
    this.drawGround();
    this.drawTop();
    this.drawBars();
  }

  protected drawGround(): void {
    const g = this.ground.clear();
    const ts = CONFIG.tileSize;
    for (const c of this.spec.rules?.claims ? this.claims() : []) {
      g.fillStyle(0xc9762a, 0.13).fillCircle(c.pos.x, c.pos.y, c.radius * ts);
      g.lineStyle(2, 0xc9762a, 0.7).strokeCircle(c.pos.x, c.pos.y, c.radius * ts);
    }
    for (const x of this.machines) {
      if (!working(x.m)) continue;
      if (x.m.kind === 'emitter') g.lineStyle(1, 0xb98cff, 0.28).strokeCircle(x.m.pos.x, x.m.pos.y, S.silenceRadius * ts);
      if (x.m.kind === 'sprayer') g.fillStyle(0x000000, 0.3).fillCircle(x.m.pos.x, x.m.pos.y, S.paint.radius * ts);
      if (x.m.kind === 'truck' && !this.convoyDone) g.lineStyle(1, 0xe0b84a, 0.35).strokeCircle(x.m.pos.x, x.m.pos.y, S.truck.near * ts);
    }
    for (const p of this.pickups) {
      const t = 0.5 + 0.5 * Math.sin(this.elapsed * 3);
      g.lineStyle(1.5, p.kind === 'memory' ? 0xff3b30 : 0xe0b84a, 0.3 + 0.4 * t).strokeCircle(p.pos.x, p.pos.y, 17 + 2 * t);
    }
  }

  protected drawTop(): void {
    const g = this.fxTop.clear();
    const ts = CONFIG.tileSize;
    const me = this.player.pos;
    for (const x of this.machines) {
      const m = x.m;
      if (!working(m)) continue;
      const r = machineRadius(m, ts);
      if (this.isShielded(m)) g.lineStyle(2, 0x7fe6e0, 0.35 + 0.2 * Math.sin(this.elapsed * 4 + m.id)).strokeCircle(m.pos.x, m.pos.y, r * 1.35);
      if (m.data.size === 1 && m.hp < m.max && (x.sinceHurt < 4 || m.data.friendly)) this.bar(g, m.pos.x, m.pos.y - r - 9, 30, 4, m.hp / m.max, m.data.friendly ? 0x8fe388 : ORANGE);
    }
    for (const h of this.hazards) {
      if (h.kind === 'beam') {
        const end = { x: h.from.x + Math.cos(h.angle) * h.length, y: h.from.y + Math.sin(h.angle) * h.length };
        if (h.t < h.warn) g.lineStyle(1 + (h.t / h.warn) * 1.5, RED, 0.35 + 0.5 * (h.t / h.warn)).lineBetween(h.from.x, h.from.y, end.x, end.y);
        else {
          g.lineStyle(h.width * 1.8, RED, 0.35).lineBetween(h.from.x, h.from.y, end.x, end.y);
          g.lineStyle(h.width, 0xffd0c0, 0.95).lineBetween(h.from.x, h.from.y, end.x, end.y);
        }
        continue;
      }
      const total = h.kind === 'orbital' ? h.follow + h.warn : h.warn;
      const locked = h.kind === 'strike' || h.t >= h.follow;
      const color = locked ? RED : ORANGE;
      g.fillStyle(color, 0.1 + 0.16 * (h.t / total)).fillCircle(h.pos.x, h.pos.y, h.wound * ts);
      g.lineStyle(2, color, 0.9).strokeCircle(h.pos.x, h.pos.y, h.wound * ts);
      g.lineStyle(1.5, color, 0.7).strokeCircle(h.pos.x, h.pos.y, h.wound * ts * Math.max(0, 1 - h.t / total));
      if (h.kind === 'orbital') g.lineStyle(locked ? 4 : 1.5, 0xffd0c0, locked ? 0.8 : 0.35).lineBetween(h.pos.x, h.pos.y - 900, h.pos.x, h.pos.y);
    }
    for (const { d } of this.drones) {
      if (d.phase === 'fly') continue;
      const reach = S.drone.diveRange * ts;
      const hard = d.phase === 'dive' || d.t >= S.drone.lock - S.drone.freeze;
      g.lineStyle(hard ? 3 : 1.5, RED, hard ? 0.95 : 0.6).lineBetween(d.pos.x, d.pos.y, d.pos.x + Math.cos(d.angle) * reach, d.pos.y + Math.sin(d.angle) * reach);
    }
    if (this.caneTo) {
      const to = this.caneTo.pos();
      const len = Math.hypot(to.x - me.x, to.y - me.y) || 1;
      const u = { x: (to.x - me.x) / len, y: (to.y - me.y) / len };
      // White, with red turns.
      g.lineStyle(4, 0xe9e4da, 1).lineBetween(me.x, me.y, to.x, to.y);
      g.lineStyle(4, 0xa3211e, 1);
      for (let s = 0; s < len; s += 12) g.lineBetween(me.x + u.x * s, me.y + u.y * s, me.x + u.x * Math.min(len, s + 6), me.y + u.y * Math.min(len, s + 6));
    }
  }

  protected bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, share: number, color: number): void {
    g.fillStyle(0x000000, 0.75).fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    g.fillStyle(color, 1).fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, share)), h);
  }

  /** Where the job wants you next, for the arrow at the edge of the screen. */
  protected goalAt(): Vec2 | null {
    const me = this.player.pos;
    const near = (list: Vec2[]) => list.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0] ?? null;
    if (this.mission.step > 0) return this.room.exit ? { x: this.room.exit.x + this.room.exit.w / 2, y: this.room.exit.y + this.room.exit.h / 2 } : null;
    const g = this.step?.goal;
    if (!g) return null;
    if (g.kind === 'break') return near(this.machines.filter((x) => g.machines.includes(x.m.kind) && working(x.m)).map((x) => x.m.pos));
    if (g.kind === 'take') return near(this.pickups.filter((p) => p.kind === g.what).map((p) => p.pos));
    if (g.kind === 'boss') return this.boss && this.boss.recovering <= 0 ? this.boss.e.guard.char.pos : null;
    if (g.kind === 'convoy') return this.machines.find((x) => x.m.kind === 'truck')?.m.pos ?? null;
    return null;
  }

  protected drawBars(): void {
    const g = this.bars.clear();
    const { width: W, height: H } = CONFIG.view;
    if (this.resultShown || this.sceneOpen) {
      this.barText.setText('');
      return;
    }
    // The pylons take the HUD out with the lights.
    const dark = this.darkFor > 0;
    if (this.hud.visible === dark) this.hud.setVisible(!dark);
    if (dark) {
      this.barText.setText('');
      return;
    }
    let label = '';
    const big = this.machines.find((x) => x.m.data.size === 3 && working(x.m) && (this.mission.alarmRaised || x.m.hp < x.m.max));
    const truck = this.machines.find((x) => x.m.kind === 'truck' && working(x.m) && !this.convoyDone);
    const b = this.boss;
    if (this.elapsed < this.briefFor) label = ''; // the briefing is there
    else if (b && b.lives > 0 && !b.waiting && this.spec.boss!.lives > 0) {
      label = this.spec.boss!.name;
      const n = this.spec.boss!.lives;
      for (let i = 0; i < n; i++) g.fillStyle(i < b.lives ? RED : 0x333842, 1).fillRect(W / 2 - n * 13 + i * 26 + 2, 56, 22, 6);
    } else if (big) {
      label = this.label(big.m) + (this.isShielded(big.m) ? '  (shielded)' : '') + (this.rage ? `  WOUND UP x${this.rage}` : '');
      this.bar(g, W / 2, 56, 320, 7, big.m.hp / big.m.max, this.isShielded(big.m) ? 0x4d8f8c : RED);
    } else if (truck) {
      label = 'The presents';
      this.bar(g, W / 2, 56, 220, 7, truck.m.hp / truck.m.max, 0x8fe388);
    }
    if (this.barText.text !== label) this.barText.setText(label);
    // Christmas Spirit: a candle that fills.
    const share = this.spirit / S.spirit.max;
    this.bar(g, W / 2 + 215, H - 14, 150, 5, share, share >= 1 ? (Math.sin(this.elapsed * 8) > 0 ? 0xfff2c0 : 0xffe08a) : 0xa3211e);
    // Where next: an arrow on the edge of the screen while it is off it.
    const at = this.goalAt();
    if (!at) return;
    const cam = this.cameras.main;
    const v = cam.worldView;
    if (v.contains(at.x, at.y)) return;
    const a = Math.atan2(at.y - v.centerY, at.x - v.centerX);
    const [hw, hh] = [W / 2 - 34, H / 2 - 74];
    const k = Math.min(hw / Math.max(1e-6, Math.abs(Math.cos(a))), hh / Math.max(1e-6, Math.abs(Math.sin(a))));
    const p = { x: W / 2 + Math.cos(a) * k, y: H / 2 + Math.sin(a) * k };
    const tip = (off: number, r: number) => ({ x: p.x + Math.cos(a + off) * r, y: p.y + Math.sin(a + off) * r });
    const [t1, t2, t3] = [tip(0, 11), tip(2.5, 9), tip(-2.5, 9)];
    g.fillStyle(0xe0b84a, 0.9).fillTriangle(t1.x, t1.y, t2.x, t2.y, t3.x, t3.y);
  }
}
