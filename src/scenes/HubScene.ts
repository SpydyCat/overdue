import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { buildingFor, storyBuilding } from '../buildingFor';
import { CONFIG } from '../config';
import { DIFFICULTIES, MISSION_PARAMS, missionType } from '../data/missionTags';
import { acceptContract, buyRecon, dailyUpkeep, daysUntilRent, evict, kitOf, money, rentAmount, runPlayers, settleRent, sharkWillLend, splitPay, treatWounds, woundsOf, type Contract, type RunState } from '../logic/run';
import { beatPages, chapterBeats, chapterOf, chapterTitle, fillName, jobBrief, nameOf, readBeat, storyStatus, type ShownPage } from '../logic/campaign';
import { CHAPTERS, ENDING_IDS, ENVELOPE, JOB_BY_ID, SPEAKERS } from '../data/campaign';
import { coopPayMul } from '../logic/coop';
import { coopSession, setCoopSession } from '../ui/coopSession';
import { openCoopJoin } from '../ui/coopJoin';
import { formatSeed } from '../logic/seed';
import { cfgFor, continueRun, loadBest, loadCampaignDone, loadRun, payMul, saveRun } from '../ui/runStore';
import { MUSIC_CUES, cueTrack } from '../data/music';
import { playMusic } from '../ui/music';
import { setLoop, sfx } from '../ui/sfx';
import { coverScene } from '../ui/resolution';
import { openWorkbench, type Tab } from '../ui/workbench';
import { ARMOR_BY_ID } from '../data/armor';
import { AMMO_VARIANTS } from '../data/calibers';
import { carriedSlots, kitStats, loadoutRounds, supplyAmmo, wornArmor } from '../logic/kit';
import { SLOT_LABEL, computeStats, recipeBuild, type WeaponSlot } from '../logic/weapons';
import { scaleLabel } from '../logic/morale';
import { FACTIONS, FACTION_BY_ID } from '../data/factions';
import { relation } from '../logic/factions';
import { RECON, MEDICAL, type MedicalZone } from '../data/services';
import { GADGET } from '../data/gadgets';
import { ENEMY_KITS, ENEMY_WEAPONS, isSidearmPreset } from '../data/enemyLoadouts';
import { ENEMY_TIERS } from '../data/enemyTiers';
import { isTier, tierArmor, tierSummary, tierWeapons } from '../logic/enemyTier';
import type { EnemyTierId } from '../data/enemyTiers';
import { ROLES, ROLE_ORDER, type RoleId } from '../data/specialists';
import { isRole, roleArmor } from '../logic/specialists';
import type { SeedInfo } from '../logic/seed';
import { UI_FONT, type UiPiece } from '../data/art';
import { uiBar, uiBox } from '../ui/uiKit';
import { ENVELOPE_STATION, FLAT_LAYOUT, FLAT_STATIONS } from '../data/places';
import type { Station } from '../logic/place';
import type { Vec2 } from '../logic/movement';
import { WalkScene } from './WalkScene';
import type { BridgeKey } from '../ui/controls';

const DIFF_COLOR: Record<string, string> = { RKE: '#8fd0ff', ESY: '#6fdc6f', MDM: '#ffd34d', HRD: '#ffa23d', VTR: '#ff7a45', PSB: '#ff5555' };
/** Contract cards: the header colour says how hard the job is (the loan shark's are red). */
const DIFF_CARD: Record<string, UiPiece> = { RKE: 'cardGreen', ESY: 'cardGreen', MDM: 'cardYellow', HRD: 'cardRed', VTR: 'cardRed', PSB: 'cardRed' };
const UI = CONFIG.look.ui;

type Panel = 'board' | 'clinic' | 'notes' | 'who' | 'rent' | 'story';

/** Where you were standing in the flat, so coming back from a screen or a mission keeps your spot. */
let lastSpot: Vec2 | null = null;
let lastDay = -1;

/** Morning in your flat: walk to the contract board, the workbench, the phone, the medicine cabinet. */
export class HubScene extends WalkScene {
  private run!: RunState;
  private cards: Phaser.GameObjects.NineSlice[] = [];
  private selected = 0;
  private panel: Panel | null = null;
  private panelObjs: Phaser.GameObjects.GameObject[] = [];
  private hudObjs: Phaser.GameObjects.GameObject[] = [];
  /** Co-op: the workbench tab waiting for "whose kit?". */
  private benchTab: Tab = 'primary';
  /** Campaign: the messages being shown (the inbox, or a chapter read again) and the page. */
  private reading: string[] = [];
  private page = 0;
  private replay = false;

  constructor() {
    super('Hub');
  }

  create(): void {
    const run = loadRun();
    if (!run) {
      this.scene.start('Menu');
      return;
    }
    this.run = run;
    this.stock();
    this.panel = null;
    this.panelObjs = [];
    this.hudObjs = [];
    playMusic(cueTrack(MUSIC_CUES.hub, run.day - 1), { vol: CONFIG.music.hubVol });
    setLoop('ambience', 'rain_window'); // rain on the flat's window (keeps playing across restarts)
    applyGrade(this.cameras.main, CONFIG.look.homeGrade);
    // A new day starts you by the bed; a screen or a restart keeps you where you were.
    const spot = lastDay === run.day ? lastSpot ?? undefined : undefined;
    // In the campaign the desk is where the story's messages are kept, and the phone is no use: no
    // pawn shop or loan shark, as the jobs pay the rent.
    const relabel: Record<string, string> = { notes: 'Desk: messages', pawn: 'Phone' };
    // The campaign also has the Army envelope, open and empty, on the kitchen table.
    const stations = run.campaign ? [...FLAT_STATIONS.map((d) => (relabel[d.id] ? { ...d, label: relabel[d.id] } : d)), ENVELOPE_STATION] : FLAT_STATIONS;
    const layout = run.campaign ? FLAT_LAYOUT.map((row, y) => (y === 4 ? row.slice(0, 14) + 'E' + row.slice(15) : row)) : FLAT_LAYOUT;
    this.buildPlace(layout, stations, { ...CONFIG.place.flat, fallbackFloor: CONFIG.colors.floor }, spot);
    lastDay = run.day;
    this.events.once('shutdown', () => (lastSpot = this.where()));
    this.drawHud();
    this.refreshStations();
    // Rent night: short of the rent after the last job. Straight to it.
    if (run.reckoning) this.time.delayedCall(0, () => this.openPanel('rent'));
    // Campaign: new messages open on their own when you come home.
    else if (run.campaign?.inbox.length) this.time.delayedCall(0, () => this.openStory());

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    // The board and the co-op "whose kit?" chooser are both a row of cards.
    const onCards = (f: () => void) => () => (this.panel === 'board' || this.panel === 'who') && f();
    const n = () => this.cards.length || 1;
    kb.addKey(K.ONE).on('down', onCards(() => this.pick(0)));
    kb.addKey(K.TWO).on('down', onCards(() => this.pick(1)));
    kb.addKey(K.THREE).on('down', onCards(() => this.pick(2)));
    kb.addKey(K.LEFT).on('down', onCards(() => this.select((this.selected + n() - 1) % n())));
    kb.addKey(K.RIGHT).on('down', onCards(() => this.select((this.selected + 1) % n())));
    kb.addKey(K.ENTER).on('down', onCards(() => this.pick(this.selected)));
    // Story messages: Enter or Space turns the page.
    const onStory = (f: () => void) => () => this.panel === 'story' && f();
    kb.addKey(K.ENTER).on('down', onStory(() => this.nextPage()));
    kb.addKey(K.SPACE).on('down', onStory(() => this.nextPage()));
  }

  protected closeScreen(): void {
    if (this.panel) this.closePanel();
  }

  /** Pad A takes the selected contract on the board; on other panels it steps away. */
  protected padAccept(): BridgeKey | null {
    return this.panel === 'board' || this.panel === 'who' || this.panel === 'story' ? 'enter' : this.panel ? 'e' : null;
  }

  protected use(s: Station): void {
    switch (s.id) {
      case 'board':
        this.openPanel(this.run.reckoning ? 'rent' : 'board');
        break;
      case 'envelope':
        this.reading = ['envelope'];
        this.page = 0;
        this.replay = true;
        this.openPanel('story');
        break;
      case 'clinic':
        this.openPanel(s.id);
        break;
      case 'notes':
        if (this.run.campaign) this.openStory();
        else this.openPanel('notes');
        break;
      case 'workbench':
        this.chooseBench('primary');
        break;
      case 'presets':
        this.chooseBench('presets');
        break;
      case 'pawn':
        this.openBench('pawn', 0); // the shark lends to the household
        break;
      case 'door':
        this.scene.start('Menu');
        break;
    }
  }

  protected usable(s: Station): boolean {
    return !(this.run.campaign && s.id === 'pawn');
  }

  /** Campaign: ammo is supplied, so the guns you carry are always stocked for the next job. */
  private stock(): void {
    if (this.run.campaign) supplyAmmo(this.run.kit, CONFIG.campaign.ammoBoxes);
  }

  protected note(s: Station): string {
    const run = this.run;
    if (s.id === 'pawn' && run.campaign) return 'the jobs pay the rent';
    if (s.id === 'board') {
      if (run.reckoning) return 'pay the rent first';
      if (!run.campaign) return `${run.board.length} jobs today`;
      const job = run.board[0]?.story;
      return job ? `story: ${JOB_BY_ID[job].title}` : '';
    }
    if (s.id === 'pawn' && run.debt) return `owe ${money(run.debt.owed)}`;
    if (s.id === 'notes' && run.campaign) {
      const n = run.campaign.inbox.length;
      return n ? `${n} new message${n > 1 ? 's' : ''}` : `story: chapter ${chapterOf(run.campaign)}`;
    }
    if (s.id === 'clinic') {
      let hurt = 0;
      for (let who = 0; who < runPlayers(run); who++) hurt += (Object.keys(MEDICAL) as MedicalZone[]).filter((z) => (woundsOf(run, who)[z] ?? 0) > 0).length;
      return hurt ? `${hurt} wound${hurt > 1 ? 's' : ''} to treat` : '';
    }
    return '';
  }

  protected hint(): string {
    return 'WASD to walk  ·  E to use  ·  Esc menu';
  }

  // ---------------------------------------------------------------- status bar

  /** Collect everything a draw function adds, fixed to the screen, so it can be torn down and redrawn. */
  private capture(depth: number, draw: () => void): Phaser.GameObjects.GameObject[] {
    const before = new Set(this.children.list);
    draw();
    const made = this.children.list.filter((o) => !before.has(o));
    for (const o of made) (o as unknown as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(depth + ((o as unknown as { depth: number }).depth ?? 0) / 100);
    return made;
  }

  private text(x: number, y: number, s: string, size: number, color = '#d8dde6'): Phaser.GameObjects.Text {
    return this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color });
  }

  /** Shrink a line a little to fit `maxW`, and cut what still does not fit. */
  private fitText(t: Phaser.GameObjects.Text, maxW: number): Phaser.GameObjects.Text {
    if (t.width <= maxW) return t;
    const scale = Math.max(0.8, maxW / t.width);
    t.setScale(scale);
    let s = t.text;
    while (s.length > 1 && t.width * scale > maxW) {
      s = s.slice(0, -1);
      t.setText(`${s.trimEnd().replace(/,$/, '')}…`);
    }
    return t;
  }

  private heading(x: number, y: number, s: string, size = 13, color = '#8b93a1'): Phaser.GameObjects.Text {
    return this.add.text(x, y, s, { fontFamily: UI_FONT, fontSize: `${size}px`, color });
  }

  private drawHud(): void {
    for (const o of this.hudObjs) o.destroy();
    this.hudObjs = this.capture(40, () => {
      const run = this.run;
      const { width: W } = CONFIG.view;
      const text = this.text.bind(this);
      this.add.rectangle(W / 2, 30, W, 60, 0x0e0f12, 0.92);
      this.heading(20, 10, `DAY ${run.day}`, 26, '#ffffff');
      // The campaign's cash is spending money: the rent and living costs came out of the jobs' pay.
      text(22, 40, `${run.campaign ? 'To spend' : 'Cash'} ${money(run.cash)}`, 14, run.cash < 0 ? '#ff6b6b' : '#8fe388');
      if (!run.campaign) text(150, 42, `living ${money(dailyUpkeep(run, cfgFor(run)))}/day`, 11, '#7c8491');

      // Kit summary in the middle (one line per player in co-op).
      const kitLines = (who: number) => {
        const kit = kitOf(run, who);
        const carried = loadoutRounds(kit);
        const gun = (w: WeaponSlot) => {
          const s = kitStats(kit, w);
          return `${SLOT_LABEL[w]} ${s.caliber.name} ${AMMO_VARIANTS[s.ammo].short} (${carried[w]})`;
        };
        const armor = wornArmor(kit).map((a) => ARMOR_BY_ID[a.id].name).join(', ') || 'no armor';
        const gk = kit.gadget;
        const gadget = gk ? `${GADGET[gk].name}${GADGET[gk].consumable ? ` x${kit.gadgets?.[gk] ?? 0}` : ''}` : 'no gadget';
        return [carriedSlots(kit).map(gun).join('  ·  '), `${armor}  ·  ${gadget}`];
      };
      if (run.coop) {
        const cut = (s: string) => (s.length > 74 ? s.slice(0, 73) + '…' : s);
        [0, 1].forEach((who) => {
          const [guns, rest] = kitLines(who);
          text(260, 6 + who * 15, `P${who + 1}`, 11, CONFIG.coop.hudColors[who]);
          text(282, 6 + who * 15, cut(`${guns}  ·  ${rest}`), 10, '#8b93a1');
        });
      } else {
        const [guns, rest] = kitLines(0);
        text(260, 12, guns, 11, '#8b93a1');
        text(260, 27, `${rest}${run.revive ? '  ·  revive ready' : ''}`, 11, '#8b93a1');
      }
      const last = run.log[run.log.length - 1];
      if (last) text(260, 42, last.length > 62 ? last.slice(0, 61) + '…' : last, 11, '#d8dde6');

      if (run.campaign) {
        // No rent day in the campaign: the rent comes out of each job's pay. No heat either: its
        // jobs are fixed. Where the story is, instead.
        const share = Math.round((cfgFor(run).campaign?.rentShare ?? 0) * 100);
        const n = chapterOf(run.campaign);
        text(W - 18, 8, `Rent: ${share}% of every fee`, 14, '#d8dde6').setOrigin(1, 0);
        text(W - 18, 26, `paid so far ${money(run.rentPaid ?? 0)}`, 11, '#7c8491').setOrigin(1, 0);
        text(W - 18, 41, `Chapter ${n}: ${chapterTitle(n)}`, 11, '#c9b26a').setOrigin(1, 0);
        return;
      }
      // Rent, debt and heat on the right.
      const rent = rentAmount(run.rentCycle, cfgFor(run));
      const left = daysUntilRent(run);
      const rentLine = run.reckoning ? `RENT NIGHT: ${money(rent)} due` : left === 0 ? `Rent ${money(rent)} due TONIGHT` : `Rent ${money(rent)} in ${left} day${left === 1 ? '' : 's'}`;
      const short = run.cash < rent;
      text(W - 18, 8, rentLine, 14, left === 0 || run.reckoning ? '#ff6b6b' : '#d8dde6').setOrigin(1, 0);
      text(W - 18, 26, short ? `${money(rent - run.cash)} short${run.reckoning ? ': borrow or pawn' : ''}` : 'you can cover it', 11, short ? '#ffa23d' : '#7c8491').setOrigin(1, 0);
      const shark = run.debt ? `shark ${money(run.debt.owed)} day ${run.debt.dueDay}${run.day > run.debt.dueDay ? ' LATE' : ''}` : '';
      const heat = Math.round(run.heat ?? 0);
      const hot = heat >= CONFIG.heat.tierAt[0];
      text(W - 18, 41, `heat ${heat}${hot ? ' (harder jobs)' : ''}${shark ? `  ·  ${shark}` : ''}`, 11, run.debt ? '#ff6b6b' : hot ? '#ff9f43' : '#7c8491').setOrigin(1, 0);
    });
  }

  // ---------------------------------------------------------------- panels

  private openPanel(p: Panel): void {
    for (const o of this.panelObjs) o.destroy();
    this.panel = p;
    this.busy = true;
    this.cards = [];
    this.panelObjs = this.capture(60, () => {
      const { width: W, height: H } = CONFIG.view;
      // Dim the flat; a click outside the panel closes it.
      this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setInteractive().on('pointerdown', () => this.closePanel());
      ({ board: () => this.drawBoard(), clinic: () => this.drawClinic(), notes: () => this.drawNotes(), who: () => this.drawWho(), rent: () => this.drawRent(), story: () => this.drawStory() })[p]();
      const hint =
        p === 'board'
          ? this.run.campaign
            ? this.run.board.length
              ? 'Enter or click the card to take the job  ·  E / Esc to step away'
              : 'E / Esc to step away'
            : '1-3 or click to take a contract  ·  E / Esc to step away'
          : p === 'who'
            ? '1-2 or click: whose kit  ·  E / Esc to step away'
            : p === 'story' && this.reading.length
              ? 'Enter, Space or click: next  ·  E / Esc: read later at the desk'
              : 'E / Esc to step away';
      this.text(W / 2, H - 18, hint, 11, '#8b93a1').setOrigin(0.5);
    });
  }

  private closePanel(): void {
    for (const o of this.panelObjs) o.destroy();
    this.panelObjs = [];
    this.panel = null;
    this.busy = false;
    this.input.keyboard!.resetKeys();
  }

  /** Something changed (bought, treated): redraw the open panel, the status bar and the station labels. */
  private refresh(): void {
    saveRun(this.run);
    this.drawHud();
    this.refreshStations();
    if (this.panel) this.openPanel(this.panel);
  }

  /** Swallow clicks on a panel so they do not fall through to the backdrop (which closes it). */
  private panelBox(x: number, y: number, w: number, h: number): Phaser.GameObjects.NineSlice {
    return uiBox(this, 'panel', x + w / 2, y + h / 2, w, h, UI.panel).setInteractive();
  }

  private drawBoard(): void {
    const run = this.run;
    const { width: W } = CONFIG.view;
    const text = this.text.bind(this);
    const cw = 282;
    const gap = 17;
    const x0 = (W - (cw * 3 + gap * 2)) / 2;
    this.panelBox(x0 - 16, 88, cw * 3 + gap * 2 + 32, 286);
    if (run.campaign) return this.drawStoryBoard(x0, cw * 3 + gap * 2, cw);
    this.heading(x0, 100, "TODAY'S CONTRACTS");
    text(x0 + 210, 100, '(one per day)', 12, '#5f6672');
    run.board.forEach((c, i) => this.drawCard(c, i, x0 + i * (cw + gap), 128, cw));
    this.select(Math.min(this.selected, run.board.length - 1));
  }

  /**
   * The campaign's board: the story job and nothing else, with its client's brief beside it. Before
   * you call someone back there is no job, only the calls waiting at the desk.
   */
  private drawStoryBoard(x0: number, w: number, cw: number): void {
    const run = this.run;
    const c = run.campaign!;
    const text = this.text.bind(this);
    const n = chapterOf(c);
    this.heading(x0, 100, "TODAY'S JOB");
    this.fitText(text(x0 + w, 101, `CHAPTER ${n}: ${chapterTitle(n).toUpperCase()}`, 11, '#ffd34d').setOrigin(1, 0), w - 160);
    const contract = run.board[0];
    const job = contract?.story ? JOB_BY_ID[contract.story] : undefined;
    if (!contract || !job) {
      text(x0 + w / 2, 200, storyStatus(c) || 'No work today.', 15, '#e8ecf1').setOrigin(0.5);
      this.select(0);
      return;
    }
    this.drawCard(contract, 0, x0, 128, cw);
    const bx = x0 + cw + 28;
    const bw = w - cw - 28;
    const who = SPEAKERS[job.client];
    this.heading(bx, 130, fillName(who.name, c.joshua).toUpperCase(), 15, who.color);
    text(bx, 150, job.card, 12, '#8b93a1');
    const brief = this.add.text(bx, 172, job.unpaid ? jobBrief(c, job) : `"${jobBrief(c, job)}"`, { fontFamily: 'monospace', fontSize: '12px', color: '#e8ecf1', wordWrap: { width: bw }, lineSpacing: 2 });
    let y = Math.max(286, brief.y + brief.height + 10);
    if (this.hasTwoStarts(contract)) {
      // Jericho: how he goes up is chosen as the job starts.
      text(bx, y, 'How do you go up?', 12, '#ffd34d');
      this.chip(bx + 110, y + 30, 210, '1  The cradle: the terrace', true, () => this.take(0, 'P'), '#8fe388');
      this.chip(bx + 330, y + 30, 210, '2  The elevator: the lobby', true, () => this.take(0, 'Q'), '#ff9f43');
      this.select(0);
      return;
    }
    const { rent, keep } = splitPay(contract.fee, cfgFor(run));
    text(bx, y, job.unpaid ? 'Pays nothing.' : `Pays ${money(contract.fee)}: ${money(rent)} to the rent, ${money(keep)} yours to spend.`, 12, job.unpaid ? '#ff9f43' : '#8fe388');
    y += 26;
    this.add.text(bx, y, 'The story is the only work going. Fail, or die, and you can start the job again on the spot, or come home and try again tomorrow.', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#7c8491',
      wordWrap: { width: bw },
    });
    this.select(0);
  }

  /** One contract card, with its recon chips. */
  private drawCard(c: Contract, i: number, x: number, y: number, cw: number): void {
    const run = this.run;
    const text = this.text.bind(this);
    const story = c.story ? JOB_BY_ID[c.story] : undefined;
    if (story) this.add.rectangle(x + cw / 2, y + 105, cw + 6, 216).setStrokeStyle(2, 0xffd34d);
    const card = uiBox(this, c.shark ? 'cardRed' : DIFF_CARD[c.seed.difficulty], x + cw / 2, y + 105, cw, 210, UI.card).setInteractive({ useHandCursor: true });
    const type = missionType(c.seed.mission);
    text(x + 14, y + 5, c.shark ? `${i + 1}  THE SHARK'S JOB` : story ? `${i + 1}  STORY · CHAPTER ${story.chapter}` : `${i + 1}`, 12, story ? '#ffd34d' : '#d8dde6');
    text(x + 14, y + 30, story ? story.title : type.name, 18, story ? '#ffe08a' : '#ffffff');
    const site = buildingFor(c.seed, runPlayers(run));
    text(x + 14, y + 56, `${c.client} · ${site.typeName}`, 12, '#8b93a1');
    if (story && story.unpaid) text(x + 14, y + 114, 'Pay: nothing', 22, '#ff9f43');
    if (story) text(x + 14, y + 71, type.name, 10, '#c9b26a');
    else if (c.faction && c.target) {
      const target = FACTION_BY_ID[c.target];
      text(x + 14, y + 71, `${c.rival ? 'RIVAL JOB · ' : ''}against the ${target.short}`, 10, c.rival ? '#ff9f43' : '#7c8491');
    }
    if (c.seed.params.length) text(x + cw - 14, y + 5, c.seed.params.map((p) => MISSION_PARAMS[p]).join(' · '), 11, '#ffb870').setOrigin(1, 0);
    text(x + 14, y + 86, DIFFICULTIES[c.seed.difficulty], 15, DIFF_COLOR[c.seed.difficulty]);
    if (!story?.unpaid) text(x + 14, y + 114, money(Math.round(c.fee * coopPayMul(runPlayers(run), CONFIG.coop.scaling))), 22, '#8fe388');
    if (c.hazard) text(x + 14, y + 140, `incl. hazard pay +${Math.round(c.hazard * 100)}%`, 10, '#ffb74d');
    text(x + 14, y + 184, formatSeed(c.seed), 11, '#5f6672');
    text(x + cw - 14, y + 184, `${site.size} site`, 11, '#8b93a1').setOrigin(1, 0);
    // Recon: buy intel on this job before taking it.
    const bought = run.recon[i] ?? [];
    if (bought.includes('guards')) {
      const intel = this.guardIntel(c.seed);
      const step = intel.length > 4 ? 13 : 16;
      intel.forEach((line, k) => this.fitText(text(x + 140, y + 86 + k * step, line, 11, k ? '#8b93a1' : '#d8dde6'), cw - 150));
    }
    RECON.forEach((r, k) => {
      const have = bought.includes(r.id);
      const bx = x + 14 + k * 130;
      const by = y + 152;
      const b = uiBox(this, 'chip', bx + 60, by + 9, 120, 20, have ? UI.chipDone : UI.chip);
      text(bx + 60, by + 9, have ? `${r.name} ✓` : `${r.name} ${money(r.price)}`, 11, have ? '#8fe388' : '#d8dde6').setOrigin(0.5);
      if (!have) {
        b.setInteractive({ useHandCursor: true });
        b.on('pointerdown', () => {
          if (buyRecon(run, i, r.id, r.price).ok) {
            sfx.cash();
            this.refresh();
          }
        });
      }
    });
    card.on('pointermove', () => this.selected !== i && this.select(i));
    card.on('pointerdown', () => this.take(i));
    this.cards.push(card);
  }

  private drawClinic(): void {
    const run = this.run;
    const text = this.text.bind(this);
    const x0 = 270;
    const w = 420;
    const zones = Object.keys(MEDICAL) as MedicalZone[];
    // Every wound to treat, for each player (co-op: both).
    const hurt = [...Array(runPlayers(run)).keys()].flatMap((who) => zones.filter((z) => (woundsOf(run, who)[z] ?? 0) > 0).map((z) => ({ who, z })));
    this.panelBox(x0, 130, w, 80 + Math.max(1, hurt.length) * 34);
    this.heading(x0 + 18, 146, 'MEDICINE CABINET');
    text(x0 + 18, 166, 'A doctor who asks no questions, by appointment.', 11, '#7c8491');
    if (!hurt.length) text(x0 + 18, 192, 'No wounds. Keep it that way.', 12, '#7c8491');
    hurt.forEach(({ who, z }, k) => {
      const pts = woundsOf(run, who)[z];
      const m = MEDICAL[z];
      const y = 190 + k * 34;
      text(x0 + 18, y, `${run.coop ? `P${who + 1} ` : ''}${m.name}: ${pts} pt${pts === 1 ? '' : 's'}`, 12, '#ffd34d');
      text(x0 + 18, y + 14, m.effect, 10, '#7c8491');
      const price = m.perPoint * pts;
      const b = uiBox(this, 'chip', x0 + w - 70, y + 10, 104, 22, run.cash >= price ? UI.chipOn : UI.chip);
      text(x0 + w - 70, y + 10, `Treat ${money(price)}`, 11, run.cash >= price ? '#ffffff' : '#5f6672').setOrigin(0.5);
      if (run.cash >= price) {
        b.setInteractive({ useHandCursor: true });
        b.on('pointerdown', () => {
          if (treatWounds(run, z, pts, m.perPoint, who).ok) {
            sfx.cash();
            this.refresh();
          }
        });
      }
    });
  }

  private drawNotes(): void {
    const run = this.run;
    const text = this.text.bind(this);
    const x0 = 120;
    this.panelBox(x0, 100, 720, 300);
    // Recent events and your best.
    this.heading(x0 + 18, 116, 'RECENTLY');
    run.log.slice(-10).forEach((line, i, all) => text(x0 + 18, 138 + i * 18, line.length > 44 ? line.slice(0, 43) + '…' : line, 12, i === all.length - 1 ? '#d8dde6' : '#7c8491'));
    if (run.campaign) {
      // The survival best means nothing here: the campaign's own record instead.
      const done = loadCampaignDone();
      text(x0 + 18, 372, `Hoshea  ·  endings found ${done.endings.length} of ${ENDING_IDS.length}${done.bestDays ? `  ·  fastest ${done.bestDays} days` : ''}`, 12, '#7c8491');
    } else {
      const best = loadBest();
      text(x0 + 18, 372, best ? `Best: ${best.days} days` : 'Best: none yet', 12, '#7c8491');
    }

    // Reputation: Fear .. Mercy.
    const rep = run.morality ?? 0;
    const bx = x0 + 396;
    const bw = 300;
    this.heading(bx, 116, 'REPUTATION');
    text(bx + 120, 115, scaleLabel(rep), 13, '#d8dde6');
    const lean = rep / 100 / 2;
    uiBar(this, bx, 140, bw, 14, [
      { piece: 'barRed', from: 0, to: 0.5, tint: 0x4a3a3e },
      { piece: 'barBlue', from: 0.5, to: 1, tint: 0x3a4250 },
      ...(rep < 0 ? [{ piece: 'barRed' as const, from: 0.5 + lean, to: 0.5, tint: UI.bar }] : []),
      ...(rep > 0 ? [{ piece: 'barBlue' as const, from: 0.5, to: 0.5 + lean, tint: UI.bar }] : []),
    ], 0x6a6e78);
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1).fillRect(bx + bw / 2 + (rep / 100) * (bw / 2) - 2, 136, 4, 22);
    text(bx, 160, 'Fear', 12, '#ff6b6b');
    text(bx + bw, 160, 'Mercy', 12, '#7fd3ff').setOrigin(1, 0);
    text(bx, 178, rep <= -20 ? 'Guards tend to run, and raise the alarm.' : rep >= 20 ? 'Guards tend to surrender; people stay calm.' : 'Nobody quite knows what to expect from you.', 11, '#7c8491');

    // Factions: who likes you, who wants you dead.
    this.heading(bx, 206, 'FACTIONS');
    FACTIONS.forEach((f, k) => {
      const v = Math.round(run.standing?.[f.id] ?? 0);
      const y = 228 + k * 18;
      text(bx, y, f.short, 11, `#${f.color.toString(16).padStart(6, '0')}`);
      g.fillStyle(0x2a2d34, 1).fillRect(bx + 76, y + 4, 120, 6);
      g.fillStyle(f.color, 1).fillRect(bx + 136 + Math.min(0, v) * 0.6, y + 4, Math.abs(v) * 0.6, 6);
      text(bx + 204, y, `${v > 0 ? '+' : ''}${v} ${relation(v)}`, 11, v <= CONFIG.factions.hitBelow ? '#ff6b6b' : '#8b93a1');
    });
  }

  // ---------------------------------------------------------------- the campaign's messages

  /** The inbox if there is anything new, else the story so far. */
  private openStory(): void {
    const c = this.run.campaign;
    if (!c) return;
    this.reading = [...c.inbox];
    this.page = 0;
    this.replay = false;
    this.openPanel('story');
  }

  /** The message being read: a beat, a failure line, or the envelope on the table. */
  private current(): { title: string; pages: ShownPage[] } | null {
    const c = this.run.campaign;
    const id = this.reading[0];
    if (!c || !id) return null;
    if (id === 'envelope') return { title: 'The envelope', pages: ENVELOPE.map((p) => ({ who: p.who, name: '', text: fillName(p.text, c.joshua) })) };
    return beatPages(c, id);
  }

  private nextPage(): void {
    const c = this.run.campaign;
    const b = this.current();
    if (!c) return;
    if (!b) {
      // A message the game no longer has: skip it.
      if (this.reading.length) readBeat(c, this.reading.shift()!);
      return this.reading.length ? this.openPanel('story') : this.closePanel();
    }
    sfx.ui();
    if (this.page < b.pages.length - 1) {
      this.page++;
      return this.openPanel('story');
    }
    const id = this.reading.shift()!;
    this.page = 0;
    if (!this.replay) {
      readBeat(c, id);
      saveRun(this.run);
      this.refreshStations();
      this.drawHud(); // a new name shows at once
    }
    if (this.reading.length) this.openPanel('story');
    else if (this.replay && id !== 'envelope') this.openStory();
    else this.closePanel();
  }

  private drawStory(): void {
    const c = this.run.campaign;
    if (!c) return;
    const text = this.text.bind(this);
    const x0 = 140;
    const w = 680;
    const b = this.current();
    if (b) {
      const p = b.pages[Math.min(this.page, b.pages.length - 1)];
      const who = SPEAKERS[p.who];
      const plain = p.who === 'card' || p.who === 'narration';
      this.panelBox(x0, 96, w, 318).on('pointerdown', () => this.nextPage());
      if (plain) this.heading(x0 + 24, 110, b.title.toUpperCase(), 18, p.who === 'card' ? '#ffd34d' : '#d8dde6');
      else {
        this.heading(x0 + 24, 110, p.name.toUpperCase(), 18, who.color);
        if (who.channel) text(x0 + 24, 134, who.channel, 11, '#7c8491');
      }
      text(x0 + w - 24, 114, this.replay ? (this.reading[0] === 'envelope' ? '' : 'read again') : `${b.pages.length > 1 ? `${this.page + 1} / ${b.pages.length}` : ''}`, 11, '#5f6672').setOrigin(1, 0);
      const body = this.add.text(x0 + 24, 162, p.who === 'hoshea' ? `"${p.text}"` : p.text, { fontFamily: 'monospace', fontSize: '15px', color: '#e8ecf1', wordWrap: { width: w - 48 }, lineSpacing: 4 });
      if (p.who === 'card') body.setColor('#ffffff').setFontStyle('italic');
      if (p.who === 'narration') body.setColor('#c9ced6').setFontStyle('italic');
      text(x0 + w - 24, 392, 'Enter: next', 11, '#8b93a1').setOrigin(1, 0);
      return;
    }
    // Nothing new: where the story stands, and every chapter so far to read again.
    const n = chapterOf(c);
    this.panelBox(x0, 96, w, 318);
    this.heading(x0 + 24, 110, `CHAPTER ${n}: ${chapterTitle(n).toUpperCase()}`, 15, '#ffd34d');
    this.add.text(x0 + 24, 138, CHAPTERS[n - 1]?.line ?? '', { fontFamily: 'monospace', fontSize: '12px', color: '#8b93a1', wordWrap: { width: w - 48 } });
    this.fitText(text(x0 + 24, 196, storyStatus(c), 13, '#e8ecf1'), w - 48);
    CHAPTERS.forEach((ch, k) => {
      const y = 238 + k * 28;
      const state = ch.n < n ? 'done' : ch.n === n ? 'now' : '';
      text(x0 + 24, y - 7, `${ch.n}. ${ch.title}`, 12, state === 'now' ? '#ffffff' : state ? '#8fe388' : '#5f6672');
      if (state) text(x0 + 220, y - 6, state === 'now' ? 'now' : 'done', 11, state === 'now' ? '#ffd34d' : '#6fdc6f');
      const beats = chapterBeats(c, ch.n);
      if (beats.length) this.chip(x0 + 330, y, 120, 'Read again', true, () => this.replayBeats(beats));
    });
    text(x0 + 440, 231, `They call him ${nameOf(c)}.`, 12, c.joshua ? '#ff7b72' : '#d8dde6');
    this.chip(x0 + w - 140, 384, 220, 'Reputation and factions', true, () => this.openPanel('notes'));
  }

  /** Read a chapter's messages again (nothing changes). */
  private replayBeats(ids: string[]): void {
    this.reading = [...ids];
    this.page = 0;
    this.replay = true;
    this.openPanel('story');
  }

  /** A chip button: dim and dead when not `enabled`. */
  private chip(cx: number, cy: number, w: number, label: string, enabled: boolean, onClick: () => void, color = '#ffffff'): void {
    const b = uiBox(this, 'chip', cx, cy, w, 24, enabled ? UI.chipOn : UI.chip);
    this.text(cx, cy, label, 12, enabled ? color : '#5f6672').setOrigin(0.5);
    if (!enabled) return;
    b.setInteractive({ useHandCursor: true });
    b.on('pointerdown', onClick);
  }

  /** Click "give up" twice within a few seconds. */
  private giveUpArmedUntil = 0;

  /**
   * Rent night: the last job left you short. Borrow from the shark or pawn your gear (both open the
   * workbench), then pay the rent, or give up the flat and end the run.
   */
  private drawRent(): void {
    const run = this.run;
    const r = run.reckoning;
    if (!r) return this.drawBoard();
    const text = this.text.bind(this);
    const x0 = 210;
    const w = 540;
    this.panelBox(x0, 110, w, 270);
    this.heading(x0 + 20, 126, 'RENT NIGHT', 18, '#ff6b6b');
    const short = Math.max(0, r.rent - run.cash);
    text(x0 + 20, 156, `The landlord wants ${money(r.rent)} tonight. You have ${money(run.cash)}.`, 13, '#d8dde6');
    text(x0 + 20, 176, short > 0 ? `You are ${money(short)} short. Find it, or you are out on the street.` : 'You have enough. Pay him before you spend it.', 13, short > 0 ? '#ffa23d' : '#8fe388');
    const lend = sharkWillLend(run, CONFIG.loan, r.rent);
    const sharkNote = lend <= 0 ? 'the shark will not lend you more' : `the shark lends at ${CONFIG.loan.interest * 100}% interest, due in ${CONFIG.loan.dueDays} days${Number.isFinite(lend) ? ` (up to ${money(lend)})` : ''}`;
    text(x0 + 20, 204, `Phone: ${sharkNote}.`, 11, '#8b93a1');
    text(x0 + 20, 220, `Pawn shop: ${CONFIG.shop.sellShare * 100}% of the price for parts, whole guns, armor, ammo, gadgets and the revive.`, 11, '#8b93a1');
    const y = 262;
    this.chip(x0 + 120, y, 200, 'Call the loan shark', lend > 0, () => this.openBench('loans', 0));
    if (run.coop) {
      this.chip(x0 + 320, y, 140, 'Pawn P1 gear', true, () => this.openBench('pawn', 0), CONFIG.coop.hudColors[0]);
      this.chip(x0 + 460, y, 140, 'Pawn P2 gear', true, () => this.openBench('pawn', 1), CONFIG.coop.hudColors[1]);
    } else this.chip(x0 + 380, y, 200, 'Pawn your gear', true, () => this.openBench('pawn', 0));
    this.chip(x0 + 120, y + 44, 200, `Pay the rent ${money(r.rent)}`, short <= 0, () => {
      if (!settleRent(run, cfgFor(run), payMul).ok) return;
      sfx.cash();
      lastDay = -1; // a new day: wake up by the bed
      continueRun(this, run);
    }, '#8fe388');
    const armed = this.time.now < this.giveUpArmedUntil;
    this.chip(x0 + 380, y + 44, 200, armed ? 'Click again: evicted' : 'Give up the flat', true, () => {
      if (this.time.now >= this.giveUpArmedUntil) {
        this.giveUpArmedUntil = this.time.now + 3000;
        this.openPanel('rent');
        return;
      }
      evict(run, cfgFor(run));
      continueRun(this, run);
    }, '#ff6b6b');
    text(x0 + 20, y + 76, 'Esc steps away from this screen; the board stays closed until the rent is settled.', 10, '#5f6672');
  }

  /** Co-op: ask whose kit first. Solo: straight to the bench. */
  private chooseBench(tab: Tab): void {
    if (!this.run.coop) return this.openBench(tab, 0);
    this.benchTab = tab;
    this.selected = 0;
    this.openPanel('who');
  }

  private drawWho(): void {
    const { width: W } = CONFIG.view;
    const cw = 260;
    const gap = 20;
    const x0 = (W - (cw * 2 + gap)) / 2;
    this.panelBox(x0 - 16, 150, cw * 2 + gap + 32, 170);
    this.heading(x0, 162, this.benchTab === 'presets' ? 'WHOSE LOADOUT?' : 'WHOSE KIT?');
    [0, 1].forEach((who) => {
      const x = x0 + who * (cw + gap);
      const kit = kitOf(this.run, who);
      const card = uiBox(this, 'cardGreen', x + cw / 2, 250, cw, 110, UI.card).setInteractive({ useHandCursor: true });
      this.text(x + 14, 205, `${who + 1}`, 12, '#d8dde6');
      this.text(x + 14, 226, `Player ${who + 1}`, 18, CONFIG.coop.hudColors[who]);
      const armor = wornArmor(kit).map((a) => ARMOR_BY_ID[a.id].name).join(', ') || 'no armor';
      this.text(x + 14, 254, carriedSlots(kit).map((w) => kitStats(kit, w).caliber.name).join(' · '), 11, '#8b93a1');
      this.text(x + 14, 270, armor.length > 34 ? armor.slice(0, 33) + '…' : armor, 11, '#8b93a1');
      card.on('pointermove', () => this.selected !== who && this.select(who));
      card.on('pointerdown', () => this.pick(who));
      this.cards.push(card);
    });
    this.select(Math.min(this.selected, 1));
  }

  /** A card was chosen: a contract on the board, or a player on "whose kit?". */
  private pick(i: number): void {
    if (this.panel === 'who') {
      if (i > 1) return;
      this.closePanel();
      this.openBench(this.benchTab, i);
    } else if (this.run.campaign && this.run.board[0] && this.hasTwoStarts(this.run.board[0])) {
      // Jericho: 1 the cradle, 2 the elevator.
      if (i <= 1) this.take(0, i === 1 ? 'Q' : 'P');
    } else this.take(i);
  }

  /** A story level with a choice of start (job 10). */
  private hasTwoStarts(c: Contract): boolean {
    return !!c.story && !!storyBuilding(c.seed.base).story?.starts.Q;
  }

  /** The weapon maker (an HTML overlay), for player `who`'s kit; cash is shared. */
  private openBench(tab: Tab, who: number): void {
    const kb = this.input.keyboard!;
    kb.enabled = false;
    this.input.enabled = false;
    this.busy = true;
    const uncover = coverScene(this);
    openWorkbench(
      { kit: kitOf(this.run, who), wallet: this.run, run: this.run },
      () => {
        this.stock(); // a new gun or a different load is supplied at once
        saveRun(this.run);
      },
      () => {
        uncover();
        kb.enabled = true;
        kb.resetKeys();
        this.input.enabled = true;
        this.busy = false;
        this.refresh();
      },
      tab,
    );
  }

  /** Guard recon: how many, who they are, and the best armor among them. */
  private guardIntel(seed: SeedInfo): string[] {
    const b = buildingFor(seed, runPlayers(this.run));
    const kit = ENEMY_KITS[seed.difficulty];
    const tiers = [...new Set(b.data.guards.map((g) => g.tier).filter(isTier))];
    const roles = b.data.guards.filter((g) => isTier(g.tier) && isRole(g.role));
    const weaponIds = [
      ...(tiers.length ? tiers.flatMap((t) => tierWeapons(kit, ENEMY_TIERS[t], isSidearmPreset)) : kit.weapons),
      ...roles.flatMap((g) => ROLES[g.role as RoleId].weapons),
    ];
    const guns = weaponIds.map(([id]) => {
      const s = computeStats(recipeBuild(ENEMY_WEAPONS[id]));
      if (s.caliber.family === 'shotgun') return 'shotguns';
      if (s.shape === 'rifle') return s.caliber.family === 'pistol' ? 'SMGs' : 'rifles';
      return s.mode === 'auto' ? 'SMGs' : 'pistols';
    });
    const armorIds = [
      ...(tiers.length ? tiers.flatMap((t) => tierArmor(kit, ENEMY_TIERS[t])) : kit.armor),
      ...roles.flatMap((g) => roleArmor(tierArmor(kit, ENEMY_TIERS[g.tier as EnemyTierId]), ROLES[g.role as RoleId])),
    ];
    const best = armorIds.reduce((m, id) => Math.max(m, ARMOR_BY_ID[id].tier), 0);
    const cams = b.data.cameras?.length ?? 0;
    const civs = b.data.civilians?.length ? `, ${b.data.civilians.length} civs` : '';
    const dogs = b.data.guards.filter((g) => g.tier === 'dog').length;
    const men = b.data.guards.length - dogs;
    const who = tiers.length ? tierSummary(b.data.guards.map((g) => g.tier)) : [...new Set(guns)].join(', ');
    const special = ROLE_ORDER.map((r) => [r, roles.filter((g) => g.role === r).length] as const)
      .filter(([, n]) => n > 0)
      .map(([r, n]) => `${n} ${ROLES[r].short}`)
      .join(', ');
    return [
      `${men} guards${dogs ? `, ${dogs} dogs` : ''}${civs}`,
      who,
      ...(special ? [special] : []),
      [...new Set(guns)].join(', '),
      `${best ? `armor T${best}` : 'no armor'}${cams ? `, ${cams} camera${cams > 1 ? 's' : ''}` : ''}`,
    ];
  }

  private select(i: number): void {
    this.selected = Math.max(0, i);
    this.cards.forEach((c, j) => c.setTint(j === this.selected ? UI.cardHover : UI.card));
  }

  private take(i: number, start?: 'P' | 'Q'): void {
    if (!this.run.board[i] || this.run.reckoning) return;
    if (start) this.run.board[i].start = start;
    // A co-op run needs both players' controls; after a reload, ask again before the job.
    if (this.run.coop && !coopSession()) {
      this.closePanel();
      this.busy = true;
      this.input.enabled = false;
      openCoopJoin((players) => {
        setCoopSession(players);
        this.time.delayedCall(0, () => {
          this.input.enabled = true;
          this.busy = false;
          if (players) this.take(i);
        });
      });
      return;
    }
    this.stock();
    const c = acceptContract(this.run, i);
    saveRun(this.run); // saved with the contract active, so quitting mid-mission counts as walking away
    lastDay = -1; // after the job you start the next day fresh
    const coop = this.run.coop ? (coopSession() ?? undefined) : undefined;
    this.scene.start('Game', { seed: c.seed, mode: 'run', recon: this.run.recon[i] ?? [], coop });
  }
}
