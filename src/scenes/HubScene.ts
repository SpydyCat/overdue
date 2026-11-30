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
import { kitStats, roundsFor, wornArmor } from '../logic/kit';
import { scaleLabel } from '../logic/morale';
import { FACTIONS, FACTION_BY_ID } from '../data/factions';
import { relation } from '../logic/factions';
import { RECON, MEDICAL, type MedicalZone } from '../data/services';
import { GADGET } from '../data/gadgets';
import { ENEMY_KITS, ENEMY_WEAPONS } from '../data/enemyLoadouts';
import { ENEMY_TIERS } from '../data/enemyTiers';
import { isTier, tierArmor, tierSummary, tierWeapons } from '../logic/enemyTier';
import type { SeedInfo } from '../logic/seed';
import { UI_CURSOR, UI_FONT, type UiPiece } from '../data/art';
import { preloadUi, uiBar, uiBox } from '../ui/uiKit';

const DIFF_COLOR: Record<string, string> = { RKE: '#8fd0ff', ESY: '#6fdc6f', MDM: '#ffd34d', HRD: '#ffa23d', VTR: '#ff7a45', PSB: '#ff5555' };
/** Contract cards: the header colour says how hard the job is (the loan shark's are red). */
const DIFF_CARD: Record<string, UiPiece> = { RKE: 'cardGreen', ESY: 'cardGreen', MDM: 'cardYellow', HRD: 'cardRed', VTR: 'cardRed', PSB: 'cardRed' };
const UI = CONFIG.look.ui;

/** Morning: where you stand, and today's contract board. */
export class HubScene extends Phaser.Scene {
  private run!: RunState;
  private cards: Phaser.GameObjects.NineSlice[] = [];
  private selected = 0;

  constructor() {
    super('Hub');
  }

  preload(): void {
    preloadUi(this);
  }

  create(): void {
    const run = loadRun();
    if (!run) {
      this.scene.start('Menu');
      return;
    }
    this.run = run;
    this.cards = [];
    this.selected = 0;
    this.input.setDefaultCursor(UI_CURSOR);
    setLoop('ambience', 'rain_window'); // rain on the flat's window (keeps playing across restarts)
    applyGrade(this.cameras.main, CONFIG.look.menuGrade);
    const { width: W, height: H } = CONFIG.view;
    this.add.rectangle(W / 2, H / 2, W, H, 0x16181d);

    // ---- status bar
    const text = (x: number, y: number, s: string, size: number, color = '#d8dde6') =>
      this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color });
    const heading = (x: number, y: number, s: string, size = 13, color = '#8b93a1') =>
      this.add.text(x, y, s, { fontFamily: UI_FONT, fontSize: `${size}px`, color });
    // Panels behind the three columns at the bottom, drawn first so everything sits on them.
    for (const [x, w] of [[20, 316], [348, 262], [W - 344, 324]]) uiBox(this, 'panel', x + w / 2, 443, w, 140, UI.panel);
    heading(32, 26, `DAY ${run.day}`, 34, '#ffffff');
    text(34, 68, `Cash ${money(run.cash)}`, 18, run.cash < 0 ? '#ff6b6b' : '#8fe388');
    text(34, 92, `Living costs ${money(dailyUpkeep(run, CONFIG.run))}/day`, 11, '#7c8491');
    const rent = rentAmount(run.rentCycle, CONFIG.run);
    const left = daysUntilRent(run);
    const rentLine =
      left === 0 ? `Rent ${money(rent)} is due TONIGHT` : `Rent ${money(rent)} due end of day ${run.rentDay} (${left} day${left === 1 ? '' : 's'})`;
    const short = run.cash < rent;
    text(W - 32, 30, rentLine, 16, left === 0 ? '#ff6b6b' : '#d8dde6').setOrigin(1, 0);
    text(W - 32, 54, short ? `You are ${money(rent - run.cash)} short` : 'You can cover it', 13, short ? '#ffa23d' : '#7c8491').setOrigin(1, 0);
    const best = loadBest();
    text(W - 32, 76, best ? `Best: ${best.days} days` : 'Best: none yet', 12, '#7c8491').setOrigin(1, 0);
    // Heat: attention you have drawn. It cools by the day.
    const heat = Math.round(run.heat ?? 0);
    const hot = heat >= CONFIG.heat.tierAt[0];
    text(W - 32, 94, `Heat ${heat}${hot ? ' · harder jobs' : ''}${heat >= CONFIG.heat.securityRefuseAt ? ' · security firms avoid you' : ''}`, 12, hot ? '#ff9f43' : '#7c8491').setOrigin(1, 0);

    // ---- your kit, and the workbench
    const gun = (w: 'rifle' | 'pistol') => {
      const s = kitStats(run.kit, w);
      return `${w === 'rifle' ? 'Rifle' : 'Pistol'} ${s.caliber.name} ${AMMO_VARIANTS[s.ammo].short} (${roundsFor(run.kit, w)} rds)`;
    };
    const armor = wornArmor(run.kit).map((a) => ARMOR_BY_ID[a.id].name).join(', ') || 'no armor';
    text(200, 34, `${gun('rifle')}  ·  ${gun('pistol')}`, 12, '#8b93a1');
    const gk = run.kit.gadget;
    const gadget = gk ? `${GADGET[gk].name}${GADGET[gk].consumable ? ` x${run.kit.gadgets?.[gk] ?? 0}` : ''}` : 'no gadget';
    text(200, 52, `${armor}  ·  ${gadget}`, 12, '#8b93a1');
    const bench = uiBox(this, 'chip', 262, 82, 124, 24, UI.chipOn).setInteractive({ useHandCursor: true });
    text(262, 82, 'WORKBENCH (W)', 12, '#ffffff').setOrigin(0.5);
    bench.on('pointerdown', () => this.openBench());
    // Saved weapons, kept across runs: buy and fit one in a click.
    const presets = uiBox(this, 'chip', 384, 82, 108, 24, UI.chip).setInteractive({ useHandCursor: true });
    text(384, 82, 'PRESETS (E)', 12, '#ffffff').setOrigin(0.5);
    presets.on('pointerdown', () => this.openBench('presets'));
    const pawn = uiBox(this, 'chip', 514, 82, 136, 24, run.debt ? UI.chipWarn : UI.chip).setInteractive({ useHandCursor: true });
    text(514, 82, 'PAWN & LOANS (P)', 12, '#ffffff').setOrigin(0.5);
    pawn.on('pointerdown', () => this.openBench('pawn'));
    if (run.debt) {
      text(590, 70, `Owe the shark ${money(run.debt.owed)}`, 12, '#ff6b6b');
      text(590, 86, `due end of day ${run.debt.dueDay}${run.day > run.debt.dueDay ? ' (LATE)' : ''}`, 11, '#ff6b6b');
    }
    if (run.revive) text(200, 70, 'Revive ready', 11, '#8fe388');

    // ---- contract board
    heading(32, 120, "TODAY'S CONTRACTS");
    text(240, 120, '(one per day)', 12, '#5f6672');
    const cw = 282;
    const gap = 17;
    const x0 = (W - (cw * 3 + gap * 2)) / 2;
    run.board.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      const y = 145;
      const card = uiBox(this, c.shark ? 'cardRed' : DIFF_CARD[c.seed.difficulty], x + cw / 2, y + 105, cw, 210, UI.card).setInteractive({ useHandCursor: true });
      const type = missionType(c.seed.mission);
      text(x + 14, y + 5, c.shark ? `${i + 1}  THE SHARK'S JOB` : `${i + 1}`, 12, '#d8dde6');
      text(x + 14, y + 30, type.name, 18, '#ffffff');
      // Client, building type, and any contract modifiers.
      const site = buildingFor(c.seed);
      text(x + 14, y + 56, `${c.client} · ${site.typeName}`, 12, '#8b93a1');
      if (c.faction && c.target) {
        const target = FACTION_BY_ID[c.target];
        text(x + 14, y + 71, `${c.rival ? 'RIVAL JOB · ' : ''}against the ${target.short}`, 10, c.rival ? '#ff9f43' : '#7c8491');
      }
      if (c.seed.params.length) {
        text(x + cw - 14, y + 5, c.seed.params.map((p) => MISSION_PARAMS[p]).join(' · '), 11, '#ffb870').setOrigin(1, 0);
      }
      text(x + 14, y + 86, DIFFICULTIES[c.seed.difficulty], 15, DIFF_COLOR[c.seed.difficulty]);
      text(x + 14, y + 114, money(c.fee), 22, '#8fe388');
      text(x + 14, y + 184, formatSeed(c.seed), 11, '#5f6672');
      text(x + cw - 14, y + 184, `${site.size} site`, 11, '#8b93a1').setOrigin(1, 0);
      // Recon: buy intel on this job before taking it.
      const bought = run.recon[i] ?? [];
      if (bought.includes('guards')) {
        const intel = this.guardIntel(c.seed);
        text(x + 140, y + 86, intel[0], 11, '#d8dde6');
        text(x + 140, y + 102, intel[1], 11, '#8b93a1');
        text(x + 140, y + 118, intel[2], 11, '#8b93a1');
        text(x + 140, y + 134, intel[3], 11, '#8b93a1');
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
            const res = buyRecon(run, i, r.id, r.price);
            if (res.ok) {
              sfx.cash();
              saveRun(run);
              this.scene.restart();
            }
          });
        }
      });
      card.on('pointermove', () => this.selected !== i && this.select(i));
      card.on('pointerdown', () => this.take(i));
      this.cards.push(card);
    });

    // ---- reputation: Fear .. Professionalism
    const rep = run.morality ?? 0;
    const bx = W - 332;
    const bw = 300;
    heading(bx, 381, 'REPUTATION');
    text(bx + 120, 380, scaleLabel(rep), 13, '#d8dde6');
    // Fear on the left, professionalism on the right, dim; the side you lean to is lit up to where you are.
    const lean = rep / 100 / 2;
    uiBar(this, bx, 404, bw, 14, [
      { piece: 'barRed', from: 0, to: 0.5, tint: 0x4a3a3e },
      { piece: 'barBlue', from: 0.5, to: 1, tint: 0x3a4250 },
      ...(rep < 0 ? [{ piece: 'barRed' as const, from: 0.5 + lean, to: 0.5, tint: UI.bar }] : []),
      ...(rep > 0 ? [{ piece: 'barBlue' as const, from: 0.5, to: 0.5 + lean, tint: UI.bar }] : []),
    ], 0x6a6e78);
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1).fillRect(bx + bw / 2 + (rep / 100) * (bw / 2) - 2, 400, 4, 22);
    text(bx, 424, 'Fear', 12, '#ff6b6b');
    text(bx + bw, 424, 'Professionalism', 12, '#7fd3ff').setOrigin(1, 0);
    text(bx, 440, rep <= -20 ? 'Guards tend to run, and raise the alarm.' : rep >= 20 ? 'Guards tend to surrender; people stay calm.' : 'Nobody quite knows what to expect from you.', 11, '#7c8491');

    // ---- factions: who likes you, who wants you dead
    FACTIONS.forEach((f, k) => {
      const v = Math.round(run.standing?.[f.id] ?? 0);
      const y = 462 + k * 16;
      const col = `#${f.color.toString(16).padStart(6, '0')}`;
      text(bx, y, f.short, 11, col);
      g.fillStyle(0x2a2d34, 1).fillRect(bx + 76, y + 4, 120, 6);
      g.fillStyle(f.color, 1).fillRect(bx + 136 + Math.min(0, v) * 0.6, y + 4, Math.abs(v) * 0.6, 6);
      text(bx + 204, y, `${v > 0 ? '+' : ''}${v} ${relation(v)}`, 11, v <= CONFIG.factions.hitBelow ? '#ff6b6b' : '#8b93a1');
    });

    // ---- clinic: wounds you carry until you pay to treat them
    heading(360, 381, 'CLINIC');
    const zones = Object.keys(MEDICAL) as MedicalZone[];
    const hurt = zones.filter((z) => (run.wounds[z] ?? 0) > 0);
    if (!hurt.length) text(360, 402, 'No wounds. Keep it that way.', 12, '#7c8491');
    hurt.forEach((z, k) => {
      const pts = run.wounds[z];
      const m = MEDICAL[z];
      const y = 400 + k * 29;
      text(360, y, `${m.name}: ${pts} pt${pts === 1 ? '' : 's'}`, 12, '#ffd34d');
      text(360, y + 14, m.effect, 10, '#7c8491');
      const price = m.perPoint * pts;
      const b = uiBox(this, 'chip', 560, y + 10, 92, 22, run.cash >= price ? UI.chipOn : UI.chip);
      text(560, y + 10, `Treat ${money(price)}`, 11, run.cash >= price ? '#ffffff' : '#5f6672').setOrigin(0.5);
      if (run.cash >= price) {
        b.setInteractive({ useHandCursor: true });
        b.on('pointerdown', () => {
          if (treatWounds(run, z, pts, m.perPoint).ok) {
            sfx.cash();
            saveRun(run);
            this.scene.restart();
          }
        });
      }
    });

    // ---- recent events
    heading(32, 381, 'RECENTLY');
    run.log.slice(-5).forEach((line, i) => text(32, 402 + i * 18, line.length > 40 ? line.slice(0, 39) + '…' : line, 13, i === Math.min(4, run.log.length - 1) ? '#d8dde6' : '#7c8491'));
    text(32, H - 22, '1-3 or click to take a contract  |  W workbench  |  E weapon presets  |  P pawn & loans  |  Esc menu', 11, '#5f6672');

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    kb.addKey(K.ONE).on('down', () => this.take(0));
    kb.addKey(K.TWO).on('down', () => this.take(1));
    kb.addKey(K.THREE).on('down', () => this.take(2));
    kb.addKey(K.LEFT).on('down', () => this.select((this.selected + 2) % 3));
    kb.addKey(K.RIGHT).on('down', () => this.select((this.selected + 1) % 3));
    kb.addKey(K.ENTER).on('down', () => this.take(this.selected));
    kb.addKey(K.ESC).on('down', () => this.scene.start('Menu'));
    kb.addKey(K.W).on('down', () => this.openBench());
    kb.addKey(K.P).on('down', () => this.openBench('pawn'));
    kb.addKey(K.E).on('down', () => this.openBench('presets'));
    this.select(0);
  }

  /** The weapon maker. The hub redraws afterwards so cash and kit are up to date. */
  private openBench(tab: Tab = 'rifle'): void {
    const kb = this.input.keyboard!;
    kb.enabled = false;
    this.input.enabled = false;
    openWorkbench(
      { kit: this.run.kit, wallet: this.run, run: this.run },
      () => saveRun(this.run),
      () => {
        kb.enabled = true;
        this.input.enabled = true;
        this.scene.restart();
      },
      tab,
    );
  }

  /** Guard count recon: how many, what they carry, what they wear. */
  /** Guard recon: how many, who they are, and the best armor among them. */
  private guardIntel(seed: SeedInfo): string[] {
    const b = buildingFor(seed);
    const kit = ENEMY_KITS[seed.difficulty];
    const tiers = [...new Set(b.data.guards.map((g) => g.tier).filter(isTier))];
    const isPistol = (id: string) => ENEMY_WEAPONS[id].weapon === 'pistol';
    const weaponIds = tiers.length ? tiers.flatMap((t) => tierWeapons(kit, ENEMY_TIERS[t], isPistol)) : kit.weapons;
    const guns = weaponIds.map(([id]) => (ENEMY_WEAPONS[id].weapon === 'rifle' ? 'rifles' : ENEMY_WEAPONS[id].parts.action ? 'SMGs' : 'pistols'));
    const armorIds = tiers.length ? tiers.flatMap((t) => tierArmor(kit, ENEMY_TIERS[t])) : kit.armor;
    const best = armorIds.reduce((m, id) => Math.max(m, ARMOR_BY_ID[id].tier), 0);
    const civs = b.data.civilians?.length ? `, ${b.data.civilians.length} civs` : '';
    const who = tiers.length ? tierSummary(b.data.guards.map((g) => g.tier)) : [...new Set(guns)].join(', ');
    return [`${b.data.guards.length} guards${civs}`, who, [...new Set(guns)].join(', '), best ? `armor up to T${best}` : 'no armor'];
  }

  private select(i: number): void {
    this.selected = i;
    this.cards.forEach((c, j) => c.setTint(j === i ? UI.cardHover : UI.card));
  }

  private take(i: number): void {
    if (!this.run.board[i]) return;
    const c = acceptContract(this.run, i);
    saveRun(this.run); // saved with the contract active, so quitting mid-mission counts as walking away
    this.scene.start('Game', { seed: c.seed, mode: 'run', recon: this.run.recon[i] ?? [] });
  }
}
