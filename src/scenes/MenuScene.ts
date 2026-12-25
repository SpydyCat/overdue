import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { fitScreen, SOFTWARE_GL } from '../ui/resolution';
import { CONFIG } from '../config';
import { hash } from '../ui/worldArt';
import { formatSeed, parseSeedString, randomSeedInfo } from '../logic/seed';
import { openSeedPrompt } from '../ui/seedPrompt';
import { abandonMission } from '../logic/run';
import { SANTA_JOBS } from '../data/santaCampaign';
import { cfgFor, continueRun, loadBest, loadCampaignDone, loadCheckpoint, loadRun, loadSantaDone, payMul, peekRun, retryChapter, startCampaign, startDailyRun, startNewRun, startSanta, today, useSlot } from '../ui/runStore';
import { chapterOf, chapterTitle, nameOf } from '../logic/campaign';
import { ENDING_IDS } from '../data/campaign';
import { account, logOut, onAccountChange, onSavesReplaced, syncStatus, type SyncStatus } from '../ui/account';
import { openAccountPrompt, type AccountMode } from '../ui/accountPrompt';
import { MUSIC_CUES, cueTrack, type MusicId } from '../data/music';
import { openCreditsScreen } from '../ui/creditsScreen';
import { isMusicOff, musicNow, playMusic, toggleMusicOff } from '../ui/music';
import { stopAllLoops, toggleMute } from '../ui/sfx';
import { loadPresets } from '../ui/profileStore';
import { preloadUi, uiBox } from '../ui/uiKit';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { openControlsScreen } from '../ui/controlsScreen';
import { openCoopJoin, type JoinOptions } from '../ui/coopJoin';
import { openRivalsSetup } from '../ui/rivalsSetup';
import { newMatch, newMatchCode } from '../logic/pvp';
import { coopSession, setCoopSession } from '../ui/coopSession';
import type { CoopPlayer } from './playerSlot';
import { openOnlineLobby } from '../ui/onlineLobby';

interface MenuItem {
  label: string;
  detail: string;
  action: () => void;
}

/** Which menu track is next. */
let menuVisits = 0;

/** Title screen: survival mode (new, continue, daily), a single map, co-op, the range. */
export class MenuScene extends Phaser.Scene {
  private items: MenuItem[] = [];
  private rows: { box: Phaser.GameObjects.NineSlice; text: Phaser.GameObjects.Text; detail: Phaser.GameObjects.Text }[] = [];
  private selected = 0;
  private notice!: Phaser.GameObjects.Text;
  private promptOpen = false;
  private confirmNewUntil = 0;
  private confirmWhat = '';
  private accountPanel: Phaser.GameObjects.GameObject[] = [];
  /** The cloud save arrived while a form was open: redraw the menu once it closes. */
  private restartAfterPrompt = false;

  constructor() {
    super('Menu');
  }

  preload(): void {
    preloadUi(this);
  }

  /** The co-op submenu is the same scene with other rows. */
  private sub: 'coop' | 'survival' | 'campaign' | null = null;
  /** Back from an online mission: open the lobby again, with this notice (may be empty). */
  private lobbyNotice: string | null = null;

  init(data: { sub?: 'coop' | 'survival' | 'campaign'; lobby?: string }): void {
    this.sub = data?.sub ?? null;
    this.lobbyNotice = typeof data?.lobby === 'string' ? data.lobby : null;
    // Phaser keeps the last start's data when a later start passes none (the flat's front door,
    // the game-over screen): forget it, so those open the main menu, not the last sub-menu.
    this.sys.settings.data = {};
  }

  create(): void {
    this.input.setDefaultCursor(UI_CURSOR);
    stopAllLoops();
    // Another track each time you come back to the menu, but not when a sub-menu redraws it.
    const now = musicNow().id;
    playMusic(now && (MUSIC_CUES.menu as readonly MusicId[]).includes(now) ? now : cueTrack(MUSIC_CUES.menu, menuVisits++));
    applyGrade(fitScreen(this.cameras.main), CONFIG.look.menuGrade);
    this.selected = 0;
    this.promptOpen = false;
    const { width: W, height: H } = CONFIG.view;
    this.drawBackdrop();

    this.add
      .text(W / 2, 78, 'OVERDUE', { fontFamily: UI_FONT, fontSize: '58px', color: '#e8ecf1' })
      .setOrigin(0.5);
    this.add
      .text(W / 2, 128, 'Take the contract. Pay the rent. Stay alive.', { fontFamily: 'monospace', fontSize: '15px', color: '#8b93a1' })
      .setOrigin(0.5);
    if (SOFTWARE_GL) {
      // The browser draws without the graphics card: the game runs, but slowly and at low detail.
      this.add
        .text(
          W / 2,
          24,
          'Your browser is drawing without the graphics card, so the game is slow and low detail.\nTurn on graphics (hardware) acceleration in its settings and restart it. In Edge: Settings > System and performance.',
          { fontFamily: 'monospace', fontSize: '12px', color: '#ffd34d', align: 'center' },
        )
        .setOrigin(0.5);
    }

    const run = peekRun('survival');
    const camp = peekRun('campaign');
    const best = loadBest();
    const done = loadCampaignDone();
    const checkpoint = loadCheckpoint();
    const santa = peekRun('santa');
    const santaDone = loadSantaDone();
    const campLine = (r: NonNullable<typeof camp>) => {
      // The save slot carries his name: Hoshea, or Joshua once Baal has renamed him.
      const n = chapterOf(r.campaign!);
      return `${nameOf(r.campaign)}  ·  chapter ${n}: ${chapterTitle(n)}  ·  day ${r.day}  ·  $${r.cash.toLocaleString('en-US')}`;
    };
    const continueCampaign: MenuItem[] = camp?.campaign ? [{ label: 'Continue campaign', detail: campLine(camp), action: () => this.continueCampaign() }] : [];
    const campaignItems: MenuItem[] = [
      ...continueCampaign,
      {
        label: 'New campaign',
        detail: `Hoshea: four chapters, ten jobs, two endings${done.bestDays ? `  ·  fastest ${done.bestDays} days` : ''}${camp ? '  ·  ends the campaign in progress' : ''}`,
        action: () => this.newCampaign(),
      },
      ...(checkpoint?.campaign
        ? [{ label: `Retry chapter ${chapterOf(checkpoint.campaign)}`, detail: `Back to the morning chapter ${chapterOf(checkpoint.campaign)} began (day ${checkpoint.day})`, action: () => this.retryCampaign() }]
        : []),
      ...(santa?.santa
        ? [{ label: 'Continue Santa Vs the IDF', detail: `Job ${Math.min(santa.santa.job + 1, SANTA_JOBS.length)} of ${SANTA_JOBS.length}  ·  ${santa.cash} Aid`, action: () => this.continueSanta() }]
        : []),
      {
        label: 'Santa Vs the IDF',
        detail: `Christmas special: eleven jobs, two endings${santaDone.length ? `  ·  endings ${santaDone.length}/2` : ''}${santa ? '  ·  starts it over' : ''}`,
        action: () => this.newSanta(),
      },
      { label: 'Back', detail: '', action: () => this.scene.restart({}) },
    ];
    const survivalItems: MenuItem[] = [
      {
        label: 'New survival run',
        detail: `Take contracts, pay the rent, last as long as you can${best ? `  ·  best ${best.days} days` : ''}${run ? '  ·  ends the run in progress' : ''}`,
        action: () => this.newGame(),
      },
      { label: 'Daily survival', detail: `${today()}  ·  the same survival run for everyone today`, action: () => this.dailyRun() },
      { label: 'Back', detail: '', action: () => this.scene.restart({}) },
    ];
    const coopItems: MenuItem[] = [
      {
        label: 'Co-op survival',
        detail: `A new survival run for two: shared cash and rent, a kit each${run ? '  ·  ends the run in progress' : ''}`,
        action: () => this.newGame(true),
      },
      { label: 'Co-op map', detail: 'One mission from a seed, for two', action: () => this.coopMap() },
      { label: 'Rivals', detail: 'PvP split screen: two to four players, free-for-all or teams', action: () => this.rivalsLocal() },
      { label: 'Online', detail: 'Co-op or Rivals for two to four over the network: host a room or join with a code', action: () => this.onlineLobby() },
      { label: 'Back', detail: '', action: () => this.scene.restart({}) },
    ];
    const subs = { coop: coopItems, survival: survivalItems, campaign: campaignItems };
    this.items = this.sub ? subs[this.sub] : [
      ...(run
        ? [{ label: run.coop ? 'Continue co-op survival' : 'Continue survival', detail: `Day ${run.day}  ·  $${run.cash.toLocaleString('en-US')}`, action: () => this.continueGame() }]
        : []),
      ...continueCampaign,
      {
        label: 'Campaign',
        detail: (() => {
          const extra = [
            ...(!camp && checkpoint?.campaign ? [`retry chapter ${chapterOf(checkpoint.campaign)}`] : []),
            ...(done.endings.length ? [`endings ${done.endings.length}/${ENDING_IDS.length}`] : []),
          ];
          // Short when there is more to say, so the line stays on the button.
          return extra.length ? ['Hoshea', ...extra].join('  ·  ') : 'Hoshea: the story mode, and the Christmas special';
        })(),
        action: () => this.scene.restart({ sub: 'campaign' }),
      },
      {
        label: 'Survival Mode',
        detail: `New or daily run: last as long as you can${best ? `  ·  best ${best.days} days` : ''}`,
        action: () => this.scene.restart({ sub: 'survival' }),
      },
      { label: 'Play a map', detail: 'One mission from a seed', action: () => this.playMap() },
      { label: 'Multiplayer', detail: 'Co-op and Rivals (PvP), on this computer or online', action: () => this.scene.restart({ sub: 'coop' }) },
      {
        label: 'Firing range',
        detail: `Build and test weapons for free  ·  ${loadPresets().length} saved presets`,
        action: () => this.scene.start('Game', { mode: 'range' }),
      },
      { label: 'Controls', detail: 'Rebind keyboard, mouse and controller', action: () => this.controls() },
    ];
    this.confirmNewUntil = 0;
    const step = 48;
    this.rows = this.items.map((item, i) => {
      const y = 164 + i * step;
      const box = uiBox(this, 'button', W / 2, y, 380, 44, CONFIG.look.ui.button).setInteractive({ useHandCursor: true });
      const text = this.add.text(W / 2, y - 11, item.label, { fontFamily: 'monospace', fontSize: '20px', color: '#d8dde6' }).setOrigin(0.5);
      const detail = this.add.text(W / 2, y + 6, item.detail, { fontFamily: 'monospace', fontSize: '11px', color: '#7c8491' }).setOrigin(0.5);
      // Only real mouse movement selects, so a resting cursor does not fight the arrow keys.
      box.on('pointermove', () => this.selected !== i && this.select(i));
      box.on('pointerdown', () => {
        this.select(i);
        item.action();
      });
      return { box, text, detail };
    });

    this.notice = this.add.text(W / 2, 164 + this.items.length * step - 18, '', { fontFamily: 'monospace', fontSize: '13px', color: '#ffd34d' }).setOrigin(0.5);
    this.add
      .text(W / 2, H - 24, 'Up / Down to choose, Enter to select  |  K sound on/off', { fontFamily: 'monospace', fontSize: '12px', color: '#5f6672' })
      .setOrigin(0.5);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const move = (d: number) => !this.promptOpen && this.select((this.selected + d + this.items.length) % this.items.length);
    kb.addKey(K.UP).on('down', () => move(-1));
    kb.addKey(K.W).on('down', () => move(-1));
    kb.addKey(K.DOWN).on('down', () => move(1));
    kb.addKey(K.S).on('down', () => move(1));
    kb.addKey(K.ENTER).on('down', () => !this.promptOpen && this.items[this.selected].action());
    kb.addKey(K.K).on('down', () => this.say(toggleMute() ? 'Sound off' : 'Sound on'));
    this.select(0);
    if (this.lobbyNotice !== null) {
      const notice = this.lobbyNotice;
      this.lobbyNotice = null;
      this.time.delayedCall(0, () => this.onlineLobby(notice || undefined));
    }

    this.restartAfterPrompt = false;
    this.drawToolsPanel();
    this.drawAccountPanel();
    const offStatus = onAccountChange(() => this.drawAccountPanel());
    // Logging in, logging out, or the cloud save arriving after page load changes what is saved.
    const offSaves = onSavesReplaced(() => {
      if (this.promptOpen) this.restartAfterPrompt = true;
      else this.scene.restart();
    });
    this.events.once('shutdown', () => {
      offStatus();
      offSaves();
    });
  }

  /** The box on the left, across from the account box: the model viewer, the credits, the music. */
  private drawToolsPanel(): void {
    const x = 128;
    this.add.text(x, 156, 'Extras', { fontFamily: 'monospace', fontSize: '16px', color: '#e8ecf1' }).setOrigin(0.5);
    this.add.text(x, 176, 'Models, credits and music', { fontFamily: 'monospace', fontSize: '11px', color: '#7c8491' }).setOrigin(0.5);
    const button = (y: number, label: string, action: () => void) => {
      const box = uiBox(this, 'button', x, y, 200, 34, CONFIG.look.ui.button).setInteractive({ useHandCursor: true });
      const text = this.add.text(x, y, label, { fontFamily: 'monospace', fontSize: '15px', color: '#d8dde6' }).setOrigin(0.5);
      box.on('pointerover', () => {
        box.setTint(CONFIG.look.ui.hover);
        text.setColor('#ffffff');
      });
      box.on('pointerout', () => {
        box.setTint(CONFIG.look.ui.button);
        text.setColor('#d8dde6');
      });
      box.on('pointerdown', () => !this.promptOpen && action());
      return text;
    };
    button(214, 'Model viewer', () => this.scene.start('Models'));
    button(256, 'Credits', () => this.credits());
    const musicLabel = () => `Music: ${isMusicOff() ? 'off' : 'on'}`;
    const music = button(298, musicLabel(), () => {
      toggleMusicOff();
      music.setText(musicLabel());
    });
  }

  private credits(): void {
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    this.input.enabled = false; // clicks on the screen must not also press the buttons behind it
    openCreditsScreen(() => {
      this.promptOpen = false;
      kb.enabled = true;
      kb.resetKeys();
      this.input.enabled = true;
      if (this.restartAfterPrompt) this.scene.restart();
    });
  }

  /** The account box on the right: log in / sign up as a guest, log out / delete when logged in. */
  private drawAccountPanel(): void {
    this.accountPanel.forEach((o) => o.destroy());
    this.accountPanel = [];
    const W = CONFIG.view.width;
    const x = W - 128;
    const me = account();
    const STATUS: Record<SyncStatus, [string, string]> = {
      guest: ['Saves stay on this device', '#7c8491'],
      syncing: ['Syncing...', '#ffd34d'],
      synced: ['Saved to your account', '#6fdc6f'],
      offline: ['Server offline: saved here', '#ffa23d'],
    };
    const [statusText, statusColor] = STATUS[syncStatus()];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.accountPanel.push(o);
      return o;
    };
    add(this.add.text(x, 156, me ? me.name : 'Guest', { fontFamily: 'monospace', fontSize: '16px', color: '#e8ecf1' }).setOrigin(0.5));
    add(this.add.text(x, 176, statusText, { fontFamily: 'monospace', fontSize: '11px', color: statusColor }).setOrigin(0.5));

    const button = (y: number, label: string, action: () => void, danger = false) => {
      const box = add(uiBox(this, 'button', x, y, 200, 34, CONFIG.look.ui.button).setInteractive({ useHandCursor: true }));
      const text = add(this.add.text(x, y, label, { fontFamily: 'monospace', fontSize: '15px', color: danger ? '#ff9b8a' : '#d8dde6' }).setOrigin(0.5));
      box.on('pointerover', () => {
        box.setTint(CONFIG.look.ui.hover);
        text.setColor('#ffffff');
      });
      box.on('pointerout', () => {
        box.setTint(CONFIG.look.ui.button);
        text.setColor(danger ? '#ff9b8a' : '#d8dde6');
      });
      box.on('pointerdown', action);
    };
    if (me) {
      button(214, 'Log out', () => void this.logOutClicked());
      button(256, 'Delete account', () => this.openAccount('delete'), true);
    } else {
      button(214, 'Log in', () => this.openAccount('login'));
      button(256, 'Sign up', () => this.openAccount('signup'));
    }
  }

  private openAccount(mode: AccountMode): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    openAccountPrompt(
      mode,
      (ok) => {
        this.promptOpen = false;
        kb.enabled = true;
        kb.resetKeys();
        if (this.restartAfterPrompt) this.scene.restart();
        else if (ok) this.say(mode === 'delete' ? 'Account deleted.' : `Logged in as ${account()?.name}.`);
      },
      account()?.name ?? '',
    );
  }

  private async logOutClicked(): Promise<void> {
    if (this.promptOpen) return;
    await logOut();
    // logOut replaces the saves, which restarts this scene.
  }

  private select(i: number): void {
    this.selected = i;
    this.rows.forEach((r, j) => {
      const on = j === i;
      r.box.setTint(on ? CONFIG.look.ui.hover : CONFIG.look.ui.button);
      r.text.setColor(on ? '#ffffff' : '#d8dde6');
      r.detail.setColor(on ? '#d4e2ee' : '#7c8491');
    });
  }

  private say(message: string): void {
    this.notice.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.notice);
    this.tweens.add({ targets: this.notice, alpha: 0, delay: 2200, duration: 500 });
  }

  /** Throwing away a run in progress takes a second press of the same row within a few seconds. */
  private confirmed(what: string, message: string): boolean {
    if (this.confirmWhat === what && this.time.now <= this.confirmNewUntil) return true;
    this.confirmWhat = what;
    this.confirmNewUntil = this.time.now + 3000;
    this.say(message);
    return false;
  }

  private dailyRun(): void {
    if (peekRun('survival') && !this.confirmed('daily', 'You have a survival run in progress. Select Daily survival again to abandon it.')) return;
    setCoopSession(null);
    startDailyRun();
    this.scene.start('Hub');
  }

  private newGame(coop = false): void {
    const row = coop ? 'Co-op survival' : 'New survival run';
    if (peekRun('survival') && !this.confirmed(row, `You have a survival run in progress. Select ${row} again to abandon it.`)) return;
    if (!coop) {
      setCoopSession(null);
      startNewRun();
      this.scene.start('Hub');
      return;
    }
    // Both players pick their device first; the run starts once they have.
    this.join((players) => {
      setCoopSession(players);
      startNewRun(2);
      this.scene.start('Hub');
    });
  }

  /** The campaign: a new one, or back to where it was. One player only. */
  private newCampaign(): void {
    if (peekRun('campaign') && !this.confirmed('campaign', 'You have a campaign in progress. Select New campaign again to start over.')) return;
    setCoopSession(null);
    startCampaign();
    this.scene.start('Hub');
  }

  private newSanta(): void {
    if (peekRun('santa') && !this.confirmed('santa', 'Santa is already on the ground. Select Santa Vs the IDF again to start over.')) return;
    setCoopSession(null);
    startSanta();
    this.scene.start('SantaEnd', { ending: null });
  }

  private continueSanta(): void {
    useSlot('santa');
    if (!loadRun()?.santa) return this.say('There is no Santa in progress.');
    setCoopSession(null);
    this.scene.start('SantaHub');
  }

  private continueCampaign(): void {
    useSlot('campaign');
    const run = loadRun();
    if (!run) return this.say('There is no campaign in progress.');
    setCoopSession(null);
    if (run.active) abandonMission(run, cfgFor(run), payMul);
    continueRun(this, run);
  }

  private retryCampaign(): void {
    if (peekRun('campaign') && !this.confirmed('retry', 'This goes back to the start of the chapter. Select it again to do that.')) return;
    if (!retryChapter()) return this.say('There is no chapter to go back to.');
    setCoopSession(null);
    this.scene.start('Hub');
  }

  private continueGame(): void {
    useSlot('survival');
    const run = loadRun();
    if (!run) {
      this.say('There is no survival run in progress.');
      return;
    }
    // Quit in the middle of a job last time: that job counts as walked away from.
    if (run.active) abandonMission(run, cfgFor(run), payMul);
    // A co-op run: the players say which devices are theirs (again, after a reload).
    if (run.coop && !coopSession()) {
      this.join((players) => {
        setCoopSession(players);
        continueRun(this, run);
      });
      return;
    }
    continueRun(this, run);
  }

  /** The co-op join screen over the menu. `done` runs only if two players joined. */
  private join(done: (players: CoopPlayer[]) => void, opts?: JoinOptions): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    this.input.enabled = false;
    openCoopJoin((players) => {
      this.promptOpen = false;
      if (players) return done(players);
      kb.enabled = true;
      kb.resetKeys();
      this.time.delayedCall(0, () => (this.input.enabled = true));
    }, opts);
  }

  /** Two players join (each on their own device), then pick a map as for Play a map. */
  private coopMap(): void {
    this.join((players) => this.playMap(players));
  }

  /** Online co-op: the lobby (connect, host or join a room, start). */
  private onlineLobby(notice?: string): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    this.input.enabled = false;
    const reopen = () => {
      this.promptOpen = false;
      kb.enabled = true;
      kb.resetKeys();
      this.time.delayedCall(0, () => (this.input.enabled = true));
    };
    openOnlineLobby({
      notice,
      start: (seed, online, rivals) => {
        reopen();
        this.scene.start(rivals ? 'Rivals' : 'Game', { seed, online, rivals: rivals ?? undefined });
      },
      close: reopen,
    });
  }

  /** Rivals on this computer (split screen): the rules, then two to four players join, then the first round. */
  private rivalsLocal(): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    this.input.enabled = false;
    openRivalsSetup((settings) => {
      this.promptOpen = false;
      if (!settings) {
        kb.enabled = true;
        kb.resetKeys();
        this.time.delayedCall(0, () => (this.input.enabled = true));
        return;
      }
      this.join(
        (players) => this.scene.start('Rivals', { coop: players, rivals: newMatch(settings, players.length, newMatchCode(Date.now())) }),
        { title: 'Rivals: two to four players, split screen', min: 2, max: 4, ready: 'Enter or Start: fight  ·  more can still join  ·  Esc: back' },
      );
    });
  }

  /** Rebind keys and pad buttons. */
  private controls(): void {
    if (this.promptOpen) return;
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    // The menu under the screen must not take clicks either (the workbench does the same).
    this.input.enabled = false;
    openControlsScreen(() => {
      this.promptOpen = false;
      kb.enabled = true;
      kb.resetKeys();
      // A frame later, so the click that closed the screen does not also pick a menu item.
      this.time.delayedCall(0, () => (this.input.enabled = true));
    });
  }

  /** Ask for a seed. The box starts with a fresh random seed (or one from a shared link). */
  private playMap(coop?: CoopPlayer[]): void {
    if (this.promptOpen) return;
    this.input.enabled = false; // the menu under the prompt must not take clicks
    this.promptOpen = true;
    const kb = this.input.keyboard!;
    kb.enabled = false;
    kb.resetKeys();
    const fromUrl = new URLSearchParams(window.location.search).get('seed');
    const parsedUrl = fromUrl ? parseSeedString(fromUrl) : null;
    const start = parsedUrl?.ok ? parsedUrl.seed : randomSeedInfo();
    openSeedPrompt({
      current: formatSeed(start),
      submit: (text) => {
        const parsed = parseSeedString(text);
        if (!parsed.ok) return parsed.error;
        this.time.delayedCall(0, () => this.scene.start('Game', { seed: parsed.seed, coop }));
        return null;
      },
      close: () => {
        this.promptOpen = false;
        kb.enabled = true;
        kb.resetKeys();
        this.time.delayedCall(0, () => (this.input.enabled = true));
      },
    });
  }

  /** A faint floor grid and a few wall blocks, so the title is not on a blank screen. */
  /** The flat at night: bare floorboards, and street light falling through the blinds of two windows. */
  private drawBackdrop(): void {
    const { width: W, height: H } = CONFIG.view;
    const g = this.add.graphics();
    g.fillStyle(0x14161a, 1).fillRect(0, 0, W, H);
    // Boards, each a shade of its own, with staggered joints.
    const board = 30;
    for (let r = 0; r * board < H; r++) {
      const y = r * board;
      g.fillStyle(0xffffff, 0.006 + hash('menu-board', r) * 0.02).fillRect(0, y, W, board);
      g.fillStyle(0x000000, 0.4).fillRect(0, y, W, 1);
      for (let x = hash('menu-joint', r) * 260; x < W; x += 210 + hash('menu-joint', r, Math.round(x)) * 170) g.fillRect(Math.round(x), y, 1, board);
      for (let i = 0; i < 5; i++) {
        g.fillStyle(0x000000, 0.14).fillRect(hash('menu-grain', r, i) * W, y + 5 + i * 5, 50 + hash('menu-grain', i, r) * 150, 1);
      }
    }
    // The light: a slanted strip for each gap between the slats, soft at the edges.
    const slats = 11;
    const pitch = 38;
    for (const x0 of [-70, 500]) {
      for (let i = 0; i < slats; i++) {
        const y = 40 + i * pitch;
        const x = x0 + i * 15;
        const fade = 1 - i / (slats + 3);
        for (const [grow, a] of [[2.5, 0.02], [0, 0.035]]) {
          g.fillStyle(0xcfd8e6, a * fade).fillPoints(
            [
              { x: x - grow, y: y - grow },
              { x: x + 330 + grow, y: y + 78 - grow },
              { x: x + 330 + grow, y: y + 96 + grow },
              { x: x - grow, y: y + 18 + grow },
            ],
            true,
          );
        }
      }
    }
  }
}
