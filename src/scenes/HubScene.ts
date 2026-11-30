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
import type { SeedInfo } from '../logic/seed';

const DIFF_COLOR: Record<string, string> = { ESY: '#6fdc6f', MDM: '#ffd34d', HRD: '#ffa23d', PSB: '#ff5555' };

/** Morning: where you stand, and today's contract board. */
export class HubScene extends Phaser.Scene {
  private run!: RunState;
  private cards: Phaser.GameObjects.Rectangle[] = [];
  private selected = 0;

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
    this.cards = [];
    this.selected = 0;
    this.input.setDefaultCursor('default');
    setLoop('ambience', 'rain_window'); // rain on the flat's window (keeps playing across restarts)
    applyGrade(this.cameras.main, CONFIG.look.menuGrade);
    const { width: W, height: H } = CONFIG.view;
    this.add.rectangle(W / 2, H / 2, W, H, 0x16181d);

    // ---- status bar
    const text = (x: number, y: number, s: string, size: number, color = '#d8dde6') =>
      this.add.text(x, y, s, { fontFamily: 'monospace', fontSize: `${size}px`, color });
    text(32, 24, `DAY ${run.day}`, 36, '#ffffff');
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
    const bench = this.add
      .rectangle(262, 82, 124, 24, 0x262a32)
      .setStrokeStyle(1, 0x4fc3f7)
      .setInteractive({ useHandCursor: true });
    text(262, 82, 'WORKBENCH (W)', 12, '#ffffff').setOrigin(0.5);
    bench.on('pointerdown', () => this.openBench());
    // Saved weapons, kept across runs: buy and fit one in a click.
    const presets = this.add
      .rectangle(384, 82, 108, 24, 0x262a32)
      .setStrokeStyle(1, 0x3a3f4a)
      .setInteractive({ useHandCursor: true });
    text(384, 82, 'PRESETS (E)', 12, '#ffffff').setOrigin(0.5);
    presets.on('pointerdown', () => this.openBench('presets'));
    const pawn = this.add
      .rectangle(514, 82, 136, 24, 0x262a32)
      .setStrokeStyle(1, run.debt ? 0xff6b6b : 0x3a3f4a)
      .setInteractive({ useHandCursor: true });
    text(514, 82, 'PAWN & LOANS (P)', 12, '#ffffff').setOrigin(0.5);
    pawn.on('pointerdown', () => this.openBench('pawn'));
    if (run.debt) {
      text(590, 70, `Owe the shark ${money(run.debt.owed)}`, 12, '#ff6b6b');
      text(590, 86, `due end of day ${run.debt.dueDay}${run.day > run.debt.dueDay ? ' (LATE)' : ''}`, 11, '#ff6b6b');
    }
    if (run.revive) text(200, 70, 'Revive ready', 11, '#8fe388');

    // ---- contract board
    text(32, 118, "TODAY'S CONTRACTS  (one per day)", 14, '#8b93a1');
    const cw = 282;
    const gap = 17;
    const x0 = (W - (cw * 3 + gap * 2)) / 2;
    run.board.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      const y = 145;
      const card = this.add.rectangle(x + cw / 2, y + 105, cw, 210, c.shark ? 0x2c1f22 : 0x22252c).setStrokeStyle(2, 0x3a3f4a).setInteractive({ useHandCursor: true });
      const type = missionType(c.seed.mission);
      text(x + 14, y + 12, `${i + 1}`, 12, '#5f6672');
      text(x + 14, y + 30, type.name, 18, '#ffffff');
      // Client, building type, and any contract modifiers.
      const site = buildingFor(c.seed).typeName;
      text(x + 14, y + 56, `${c.client} · ${site}`, 12, '#8b93a1');
      if (c.faction && c.target) {
        const target = FACTION_BY_ID[c.target];
        text(x + 14, y + 71, `${c.rival ? 'RIVAL JOB · ' : ''}against the ${target.short}`, 10, c.rival ? '#ff9f43' : '#7c8491');
      }
      if (c.seed.params.length) {
        text(x + cw - 14, y + 12, c.seed.params.map((p) => MISSION_PARAMS[p]).join(' · '), 11, '#ff9f43').setOrigin(1, 0);
      }
      text(x + 14, y + 86, DIFFICULTIES[c.seed.difficulty], 15, DIFF_COLOR[c.seed.difficulty]);
      text(x + 14, y + 114, money(c.fee), 22, '#8fe388');
      text(x + 14, y + 184, formatSeed(c.seed), 11, '#5f6672');
      // Recon: buy intel on this job before taking it.
      const bought = run.recon[i] ?? [];
      if (bought.includes('guards')) {
        const intel = this.guardIntel(c.seed);
        text(x + 140, y + 86, intel[0], 11, '#d8dde6');
        text(x + 140, y + 102, intel[1], 11, '#8b93a1');
        text(x + 140, y + 118, intel[2], 11, '#8b93a1');
      }
      RECON.forEach((r, k) => {
        const have = bought.includes(r.id);
        const bx = x + 14 + k * 130;
        const by = y + 152;
        const b = this.add.rectangle(bx + 60, by + 9, 120, 20, have ? 0x1d3a2a : 0x262a32).setStrokeStyle(1, have ? 0x2ecc71 : 0x3a3f4a);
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
    text(bx, 380, `REPUTATION  ${scaleLabel(rep)}`, 14, '#8b93a1');
    const g = this.add.graphics();
    g.fillStyle(0x3a1f1f, 1).fillRect(bx, 406, bw / 2, 10);
    g.fillStyle(0x1f2a3a, 1).fillRect(bx + bw / 2, 406, bw / 2, 10);
    g.fillStyle(0xffffff, 1).fillRect(bx + bw / 2 + (rep / 100) * (bw / 2) - 2, 401, 4, 20);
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
    text(360, 380, 'CLINIC', 14, '#8b93a1');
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
      const b = this.add.rectangle(560, y + 10, 92, 22, 0x262a32).setStrokeStyle(1, run.cash >= price ? 0x4fc3f7 : 0x3a3f4a);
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
    text(32, 380, 'RECENTLY', 14, '#8b93a1');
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
  private guardIntel(seed: SeedInfo): string[] {
    const b = buildingFor(seed);
    const kit = ENEMY_KITS[seed.difficulty];
    const guns = kit.weapons.map(([id]) => ENEMY_WEAPONS[id].weapon === 'rifle' ? 'rifles' : ENEMY_WEAPONS[id].parts.action ? 'SMGs' : 'pistols');
    const armor = kit.armor.length ? kit.armor.map((id) => `${ARMOR_BY_ID[id].zone} T${ARMOR_BY_ID[id].tier}`).join(', ') : 'no armor';
    const civs = b.data.civilians?.length ? `, ${b.data.civilians.length} civilians` : '';
    return [`${b.data.guards.length} guards${civs}`, [...new Set(guns)].join(', '), armor];
  }

  private select(i: number): void {
    this.selected = i;
    this.cards.forEach((c, j) => {
      const shark = this.run.board[j]?.shark;
      c.setStrokeStyle(2, j === i ? 0x4fc3f7 : shark ? 0xff6b6b : 0x3a3f4a).setFillStyle(j === i ? 0x2a2e37 : shark ? 0x2c1f22 : 0x22252c);
    });
  }

  private take(i: number): void {
    if (!this.run.board[i]) return;
    const c = acceptContract(this.run, i);
    saveRun(this.run); // saved with the contract active, so quitting mid-mission counts as walking away
    this.scene.start('Game', { seed: c.seed, mode: 'run', recon: this.run.recon[i] ?? [] });
  }
}
