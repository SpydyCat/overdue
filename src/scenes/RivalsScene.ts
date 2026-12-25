// Rivals (PvP): two to four players fight in a generated building, split screen or online. The
// rules (sides, rounds, score, starting points) are in logic/pvp.ts; this scene is the mission scene
// with no contract: players start outside different entrances, the guards are in or out, and the
// last side standing takes the round. Each round is a new building from the match code.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import type { Building } from '../logic/building';
import type { Character } from '../logic/character';
import { isStanding } from '../logic/coop';
import type { Vec2 } from '../logic/movement';
import {
  DEFAULT_RIVALS,
  fitMatch,
  matchWinner,
  newMatch,
  newMatchCode,
  pickSpawns,
  roundOutcome,
  roundSeed,
  scoreLine,
  scoreRound,
  settingsLine,
  sideCount,
  sideName,
  sideOf,
  timeoutWinner,
  type RivalsMatch,
} from '../logic/pvp';
import { Rng } from '../logic/rng';
import { deriveSeed, type SeedInfo } from '../logic/seed';
import { kbName } from '../ui/bindingsStore';
import { hiddenFromCameras, hideFromCameras } from '../ui/resolution';
import { MUSIC_CUES, cueTrack, type MusicId } from '../data/music';
import { setLoop } from '../ui/sfx';
import { originOf } from '../ui/worldArt';
import { GameScene, type OnlineGame, type SplitView } from './GameScene';
import type { CoopPlayer, PlayerSlot } from './playerSlot';
import type { StartMsg } from '../net/game';

type GameData = Parameters<GameScene['init']>[0];

export class RivalsScene extends GameScene {
  protected match: RivalsMatch = newMatch(DEFAULT_RIVALS, 2, 'AAAAAA');
  protected rivalsBuilding: Building | null = null;
  protected spawnPoints: Vec2[] = [];
  protected roundOver = false;
  protected matchOver = false;
  protected scoreText!: Phaser.GameObjects.Text;
  protected tags: Phaser.GameObjects.Text[] = [];
  /** Guards' sight rates held back for the grace at the start of a round. */
  protected graceRates: { e: GameScene['enemies'][number]; rate: number }[] = [];

  constructor() {
    super('Rivals');
  }

  init(data: GameData & { coop?: CoopPlayer[]; online?: OnlineGame; rivals?: RivalsMatch }): void {
    const players = data.online ? data.online.slots.length : (data.coop?.length ?? 1);
    this.match = fitMatch(data.rivals ?? newMatch(DEFAULT_RIVALS, players, newMatchCode(Date.now())), players);
    this.rivalsBuilding = null;
    this.spawnPoints = [];
    this.roundOver = false;
    this.matchOver = matchWinner(this.match) !== null;
    this.tags = [];
    super.init({ ...data, mode: 'single', recon: [], seed: data.seed ?? roundSeed(this.match) });
  }

  create(): void {
    super.create();
    this.exitPad?.setVisible(false); // nobody extracts
    this.exitLabel?.setVisible(false);
    // A moment's grace: guards cannot spot anyone by sight while the sides get going.
    this.graceRates = this.enemies.map((e) => ({ e, rate: e.guard.type.awarenessRate }));
    for (const { e } of this.graceRates) e.guard.type = { ...e.guard.type, awarenessRate: 0 };
    const s = this.match.settings;
    this.tags = this.players.map((p) =>
      this.add
        .text(p.char.pos.x, p.char.pos.y - 22, p.name ? `P${p.index + 1} ${p.name}` : `P${p.index + 1}`, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: this.sideColor(p.index),
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(8),
    );
    this.scoreText = this.add
      .text(CONFIG.view.width - 8, 58, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa', align: 'right' })
      .setPadding(6, 4, 6, 4)
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.scoreText.setText(`RIVALS  ${s.teams ? 'teams' : 'free-for-all'}\n${scoreLine(this.match)}`);
  }

  protected sideColor(index: number): string {
    const s = this.match.settings;
    return s.teams ? CONFIG.rivals.teamColors[sideOf(index, s)] ?? '#ffffff' : CONFIG.coop.hudColors[index] ?? '#ffffff';
  }

  protected sameSide(a: PlayerSlot, b: PlayerSlot): boolean {
    return sideOf(a.index, this.match.settings) === sideOf(b.index, this.match.settings);
  }

  /** A track for each round. */
  protected musicFor(): MusicId {
    return cueTrack(MUSIC_CUES.rivals, this.match.round - 1);
  }

  // ---- the building: no contract, guards only when asked for

  protected makeBuilding(): Building {
    const b = super.makeBuilding();
    this.rivalsBuilding = b;
    return b;
  }

  protected createObjective(): void {}

  protected createEnemies(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    if (this.match.settings.guards) super.createEnemies(walls, doorBlocks);
  }

  protected createCivilians(walls: Phaser.Physics.Arcade.StaticGroup, doorBlocks: Phaser.Physics.Arcade.StaticGroup): void {
    if (this.match.settings.guards) super.createCivilians(walls, doorBlocks);
  }

  protected createCameras(): void {
    if (this.match.settings.guards) super.createCameras();
  }

  // ---- where everyone starts

  /** Each side outside its own entrance, as far from the others as the map (or the screen) allows. */
  protected spawnFor(index: number): Vec2 {
    if (this.players.length < 2) return super.spawnFor(index);
    if (!this.spawnPoints.length) this.spawnPoints = this.pickRivalSpawns();
    const s = this.match.settings;
    const side = sideOf(index, s);
    const base = this.spawnPoints[side] ?? this.room.spawn;
    const nth = this.players.filter((p) => p.index < index && sideOf(p.index, s) === side).length;
    if (nth === 0) return { ...base };
    // A teammate starts beside the first of the side.
    const ts = CONFIG.tileSize;
    const free = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
      .map(([dx, dy]) => ({ x: base.x + dx * ts, y: base.y + dy * ts }))
      .filter((at) => !this.room.isWall(Math.floor(at.x / ts), Math.floor(at.y / ts)));
    return free[nth - 1] ?? { ...base };
  }

  protected pickRivalSpawns(): Vec2[] {
    const b = this.rivalsBuilding;
    const n = sideCount(this.players.length, this.match.settings);
    if (!b) return [];
    const cfg = CONFIG.rivals;
    const bc = CONFIG.building;
    const [ox, oy] = originOf(b);
    const right = ox + b.cols * bc.cellW;
    const bottom = oy + b.rows * bc.cellH;
    const out = cfg.spawnOut;
    const ok = (v: Vec2 | null): v is Vec2 => !!v;
    // Outside each entrance, a few steps into the yard.
    const first = b.entrances
      .map(({ tile: [x, y] }) => this.openNear(x + (x === ox ? -out : x === right ? out : 0), y + (y === oy ? -out : y === bottom ? out : 0)))
      .filter(ok);
    // The yard's corners too, for a third and fourth side.
    const rest = [
      [ox - out, oy - out],
      [right + out, oy - out],
      [ox - out, bottom + out],
      [right + out, bottom + out],
    ]
      .map(([x, y]) => this.openNear(x, y))
      .filter(ok);
    // With the guards in, nobody starts in a guard's lap (unless there is nowhere else).
    const posts = this.match.settings.guards ? this.room.guards.map((g) => g.pos) : [];
    const clear = cfg.guardClear * CONFIG.tileSize;
    const away = (list: Vec2[]) => {
      const far = list.filter((p) => posts.every((g) => Math.hypot(g.x - p.x, g.y - p.y) >= clear));
      return far.length ? far : list;
    };
    const rng = new Rng(deriveSeed(this.seed.base, `rivals-spawns-${this.players.length}-net`));
    return pickSpawns(away(first), away(rest), n, rng);
  }

  /** The middle of the nearest open tile to (tx, ty), searching outwards a few tiles. */
  protected openNear(tx: number, ty: number): Vec2 | null {
    const ts = CONFIG.tileSize;
    for (let r = 0; r <= 5; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = tx + dx;
          const y = ty + dy;
          if (x < 1 || y < 1 || x >= this.room.cols - 1 || y >= this.room.rows - 1 || this.room.isWall(x, y)) continue;
          return { x: (x + 0.5) * ts, y: (y + 0.5) * ts };
        }
      }
    }
    return null;
  }

  // ---- who sees whom, who the camera follows, who can help whom

  /** On one machine each player gets their own part of the screen, so nobody sees what the other sides see. */
  protected wantsSplit(): boolean {
    return this.coop && !this.online;
  }

  /** The fog lifts only for the side being watched (yours, or the one you watch once you are out). */
  protected viewersFor(focus: PlayerSlot): PlayerSlot[] {
    return this.inMission().filter((p) => this.sameSide(p, focus));
  }

  /** The other sides show only where the watched side can see them. */
  protected playerShown(p: PlayerSlot, focus: PlayerSlot, see: (c: Character) => boolean): boolean {
    return this.sameSide(p, focus) || see(p.char);
  }

  /** Who `me`'s screen watches: themselves, or once out of the round a teammate, else anyone still in it. */
  protected focusOf(me: PlayerSlot): PlayerSlot {
    if (me.char.alive && !me.down.out) return me;
    const up = this.inMission();
    return up.find((p) => this.sameSide(p, me)) ?? up[0] ?? me;
  }

  /** Online: this browser's screen. */
  protected cameraFocus(): PlayerSlot {
    return this.online ? this.focusOf(this.local) : this.local;
  }

  /** A split screen: each view. */
  protected viewFocus(view: SplitView): PlayerSlot {
    return this.focusOf(view.slot);
  }

  protected outLine(p: PlayerSlot): string {
    const view = this.views.find((v) => v.slot === p);
    const f = view ? this.viewFocus(view) : p;
    return f === p ? 'KILLED' : `KILLED · watching P${f.index + 1}`;
  }

  protected canRevive(slot: PlayerSlot): boolean {
    return this.sameSide(slot, this.me);
  }

  /** Nothing to abort: there is no contract. */
  protected interaction(): ReturnType<GameScene['interaction']> {
    const act = super.interaction();
    return act?.kind === 'abort' ? null : act;
  }

  // ---- going down

  /**
   * Free-for-all: a lethal hit kills (nobody would help you up). Teams: you go down and bleed out
   * as in co-op, and a teammate can get you up.
   */
  protected playerHit(slot: PlayerSlot): void {
    const c = slot.char;
    if (!this.match.settings.teams && !c.alive && !slot.down.out) {
      slot.down.downed = false;
      slot.down.out = true;
      c.downFor = 0;
      this.floatText({ x: c.pos.x, y: c.pos.y - 24 }, `P${slot.index + 1} KILLED`, '#ff5555');
    }
    super.playerHit(slot); // out already: only the redraw
  }

  // ---- rounds

  /** The guards' grace runs out a few seconds into the round. */
  protected checkWipeout(): void {
    if (!this.graceRates.length || this.elapsed < CONFIG.rivals.guardGrace) return;
    for (const { e, rate } of this.graceRates) e.guard.type = { ...e.guard.type, awarenessRate: rate };
    this.graceRates = [];
  }

  protected objectiveHint(): string {
    const left = Math.max(0, CONFIG.rivals.roundSeconds - this.elapsed);
    const clock = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    return `Round ${this.match.round}  ${clock}  ·  ${this.match.settings.teams ? 'last team standing' : 'last one standing'}`;
  }

  protected checkEnd(): void {
    if (this.roundOver || this.players.length < 2) return;
    const s = this.match.settings;
    const standing = this.players.map((p) => p.char.alive && isStanding(p.down));
    const now = roundOutcome(standing, s);
    if (now.over) return this.endRound(now.winner, false);
    if (this.elapsed >= CONFIG.rivals.roundSeconds) this.endRound(timeoutWinner(standing, s), true);
  }

  /** The round is over: score it, show it, and (host) bring on the next building after a moment. */
  protected endRound(winner: number | null, timedOut: boolean): void {
    this.roundOver = true;
    const s = this.match.settings;
    const next = scoreRound(this.match, winner);
    const champ = matchWinner(next);
    this.match = next;
    this.matchOver = champ !== null;
    if (winner !== null && winner === sideOf(this.local.index, s)) this.snd.cash();
    const plural = s.teams; // "Blue team take", "P2 takes"
    const head =
      champ !== null
        ? `${sideName(champ, s).toUpperCase()} ${plural ? 'WIN' : 'WINS'} THE MATCH`
        : winner === null
          ? 'ROUND DRAWN'
          : `${sideName(winner, s).toUpperCase()} ${plural ? 'TAKE' : 'TAKES'} ROUND ${next.round - 1}`;
    const why = timedOut ? 'Time ran out' : winner === null ? 'Nobody left standing' : '';
    const lines = [head, ...(why ? [why] : []), '', scoreLine(next), ...(next.draws ? [`Drawn rounds  ${next.draws}`] : []), ''];
    const keys = this.matchOver
      ? this.isGuest
        ? ''
        : `R rematch  |  ${kbName(this.binds.kb.back)} ${this.online ? 'lobby (everyone)' : 'menu'}${this.pad.connected || this.coop ? '\npad: A rematch  |  B back' : ''}`
      : `Next round in ${Math.round(CONFIG.rivals.roundPauseMs / 1000)}s`;
    this.resultShown = true;
    this.revealAll = true;
    this.updateVision();
    this.physics.pause();
    this.holdGfx.clear();
    setLoop('heart', null);
    const color = winner === null ? '#d8dde6' : this.sideColor(this.players.find((p) => sideOf(p.index, s) === winner)?.index ?? 0);
    this.banner
      .setText([...lines, keys].join('\n'))
      .setAlign('left')
      .setFontSize(18)
      .setColor(color)
      .setVisible(true);
    this.glassBehind(this.banner);
    this.scoreText.setText(`RIVALS  ${s.teams ? 'teams' : 'free-for-all'}\n${scoreLine(next)}`);
    if (this.isHost) {
      this.sendSnap();
      const guestKeys = this.matchOver ? 'Waiting for the host: a rematch, or back to the lobby' : keys;
      this.lastResult = { k: 'result', text: [...lines, guestKeys].join('\n'), color };
      this.online!.session.relay(this.lastResult);
    }
    if (!this.matchOver && !this.isGuest) this.time.delayedCall(CONFIG.rivals.roundPauseMs, () => this.startRound(next));
  }

  protected startRound(m: RivalsMatch): void {
    const online = this.online ? this.freshOnline() : undefined;
    const players = online ? online.slots.length : this.players.length;
    const match = fitMatch(m, players);
    this.scene.restart({ seed: roundSeed(match), coop: this.coopSetup ?? undefined, online, rivals: match });
  }

  /** R / Backspace / A, and N / Y: once the match is won, a rematch on new buildings. Never mid-match. */
  protected loadSeed(_seed: SeedInfo): void {
    if (this.isGuest || !this.matchOver) return;
    const players = this.online ? this.freshOnline().slots.length : this.players.length;
    this.startRound(newMatch(this.match.settings, players, newMatchCode(Date.now())));
  }

  /** No seed box: the match picks the buildings. */
  protected openPrompt(): void {}

  protected startMsg(): StartMsg {
    return { ...super.startMsg(), rv: this.match };
  }

  protected guestWaitLine(): string {
    return `${kbName(this.binds.kb.back)}: leave the room`;
  }

  protected keysOnScreen(): 'always' | 'start' | 'notes' {
    return 'start';
  }

  protected showBriefing(): void {
    const s = this.match.settings;
    const mins = CONFIG.rivals.roundSeconds / 60;
    const title =
      `RIVALS  ·  ROUND ${this.match.round}\n${settingsLine(s)}\n` +
      (s.teams ? `Blue: P1 and P3  ·  Orange: P2 and P4\n` : '') +
      `Last ${s.teams ? 'team' : 'one'} standing takes the round (${mins % 1 ? mins.toFixed(1) : mins} min on the clock).` +
      (s.guards ? '\nThe guards shoot at everyone.' : '');
    const text = this.add
      .text(CONFIG.view.width / 2, 70, title, { fontFamily: 'monospace', fontSize: '16px', color: '#ffffff', align: 'center' })
      .setPadding(18, 12, 18, 12)
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    const glass = this.glassBehind(text);
    this.tweens.add({ targets: [text, glass], alpha: 0, delay: CONFIG.mission.briefingMs, duration: 600, onComplete: () => (text.destroy(), glass.destroy()) });
  }

  // ---- drawing

  /** The shared line: the clock, the guards only when they are in, and the match code. */
  protected updateHud(): void {
    super.updateHud();
    if (this.me !== this.local || !this.teamHud) return;
    const guards = this.match.settings.guards
      ? `guards ${this.enemies.filter((e) => e.guard.char.alive).length}/${this.enemies.length}  |  ${this.mission.alarmRaised ? 'ALARM' : 'no alarm'}  |  `
      : '';
    const place = this.rivalsBuilding ? ` (${this.rivalsBuilding.typeName.toLowerCase()})` : '';
    this.teamHud.setText(`${guards}> ${this.objectiveHint()}\nMATCH ${this.match.code}  ·  building ${this.seed.base}${place}${this.teamLines()}`);
  }

  protected drawFrame(dt: number, bullets?: Parameters<GameScene['drawFrame']>[1]): void {
    super.drawFrame(dt, bullets);
    const focus = this.cameraFocus();
    for (const p of this.players) {
      const tag = this.tags[p.index];
      if (!tag) continue;
      tag.setPosition(p.char.pos.x, p.char.pos.y - 22);
      tag.setVisible(p.view.visible && !p.down.out && p.char.alive);
      hideFromCameras(tag, hiddenFromCameras(p.view)); // a split screen: only in the views that see them
      // Online, someone you cannot see does not give themselves away by their crosshair.
      if (this.online && !this.sameSide(p, focus)) p.crosshair.setVisible(p.view.visible);
    }
    if (this.online && focus !== this.local && !this.resultShown) {
      this.scoreText.setText(`RIVALS  ${this.match.settings.teams ? 'teams' : 'free-for-all'}\n${scoreLine(this.match)}\nOut: watching P${focus.index + 1}`);
    }
  }
}
