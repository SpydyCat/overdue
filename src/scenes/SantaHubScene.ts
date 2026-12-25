import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { LOOK_ROW } from '../data/looks';
import { CRASH_LAYOUT, CRASH_STATIONS } from '../data/places';
import { SANTA_ACTS, SANTA_JOBS, SANTA_SPEAKERS, SANTA_VILLAGE, type SantaLine } from '../data/santaCampaign';
import { UI_FONT } from '../data/art';
import { supplyAmmo } from '../logic/kit';
import type { Station } from '../logic/place';
import type { RunState } from '../logic/run';
import type { Vec2 } from '../logic/movement';
import { applyGrade } from '../ui/look';
import { playMusic } from '../ui/music';
import { loadRun, saveRun, useSlot } from '../ui/runStore';
import { stopAllLoops } from '../ui/sfx';
import { uiBox } from '../ui/uiKit';
import { coverScene } from '../ui/resolution';
import { openWorkbench } from '../ui/workbench';
import { santaSeed } from './SantaScene';
import { WalkScene } from './WalkScene';

type Villager = keyof typeof SANTA_VILLAGE;

interface Page {
  title: string;
  sub?: string;
  lines: SantaLine[];
  /** What E does on the last page (else it closes). */
  go?: { label: string; act: () => void };
}

/** Kept while the game is open: where you stood, which briefings were heard, who has said what. */
let lastSpot: Vec2 | undefined;
const heard = new Set<string>();
const said: Partial<Record<Villager, number>> = {};

/** Between the missions of Santa Vs the IDF: the street the sleigh came down in. */
export class SantaHubScene extends WalkScene {
  private run!: RunState;
  private panel: Phaser.GameObjects.GameObject[] = [];
  private pages: Page[] = [];
  private bench = false;

  constructor() {
    super('SantaHub');
  }

  create(): void {
    useSlot('santa');
    const run = loadRun();
    if (!run?.santa) {
      this.scene.start('Menu');
      return;
    }
    if (run.santa.ending) {
      this.scene.start('SantaEnd', { ending: run.santa.ending });
      return;
    }
    this.run = run;
    this.panel = [];
    this.pages = [];
    this.bench = false;
    stopAllLoops();
    playMusic('santa-third-party');
    this.buildPlace(
      CRASH_LAYOUT,
      CRASH_STATIONS,
      {
        floor: ['tile', 'tile-b', 'tile-c'],
        ground: ['asphalt', 'asphalt-b', 'asphalt-c', 'asphalt-crack', 'asphalt-patch'],
        wall: [],
        furniture: ['counter', 'counter-b', 'shelf'],
        scenery: ['crate-b', 'barrel', 'pallet', 'crate'],
        fallbackFloor: CONFIG.colors.floor,
      },
      lastSpot,
    );
    applyGrade(this.cameras.main, CONFIG.look.homeGrade);
    const at = (id: string) => this.place.stations.find((s) => s.id === id)!.centre;
    const stand: [Villager, string, number, number][] = [
      ['yusuf', 'yusuf', -Math.PI / 2, 1],
      ['salma', 'salma', Math.PI / 2, 0.95],
      ['hana', 'hana', 0, 1],
      ['lina', 'lina', -Math.PI / 2, 0.72],
    ];
    for (const [id, look, facing, scale] of stand) this.addPerson(LOOK_ROW[look] ?? 1, at(id).x, at(id).y, facing, scale);
    this.header();
    this.refreshStations();
    const enter = this.input.keyboard!.addKey('ENTER');
    enter.on('down', () => (this.busy ? !this.bench && this.nextOnScreen() : this.near && this.use(this.near)));
    this.events.once('shutdown', () => (lastSpot = this.where()));
  }

  protected youLook(): number {
    return LOOK_ROW.santa;
  }

  private get job() {
    return SANTA_JOBS[Math.min(this.run.santa!.job, SANTA_JOBS.length - 1)];
  }

  protected note(s: Station): string {
    if (s.id === 'radio') return this.job.title;
    if (s.id === 'grave') return `${this.run.santa!.memories.length}/${SANTA_JOBS.length} remembered`;
    if (s.id === 'sleigh') return `${Math.round((this.run.santa!.job / (SANTA_JOBS.length - 1)) * 100)}% mended`;
    return '';
  }

  private top: Phaser.GameObjects.Text[] = [];
  private header(): void {
    this.top.forEach((t) => t.destroy());
    const { width: W } = CONFIG.view;
    const n = this.run.santa!.job + 1;
    const text = (x: number, y: number, s: string, size: number, color: string, font = 'monospace') => this.add.text(x, y, s, { fontFamily: font, fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: 3 }).setScrollFactor(0).setDepth(45);
    this.top = [
      text(18, 12, 'SANTA VS THE IDF', 18, '#e8ecf1', UI_FONT),
      text(18, 36, `Act ${this.job.act}: ${SANTA_ACTS[this.job.act]}  ·  job ${n} of ${SANTA_JOBS.length}: ${this.job.title}`, 13, '#ff8f85'),
      text(W - 18, 14, `${this.run.cash} Aid`, 16, '#8ee0a0').setOrigin(1, 0),
    ];
  }

  protected use(s: Station): void {
    const act = this.job.act;
    if (s.id === 'door') return this.leave();
    if (s.id === 'workbench') return this.workbench();
    if (s.id === 'radio') return this.radio();
    if (s.id === 'grave') return this.grave();
    if (s.id === 'sleigh') {
      const done = this.run.santa!.job;
      const state = done < 3 ? 'It is in four pieces, and Yusuf has labelled them.' : done < 7 ? 'It is one piece again, more or less. One runner is a bed frame.' : done < 10 ? 'It hums when you put a hand on it. The front lamp bracket is empty.' : 'It is ready. Somebody has tied a red bicycle lamp to the front.';
      return this.show([{ title: 'The sleigh', lines: [{ who: 'narration', text: state }] }]);
    }
    const who = s.id as Villager;
    const lines = SANTA_VILLAGE[who][act];
    const i = (said[who] ?? 0) % lines.length;
    // An exchange (two speakers) is said together; the rest a line at a time.
    const pair = lines[i + 1] && lines[i + 1].who !== lines[i].who ? lines.slice(i, i + 3) : [lines[i]];
    said[who] = i + pair.length;
    this.show([{ title: s.label, lines: pair }]);
  }

  private radio(): void {
    const j = this.job;
    const card: Page = {
      title: j.title,
      sub: `Job ${this.run.santa!.job + 1} of ${SANTA_JOBS.length}`,
      lines: [{ who: 'narration', text: j.brief }, { who: 'narration', text: j.tip }],
      go: { label: 'E or Enter: go   ·   Esc: not yet', act: () => this.start() },
    };
    const talk: Page = { title: j.title, sub: `Act ${j.act}: ${SANTA_ACTS[j.act]}`, lines: j.talk };
    this.show(heard.has(j.id) ? [card] : [talk, card]);
    heard.add(j.id);
  }

  private start(): void {
    supplyAmmo(this.run.kit, CONFIG.santa.ammoBoxes);
    saveRun(this.run);
    this.scene.start('Santa', { seed: santaSeed(this.run.santa!.job) });
  }

  private grave(): void {
    const found = SANTA_JOBS.filter((j) => this.run.santa!.memories.includes(j.id));
    const left = SANTA_JOBS.length - found.length;
    this.show([
      { title: 'Rudolph', lines: [{ who: 'narration', text: found.length ? 'The lamp is still lit. You sit down for a while.' : 'Stones, his harness, and a small red light that Lina keeps on. There are things of his still out there, where he fell.' }] },
      ...found.map((j) => ({ title: j.memory.title, sub: 'Rudolph', lines: j.memory.lines })),
      ...(found.length && left ? [{ title: 'Rudolph', lines: [{ who: 'narration' as const, text: `${left} more of his things ${left === 1 ? 'is' : 'are'} still out there.` }] }] : []),
    ]);
  }

  private workbench(): void {
    const kb = this.input.keyboard!;
    kb.enabled = false;
    this.input.enabled = false;
    this.busy = this.bench = true;
    const uncover = coverScene(this);
    openWorkbench(
      { kit: this.run.kit, wallet: this.run, run: this.run },
      () => {
        supplyAmmo(this.run.kit, CONFIG.santa.ammoBoxes);
        saveRun(this.run);
      },
      () => {
        uncover();
        kb.enabled = true;
        kb.resetKeys();
        this.input.enabled = true;
        this.busy = this.bench = false;
        this.header();
      },
      'secondary',
    );
  }

  // ---------------------------------------------------------------- the talking panel

  private show(pages: Page[]): void {
    this.pages = pages;
    this.busy = true;
    this.drawPage();
  }

  private drawPage(): void {
    this.panel.forEach((o) => o.destroy());
    this.panel = [];
    const p = this.pages[0];
    if (!p) return;
    const { width: W, height: H } = CONFIG.view;
    const keep = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d: number): T => {
      o.setScrollFactor(0).setDepth(d);
      this.panel.push(o);
      return o;
    };
    const w = 720;
    const texts: Phaser.GameObjects.Text[] = [];
    const text = (s: string, size: number, color: string, font = 'monospace', italic = false) => {
      const t = keep(this.add.text(W / 2 - w / 2 + 26, 0, s, { fontFamily: font, fontSize: `${size}px`, color, wordWrap: { width: w - 52 }, lineSpacing: 3, fontStyle: italic ? 'italic' : 'normal' }), 62);
      texts.push(t);
      return t;
    };
    let y = 20;
    const place = (t: Phaser.GameObjects.Text, gap: number) => {
      t.y = y;
      y += t.height + gap;
    };
    if (p.sub) place(text(p.sub, 12, '#8b93a1'), 2);
    place(text(p.title.toUpperCase(), 20, '#ffffff', UI_FONT), 12);
    for (const l of p.lines) {
      const who = SANTA_SPEAKERS[l.who];
      if (who.name) place(text(who.name, 12, who.color), 0);
      place(text(l.text, 14, who.name ? '#f1f3f7' : '#c9ced8', 'monospace', !who.name), 10);
    }
    place(text(p.go?.label ?? 'E or Enter', 12, p.go ? '#ffd34d' : '#7c8491'), 16);
    const top = Math.round((H - y) / 2);
    texts.forEach((t) => (t.y += top));
    const veil = keep(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55), 60).setInteractive();
    // Not the click that opened it.
    this.time.delayedCall(250, () => veil.active && veil.on('pointerdown', () => this.nextOnScreen()));
    keep(uiBox(this, 'panel', W / 2, top + y / 2, w, y, CONFIG.look.ui.panel), 61);
  }

  protected nextOnScreen(): void {
    if (this.bench) return;
    const p = this.pages.shift();
    if (p?.go) return p.go.act();
    if (this.pages.length) this.drawPage();
    else this.closeScreen();
  }

  protected closeScreen(): void {
    if (this.bench) return;
    this.pages = [];
    this.panel.forEach((o) => o.destroy());
    this.panel = [];
    this.busy = false;
  }

  protected leave(): void {
    saveRun(this.run);
    this.scene.start('Menu');
  }
}
