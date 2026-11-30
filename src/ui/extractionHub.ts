// Redwell: the desert extraction hub as a set of menu screens (EXTRACTION.md, Day cycle and the
// hub). A DOM overlay, like the workbench, so lists and buttons are plain HTML. Every change goes
// through logic/extraction/run.ts and is saved straight away.
import { CONFIG } from '../config';
import { ARMOR_BY_ID } from '../data/armor';
import { UI_CURSOR, UI_FONT } from '../data/art';
import { LOOT_BY_ID } from '../data/extraction/loot';
import { POIS, RUMORS } from '../data/extraction/world';
import { PART } from '../data/weaponParts';
import { fenceBuys, insuranceAvailable, insurancePremium, nextUpgrade, rentFor, sellQuote, shopStock, type ShopEntry } from '../logic/extraction/economy';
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
  refillCanteens,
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

type Tab = 'apartment' | 'stash' | 'forecast' | 'trader' | 'fence' | 'gunsmith' | 'clinic';
const TABS: [Tab, string][] = [
  ['apartment', 'Apartment'],
  ['stash', 'Stash & kit'],
  ['forecast', 'Forecast'],
  ['trader', 'Trader'],
  ['fence', 'Fence'],
  ['gunsmith', 'Gunsmith'],
  ['clinic', 'Clinic'],
];

export interface HubActions {
  raid(): void;
  menu(): void;
  newRun(): void;
}

let styled = false;
function addStyle(): void {
  if (styled) return;
  styled = true;
  const css = document.createElement('style');
  css.textContent = `
  .xh { position: fixed; inset: 0; z-index: 20; background: #15120ef2; color: #e2d9c8; font: 13px monospace; display: flex; flex-direction: column; cursor: ${UI_CURSOR}; }
  .xh header { display: flex; align-items: center; gap: 16px; padding: 10px 16px; border-bottom: 1px solid #3a3226; flex-wrap: wrap; }
  .xh header h1 { font: 17px ${UI_FONT}; margin: 0; color: #fff; letter-spacing: 1px; }
  .xh .cash { color: #8fe388; font-size: 15px; } .xh .debt { color: #ff6b6b; } .xh .rent { color: #ffd34d; }
  .xh .tabs { display: flex; gap: 6px; padding: 8px 16px; border-bottom: 1px solid #3a3226; flex-wrap: wrap; }
  .xh button { font: inherit; color: #e2d9c8; background: #2b241b; border: 1px solid #5a4b37; padding: 4px 10px; cursor: pointer; }
  .xh button:hover:not(:disabled) { background: #3a3024; }
  .xh button:disabled { opacity: 0.4; cursor: default; }
  .xh button.on { background: #5a4b37; color: #fff; }
  .xh button.go { background: #2f5a34; border-color: #6fdc6f; color: #fff; }
  .xh .body { flex: 1; overflow: auto; padding: 12px 16px; display: flex; gap: 24px; }
  .xh .col { flex: 1; min-width: 280px; }
  .xh h2 { font-size: 14px; color: #fff; margin: 12px 0 6px; }
  .xh table { border-collapse: collapse; width: 100%; }
  .xh td, .xh th { padding: 3px 6px; text-align: left; border-bottom: 1px solid #2c261d; vertical-align: middle; }
  .xh th { color: #a39680; font-weight: normal; }
  .xh .muted { color: #8a806e; } .xh .warn { color: #ffa23d; } .xh .good { color: #8fe388; } .xh .bad { color: #ff6b6b; }
  .xh footer { display: flex; gap: 10px; align-items: center; padding: 10px 16px; border-top: 1px solid #3a3226; }
  .xh .msg { color: #ffd34d; flex: 1; }
  .xh .modal { position: fixed; inset: 0; background: #000b; display: flex; align-items: center; justify-content: center; z-index: 30; }
  .xh .card { background: #1d1812; border: 1px solid #5a4b37; padding: 18px 22px; max-width: 560px; max-height: 80vh; overflow: auto; }
  .xh .card h3 { font: 16px ${UI_FONT}; color: #fff; margin: 0 0 10px; }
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

/** Open the hub. Returns a function that removes it. */
export function openExtractionHub(run: XRun, act: HubActions): () => void {
  addStyle();
  const root = el('div', '', 'xh');
  document.body.append(root);
  let tab: Tab = 'apartment';
  let msg = '';
  let insure: string[] = [];
  let gunsmithWeapon: string | null = null;
  const seen = { report: -1, bill: -1, raid: -1 };
  const stop = (e: KeyboardEvent) => e.stopPropagation();
  root.addEventListener('keydown', stop);
  root.addEventListener('keyup', stop);

  const save = () => saveXRun(run);
  const doIt = (r: { ok: true; amount?: number } | { ok: false; reason: string }, okMsg: string) => {
    if (r.ok) {
      msg = okMsg;
      save();
      sfx.cash();
    } else msg = r.reason;
    render();
  };

  function header(): HTMLElement {
    const h = el('header');
    const level = traderLevelOf(run);
    const next = CONFIG.extraction.traderLevels[level];
    const rent = rentFor(run.rentCycle, CONFIG.extraction);
    h.append(
      el('h1', 'REDWELL'),
      el('span', `Day ${run.day}${isEvening(run) ? ' (evening)' : ''}`),
      el('span', $(run.cash), 'cash'),
      ...(run.debt > 0 ? [el('span', `debt ${$(run.debt)}`, 'debt')] : []),
      el('span', `rent ${$(rent)} due day ${run.rentDay} (${run.rentDay - run.day === 0 ? 'tonight' : `in ${run.rentDay - run.day} days`})`, 'rent'),
      el('span', `trader L${level}${next !== undefined ? ` (${$(run.soldTotal)}/${$(next)})` : ''}`, 'muted'),
      el('span', scaleLabel(run.morality), 'muted'),
    );
    return h;
  }

  function tabs(): HTMLElement {
    const t = el('div', '', 'tabs');
    for (const [id, name] of TABS) {
      const label = id === 'fence' && fenceOpen(run.runSeed, run.day) ? 'Fence (in town)' : name;
      t.append(btn(label, () => ((tab = id), (msg = ''), render()), false, tab === id ? 'on' : ''));
    }
    return t;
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
    c1.append(el('h2', 'Rent calendar'));
    const t = el('table');
    t.append(el('tr', '<th>Payment</th><th>Day</th><th>Rent</th>'));
    for (let i = 0; i < 6; i++) {
      const cycle = run.rentCycle + i;
      t.append(el('tr', `<td>${cycle + 1}</td><td>${run.rentDay + i * X.rentCycleDays}</td><td>${$(rentFor(cycle, X))}${rentFor(cycle, X) >= X.rentCap ? ' (ceiling)' : ''}</td>`));
    }
    c1.append(t);
    if (run.ceilingDay) c1.append(el('p', `Rent reached the ${$(X.rentCap)} ceiling on day ${run.ceilingDay}.`, 'muted'));
    c1.append(el('h2', 'Debt'));
    if (run.debt > 0) {
      c1.append(el('p', `You owe the clinic ${$(run.debt)}. It grows ${Math.round(X.debtInterestPerCycle * 100)}% each rent cycle, and the trader pays 10% less until it is cleared.`, 'warn'));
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
    c2.append(btn('Refill canteens at the town pump (free)', () => (refillCanteens(run), save(), (msg = 'Canteens filled'), render())));
    const s = xRunSummary(run);
    c2.append(el('h2', 'This run'), el('p', `Deaths ${s.deaths} · sold ${$(s.soldTotal)} · richest raid ${$(s.richestRaid)}`, 'muted'));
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
    // Insurance.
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
    c2.append(el('h2', `Sell (${Math.round((ctx.inDebt ? 0.9 : 1) * (CONFIG.extraction.traderBuyRate + CONFIG.extraction.traderBuyPerLevel * (level - 1)) * 100)}% of value${ctx.inDebt ? ', 10% less while in debt' : ''})`));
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
    const m = el('div', '', 'modal');
    const card = el('div', '', 'card');
    card.append(el('h3', title), content);
    card.append(btn(close, () => (m.remove(), then?.(), render())));
    m.append(card);
    root.append(m);
  }

  function showModals(): void {
    if (run.over) {
      const s = xRunSummary(run);
      const d = el('div');
      d.append(
        el('p', run.over.cause, 'bad'),
        el('p', `Days survived: <b>${s.days}</b>  ·  deaths: ${s.deaths}`),
        el('p', `Sold ${$(s.soldTotal)} · richest raid ${$(s.richestRaid)}${s.ceilingDay ? ` · rent ceiling reached on day ${s.ceilingDay}` : ''}`, 'muted'),
      );
      const m = el('div', '', 'modal');
      const card = el('div', '', 'card');
      card.append(el('h3', 'EVICTED'), d, btn('New run', act.newRun, false, 'go'), document.createTextNode(' '), btn('Menu', act.menu));
      m.append(card);
      root.append(m);
      return;
    }
    const b = run.lastBill;
    if (b && b.day === run.day - 1 && seen.bill !== b.day && !isEvening(run)) {
      seen.bill = b.day;
      sfx.event('clinic');
      modal('YOU WAKE UP AT THE CLINIC', billCard(b), 'Get up', showModals);
      return;
    }
    const r = run.lastRaid;
    if (r && r.extracted && r.day === run.day && isEvening(run) && seen.raid !== r.day) {
      seen.raid = r.day;
      const d = el('div');
      d.append(
        el('p', `Loot brought home: <b>${$(r.lootValue)}</b> (now in your stash)`),
        el('p', `POIs cleared ${r.poisCleared} · kills ${r.kills} · ${scaleLabel(r.morality)} · ${Math.floor(r.seconds / 60)} min`, 'muted'),
        ...(r.banked ? [el('p', `Banked at the smugglers' stall: ${$(r.banked)}`, 'good')] : []),
        el('p', 'Sell, repair, treat wounds and restock, then sleep. Rent is taken when you sleep on a due day.', 'muted'),
      );
      modal('BACK IN REDWELL', d);
      return;
    }
    if (!isEvening(run) && seen.report !== run.day) {
      seen.report = run.day;
      const rep = morningReport(run);
      const d = el('div');
      d.append(
        el('p', `Rent ${$(rep.rent)} is due ${rep.rentDueIn === 0 ? 'tonight' : `in ${rep.rentDueIn} day${rep.rentDueIn > 1 ? 's' : ''}`} (day ${run.rentDay}).`),
        ...(rep.covered ? [] : [el('p', `Your cash (${$(run.cash)}) will not cover it.`, 'bad')]),
        ...(rep.debt ? [el('p', `Debt: ${$(rep.debt)}`, 'warn')] : []),
        el('p', `Forecast: ${rep.forecast.weather.name}, ${rep.forecast.time}, storm risk ${Math.round(rep.forecast.stormRisk * 100)}%.`),
        el('p', rep.fence ? 'The fence is in town today.' : 'The fence is not in town.', 'muted'),
      );
      modal(`DAY ${run.day}`, d);
    }
  }

  // ---------------------------------------------------------------- frame

  function render(): void {
    const keepScroll = root.querySelector('.body')?.scrollTop ?? 0;
    root.replaceChildren();
    root.append(header(), tabs());
    const body = el('div', '', 'body');
    ({ apartment, stash, forecast, trader, fence, gunsmith, clinic })[tab](body);
    root.append(body);
    body.scrollTop = keepScroll;
    const foot = el('footer');
    foot.append(el('span', msg, 'msg'));
    const can = canRaid(run);
    if (isEvening(run)) {
      const rentTonight = run.rentDay === run.day ? ` (rent ${$(rentFor(run.rentCycle, CONFIG.extraction))} tonight)` : '';
      foot.append(btn(`Sleep${rentTonight}`, () => (sleep(run), save(), (msg = ''), render(), showModals()), false, 'go'));
    } else {
      foot.append(
        btn('Rest today (no raid)', () => (restDay(run), save(), render(), showModals())),
        btn(can.ok ? 'Head out' : `Head out (${can.reason})`, () => {
          const r = beginRaid(run, insure);
          if (!r.ok) {
            msg = r.reason;
            render();
            return;
          }
          insure = [];
          save();
          act.raid();
        }, !can.ok || !!run.over, 'go'),
      );
    }
    foot.append(btn('Menu', act.menu));
    root.append(foot);
  }

  render();
  showModals();
  return () => root.remove();
}
