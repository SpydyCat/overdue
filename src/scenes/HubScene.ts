import Phaser from 'phaser';
import { applyGrade } from '../ui/look';
import { buildingFor } from '../buildingFor';
import { CONFIG } from '../config';
import { DIFFICULTIES, MISSION_PARAMS, missionType } from '../data/missionTags';
import { acceptContract, buyRecon, dailyUpkeep, daysUntilRent, money, rentAmount, treatWounds, type RunState } from '../logic/run';
import { formatSeed } from '../logic/seed';
import { loadBest, loadRun, saveRun } from '../ui/runStore';
import { setLoop, sfx } from '../ui/sfx';
import { openWorkbench, type Tab } from '../ui/workbench';
import { ARMOR_BY_ID } from '../data/armor';
import { AMMO_VARIANTS } from '../data/calibers';
import { kitStats, loadoutRounds, wornArmor } from '../logic/kit';
import { SLOT_LABEL, computeStats, recipeBuild, type WeaponSlot } from '../logic/weapons';
import { scaleLabel } from '../logic/morale';
import { FACTIONS, FACTION_BY_ID } from '../data/factions';
import { relation } from '../logic/factions';
import { RECON, MEDICAL, type MedicalZone } from '../data/services';
import { GADGET } from '../data/gadgets';
import { ENEMY_KITS, ENEMY_WEAPONS, isSidearmPreset } from '../data/enemyLoadouts';
import { ENEMY_TIERS } from '../data/enemyTiers';
import { isTier, tierArmor, tierSummary, tierWeapons } from '../logic/enemyTier';
import type { SeedInfo } from '../logic/seed';
import { UI_FONT, type UiPiece } from '../data/art';
import { uiBar, uiBox } from '../ui/uiKit';
import { FLAT_LAYOUT, FLAT_STATIONS } from '../data/places';
import type { Station } from '../logic/place';
import type { Vec2 } from '../logic/movement';
import { WalkScene } from './WalkScene';
import type { BridgeKey } from '../ui/controls';

const DIFF_COLOR: Record<string, string> = { RKE: '#8fd0ff', ESY: '#6fdc6f', MDM: '#ffd34d', HRD: '#ffa23d', VTR: '#ff7a45', PSB: '#ff5555' };
/** Contract cards: the header colour says how hard the job is (the loan shark's are red). */
const DIFF_CARD: Record<string, UiPiece> = { RKE: 'cardGreen', ESY: 'cardGreen', MDM: 'cardYellow', HRD: 'cardRed', VTR: 'cardRed', PSB: 'cardRed' };
const UI = CONFIG.look.ui;

type Panel = 'board' | 'clinic' | 'notes';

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
    this.panel = null;
    this.panelObjs = [];
    this.hudObjs = [];
    setLoop('ambience', 'rain_window'); // rain on the flat's window (keeps playing across restarts)
    applyGrade(this.cameras.main, CONFIG.look.menuGrade);
    // A new day starts you by the bed; a screen or a restart keeps you where you were.
    const spot = lastDay === run.day ? lastSpot ?? undefined : undefined;
    this.buildPlace(FLAT_LAYOUT, FLAT_STATIONS, { ...CONFIG.place.flat, fallbackFloor: CONFIG.colors.floor }, spot);
    lastDay = run.day;
    this.events.once('shutdown', () => (lastSpot = this.where()));
    this.drawHud();
    this.refreshStations();

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const onBoard = (f: () => void) => () => this.panel === 'board' && f();
    kb.addKey(K.ONE).on('down', onBoard(() => this.take(0)));
    kb.addKey(K.TWO).on('down', onBoard(() => this.take(1)));
    kb.addKey(K.THREE).on('down', onBoard(() => this.take(2)));
    kb.addKey(K.LEFT).on('down', onBoard(() => this.select((this.selected + 2) % 3)));
    kb.addKey(K.RIGHT).on('down', onBoard(() => this.select((this.selected + 1) % 3)));
    kb.addKey(K.ENTER).on('down', onBoard(() => this.take(this.selected)));
  }

  protected closeScreen(): void {
    if (this.panel) this.closePanel();
  }

  /** Pad A takes the selected contract on the board; on other panels it steps away. */
  protected padAccept(): BridgeKey | null {
    return this.panel === 'board' ? 'enter' : this.panel ? 'e' : null;
  }

  protected use(s: Station): void {
    switch (s.id) {
      case 'board':
      case 'clinic':
      case 'notes':
        this.openPanel(s.id);
        break;
      case 'workbench':
        this.openBench('primary');
        break;
      case 'presets':
        this.openBench('presets');
        break;
      case 'pawn':
        this.openBench('pawn');
        break;
      case 'door':
        this.scene.start('Menu');
        break;
    }
  }

  protected note(s: Station): string {
    const run = this.run;
    if (s.id === 'board') return `${run.board.length} jobs today`;
    if (s.id === 'pawn' && run.debt) return `owe ${money(run.debt.owed)}`;
    if (s.id === 'clinic') {
      const hurt = (Object.keys(MEDICAL) as MedicalZone[]).filter((z) => (run.wounds[z] ?? 0) > 0).length;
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
      text(22, 40, `Cash ${money(run.cash)}`, 14, run.cash < 0 ? '#ff6b6b' : '#8fe388');
      text(150, 42, `living ${money(dailyUpkeep(run, CONFIG.run))}/day`, 11, '#7c8491');

      // Kit summary in the middle.
      const carried = loadoutRounds(run.kit);
      const gun = (w: WeaponSlot) => {
        const s = kitStats(run.kit, w);
        return `${SLOT_LABEL[w]} ${s.caliber.name} ${AMMO_VARIANTS[s.ammo].short} (${carried[w]})`;
      };
      const armor = wornArmor(run.kit).map((a) => ARMOR_BY_ID[a.id].name).join(', ') || 'no armor';
      const gk = run.kit.gadget;
      const gadget = gk ? `${GADGET[gk].name}${GADGET[gk].consumable ? ` x${run.kit.gadgets?.[gk] ?? 0}` : ''}` : 'no gadget';
      text(260, 12, `${gun('primary')}  ·  ${gun('secondary')}`, 11, '#8b93a1');
      text(260, 27, `${armor}  ·  ${gadget}${run.revive ? '  ·  revive ready' : ''}`, 11, '#8b93a1');
      const last = run.log[run.log.length - 1];
      if (last) text(260, 42, last.length > 62 ? last.slice(0, 61) + '…' : last, 11, '#d8dde6');

      // Rent, debt and heat on the right.
      const rent = rentAmount(run.rentCycle, CONFIG.run);
      const left = daysUntilRent(run);
      const rentLine = left === 0 ? `Rent ${money(rent)} due TONIGHT` : `Rent ${money(rent)} in ${left} day${left === 1 ? '' : 's'}`;
      const short = run.cash < rent;
      text(W - 18, 8, rentLine, 14, left === 0 ? '#ff6b6b' : '#d8dde6').setOrigin(1, 0);
      text(W - 18, 26, short ? `${money(rent - run.cash)} short` : 'you can cover it', 11, short ? '#ffa23d' : '#7c8491').setOrigin(1, 0);
      const heat = Math.round(run.heat ?? 0);
      const hot = heat >= CONFIG.heat.tierAt[0];
      const extra = run.debt ? `  ·  shark ${money(run.debt.owed)} day ${run.debt.dueDay}${run.day > run.debt.dueDay ? ' LATE' : ''}` : '';
      text(W - 18, 41, `heat ${heat}${hot ? ' (harder jobs)' : ''}${extra}`, 11, run.debt ? '#ff6b6b' : hot ? '#ff9f43' : '#7c8491').setOrigin(1, 0);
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
      ({ board: () => this.drawBoard(), clinic: () => this.drawClinic(), notes: () => this.drawNotes() })[p]();
      this.text(W / 2, H - 18, p === 'board' ? '1-3 or click to take a contract  ·  E / Esc to step away' : 'E / Esc to step away', 11, '#8b93a1').setOrigin(0.5);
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
  private panelBox(x: number, y: number, w: number, h: number): void {
    uiBox(this, 'panel', x + w / 2, y + h / 2, w, h, UI.panel).setInteractive();
  }

  private drawBoard(): void {
    const run = this.run;
    const { width: W } = CONFIG.view;
    const text = this.text.bind(this);
    const cw = 282;
    const gap = 17;
    const x0 = (W - (cw * 3 + gap * 2)) / 2;
    this.panelBox(x0 - 16, 88, cw * 3 + gap * 2 + 32, 286);
    this.heading(x0, 100, "TODAY'S CONTRACTS");
    text(x0 + 210, 100, '(one per day)', 12, '#5f6672');
    run.board.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      const y = 128;
      const card = uiBox(this, c.shark ? 'cardRed' : DIFF_CARD[c.seed.difficulty], x + cw / 2, y + 105, cw, 210, UI.card).setInteractive({ useHandCursor: true });
      const type = missionType(c.seed.mission);
      text(x + 14, y + 5, c.shark ? `${i + 1}  THE SHARK'S JOB` : `${i + 1}`, 12, '#d8dde6');
      text(x + 14, y + 30, type.name, 18, '#ffffff');
      const site = buildingFor(c.seed);
      text(x + 14, y + 56, `${c.client} · ${site.typeName}`, 12, '#8b93a1');
      if (c.faction && c.target) {
        const target = FACTION_BY_ID[c.target];
        text(x + 14, y + 71, `${c.rival ? 'RIVAL JOB · ' : ''}against the ${target.short}`, 10, c.rival ? '#ff9f43' : '#7c8491');
      }
      if (c.seed.params.length) text(x + cw - 14, y + 5, c.seed.params.map((p) => MISSION_PARAMS[p]).join(' · '), 11, '#ffb870').setOrigin(1, 0);
      text(x + 14, y + 86, DIFFICULTIES[c.seed.difficulty], 15, DIFF_COLOR[c.seed.difficulty]);
      text(x + 14, y + 114, money(c.fee), 22, '#8fe388');
      text(x + 14, y + 184, formatSeed(c.seed), 11, '#5f6672');
      text(x + cw - 14, y + 184, `${site.size} site`, 11, '#8b93a1').setOrigin(1, 0);
      // Recon: buy intel on this job before taking it.
      const bought = run.recon[i] ?? [];
      if (bought.includes('guards')) {
        const intel = this.guardIntel(c.seed);
        intel.forEach((line, k) => text(x + 140, y + 86 + k * 16, line, 11, k ? '#8b93a1' : '#d8dde6'));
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
    });
    this.select(Math.min(this.selected, run.board.length - 1));
  }

  private drawClinic(): void {
    const run = this.run;
    const text = this.text.bind(this);
    const x0 = 270;
    const w = 420;
    const zones = Object.keys(MEDICAL) as MedicalZone[];
    const hurt = zones.filter((z) => (run.wounds[z] ?? 0) > 0);
    this.panelBox(x0, 130, w, 80 + Math.max(1, hurt.length) * 34);
    this.heading(x0 + 18, 146, 'MEDICINE CABINET');
    text(x0 + 18, 166, 'A doctor who asks no questions, by appointment.', 11, '#7c8491');
    if (!hurt.length) text(x0 + 18, 192, 'No wounds. Keep it that way.', 12, '#7c8491');
    hurt.forEach((z, k) => {
      const pts = run.wounds[z];
      const m = MEDICAL[z];
      const y = 190 + k * 34;
      text(x0 + 18, y, `${m.name}: ${pts} pt${pts === 1 ? '' : 's'}`, 12, '#ffd34d');
      text(x0 + 18, y + 14, m.effect, 10, '#7c8491');
      const price = m.perPoint * pts;
      const b = uiBox(this, 'chip', x0 + w - 70, y + 10, 104, 22, run.cash >= price ? UI.chipOn : UI.chip);
      text(x0 + w - 70, y + 10, `Treat ${money(price)}`, 11, run.cash >= price ? '#ffffff' : '#5f6672').setOrigin(0.5);
      if (run.cash >= price) {
        b.setInteractive({ useHandCursor: true });
        b.on('pointerdown', () => {
          if (treatWounds(run, z, pts, m.perPoint).ok) {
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
    const best = loadBest();
    text(x0 + 18, 372, best ? `Best: ${best.days} days` : 'Best: none yet', 12, '#7c8491');

    // Reputation: Fear .. Professionalism.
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
    text(bx + bw, 160, 'Professionalism', 12, '#7fd3ff').setOrigin(1, 0);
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

  /** The weapon maker (an HTML overlay). Afterwards the status bar shows the new cash and kit. */
  private openBench(tab: Tab): void {
    const kb = this.input.keyboard!;
    kb.enabled = false;
    this.input.enabled = false;
    this.busy = true;
    openWorkbench(
      { kit: this.run.kit, wallet: this.run, run: this.run },
      () => saveRun(this.run),
      () => {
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
    const b = buildingFor(seed);
    const kit = ENEMY_KITS[seed.difficulty];
    const tiers = [...new Set(b.data.guards.map((g) => g.tier).filter(isTier))];
    const weaponIds = tiers.length ? tiers.flatMap((t) => tierWeapons(kit, ENEMY_TIERS[t], isSidearmPreset)) : kit.weapons;
    const guns = weaponIds.map(([id]) => {
      const s = computeStats(recipeBuild(ENEMY_WEAPONS[id]));
      if (s.caliber.family === 'shotgun') return 'shotguns';
      if (s.shape === 'rifle') return s.caliber.family === 'pistol' ? 'SMGs' : 'rifles';
      return s.mode === 'auto' ? 'SMGs' : 'pistols';
    });
    const armorIds = tiers.length ? tiers.flatMap((t) => tierArmor(kit, ENEMY_TIERS[t])) : kit.armor;
    const best = armorIds.reduce((m, id) => Math.max(m, ARMOR_BY_ID[id].tier), 0);
    const civs = b.data.civilians?.length ? `, ${b.data.civilians.length} civs` : '';
    const who = tiers.length ? tierSummary(b.data.guards.map((g) => g.tier)) : [...new Set(guns)].join(', ');
    return [`${b.data.guards.length} guards${civs}`, who, [...new Set(guns)].join(', '), best ? `armor up to T${best}` : 'no armor'];
  }

  private select(i: number): void {
    this.selected = Math.max(0, i);
    this.cards.forEach((c, j) => c.setTint(j === this.selected ? UI.cardHover : UI.card));
  }

  private take(i: number): void {
    if (!this.run.board[i]) return;
    const c = acceptContract(this.run, i);
    saveRun(this.run); // saved with the contract active, so quitting mid-mission counts as walking away
    lastDay = -1; // after the job you start the next day fresh
    this.scene.start('Game', { seed: c.seed, mode: 'run', recon: this.run.recon[i] ?? [] });
  }
}
