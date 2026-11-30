// Redwell's buildings: the window that opens when you walk up to one in the town
// (scenes/ExtractionHubScene.ts) and press E. One building per window: home, stash, notice board,
// trader, fence, gunsmith, clinic and the town gate. A DOM overlay, like the workbench, so lists and
// buttons are plain HTML. Every change goes through logic/extraction/run.ts and is saved straight away.
import { CONFIG } from '../config';
import { ARMOR_BY_ID } from '../data/armor';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { LOOT_BY_ID } from '../data/extraction/loot';
import { POIS, RUMORS } from '../data/extraction/world';
import { PART } from '../data/weaponParts';
import { fenceBuys, insuranceAvailable, insurancePremium, nextUpgrade, sellQuote, shopStock, type ShopEntry } from '../logic/extraction/economy';
import { itemName, itemSlots, itemValue, slotsUsed, type Item } from '../logic/extraction/items';
import {
  backpackCapacity,
  beginRaid,
  buy,
  buyRumor,
  buyUpgrade,
  buyWeapon,
  canRaid,
  canteenCapacity,
  discard,
  equip,
  fenceOpen,
  fitPart,
  isEvening,
  loadoutItems,
  morningReport,
  payDebt,
  restDay,
  roundsInKit,
  sell,
  sleep,
  stashCapacity,
  stashUsed,
  tradeContext,
  traderLevelOf,
  treat,
  unequip,
  unlockedPois,
  xRunSummary,
  type XRun,
} from '../logic/extraction/run';
import { scaleLabel } from '../logic/morale';
import { computeStats } from '../logic/weapons';
import { saveXRun } from './extractionStore';
import { sfx } from './sfx';

export type TownScreen = 'apartment' | 'stash' | 'forecast' | 'trader' | 'fence' | 'gunsmith' | 'clinic' | 'gate';
const TITLES: Record<TownScreen, string> = {
  apartment: 'Home',
  stash: 'Stash & kit',
  forecast: 'Notice board',
  trader: 'Trader',
  fence: 'The fence',
  gunsmith: 'Gunsmith',
  clinic: 'Clinic',
  gate: 'Town gate',
};

export interface TownActions {
  /** Head out: the raid has begun and been saved. */
  raid(): void;
  /** The window was closed (back to walking around). */
  closed(): void;
  /** Cash, the day or the kit changed: the town redraws its labels. */
  changed(): void;
}

export interface TownUi {
  open(screen: TownScreen): void;
  /** The morning report, the clinic bill or the evening summary, if one is due. True if shown. */
  greet(): boolean;
  close(): void;
  isOpen(): boolean;
}

let styled = false;
function addStyle(): void {
  if (styled) return;
  styled = true;
  const css = document.createElement('style');
  css.textContent = `
  .xh { position: fixed; inset: 0; z-index: 20; background: #0b0906b0; color: #e6dcc8; font: 13px monospace; display: flex; align-items: center; justify-content: center; cursor: ${UI_CURSOR}; outline: none; }
  /* The window: the UI pack's panel (public/ui/panel.png), darkened and warmed to the desert. */
  .xh .win { position: relative; isolation: isolate; width: min(920px, 94vw); max-height: 88vh; display: flex; flex-direction: column; padding: 6px; }
  .xh .win::before, .xh .card::before { content: ''; position: absolute; inset: 0; z-index: -1; border: 14px solid transparent; border-image: url(ui/panel.png) 14 fill stretch; filter: brightness(0.3) sepia(0.7) saturate(1.3); }
  .xh header { display: flex; align-items: baseline; gap: 14px; padding: 10px 14px 8px; border-bottom: 1px solid #4a3d2b; flex-wrap: wrap; }
  .xh header h1 { font: 18px ${UI_FONT}; margin: 0; color: #ffe2a8; letter-spacing: 1px; }
  .xh header .stat { color: #b9ab90; }
  .xh header .close { margin-left: auto; }
  .xh header .cash { color: #8fe388; font-size: 15px; } .xh header .debt { color: #ff6b6b; }
  /* Buttons: the bevelled chip (public/ui/chip.png), darkened; warm on hover. */
  .xh button { font: inherit; color: #e6dcc8; background: none; border: 0; padding: 4px 10px; margin: 1px 2px; cursor: pointer; position: relative; isolation: isolate; }
  .xh button::before { content: ''; position: absolute; inset: 0; z-index: -1; border: 6px solid transparent; border-image: url(ui/chip.png) 6 fill stretch; filter: brightness(0.34) sepia(0.5); }
  .xh button:hover:not(:disabled)::before { filter: brightness(0.5) sepia(0.9) saturate(1.6); }
  .xh button:disabled { opacity: 0.4; cursor: default; }
  .xh button.on { color: #fff; }
  .xh button.on::before { filter: brightness(0.55) sepia(0.9) saturate(1.8); }
  .xh button.go { color: #fff; }
  .xh button.go::before { filter: brightness(0.45) sepia(0.6) hue-rotate(60deg) saturate(2); }
  .xh button.go:hover:not(:disabled)::before { filter: brightness(0.6) sepia(0.6) hue-rotate(60deg) saturate(2); }
  .xh .body { flex: 1; overflow: auto; padding: 8px 14px 12px; display: flex; gap: 24px; min-height: 120px; }
  .xh .col { flex: 1; min-width: 260px; }
  .xh h2 { font: 12px ${UI_FONT}; color: #ffe2a8; margin: 12px 0 6px; letter-spacing: 1px; }
  .xh p { margin: 6px 0; line-height: 1.45; }
  .xh table { border-collapse: collapse; width: 100%; }
  .xh td, .xh th { padding: 3px 6px; text-align: left; border-bottom: 1px solid #3a2f22; vertical-align: middle; }
  .xh tr:hover td { background: #ffffff08; }
  .xh th { color: #a39680; font-weight: normal; }
  .xh .muted { color: #9a8f7c; } .xh .warn { color: #ffa23d; } .xh .good { color: #8fe388; } .xh .bad { color: #ff6b6b; }
  .xh footer { display: flex; gap: 8px; align-items: center; padding: 8px 14px 10px; border-top: 1px solid #4a3d2b; }
  .xh .msg { color: #ffd34d; flex: 1; }
  .xh .hint { color: #7d7262; font-size: 11px; }
  .xh .modal { position: fixed; inset: 0; background: #000b; display: flex; align-items: center; justify-content: center; z-index: 30; }
  .xh .card { position: relative; isolation: isolate; padding: 22px 26px; max-width: 560px; max-height: 80vh; overflow: auto; }
  .xh .card h3 { font: 16px ${UI_FONT}; color: #ffe2a8; margin: 0 0 10px; }
  `;
  document.head.append(css);
}

const $ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, html = '', cls = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (html) e.innerHTML = html;
  if (cls) e.className = cls;
  return e;
}

function btn(label: string, on: () => void, disabled = false, cls = ''): HTMLButtonElement {
  const b = el('button', label, cls);
  b.disabled = disabled;
  b.addEventListener('click', on);
  return b;
}

/** The town's windows. Insurance picked at the gate is kept while you walk around. */
export function createTownUi(run: XRun, act: TownActions): TownUi {
  addStyle();
  let root: HTMLDivElement | null = null;
  let screen: TownScreen = 'apartment';
  let msg = '';
  let insure: string[] = [];
  let gunsmithWeapon: string | null = null;
  const seen = { report: -1, bill: -1, raid: -1 };
  const keys = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.type !== 'keydown' || e.repeat || e.target instanceof HTMLInputElement) return;
    if (e.key === 'Escape' || e.key.toLowerCase() === 'e') {
      // The top note first, then the window.
      const m = root?.querySelector('.modal');
      if (m) (m.querySelector('button') as HTMLButtonElement | null)?.click();
      else close();
    }
  };

  const save = () => (saveXRun(run), act.changed());
  const doIt = (r: { ok: true; amount?: number } | { ok: false; reason: string }, okMsg: string) => {
    if (r.ok) {
      msg = okMsg;
      save();
      sfx.cash();
    } else msg = r.reason;
    render();
  };

  function mount(): HTMLDivElement {
    if (root) return root;
    const r = el('div', '', 'xh');
    r.tabIndex = -1;
    r.addEventListener('keydown', keys);
    r.addEventListener('keyup', keys);
    // A click on the dark backdrop (outside the window) closes it.
    r.addEventListener('mousedown', (e) => e.target === r && !r.querySelector('.modal') && close());
    document.body.append(r);
    root = r;
    return r;
  }

  function close(): void {
    if (!root) return;
    root.remove();
    root = null;
    msg = '';
    act.closed();
  }

  function header(): HTMLElement {
    const h = el('header');
    const level = traderLevelOf(run);
    const next = CONFIG.extraction.traderLevels[level];
    h.append(
      el('h1', TITLES[screen].toUpperCase()),
      el('span', `Day ${run.day}${isEvening(run) ? ' · evening' : ''}`, 'stat'),
      el('span', $(run.cash), 'stat cash'),
      ...(run.debt > 0 ? [el('span', `debt ${$(run.debt)}`, 'stat debt')] : []),
      el('span', `trader L${level}${next !== undefined ? ` (${$(run.soldTotal)}/${$(next)})` : ''}`, 'stat'),
      btn('Close', close, false, 'close'),
    );
    return h;
  }

  function itemRow(it: Item, buttons: HTMLButtonElement[], extra = ''): HTMLTableRowElement {
    const tr = el('tr');
    tr.append(el('td', `${itemName(it)}${it.loaner ? ' <span class="muted">(loaner)</span>' : ''}`), el('td', `${itemSlots(it)}s`, 'muted'), el('td', $(itemValue(it)), 'muted'), el('td', extra, 'muted'));
    const td = el('td');
    td.append(...buttons);
    tr.append(td);
    return tr;
  }

  // ---------------------------------------------------------------- screens

  function apartment(body: HTMLElement): void {
    const c1 = el('div', '', 'col');
    const X = CONFIG.extraction;
    c1.append(
      el('h2', 'Your place in Redwell'),
      el('p', 'No landlord out here. Raid, sell, gear up. Dying costs the kit you took in and a clinic bill, never the run.', 'muted'),
    );
    c1.append(el('h2', 'Bed'));
    if (isEvening(run)) {
      c1.append(el('p', 'You have been out today. Sell, treat and restock, then sleep to start a new day.', 'muted'));
      c1.append(btn('Sleep', () => (sleep(run), save(), close(), greet()), false, 'go'));
    } else {
      c1.append(el('p', 'Not going out today? Resting skips the raid and moves on to tomorrow.', 'muted'));
      c1.append(btn('Rest today (no raid)', () => (restDay(run), save(), close(), greet())));
    }
    c1.append(el('h2', 'Debt'));
    if (run.debt > 0) {
      c1.append(el('p', `You owe the clinic ${$(run.debt)}. ${Math.round(X.debtGarnish * 100)}% of everything you sell goes to it until it is paid. It does not grow.`, 'warn'));
      c1.append(btn('Pay what I can', () => doIt(payDebt(run, run.cash), 'Paid toward the debt')));
    } else c1.append(el('p', 'No debt.', 'muted'));
    const c2 = el('div', '', 'col');
    c2.append(el('h2', 'Upgrades'));
    const up = (which: 'stash' | 'backpack' | 'canteen', name: string, now: number) => {
      const steps = which === 'stash' ? X.stashUpgrades : which === 'backpack' ? X.backpackUpgrades : X.canteenUpgrades;
      const n = nextUpgrade(steps, run.upgrades[which]);
      const row = el('p', `${name}: ${now} `);
      row.append(n ? btn(`+${n.add} for ${$(n.price)}`, () => doIt(buyUpgrade(run, which), `${name} upgraded`), run.cash < n.price) : el('span', '(maxed)', 'muted'));
      c2.append(row);
    };
    up('stash', 'Stash slots', stashCapacity(run));
    up('backpack', 'Backpack slots', backpackCapacity(run));
    up('canteen', 'Canteen sips', canteenCapacity(run));
    const s = xRunSummary(run);
    c2.append(el('h2', 'This run'), el('p', `Day ${run.day} · deaths ${s.deaths} · sold ${$(s.soldTotal)} · richest raid ${$(s.richestRaid)}`, 'muted'));
    c2.append(el('h2', 'Recent'), el('p', run.log.slice(-8).join('<br>'), 'muted'));
    body.append(c1, c2);
  }

  function stash(body: HTMLElement): void {
    const c1 = el('div', '', 'col');
    c1.append(el('h2', `Stash ${stashUsed(run)}/${stashCapacity(run)}`));
    if (stashUsed(run) > stashCapacity(run)) c1.append(el('p', 'Over capacity: sell or throw something away before the next raid.', 'bad'));
    const t = el('table');
    const ctx = tradeContext(run);
    for (const it of run.stash) {
      const q = sellQuote(it, 'trader', ctx, CONFIG.extraction);
      t.append(
        itemRow(it, [
          btn(it.kind === 'weapon' || it.kind === 'armor' ? 'Equip' : 'Pack', () => doIt(equip(run, it.uid), 'Moved to your kit')),
          btn(`Sell ${$(q)}`, () => doIt(sell(run, it.uid, 'trader'), `Sold for ${$(q)}`), q <= 0),
          btn('Drop', () => doIt(discard(run, it.uid), 'Thrown away')),
        ]),
      );
    }
    if (!run.stash.length) c1.append(el('p', 'Empty.', 'muted'));
    c1.append(t);

    const c2 = el('div', '', 'col');
    const l = run.loadout;
    c2.append(el('h2', 'Your kit (everything here is at risk on a raid)'));
    const kit = el('table');
    for (const slot of ['rifle', 'pistol'] as const) {
      const w = l[slot];
      if (w) kit.append(itemRow(w, [btn('To stash', () => doIt(unequip(run, w.uid), 'Back in the stash'))], `${roundsInKit(l, w)} rds`));
      else kit.append(el('tr', `<td class="muted">${slot}: none</td>`));
    }
    for (const z of ['head', 'chest', 'arm', 'leg'] as const) {
      const a = l.armor[z];
      if (a) kit.append(itemRow(a, [btn('To stash', () => doIt(unequip(run, a.uid), 'Back in the stash'))], `T${ARMOR_BY_ID[a.id].tier}`));
    }
    c2.append(kit);
    if (!l.rifle && !l.pistol) c2.append(el('p', 'No gun: the clinic will lend you its 9mm and two magazines.', 'warn'));
    c2.append(el('h2', `Backpack ${slotsUsed(l.pack)}/${backpackCapacity(run)} (slower past ${CONFIG.extraction.freeSlots})`));
    const pack = el('table');
    for (const it of l.pack) pack.append(itemRow(it, [btn('To stash', () => doIt(unequip(run, it.uid), 'Back in the stash'))]));
    c2.append(pack);
    if (!l.pack.some((it) => it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen')) c2.append(el('p', 'No canteen: heat will build with nothing to drink.', 'muted'));
    c2.append(el('p', 'Insure what you take at the town gate, on your way out.', 'muted'));
    body.append(c1, c2);
  }

  function forecast(body: HTMLElement): void {
    const r = morningReport(run);
    const f = r.forecast;
    const c1 = el('div', '', 'col');
    c1.append(
      el('h2', "Today's raid"),
      el('p', `Weather: <b>${f.weather.name}</b> (heat x${f.weather.heat}${f.weather.scorching ? ', scorching at midday' : ''})`),
      el('p', `Time: <b>${f.time}</b> (heat x${CONFIG.extraction.time[f.time].heat}${f.time === 'night' ? ', dark: flashlights matter' : ''})`),
      el('p', `Storm risk: <b>${Math.round(f.stormRisk * 100)}%</b>`),
    );
    if (run.rumors.includes('storm')) c1.append(el('p', f.stormAt !== null ? `Storm warning: it hits around minute ${Math.round(f.stormAt / 60)} (give or take 2).` : 'Storm warning: no storm today.', 'warn'));
    c1.append(el('p', `The map is a surprise. Its POIs come from those you have unlocked: ${unlockedPois(traderLevelOf(run)).map((id) => POIS.find((p) => p.id === id)!.name).join(', ')}.`, 'muted'));
    if (run.raids < CONFIG.extraction.raid.smallRaids) c1.append(el('p', 'Your first raids are on a smaller map with only tier 1 POIs.', 'muted'));
    const c2 = el('div', '', 'col');
    c2.append(el('h2', 'Rumors (for today)'));
    for (const rm of RUMORS) {
      const price = CONFIG.extraction.rumors[rm.id];
      const have = run.rumors.includes(rm.id);
      const p = el('p', `<b>${rm.name}</b>: ${rm.reveals}. `);
      p.append(have ? el('span', 'bought', 'good') : btn(`Buy ${$(price)}`, () => doIt(buyRumor(run, rm.id), `${rm.name} bought`), run.cash < price || isEvening(run)));
      c2.append(p);
    }
    body.append(c1, c2);
  }

  function trader(body: HTMLElement): void {
    const level = traderLevelOf(run);
    const stock = shopStock(level, CONFIG.extraction);
    const c1 = el('div', '', 'col');
    c1.append(el('h2', `Buy (trader level ${level})`));
    const group = (title: string, entries: ShopEntry[]) => {
      if (!entries.length) return;
      c1.append(el('h2', title));
      const t = el('table');
      for (const e of entries) {
        const name =
          e.kind === 'part' ? `${PART[e.id].name} <span class="muted">(${PART[e.id].weapon} ${PART[e.id].slot})</span>` : e.kind === 'armor' ? ARMOR_BY_ID[e.id].name + ` (T${ARMOR_BY_ID[e.id].tier})` : e.kind === 'ammo' ? `${e.rounds} rds ${e.key}` : LOOT_BY_ID[e.id].name;
        const tr = el('tr', `<td>${name}</td><td>${$(e.price)}</td>`);
        const td = el('td');
        td.append(btn('Buy', () => doIt(buy(run, e), 'Bought'), run.cash < e.price));
        tr.append(td);
        t.append(tr);
      }
      c1.append(t);
    };
    const recv = el('p', 'Receivers: ');
    recv.append(
      btn(`Rifle ${$(300 * CONFIG.extraction.traderSellMarkup)}`, () => doIt(buyWeapon(run, 'rifle'), 'Rifle bought')),
      btn(`Pistol ${$(150 * CONFIG.extraction.traderSellMarkup)}`, () => doIt(buyWeapon(run, 'pistol'), 'Pistol bought')),
    );
    c1.append(recv);
    group('Supplies', stock.filter((e) => e.kind === 'loot'));
    group('Armor', stock.filter((e) => e.kind === 'armor'));
    group('Ammo', stock.filter((e) => e.kind === 'ammo'));
    group('Parts', stock.filter((e) => e.kind === 'part'));
    const c2 = el('div', '', 'col');
    const ctx = tradeContext(run);
    c2.append(el('h2', `Sell (${Math.round((CONFIG.extraction.traderBuyRate + CONFIG.extraction.traderBuyPerLevel * (level - 1)) * 100)}% of value${run.debt > 0 ? `, ${Math.round(CONFIG.extraction.debtGarnish * 100)}% of it to the clinic debt` : ''})`));
    const t = el('table');
    for (const it of run.stash) {
      const q = sellQuote(it, 'trader', ctx, CONFIG.extraction);
      t.append(itemRow(it, [btn(`Sell ${$(q)}`, () => doIt(sell(run, it.uid, 'trader'), `Sold for ${$(q)}`), q <= 0)], fenceBuys(it) ? 'fence pays more' : ''));
    }
    c2.append(t);
    if (!run.stash.length) c2.append(el('p', 'Your stash is empty. Loot from a raid lands here.', 'muted'));
    body.append(c1, c2);
  }

  function fence(body: HTMLElement): void {
    const c = el('div', '', 'col');
    if (!fenceOpen(run.runSeed, run.day)) {
      let d = run.day + 1;
      while (!fenceOpen(run.runSeed, d) && d < run.day + 6) d++;
      c.append(el('h2', 'The fence is not in town'), el('p', `He comes every second or third day. Next: day ${d}.`, 'muted'));
    } else {
      const ctx = tradeContext(run);
      c.append(el('h2', 'The fence (contraband at full price)'));
      const t = el('table');
      for (const it of run.stash.filter(fenceBuys)) {
        const q = sellQuote(it, 'fence', ctx, CONFIG.extraction);
        t.append(itemRow(it, [btn(`Sell ${$(q)}`, () => doIt(sell(run, it.uid, 'fence'), `The fence paid ${$(q)}`))]));
      }
      c.append(t);
      if (!run.stash.some(fenceBuys)) c.append(el('p', 'He only wants contraband crates.', 'muted'));
    }
    body.append(c);
  }

  function gunsmith(body: HTMLElement): void {
    const weapons = [run.loadout.rifle, run.loadout.pistol, ...run.stash.filter((it) => it.kind === 'weapon')].filter((x): x is Item => !!x && !x.loaner);
    const c1 = el('div', '', 'col');
    c1.append(el('h2', 'Weapons'));
    if (!weapons.length) c1.append(el('p', 'No weapons. Buy a receiver from the trader, or take one off a body.', 'muted'));
    for (const w of weapons) c1.append(btn(itemName(w), () => ((gunsmithWeapon = w.uid), render()), false, gunsmithWeapon === w.uid ? 'on' : ''), el('br'));
    const c2 = el('div', '', 'col');
    const w = weapons.find((x) => x.uid === gunsmithWeapon);
    if (w?.build) {
      const s = computeStats(w.build);
      c2.append(el('h2', itemName(w)));
      const t = el('table');
      for (const [slot, id] of Object.entries(w.build.parts)) t.append(el('tr', `<td class="muted">${slot}</td><td>${PART[id]?.name ?? id}</td>`));
      c2.append(t);
      c2.append(el('p', `${s.caliber.name} · ${s.mode} ${Math.round(s.rate)} RPM · spread ${s.spread.toFixed(1)}° · range ${Math.round(s.range)} · ${Math.round(s.velocity)} m/s`, 'muted'));
      c2.append(el('h2', 'Fit a part from the stash'));
      const parts = run.stash.filter((it) => it.kind === 'part' && PART[it.id]?.weapon === w.build!.weapon);
      if (!parts.length) c2.append(el('p', 'No parts for this weapon in the stash.', 'muted'));
      for (const p of parts) {
        const row = el('p', `${PART[p.id].name} <span class="muted">(${PART[p.id].slot}) ${PART[p.id].effect}</span> `);
        row.append(btn('Fit', () => doIt(fitPart(run, w.uid, p.uid), 'Fitted')));
        c2.append(row);
      }
    }
    body.append(c1, c2);
  }

  function gate(body: HTMLElement): void {
    const l = run.loadout;
    const c1 = el('div', '', 'col');
    const f = morningReport(run).forecast;
    c1.append(
      el('h2', 'Out there today'),
      el('p', `${f.weather.name}, ${f.time}, storm risk ${Math.round(f.stormRisk * 100)}%. The notice board has more.`),
    );
    c1.append(el('h2', 'What you take'));
    const guns = [l.rifle, l.pistol].filter((x): x is Item => !!x);
    c1.append(el('p', guns.length ? guns.map((g) => `${itemName(g)} (${roundsInKit(l, g)} rds)`).join('<br>') : 'No gun: the clinic will lend you its 9mm and two magazines.', guns.length ? '' : 'warn'));
    const armor = (['head', 'chest', 'arm', 'leg'] as const).map((z) => l.armor[z]).filter((x): x is Item => !!x);
    c1.append(el('p', armor.length ? armor.map((a) => `${itemName(a)} T${ARMOR_BY_ID[a.id].tier}`).join(', ') : 'No armor.', 'muted'));
    c1.append(el('p', `Backpack ${slotsUsed(l.pack)}/${backpackCapacity(run)}`, 'muted'));
    if (!l.pack.some((it) => it.kind === 'loot' && LOOT_BY_ID[it.id]?.use === 'canteen')) c1.append(el('p', 'No canteen: heat will build with nothing to drink. Fill one at the pump.', 'warn'));
    const c2 = el('div', '', 'col');
    const level = traderLevelOf(run);
    c2.append(el('h2', 'Insurance'));
    if (!insuranceAvailable(level, CONFIG.extraction)) c2.append(el('p', `Opens at trader level ${CONFIG.extraction.insurance.level}.`, 'muted'));
    else {
      const gear = loadoutItems(l).filter((it) => (it.kind === 'weapon' || it.kind === 'armor') && !it.loaner);
      insure = insure.filter((u) => gear.some((it) => it.uid === u));
      for (const it of gear) {
        const label = el('label');
        const cb = el('input') as HTMLInputElement;
        cb.type = 'checkbox';
        cb.checked = insure.includes(it.uid);
        cb.disabled = !cb.checked && insure.length >= CONFIG.extraction.insurance.maxItems;
        cb.addEventListener('change', () => {
          insure = cb.checked ? [...insure, it.uid] : insure.filter((u) => u !== it.uid);
          render();
        });
        label.append(cb, document.createTextNode(` ${itemName(it)} (${$(Math.round(itemValue(it) * CONFIG.extraction.insurance.premium))})`));
        c2.append(label, el('br'));
      }
      const chosen = gear.filter((it) => insure.includes(it.uid));
      c2.append(el('p', `Premium for this raid: ${$(insurancePremium(chosen, CONFIG.extraction))}, paid when you head out, not refunded.`, 'muted'));
    }
    const can = canRaid(run);
    c2.append(el('h2', 'Leave'));
    if (isEvening(run)) c2.append(el('p', 'You have already been out today. Go home and sleep.', 'muted'));
    else {
      c2.append(
        btn(can.ok ? 'Head out' : `Head out (${can.reason})`, () => {
          const r = beginRaid(run, insure);
          if (!r.ok) {
            msg = r.reason;
            render();
            return;
          }
          insure = [];
          saveXRun(run);
          root?.remove();
          root = null;
          act.raid();
        }, !can.ok, 'go'),
      );
    }
    body.append(c1, c2);
  }

  function clinic(body: HTMLElement): void {
    const c1 = el('div', '', 'col');
    c1.append(el('h2', 'Wounds'));
    const prices = CONFIG.extraction.woundPrices;
    let any = false;
    for (const z of ['arm', 'leg', 'torso', 'stomach'] as const) {
      const n = run.wounds[z];
      if (!n) continue;
      any = true;
      const lingering = run.lingering.find((l) => l.zone === z);
      const p = el('p', `${z}: ${n} point${n > 1 ? 's' : ''}${lingering ? ` (heals in ${lingering.days} days)` : ''} `);
      p.append(btn(`Treat ${$(n * prices[z])}`, () => doIt(treat(run, z), 'Treated'), run.cash < n * prices[z]));
      c1.append(p);
    }
    if (!any) c1.append(el('p', 'No wounds.', 'muted'));
    c1.append(el('p', 'Wounds you carry come with you on the next raid: arm wounds shake your aim, leg wounds slow you, a gut shot brings the end closer.', 'muted'));
    const c2 = el('div', '', 'col');
    const b = run.lastBill;
    c2.append(el('h2', 'Last bill'));
    if (b) c2.append(billCard(b));
    else c2.append(el('p', 'None yet.', 'muted'));
    body.append(c1, c2);
  }

  function billCard(b: NonNullable<XRun['lastBill']>): HTMLElement {
    const d = el('div');
    d.append(
      el('p', `Day ${b.day}: ${b.cause}`),
      el('p', `Wounded zones: ${b.woundedZones}`),
      el('p', `Lost: ${b.lost.length ? b.lost.map((l) => `${l.name} (${$(l.value)})`).join(', ') : 'nothing of value'} = ${$(b.lostValue)}`, 'muted'),
      el('p', b.charity ? 'The charity ward waived the bill. You will limp for a couple of days.' : `Bill ${$(b.bill)}: paid ${$(b.paid)}${b.toDebt ? `, ${$(b.toDebt)} to debt` : ''}. Cash now ${$(b.cashAfter)}.`, b.charity ? 'warn' : ''),
    );
    return d;
  }

  // ---------------------------------------------------------------- modals

  function modal(title: string, content: HTMLElement, close = 'OK', then?: () => void): void {
    const r = mount();
    const m = el('div', '', 'modal');
    const card = el('div', '', 'card');
    card.append(el('h3', title), content);
    card.append(btn(close, () => {
      m.remove();
      if (then) then();
      else if (!r.querySelector('.win')) finishGreeting();
    }));
    m.append(card);
    r.append(m);
    r.focus();
  }

  /** The last note of a greeting was dismissed and there is no window under it. */
  function finishGreeting(): void {
    if (root && !root.querySelector('.win') && !root.querySelector('.modal')) close();
  }

  function greet(): boolean {
    const b = run.lastBill;
    if (b && b.day === run.day - 1 && seen.bill !== b.day && !isEvening(run)) {
      seen.bill = b.day;
      sfx.event('clinic');
      modal('YOU WAKE UP AT THE CLINIC', billCard(b), 'Get up', () => (greet() || finishGreeting()));
      return true;
    }
    const r = run.lastRaid;
    if (r && r.extracted && r.day === run.day && isEvening(run) && seen.raid !== r.day) {
      seen.raid = r.day;
      const d = el('div');
      d.append(
        el('p', `Loot brought home: <b>${$(r.lootValue)}</b> (now in your stash)`),
        el('p', `POIs cleared ${r.poisCleared} · kills ${r.kills} · ${scaleLabel(r.morality)} · ${Math.floor(r.seconds / 60)} min`, 'muted'),
        ...(r.banked ? [el('p', `Banked at the smugglers' stall: ${$(r.banked)}`, 'good')] : []),
        el('p', 'Sell, repair, treat wounds and restock, then sleep at home.', 'muted'),
      );
      modal('BACK IN REDWELL', d);
      return true;
    }
    if (!isEvening(run) && seen.report !== run.day) {
      seen.report = run.day;
      const rep = morningReport(run);
      const d = el('div');
      d.append(
        ...(rep.debt ? [el('p', `Clinic debt: ${$(rep.debt)} (half of what you sell pays it off)`, 'warn')] : []),
        el('p', `Forecast: ${rep.forecast.weather.name}, ${rep.forecast.time}, storm risk ${Math.round(rep.forecast.stormRisk * 100)}%.`),
        el('p', rep.fence ? 'The fence is in town today.' : 'The fence is not in town.', 'muted'),
        el('p', 'Walk with WASD. Go up to a building and press E.', 'hint'),
      );
      modal(`DAY ${run.day}`, d);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- frame

  function render(): void {
    const r = mount();
    const keepScroll = r.querySelector('.body')?.scrollTop ?? 0;
    r.querySelector('.win')?.remove();
    const win = el('div', '', 'win');
    win.append(header());
    const body = el('div', '', 'body');
    ({ apartment, stash, forecast, trader, fence, gunsmith, clinic, gate })[screen](body);
    win.append(body);
    body.scrollTop = keepScroll;
    const foot = el('footer');
    foot.append(el('span', msg, 'msg'), el('span', 'E / Esc to step away', 'hint'));
    win.append(foot);
    r.prepend(win);
    r.focus();
  }

  return {
    open(s: TownScreen) {
      screen = s;
      msg = '';
      render();
    },
    greet,
    close,
    isOpen: () => root !== null,
  };
}
