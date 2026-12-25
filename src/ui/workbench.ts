// The workbench (weapon maker) in the hub: build your two guns from one set of parts, choose and buy
// ammo, buy and look after armor, and pick cosmetics. An HTML overlay, so tables, sliders and
// text inputs behave like a normal page. All rules live in logic/kit.ts and logic/weapons.ts. The gun
// itself is in 3D (gunView.ts): picking a part takes it apart, fitting one puts it back together.
import { CONFIG, type ZoneKind } from '../config';
import { ARMOR, ARMOR_RULES, ARMOR_SLOWS, ARMOR_ZONES, ZONE_NAMES } from '../data/armor';
import { AMMO_AVAILABLE, AMMO_VARIANTS, BOX_SIZE, CALIBERS, ammoKey, boxSize, pricePerRound } from '../data/calibers';
import { BARREL, COSMETICS, COSMETIC_SLOTS, GUN_LENGTH, PART, PARTS, RIFLE_LAYOUTS, SLOTS, SLOT_NAMES, type RifleLayout, type Slot } from '../data/weaponParts';
import { armorPenalties } from '../logic/armor';
import {
  ammoBoxPrice,
  buyAmmo,
  buyArmor,
  buyCosmetic,
  buyGadget,
  buySecondarySlot,
  carriedSlots,
  equipGadget,
  sellGadget,
  buyMelee,
  equipMelee,
  sellMelee,
  buyPart,
  cosmeticIn,
  equipArmor,
  equipCosmetic,
  installPart,
  kitStats,
  repackSuppressor,
  repairArmor,
  repairPrice,
  sellArmor,
  sellPart,
  sellPrice,
  sellAmmo,
  stripGun,
  stripValue,
  strippable,
  setAmmo,
  setBarrel,
  setLayout,
  type Kit,
  type Result,
  type Wallet,
} from '../logic/kit';
import {
  equipPreset,
  matchesPreset,
  presetBuild,
  presetCost,
  presetMissing,
  presetPrice,
  presetProblems,
  PRESET_NAME_MAX,
  type WeaponPreset,
} from '../logic/presets';
import { addPreset, deletePreset, loadPresets } from './profileStore';
import { borrow, buyRevive, buyUpgrade, money as dollars, rentAmount, repay, sellRevive, sharkWillLend, type RunState } from '../logic/run';
import { cfgFor } from './runStore';
import { UPGRADES } from '../data/upgrades';
import { GADGET, GADGETS } from '../data/gadgets';
import { MELEE, MELEE_BY_ID } from '../data/melee';
import { SLOT_LABEL, barrelRange, computeStats, layoutProblems, tryInstall, weightSpeedMul, type Build, type WeaponSlot, type WeaponStats } from '../logic/weapons';
import { vitalOutcomes } from '../logic/combat';
import { GUN_VIEW_CSS, createGunView, type GunView, type Shown } from './gunView';
import { weaponPicture } from './weaponPicture';
import { sfx } from './sfx';
import { UI_CURSOR, UI_FONT } from '../data/art';

export type Tab = WeaponSlot | 'melee' | 'presets' | 'armor' | 'ammo' | 'gadgets' | 'upgrades' | 'pawn' | 'loans';
const isGun = (t: Tab): t is WeaponSlot => t === 'primary' || t === 'secondary';

const pct = (f: number) => `${f >= 0 ? '+' : ''}${Math.round(f * 100)}%`;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Stats shown in the panel: label, getter, unit, and whether lower is better. */
const STAT_ROWS: [string, (s: WeaponStats) => number | null, string, boolean, number][] = [
  ['Rate', (s) => (s.mode === 'auto' || s.mode === 'select' ? s.autoRate : s.rate), 'RPM', false, 0],
  ['Spread', (s) => s.spread, 'deg', true, 2],
  ['Recoil', (s) => s.recoil, 'deg/shot', true, 2],
  ['Sway', (s) => s.sway, 'deg', true, 2],
  ['Range', (s) => s.range, 'tiles', false, 1],
  ['Velocity', (s) => s.velocity, 'm/s', false, 0],
  ['Noise', (s) => s.noise, 'tiles', true, 1],
  ['Flash', (s) => s.flash, 'tiles', true, 1],
  ['Handling', (s) => s.handling * 100, '%', false, 0],
  ['Ready', (s) => s.ready, 's', true, 2],
  ['Settle', (s) => s.settle, 's', true, 2],
  ['Aim zoom', (s) => s.zoom * 100, '%', false, 0],
  ['Mag', (s) => s.capacity * s.sides, 'rounds', false, 0],
  ['Reload', (s) => s.reload, 's', true, 2],
  ['Weight', (s) => s.weight, 'kg', true, 2],
  ['Damage', (s) => s.damage, 'per hit', false, 0],
  ['Pellets', (s) => (s.pellets > 1 ? s.pellets : null), 'per shot', false, 0],
  ['Pellet cone', (s) => (s.pellets > 1 ? s.cone : null), 'deg', true, 1],
  ['Barrel', (s) => s.barrelIn, 'in', false, 1],
  ['Length', (s) => s.oal, 'in', true, 1],
  ['Ammo cost', (s) => s.pricePerRound, '$/round', true, 2],
];

let styleAdded = false;
function addStyle(): void {
  if (styleAdded) return;
  styleAdded = true;
  const css = document.createElement('style');
  css.textContent = `
  .wb { position: fixed; inset: 0; z-index: 20; background: #121418f2; color: #d8dde6; font: 13px monospace; display: flex; flex-direction: column; cursor: ${UI_CURSOR}; color-scheme: dark; }
  .wb header { display: flex; align-items: center; gap: 16px; padding: 10px 16px; border-bottom: 1px solid #2c3038; }
  .wb header h1 { font: 17px ${UI_FONT}; margin: 0; color: #fff; letter-spacing: 1px; }
  .wb .cash { color: #8fe388; font-size: 16px; }
  .wb .tabs { display: flex; gap: 6px; }
  /* Buttons: the UI pack's bevelled bar (public/ui/chip.png), darkened under the text. */
  .wb button { font: inherit; color: #d8dde6; background: none; border: 0; padding: 4px 10px; cursor: pointer; position: relative; isolation: isolate; }
  .wb button::before { content: ''; position: absolute; inset: 0; z-index: -1; border: 6px solid transparent; border-image: url(ui/chip.png) 6 fill stretch; filter: brightness(0.32); }
  .wb button:hover:not(:disabled)::before { filter: brightness(0.42) sepia(0.4) hue-rotate(170deg) saturate(1.4); }
  .wb button:disabled { opacity: 0.4; cursor: default; }
  .wb button.on { color: #fff; }
  .wb button.on::before { filter: brightness(0.5) sepia(0.6) hue-rotate(170deg) saturate(2); }
  .wb .close { margin-left: auto; }
  .wb .body { flex: 1; display: flex; min-height: 0; }
  .wb .col { overflow: auto; padding: 10px 14px; }
  .wb .slots { width: 230px; border-right: 1px solid #2c3038; }
  .wb .opts { flex: 1; }
  .wb .stats { width: 300px; border-left: 1px solid #2c3038; }
  .wb .slot { padding: 6px 8px; cursor: pointer; border: 1px solid transparent; }
  .wb .slot:hover { border-color: #3a3f4a; }
  .wb .slot.on { border-color: #4fc3f7; background: #1d2128; }
  .wb .slot small, .wb .opt small { display: block; color: #7c8491; }
  .wb .opt { display: flex; gap: 10px; align-items: center; padding: 6px 8px; border-bottom: 1px solid #22262d; }
  .wb .opt:hover { background: #1a1d23; }
  .wb .opt .name { flex: 1; }
  .wb .opt.fitted .name::before { content: '> '; color: #4fc3f7; }
  .wb .why { color: #ffa23d; font-size: 11px; }
  .wb table { border-collapse: collapse; width: 100%; }
  .wb td, .wb th { padding: 3px 6px; text-align: left; border-bottom: 1px solid #22262d; }
  .wb th { color: #8b93a1; font-weight: normal; }
  .wb .up { color: #8fe388; } .wb .down { color: #ff6b6b; }
  .wb .muted { color: #7c8491; }
  .wb .msg { padding: 6px 16px; min-height: 18px; color: #ffd34d; border-top: 1px solid #2c3038; }
  .wb h2 { font-size: 14px; color: #fff; margin: 14px 0 6px; }
  .wb input[type=range] { width: 100%; }
  .wb .swatch { display: inline-block; width: 12px; height: 12px; border: 1px solid #000; vertical-align: middle; margin-right: 6px; }
  .wb .gun { display: flex; flex-direction: column; padding: 0; overflow: hidden; min-width: 0; }
  .wb .pic { position: relative; flex: none; height: clamp(250px, 54vh, 720px); border-bottom: 1px solid #2c3038; }
  .wb .pic.flat { height: auto; max-width: 1000px; border: 0; padding: 10px 14px 0; }
  .wb .under { flex: 1; min-height: 0; display: flex; }
  .wb .under .partlist { flex: 1; overflow: auto; padding: 0 14px 10px; }
  .wb .under .geo { width: 350px; overflow: auto; padding: 0 14px 10px; border-left: 1px solid #2c3038; box-sizing: border-box; }
  .wb .partrow { cursor: pointer; }
  .wb svg.wp { width: 100%; height: auto; display: block; border: 1px solid #2c3038; }
  .wb .wp-part { cursor: pointer; }
  .wb .wp-part:hover > * { filter: brightness(1.5); }
  .wb .wp-part.on > * { stroke: #4fc3f7; stroke-width: 2; }
  .wb .wp-label { cursor: pointer; }
  .wb .wp-label rect { fill: #20242b; stroke: #3a3f4a; }
  .wb .wp-label:hover rect { stroke: #8b93a1; }
  .wb .wp-label.on rect { stroke: #4fc3f7; fill: #263040; }
  .wb .wp-t { fill: #8b93a1; font: 10px monospace; }
  .wb .wp-v { fill: #e8ecf2; font: 12px monospace; }
  .wb .wp-label.on .wp-t { fill: #4fc3f7; }
  .wb .wp-lead { stroke: #5a616d; stroke-width: 1; }
  .wb .wp-label.on .wp-lead { stroke: #4fc3f7; }
  .wb .wp-dot { fill: #8b93a1; }
  .wb .geo-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 6px 0; }
  .wb .geo p { margin: 6px 0; font-size: 12px; }
  .wb table.vs td { text-align: center; font-size: 11px; }
  ${GUN_VIEW_CSS}`;
  document.head.append(css);
}

/**
 * What the workbench works on. In a run: the run's kit, paid from its cash. On the firing range
 * there is no run: every part is owned and nothing is bought, sold or paid for.
 */
export interface BenchContext {
  kit: Kit;
  wallet: Wallet;
  run: RunState | null;
}

/**
 * Open the workbench over the hub (or the range). `save` is called after every change; `close`
 * when done. Keys pressed in the overlay do not reach the game.
 */
export function openWorkbench(ctx: BenchContext, save: () => void, close: () => void, startTab: Tab = 'primary'): void {
  addStyle();
  const { kit, wallet } = ctx;
  const range = ctx.run === null;
  const run = ctx.run as RunState; // only read by the run's own tabs (loans, upgrades), never shown on the range
  // The campaign: the jobs pay the rent, so no pawn shop or loan shark, and ammo is supplied.
  const santa = !range && !!ctx.run?.santa;
  const story = santa || (!range && !!ctx.run?.campaign);
  /** Boxes of ammo a story job supplies for each gun, and what the shop counts in. */
  const boxes = santa ? CONFIG.santa.ammoBoxes : CONFIG.campaign.ammoBoxes;
  const money = (n: number): string => (santa ? `${Math.round(n)} Aid` : dollars(n));
  const root = document.createElement('div');
  root.className = 'wb';
  document.body.append(root);
  let tab: Tab = story && (startTab === 'ammo' || startTab === 'pawn' || startTab === 'loans') ? 'primary' : startTab;
  let slot: Shown | null = null; // the part being changed; none until you pick one
  let preview: Build | null = null;
  let message = '';
  let confirmDelete: string | null = null; // a preset id: the next click on its Delete removes it

  // The gun in 3D, made once and moved into each page as it is written. Null without WebGL2: the
  // flat drawing then stands in for it.
  const view: GunView | null = createGunView({ pick: (s) => openSlot(s), empty: () => view?.apart && view.setApart(false) });
  let onBench: Tab | null = null; // whose gun the view last showed

  /** Open a part's options: the gun comes apart around it. */
  function openSlot(s: Shown | null): void {
    slot = s;
    preview = null;
    view?.open(s);
    render();
  }

  const report = (r: Result, sound?: () => void) => {
    message = r.ok ? (r.note ?? 'Done.') : r.reason;
    if (r.ok) sound?.();
    save();
    render();
  };
  /** The same for a change to the gun on the bench: once the part is on, the gun goes back together. */
  const fitted = (r: Result, sound?: () => void) => {
    const before = isGun(tab) ? JSON.stringify(kit.builds[tab]) : '';
    preview = null;
    report(r, sound);
    if (r.ok && before) view?.finish();
  };
  const done = () => {
    clearTimeout(dwell);
    view?.dispose();
    root.remove();
    window.removeEventListener('keydown', onKey, true);
    close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement && e.key !== 'Escape') {
      e.stopPropagation();
      if (e.key === 'Enter' && e.target.dataset.presetName !== undefined) savePreset();
      return;
    }
    e.stopPropagation();
    if (e.key === 'Escape') done();
  };
  window.addEventListener('keydown', onKey, true);

  // ---------------------------------------------------------------- presets

  /** Save the weapon on the bench as a preset, named from the box under the stats. */
  function savePreset(): void {
    if (!isGun(tab)) return;
    const name = root.querySelector<HTMLInputElement>('[data-preset-name]')?.value ?? '';
    const r = addPreset(name, kit.builds[tab]);
    if ('error' in r) message = r.error;
    else {
      message = `Saved preset "${r.preset.name}". ${range ? 'Buy it in one click from the workbench in a run.' : 'It is kept across runs.'}`;
      sfx.latch();
    }
    render();
  }

  /** One-line summary of a preset: caliber, action, barrel, layout, ammo, and its non-starter parts. */
  function presetSummary(p: WeaponPreset): string {
    const name = (slot: Slot) => PART[p.parts[slot]]?.name ?? '?';
    const extras = SLOTS.filter((s) => s !== 'action' && s !== 'chambering' && s !== 'barrel' && PART[p.parts[s]] && !PART[p.parts[s]].starter).map(name);
    const layout = p.layout === 'front' ? '' : ` · ${RIFLE_LAYOUTS[p.layout]?.name.toLowerCase() ?? p.layout} magazine`;
    const ammo = AMMO_VARIANTS[p.ammo]?.short ?? p.ammo;
    return `${esc(name('chambering'))} · ${esc(name('action'))} · ${esc(name('barrel').toLowerCase())} ${p.barrelIn} in${layout} · ${esc(ammo)}${extras.length ? `<br>${esc(extras.join(', '))}` : ''}`;
  }

  function presetRow(p: WeaponPreset): string {
    const problems = presetProblems(p);
    const on = carriedSlots(kit).filter((w) => matchesPreset(p, kit.builds[w]));
    const equipped = on.length > 0;
    const price = presetPrice(p);
    const pay = presetCost(p, kit.owned);
    const parts = new Set(SLOTS.map((s) => p.parts[s])).size;
    const missing = presetMissing(p, kit.owned).length;
    const buttons: string[] = [];
    if (equipped) buttons.push(`<span class="up">${on.map((w) => SLOT_LABEL[w]).join(' and ')}</span>`);
    for (const w of carriedSlots(kit)) {
      if (on.includes(w)) continue;
      if (range) buttons.push(`<button data-loadpreset="${p.id}:${w}" ${problems.length ? 'disabled' : ''}>Load as ${SLOT_LABEL[w].toLowerCase()}</button>`);
      else {
        const label = `${pay > 0 ? `Buy ${money(pay)} &amp; fit` : 'Fit'} as ${SLOT_LABEL[w].toLowerCase()}`;
        buttons.push(`<button data-equippreset="${p.id}:${w}" ${problems.length || wallet.cash < pay ? 'disabled' : ''}>${label}</button>`);
      }
    }
    buttons.push(`<button data-delpreset="${p.id}">${confirmDelete === p.id ? 'Delete?' : 'Delete'}</button>`);
    const own = range || equipped ? '' : missing ? ` · you own ${parts - missing}/${parts} parts` : ' · you own every part';
    const why = problems.length ? `<div class="why">Cannot be built: ${esc(problems[0])}</div>` : '';
    return `<div class="opt ${equipped ? 'fitted' : ''}" data-preview-preset="${p.id}">
      <div class="name">${esc(p.name)} <span class="muted">price ${money(price)}${own}</span><small>${presetSummary(p)}</small>${why}</div>
      <div>${buttons.join(' ')}</div></div>`;
  }

  function presetsTab(): string {
    const list = loadPresets();
    const intro = range
      ? 'Presets are kept on this browser across every run. Load one onto either gun to try it here, or save the gun you are building (under the stats on the Primary and Secondary tabs). In a run, the workbench buys and fits a preset in one click.'
      : `Your saved builds, kept across runs. One click buys every part you are missing and fits the build to either gun. A build's price is the sum of its parts; parts you already own cost nothing, and both guns share them. ${story ? 'Ammo is supplied for every job. Replaced parts stay in your kit.' : 'Ammo is bought separately. Replaced parts stay in your kit (the pawn shop takes them).'}`;
    const html = `<div class="col opts"><p class="muted">${intro}</p><h2>Builds</h2>${list.length ? list.map(presetRow).join('') : '<p class="muted">None saved.</p>'}`;
    return `${html}</div><div class="col stats">${presetStats()}</div>`;
  }

  /** Stats column on the presets tab: the hovered preset against the weapon you have now. */
  let hoverPreset: string | null = null;
  function presetStats(): string {
    const p = loadPresets().find((x) => x.id === hoverPreset);
    if (!p || presetProblems(p).length) return '<p class="muted">Hover a preset to compare it with your primary.</p>';
    preview = presetBuild(p, kit.builds.primary.cosmetics);
    const html = statsTable('primary');
    preview = null;
    return html;
  }

  /** Under the stats on a weapon tab: save what is on the bench. */
  function saveForm(weapon: WeaponSlot): string {
    const saved = loadPresets().filter((p) => matchesPreset(p, kit.builds[weapon]));
    return `<h2>Preset</h2>
      <div class="geo-row"><input type="text" maxlength="${PRESET_NAME_MAX}" data-preset-name placeholder="Build name">
      <button data-savepreset>Save</button></div>
      <p class="muted">${saved.length ? `Saved as: ${saved.map((p) => esc(p.name)).join(', ')}. ` : ''}Presets are kept across runs; the Presets tab ${range ? 'loads them' : 'buys and fits one in a click'}.</p>`;
  }

  // ---------------------------------------------------------------- weapon tab

  function statsTable(weapon: WeaponSlot): string {
    const cur = kitStats(kit, weapon);
    const next = preview ? computeStats(preview, kit.suppressorShots) : null;
    const rows = STAT_ROWS.map(([label, get, unit, lowerBetter, dp]) => {
      const a = get(cur);
      if (a === null) return '';
      const b = next ? get(next) : null;
      let delta = '';
      if (b !== null && Math.abs(b - a) > 1e-9) {
        const better = lowerBetter ? b < a : b > a;
        delta = `<span class="${better ? 'up' : 'down'}"> ${b > a ? '+' : ''}${(b - a).toFixed(dp)}</span>`;
      }
      return `<tr><td>${label}</td><td>${a.toFixed(dp)}${delta}</td><td class="muted">${unit}</td></tr>`;
    }).join('');
    const s = next ?? cur;
    // Every gun you carry weighs on you: this one (or the highlighted change) plus the other, if any.
    const others = carriedSlots(kit).filter((w) => w !== weapon);
    const otherKg = others.reduce((kg, w) => kg + kitStats(kit, w).weight, 0);
    const carried = s.weight + otherKg;
    const move = weightSpeedMul(carried, CONFIG.firearms.weightFreeKg, CONFIG.firearms.weightPerKg);
    const flags = [
      s.mode === 'select' ? 'Select-fire (B in a mission)' : null,
      s.burst ? `${s.burst.count}-round burst` : null,
      s.suppressor ? `Suppressor: ${s.suppressor.shots}/${s.suppressor.limit} shots` : null,
      s.bipod ? 'Bipod' : null,
      s.laser ? 'Laser' : null,
      s.flashlight ? 'Flashlight' : null,
      s.thermal ? 'Thermal' : null,
      s.nightSight ? 'Night sights' : null,
      s.bayonet ? 'Bayonet (V)' : null,
      s.lessLethal ? 'Less-lethal rounds' : null,
      s.breach ? 'Breaching: shoot a closed door to blow it open' : null,
      s.blast ? `Explodes on contact: kills within ${s.blast.lethal} tiles, wounds within ${s.blast.wound}` : null,
      s.jingle ? `Stuns everyone who sees it burst within ${s.jingle} tiles` : null,
    ].filter(Boolean);
    // What a head or chest hit does against each armor tier.
    const vs = vitalOutcomes(s, [1, 2, 3, 4].map((t) => ARMOR_SLOWS[t]), CONFIG.ballistics.lethalDamage);
    const armorRow = vs
      .map((o, i) => `<td class="${o.lethal ? 'up' : 'down'}" title="${Math.round(o.damage)} damage gets through">${i ? `T${i}` : 'bare'}<br>${o.lethal ? 'kills' : 'held'}</td>`)
      .join('');
    const each = s.pellets > 1 ? ` (each of ${s.pellets} pellets)` : '';
    return `<h2>${SLOT_LABEL[weapon]}: ${esc(cur.caliber.name)} ${AMMO_VARIANTS[cur.ammo].short} <span class="muted">${cur.shape === 'rifle' ? 'long gun' : 'handgun'}${cur.concealable ? ' · concealable' : ''}</span></h2>
      <table>${rows}</table>
      <h2>Chest or head hit vs armor${each}${next ? ' (highlighted)' : ''}</h2>
      <table class="vs"><tr>${armorRow}</tr></table>
      <p class="muted">Armor slows a bullet; a hit kills if ${CONFIG.ballistics.lethalDamage}+ damage gets through (damage = power x velocity / 100), even on bare skin. Under that the armor holds and leaves a bruise, or a weak pellet wounds without killing.</p>
      <p class="muted">Carrying ${others.length ? 'both guns' : 'one gun'}: ${carried.toFixed(1)} kg, move speed ${pct(move - 1)} (free up to ${CONFIG.firearms.weightFreeKg} kg, then ${CONFIG.firearms.weightPerKg * 100}% per kg)${flags.length ? `<br>${flags.join(' · ')}` : ''}</p>
      ${preview ? '<p class="muted">Green / red: what the highlighted part would change.</p>' : ''}`;
  }

  /** Put the weapon (with the hovered option previewed on it) in the picture. */
  function picture(weapon: WeaponSlot): void {
    const pic = root.querySelector<HTMLElement>('.pic');
    if (!pic) return;
    const b = preview ?? kit.builds[weapon];
    if (!view) {
      pic.classList.add('flat');
      pic.innerHTML = weaponPicture(b, slot ?? '');
      return;
    }
    view.show(b, onBench !== weapon);
    onBench = weapon;
    view.mount(pic);
  }

  /** The live readout next to the barrel slider. */
  function geometryReadout(weapon: WeaponSlot): string {
    const b = kit.builds[weapon];
    const s = kitStats(kit, weapon);
    const r = barrelRange(b);
    const len = ` · length <b>${s.oal.toFixed(0)}</b> / ${GUN_LENGTH.maxOal} in`;
    return `<b>${b.barrelIn} in</b> <span class="muted">(${r.min}-${r.max})</span> · ${Math.round(s.velocity)} m/s · damage <b>${Math.round(s.damage)}</b>${len} · handling ${Math.round(s.handling * 100)}%`;
  }

  /** Barrel length slider and the magazine layout: always beside the part list, under the picture. */
  function geometry(weapon: WeaponSlot): string {
    const b = kit.builds[weapon];
    const r = barrelRange(b);
    const step = BARREL.stepIn;
    const front = RIFLE_LAYOUTS.front;
    const effects = (l: RifleLayout): string => {
      const d = RIFLE_LAYOUTS[l];
      const shorter = front.receiverIn - d.receiverIn;
      const bits = [
        shorter ? `${shorter} in shorter` : null,
        ...(['sway', 'recoil', 'reload', 'handling'] as const).filter((k) => d[k]).map((k) => `${k} ${pct(d[k])}`),
      ].filter(Boolean);
      return bits.length ? bits.join(', ') : 'the baseline';
    };
    const why = (l: RifleLayout) => layoutProblems(l, b)[0];
    const layout = `<div class="geo-row">${(Object.keys(RIFLE_LAYOUTS) as RifleLayout[])
      .map((l) => {
        const no = why(l);
        return `<button data-layout="${l}" class="${b.layout === l ? 'on' : ''}" ${no ? `disabled title="${esc(no)}"` : `title="${esc(`${RIFLE_LAYOUTS[l].where}: ${effects(l)}`)}"`}>${RIFLE_LAYOUTS[l].name}</button>`;
      })
      .join(' ')}</div>
      <p class="muted">${RIFLE_LAYOUTS[b.layout].where}: ${effects(b.layout)}. A bullpup needs a stock; a magazine in the grip needs a pistol round.</p>`;
    return `<div class="geo"><h2>Barrel length</h2>
      <input type="range" min="${r.min}" max="${Math.max(r.min, r.max)}" step="${step}" value="${b.barrelIn}" data-barrel>
      <div class="geo-read">${geometryReadout(weapon)}</div>
      <h2>Magazine</h2>${layout}
      <p class="muted">Longer barrels fire faster bullets (more damage, and more of it gets through armor), reach further and are quieter, but are heavier and make the gun longer and slower to handle. How much a round gains depends on it: pistol rounds are nearly done by 6 in, rifle rounds keep going. Cutting the barrel is free; the barrel profile sets the lengths you can choose.</p></div>`;
  }

  /** Nothing picked yet: every part on the gun, to pick from. */
  function partsOverview(weapon: WeaponSlot): string {
    const b = kit.builds[weapon];
    const rows = SLOTS.map((s) => {
      const p = PART[b.parts[s]];
      return `<div class="opt partrow" data-slot="${s}"><div class="name"><span class="muted">${SLOT_NAMES[s]}</span> ${esc(p.name)}<small>${esc(p.effect)}</small></div></div>`;
    }).join('');
    return `<h2>On this gun <span class="muted">(click a part, here or on the gun, to ${view ? 'take it apart and ' : ''}change it)</span></h2>${rows}`;
  }

  function partOptions(weapon: WeaponSlot): string {
    const b = kit.builds[weapon];
    const owned = new Set(kit.owned);
    let html = '';
    const s = slot as Slot;
    // Parts nobody sells show only to whoever has them (Santa's present launcher).
    const parts = PARTS.filter((p) => p.slot === s && (p.cost !== null || p.starter || owned.has(p.id)));
    html += `<h2>${SLOT_NAMES[s]} <span class="muted">(click another part on the picture to change it; parts you own fit both guns)</span></h2>`;
    html += parts
      .map((p) => {
        const isOwned = owned.has(p.id);
        const fitted = b.parts[s] === p.id;
        const check = fitted ? null : tryInstall(b, p.id, new Set([...owned, p.id]));
        const buttons: string[] = [];
        if (!isOwned && p.cost !== null) {
          buttons.push(`<button data-buy="${p.id}" ${wallet.cash < p.cost ? 'disabled' : ''}>Buy ${money(p.cost)}</button>`);
        }
        if (isOwned && !fitted) buttons.push(`<button data-fit="${p.id}" ${check?.ok ? '' : 'disabled'}>Fit</button>`);
        if (!range && isOwned && !fitted && p.cost !== null && !Object.values(kit.builds).some((x) => Object.values(x.parts).includes(p.id))) {
          buttons.push(`<button data-sell="${p.id}">Sell ${money(sellPrice(p.cost, CONFIG.shop))}</button>`);
        }
        if (!range && isOwned && p.suppressor && (kit.suppressorShots[p.id] ?? 0) > 0) {
          const price = Math.round(p.cost! * CONFIG.shop.repackShare);
          buttons.push(`<button data-repack="${p.id}">Repack ${money(price)} (${Math.round(kit.suppressorShots[p.id])} shots)</button>`);
        }
        const why = check && !check.ok ? `<div class="why">${esc(check.reason!)}</div>` : check?.swaps.length ? `<div class="why">Also swaps: ${esc(check.swaps.join(', '))}</div>` : '';
        const weight = p.weight ? ` · ${p.weight > 0 ? '+' : ''}${p.weight} kg` : '';
        const other = carriedSlots(kit).find((w) => w !== weapon && kit.builds[w].parts[s] === p.id);
        const status = fitted ? 'Fitted' : other ? `On your ${SLOT_LABEL[other].toLowerCase()}` : isOwned ? 'Owned' : p.cost === null ? 'Starter' : '';
        return `<div class="opt ${fitted ? 'fitted' : ''}" data-preview="${p.id}">
          <div class="name">${esc(p.name)} <span class="muted">${status}</span><small>${esc(p.effect)}${weight}</small>${why}</div>
          <div>${buttons.join(' ')}</div></div>`;
      })
      .join('');
    return html;
  }

  function ammoOptions(weapon: WeaponSlot): string {
    const b = kit.builds[weapon];
    const cal = CALIBERS[PART[b.parts.chambering].caliber!];
    const other = carriedSlots(kit).find((w) => w !== weapon);
    const shared = !!other && ammoKey(cal.id, b.ammo) === ammoKey(CALIBERS[PART[kit.builds[other].parts.chambering].caliber!].id, kit.builds[other].ammo);
    const share = other && shared && !range ? ` Your ${SLOT_LABEL[other].toLowerCase()} loads the same: the two guns split it.` : '';
    const about = range
      ? 'Unlimited on the range.'
      : story
        ? `Supplied for the story: every job starts with ${boxes} boxes (${boxes * boxSize(cal.id)} rounds) of whatever each gun loads. Load what you like.${share}`
        : `Every shot costs a round (a whole shell for shotguns). Boxes hold ${boxSize(cal.id)}.${share}`;
    let html = `<h2>Loaded ammo for ${esc(cal.name)}</h2><p class="muted">${about}</p>`;
    html += AMMO_AVAILABLE[cal.id]
      .map((v) => {
        const variant = AMMO_VARIANTS[v];
        const have = kit.ammo[ammoKey(cal.id, v)] ?? 0;
        const loaded = b.ammo === v;
        const box = ammoBoxPrice(cal.id, v);
        return `<div class="opt ${loaded ? 'fitted' : ''}" data-preview-ammo="${v}">
          <div class="name">${variant.name} <span class="muted">${range ? '' : `${have} rounds`}${range || story ? '' : ' · '}${story ? '' : `${money(pricePerRound(cal.id, v))}/round`}</span><small>${esc(variant.effect)}</small></div>
          <div>${loaded ? '' : `<button data-load="${v}">Load</button>`}
          ${range || story ? '' : `<button data-ammo="${cal.id}:${v}:1" ${wallet.cash < box ? 'disabled' : ''}>Box ${money(box)}</button>
          <button data-ammo="${cal.id}:${v}:5" ${wallet.cash < box * 5 ? 'disabled' : ''}>5 boxes</button>`}</div></div>`;
      })
      .join('');
    return html;
  }

  function cosmeticOptions(weapon: WeaponSlot): string {
    const b = kit.builds[weapon];
    let html = `<p class="muted">Appearance only: never changes stats. Bought once, wearable on both guns.</p>`;
    for (const sl of COSMETIC_SLOTS) {
      const cur = cosmeticIn(b, sl);
      html += `<h2>${sl[0].toUpperCase()}${sl.slice(1)}</h2>`;
      html += COSMETICS.filter((c) => c.slot === sl)
        .map((c) => {
          const owned = kit.cosmetics.includes(c.id);
          const on = cur.id === c.id;
          const locked = c.unlockDay && wallet.day < c.unlockDay;
          const swatch = c.color !== undefined ? `<span class="swatch" style="background:${hex(c.color)}"></span>` : '';
          const extra = c.pickColor
            ? `<input type="color" data-color="${c.id}" value="${hex(on && cur.color !== undefined ? cur.color : 0xcc3333)}">`
            : c.text
              ? `<input type="text" maxlength="24" data-text="${c.id}" value="${esc(on ? (cur.text ?? '') : '')}" placeholder="Text">`
              : '';
          const button = locked
            ? `<span class="why">Unlocks at day ${c.unlockDay}</span>`
            : owned
              ? on && !c.pickColor && !c.text
                ? '<span class="muted">Equipped</span>'
                : `<button data-cos="${c.id}">${on ? 'Update' : 'Use'}</button>`
              : `<button data-cos="${c.id}" ${wallet.cash < c.cost ? 'disabled' : ''}>Buy ${c.cost ? money(c.cost) : 'free'}</button>`;
          return `<div class="opt ${on ? 'fitted' : ''}"><div class="name">${swatch}${esc(c.name)}</div><div>${extra} ${button}</div></div>`;
        })
        .join('');
    }
    return html;
  }

  // ---------------------------------------------------------------- armor tab

  function armorTab(): string {
    const worn = Object.values(kit.armor.equipped).filter((x): x is string => !!x);
    const pen = armorPenalties(worn);
    let html = `<div class="col opts"><p class="muted">One piece per zone. Armor slows every bullet that hits it by its Slows value (AP rounds 40% less,
      hollow points 50% more); what is left decides the damage. A head or chest hit kills only if ${CONFIG.ballistics.lethalDamage}+ damage gets through,
      otherwise the armor holds and you are bruised. Every hit costs a point of durability; at 0 the piece is broken until repaired (35% of the price).
      Heavier tiers are louder and slower. The weapon tabs show which tiers your rounds get through.</p>`;
    for (const zone of ARMOR_ZONES) {
      html += `<h2>${ZONE_NAMES[zone]}</h2><table><tr><th>Piece</th><th>Slows</th><th>Durability</th><th>Speed</th><th>Noise</th>${zone === 'arm' ? '<th>Sway</th>' : ''}<th>Cost</th><th></th></tr>`;
      html += ARMOR.filter((a) => a.zone === zone)
        .map((a) => {
          const owned = a.id in kit.armor.owned;
          const wearing = kit.armor.equipped[zone] === a.id;
          const dur = owned ? kit.armor.owned[a.id] : a.durability;
          const buttons: string[] = [];
          if (!owned) buttons.push(`<button data-buyarmor="${a.id}" ${wallet.cash < a.cost ? 'disabled' : ''}>Buy</button>`);
          if (owned && !wearing) buttons.push(`<button data-wear="${zone}:${a.id}">Wear</button>`);
          if (wearing) buttons.push(`<button data-wear="${zone}:">Take off</button>`);
          if (owned && dur < a.durability) {
            buttons.push(`<button data-repair="${a.id}" ${wallet.cash < repairPrice(a.id) ? 'disabled' : ''}>Repair ${money(repairPrice(a.id))}</button>`);
          }
          if (owned) buttons.push(`<button data-sellarmor="${a.id}">Sell ${money(sellPrice(a.cost, CONFIG.shop))}</button>`);
          return `<tr class="${wearing ? 'up' : ''}"><td>${wearing ? '> ' : ''}${esc(a.name)} (T${a.tier})</td><td>${a.slows} m/s</td>
            <td>${owned ? `${dur}/${a.durability}${dur === 0 ? ' broken' : ''}` : a.durability}</td><td>${pct(a.speed)}</td><td>${pct(a.noise)}</td>
            ${zone === 'arm' ? `<td>${pct(a.sway)}</td>` : ''}<td>${money(a.cost)}</td><td>${buttons.join(' ')}</td></tr>`;
        })
        .join('');
      html += '</table>';
    }
    html += `</div><div class="col stats"><h2>Wearing</h2><table>
      ${ARMOR_ZONES.map((z) => `<tr><td>${ZONE_NAMES[z]}</td><td>${kit.armor.equipped[z] ? esc(ARMOR.find((a) => a.id === kit.armor.equipped[z])!.name) : '<span class="muted">none</span>'}</td></tr>`).join('')}
      </table><h2>Penalties</h2><table>
      <tr><td>Move speed</td><td>${pct(pen.speedMul - 1)}</td><td class="muted">max -${ARMOR_RULES.maxSpeedPenalty * 100}%</td></tr>
      <tr><td>Footstep noise</td><td>${pct(pen.noiseMul - 1)}</td><td class="muted">max +${ARMOR_RULES.maxNoisePenalty * 100}%</td></tr>
      <tr><td>Aim sway</td><td>${pct(pen.swayMul - 1)}</td><td></td></tr></table>
      <p class="muted">Footsteps: ${CONFIG.player.footsteps.sneak} tile sneaking (C), ${CONFIG.player.footsteps.walk} walking, ${CONFIG.player.footsteps.sprint} sprinting (Shift), times the noise above.</p></div>`;
    return html;
  }

  // ---------------------------------------------------------------- pawn shop and loan shark

  /** Everything you could sell for emergency cash, at 40%. */
  function pawnTab(): string {
    const fitted = new Set(Object.values(kit.builds).flatMap((b) => Object.values(b.parts)));
    const parts = kit.owned
      .map((id) => PART[id])
      .filter((p) => p && p.cost !== null && !fitted.has(p.id))
      .map((p) => `<div class="opt"><div class="name">${esc(p.name)} <span class="muted">${SLOT_NAMES[p.slot].toLowerCase()}</span></div>
        <div><button data-sell="${p.id}">Sell ${money(sellPrice(p.cost!, CONFIG.shop))}</button></div></div>`)
      .join('');
    const armor = Object.keys(kit.armor.owned)
      .map((id) => ARMOR.find((a) => a.id === id)!)
      .map((a) => `<div class="opt"><div class="name">${esc(a.name)} <span class="muted">${ZONE_NAMES[a.zone]} T${a.tier}</span></div>
        <div><button data-sellarmor="${a.id}">Sell ${money(sellPrice(a.cost, CONFIG.shop))}</button></div></div>`)
      .join('');
    const ammo = Object.entries(kit.ammo)
      .filter(([key, n]) => CALIBERS[key.split(':')[0]] && n >= boxSize(key.split(':')[0]))
      .map(([key, n]) => {
        const [cal, v] = key.split(':');
        return `<div class="opt"><div class="name">${esc(CALIBERS[cal].name)} ${AMMO_VARIANTS[v].short} <span class="muted">${n} rounds</span></div>
          <div><button data-sellammo="${key}">Sell a box ${money(ammoBoxPrice(cal, v) * CONFIG.shop.sellShare)}</button></div></div>`;
      })
      .join('');
    const melee = kit.meleeOwned
      .map((id) => MELEE_BY_ID[id])
      .filter(Boolean)
      .map((m) => `<div class="opt"><div class="name">${esc(m.name)}${kit.melee === m.id ? ' <span class="muted">in your melee slot</span>' : ''}</div><div><button data-sellmelee="${m.id}">Sell ${money(sellPrice(m.price, CONFIG.shop))}</button></div></div>`)
      .join('');
    const gadgets = GADGETS.filter((g) => (kit.gadgets[g.id] ?? 0) > 0)
      .map((g) => `<div class="opt"><div class="name">${esc(g.name)} <span class="muted">x${kit.gadgets[g.id]}</span></div><div><button data-sellgadget="${g.id}">Sell one ${money(sellPrice(g.price, CONFIG.shop))}</button></div></div>`)
      .join('');
    // Whole guns: every fitted part with a price goes, and the base pistol goes back in the slot.
    const guns = carriedSlots(kit)
      .filter((s) => strippable(kit, s).length)
      .map((s) => `<div class="opt"><div class="name">Your ${SLOT_LABEL[s].toLowerCase()} gun <span class="muted">${strippable(kit, s).length} parts; you keep a plain 9mm pistol</span></div>
        <div><button data-strip="${s}">Sell ${money(stripValue(kit, s, CONFIG.shop))}</button></div></div>`)
      .join('');
    const rentNight = run?.reckoning ? `<p class="down">Rent night: ${money(run.reckoning.rent)} due, ${money(Math.max(0, run.reckoning.rent - wallet.cash))} still to find.</p>` : '';
    return `<div class="col opts">${rentNight}<p class="muted">Emergency cash: the pawn shop pays ${CONFIG.shop.sellShare * 100}% of the price. Worn armor comes off when you sell it.</p>
      <h2>Whole guns</h2>${guns || '<p class="muted">Nothing fitted worth selling.</p>'}
      <h2>Spare parts</h2>${parts || '<p class="muted">Nothing spare.</p>'}<h2>Armor</h2>${armor || '<p class="muted">None.</p>'}<h2>Ammo</h2>${ammo || '<p class="muted">No full boxes.</p>'}<h2>Gadgets</h2>${gadgets || '<p class="muted">None.</p>'}<h2>Melee</h2>${melee || '<p class="muted">None.</p>'}</div>`;
  }

  function loansTab(): string {
    const L = CONFIG.loan;
    const debt = run.debt
      ? `<p class="down">You owe ${money(run.debt.owed)}, due at the end of day ${run.debt.dueDay}. Each day late adds ${L.lateInterest * 100}%;
         after ${L.maxLateDays} days late his men come for you.</p>
         <button data-repay="all" ${wallet.cash < run.debt.owed ? 'disabled' : ''}>Repay all ${money(run.debt.owed)}</button>
         <button data-repay="100" ${wallet.cash < 100 ? 'disabled' : ''}>Repay $100</button>
         <p class="muted">While you owe him, one job on the board each day is his: harder, but most of its pay comes off the debt.</p>`
      : '<p class="muted">You owe nothing. Keep it that way if you can.</p>';
    const rent = rentAmount(run.rentCycle, cfgFor(run));
    const most = sharkWillLend(run, L, rent);
    // On rent night he offers exactly what you are short, too.
    const short = run.reckoning ? Math.ceil(Math.max(0, run.reckoning.rent - wallet.cash) / 10) * 10 : 0;
    const amounts = [...new Set([...(short > 0 ? [short] : []), ...L.amounts])].sort((a, b) => a - b);
    const offers = amounts
      .map((a) => `<div class="opt"><div class="name">Borrow ${money(a)}${a === short ? ' <span class="down">(what you are short)</span>' : ''} <span class="muted">pay back ${money(Math.round(a * (1 + L.interest)))} within ${L.dueDays} days</span></div>
        <div><button data-borrow="${a}" ${a > most ? 'disabled' : ''}>Take it</button></div></div>`)
      .join('');
    const limit = most <= 0
      ? `<p class="down">${run.debt && run.day > run.debt.dueDay ? 'You are late. He will not lend you another cent.' : 'He will not lend you any more.'}</p>`
      : Number.isFinite(most) ? `<p class="muted">He will lend you up to ${money(most)} more (he caps what you owe at ${L.maxOwedRentMul}x the rent).</p>` : '';
    const rentNight = run.reckoning ? `<p class="down">Rent night: ${money(run.reckoning.rent)} due, ${money(Math.max(0, run.reckoning.rent - wallet.cash))} still to find.</p>` : '';
    const revive = run.revive
      ? `<div class="opt"><div class="name">You carry a revive</div><div><button data-sellrevive>Pawn it ${money(Math.round(CONFIG.safety.revivePrice * CONFIG.shop.sellShare))}</button></div></div>`
      : `<div class="opt"><div class="name">Revive <span class="muted">single use: if you would die, you go down and get back up instead</span></div>
         <div><button data-revive ${wallet.cash < CONFIG.safety.revivePrice ? 'disabled' : ''}>Buy ${money(CONFIG.safety.revivePrice)}</button></div></div>`;
    return `<div class="col opts">${rentNight}<h2>The loan shark</h2>${debt}${limit}${offers}<h2>Safety</h2>${revive}</div>`;
  }

  // ---------------------------------------------------------------- secondary slot (locked)

  /** The Secondary tab before the slot is bought: what it gives, and the button to buy it. */
  function lockedSlotTab(): string {
    const { price } = CONFIG.shop.secondarySlot;
    return `<div class="col opts"><h2>Secondary slot: locked</h2>
      <p>You carry one gun into a mission: your primary. Buy the secondary slot to carry a second gun.</p>
      <p class="muted">It comes with a 9mm pistol in it, which you can rebuild into anything here. Bought once, kept for the rest of the run.</p>
      <button data-buyslot ${wallet.cash < price ? 'disabled' : ''}>Buy the secondary slot ${money(price)}</button></div>`;
  }

  // ---------------------------------------------------------------- upgrades tab

  function upgradesTab(): string {
    // Not sold to Santa: the door kick and the pulse, and what he has anyway (Silent Night on Z, dressings).
    const rows = UPGRADES.filter((u) => !santa || !['kick', 'pulse', 'slowmo', 'dressing'].includes(u.id)).map((u) => {
      const owned = (run.upgrades ?? []).includes(u.id);
      const button = owned
        ? '<span class="up">Owned</span>'
        : `<button data-upgrade="${u.id}" ${wallet.cash < u.price ? 'disabled' : ''}>Buy ${money(u.price)}</button>`;
      const key = u.key ? ` <span class="muted">[${u.key}]</span>` : '';
      return `<div class="opt ${owned ? 'fitted' : ''}"><div class="name">${esc(u.name)}${key}<small>${esc(u.effect)}</small></div><div>${button}</div></div>`;
    }).join('');
    return `<div class="col opts"><p class="muted">Sidegrades that change how you play. Bought once, kept for the rest of the run.</p>${rows}</div>`;
  }

  // ---------------------------------------------------------------- melee tab

  function meleeTab(): string {
    const rows = MELEE.map((m) => {
      const have = kit.meleeOwned.includes(m.id);
      const inSlot = kit.melee === m.id;
      const buy = have ? '<span class="up">Owned</span>' : `<button data-buymelee="${m.id}" ${wallet.cash < m.price ? 'disabled' : ''}>Buy ${money(m.price)}</button>`;
      const carry = have && !inSlot ? `<button data-melee="${m.id}">Carry</button>` : inSlot ? '<span class="up">Carried</span>' : '';
      const tag = m.lethal ? '<span class="down">lethal</span>' : '<span class="up">knocks out</span>';
      const stats = `<span class="muted">reach ${m.reach} px · ${(1 / m.cooldown).toFixed(1)} swings/s · noise ${m.noise} tiles</span>`;
      return `<div class="opt ${inSlot ? 'fitted' : ''}"><div class="name">${esc(m.name)} ${tag} ${stats}<small>${esc(m.effect)}</small></div><div>${carry} ${range ? '' : buy}</div></div>`;
    }).join('');
    const now = kit.melee ? MELEE_BY_ID[kit.melee]?.name ?? 'empty' : 'empty';
    return `<div class="col opts"><p class="muted">One melee slot. No ammo. In a mission press 3 to hold it and shoot to swing, or V to swing it without putting your gun away (a bayonet on the gun in your hands goes first). From behind, or on someone already down, a lethal weapon kills and a blunt one knocks them out cold. Carried: <b>${esc(now)}</b></p>${rows}</div>`;
  }

  // ---------------------------------------------------------------- gadgets tab

  function gadgetsTab(): string {
    const slotted = kit.gadget;
    const rows = GADGETS.map((g) => {
      const have = kit.gadgets[g.id] ?? 0;
      const inSlot = slotted === g.id;
      const buy = !g.consumable && have > 0 ? '<span class="up">Owned</span>' : `<button data-buygadget="${g.id}" ${wallet.cash < g.price ? 'disabled' : ''}>Buy ${money(g.price)}</button>`;
      const slot = have > 0 && !inSlot ? `<button data-gadget="${g.id}">Put in slot</button>` : inSlot ? '<span class="up">In slot</span>' : '';
      const count = g.consumable ? ` <span class="muted">own ${have}, carry up to ${g.carry}</span>` : '';
      const tag = g.lethal ? '<span class="down">lethal</span>' : '<span class="up">non-lethal</span>';
      return `<div class="opt ${inSlot ? 'fitted' : ''}"><div class="name">${esc(g.name)} ${tag}${count}<small>${esc(g.effect)}</small></div><div>${slot} ${buy}</div></div>`;
    }).join('');
    const now = slotted ? GADGET[slotted].name : 'empty';
    return `<div class="col opts"><p class="muted">One gadget slot, used with G in a mission. Slot: <b>${esc(now)}</b> ${slotted ? '<button data-gadget="">Empty slot</button>' : ''}</p>${rows}</div>`;
  }

  // ---------------------------------------------------------------- ammo tab

  function ammoTab(): string {
    const ownedCalibers = new Set(kit.owned.map((id) => PART[id]?.caliber).filter(Boolean) as string[]);
    let html = `<div class="col opts"><p class="muted">Ammo for every chambering kit you own. Price per round is the caliber's price times the variant's.
      Rifle boxes hold ${BOX_SIZE.rifle}, pistol boxes ${BOX_SIZE.pistol}, shells come ${BOX_SIZE.shotgun} to a box.</p>`;
    for (const cal of Object.values(CALIBERS)) {
      if (!ownedCalibers.has(cal.id)) continue;
      const per = cal.family === 'shotgun' ? 'per pellet ' : '';
      html += `<h2>${esc(cal.name)} <span class="muted">${cal.family} round · ${cal.class} · power ${per}${cal.power} · ${cal.velocity} m/s · damage ${per}${Math.round((cal.power * cal.velocity) / 100)} · ${cal.range} tiles · noise ${cal.noise}</span></h2><table>`;
      html += AMMO_AVAILABLE[cal.id]
        .map((v) => {
          const box = ammoBoxPrice(cal.id, v);
          const have = kit.ammo[ammoKey(cal.id, v)] ?? 0;
          return `<tr><td>${AMMO_VARIANTS[v].name}</td><td>${have} rds</td><td>${money(pricePerRound(cal.id, v))}/rd</td>
            <td><button data-ammo="${cal.id}:${v}:1" ${wallet.cash < box ? 'disabled' : ''}>Box ${money(box)}</button>
            <button data-ammo="${cal.id}:${v}:5" ${wallet.cash < box * 5 ? 'disabled' : ''}>5 boxes</button></td></tr>`;
        })
        .join('');
      html += '</table>';
    }
    return `${html}</div>`;
  }

  // ---------------------------------------------------------------- frame

  function render(): void {
    const tabs: [Tab, string][] = range
      ? [
          ['primary', 'Primary'],
          ['secondary', 'Secondary'],
          ['melee', 'Melee'],
          ['presets', 'Presets'],
        ]
      : (
          [
            ['primary', 'Primary'],
            ['secondary', kit.secondarySlot ? 'Secondary' : 'Secondary (locked)'],
            ['melee', 'Melee'],
            ['presets', 'Presets'],
            ['ammo', 'Ammo'],
            ['armor', 'Armor'],
            ['gadgets', 'Gadgets'],
            ['upgrades', 'Upgrades'],
            ['pawn', 'Pawn shop'],
            ['loans', 'Loan shark'],
          ] as [Tab, string][]
        ).filter(([t]) => !story || (t !== 'ammo' && t !== 'pawn' && t !== 'loans'));
    let body: string;
    if (tab === 'secondary' && !kit.secondarySlot) {
      body = lockedSlotTab();
    } else if (isGun(tab)) {
      const opts = slot === null ? partsOverview(tab) : slot === 'ammo' ? ammoOptions(tab) : slot === 'cosmetics' ? cosmeticOptions(tab) : partOptions(tab);
      body = `<div class="col opts gun"><div class="pic"></div><div class="under"><div class="partlist">${opts}</div>${geometry(tab)}</div></div><div class="col stats"><div class="statbox">${statsTable(tab)}</div>${saveForm(tab)}</div>`;
    } else {
      body =
        tab === 'melee' ? meleeTab() : tab === 'presets' ? presetsTab() : tab === 'armor' ? armorTab() : tab === 'gadgets' ? gadgetsTab() : tab === 'upgrades' ? upgradesTab() : tab === 'pawn' ? pawnTab() : tab === 'loans' ? loansTab() : ammoTab();
    }
    const info = range ? '<span class="muted">Every part is free on the range</span>' : `<span class="cash">${story ? 'To spend ' : ''}${money(wallet.cash)}</span>`;
    // Keep the lists where they were scrolled to, unless this is another list.
    const page = `${tab}/${slot}`;
    const scrolled = page === lastPage ? ['.partlist', '.geo', '.opts', '.stats'].map((q) => [q, root.querySelector(q)?.scrollTop ?? 0] as const) : [];
    lastPage = page;
    const note = range ? 'Esc: back to shooting' : `Day ${wallet.day} · parts sell back for ${CONFIG.shop.sellShare * 100}%`;
    root.innerHTML = `<header><h1>${range ? 'RANGE BENCH' : 'WORKBENCH'}</h1>${info}
      <div class="tabs">${tabs.map(([t, n]) => `<button data-tab="${t}" class="${tab === t ? 'on' : ''}">${n}</button>`).join('')}</div>
      <span class="muted">${note}</span>
      <button class="close" data-close>Done (Esc)</button></header>
      <div class="body">${body}</div><div class="msg">${esc(message)}</div>`;
    if (isGun(tab) && root.querySelector('.pic')) picture(tab);
    else {
      view?.unmount();
      onBench = null;
    }
    for (const [q, y] of scrolled) {
      const el = root.querySelector(q);
      if (el) el.scrollTop = y;
    }
  }
  let lastPage = '';
  let dwell = 0;

  root.addEventListener('mouseover', (e) => {
    if (tab === 'presets') {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-preview-preset]')?.dataset.previewPreset ?? null;
      if (id !== hoverPreset) {
        hoverPreset = id;
        const stats = root.querySelector('.stats');
        if (stats) stats.innerHTML = presetStats();
      }
      return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-preview],[data-preview-ammo]');
    if (!isGun(tab)) return;
    let next: Build | null = null;
    if (el?.dataset.preview) {
      const check = tryInstall(kit.builds[tab], el.dataset.preview, new Set([...kit.owned, el.dataset.preview]));
      next = check.ok ? check.build : null;
    } else if (el?.dataset.previewAmmo) {
      next = { ...kit.builds[tab], ammo: el.dataset.previewAmmo };
    }
    if (next && JSON.stringify(next) === JSON.stringify(kit.builds[tab])) next = null; // the part that is on
    if (JSON.stringify(next) !== JSON.stringify(preview)) {
      preview = next;
      refreshLive(tab);
      // Looking at another part for a moment takes the gun apart again to try it.
      clearTimeout(dwell);
      if (next && view && !view.apart) dwell = window.setTimeout(() => preview && view.setApart(true), 160);
    }
  });

  /** Redraw the picture, slider readout and stats without touching the slider (so a drag keeps going). */
  function refreshLive(weapon: WeaponSlot): void {
    picture(weapon);
    const read = root.querySelector('.geo-read');
    if (read) read.innerHTML = geometryReadout(weapon);
    const stats = root.querySelector('.statbox');
    if (stats) stats.innerHTML = statsTable(weapon);
  }

  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab],[data-slot],button');
    if (!t) return;
    const d = t.dataset;
    const weapon = tab as WeaponSlot;
    if (d.delpreset === undefined) confirmDelete = null;
    if (d.tab) {
      tab = d.tab as Tab;
      hoverPreset = null;
      message = '';
      openSlot(null);
    } else if (d.slot) openSlot(d.slot as Shown);
    else if (d.close !== undefined) done();
    else if (d.savepreset !== undefined) savePreset();
    else if (d.equippreset || d.loadpreset) {
      const [id, to] = (d.equippreset ?? d.loadpreset)!.split(':') as [string, WeaponSlot];
      const p = loadPresets().find((x) => x.id === id);
      if (!p) return;
      if (range) {
        // Everything is owned on the range: just put it on the bench.
        kit.builds[to] = presetBuild(p, kit.builds[to].cosmetics);
        report({ ok: true, note: `Loaded ${p.name} as your ${SLOT_LABEL[to].toLowerCase()}.` }, sfx.latch);
      } else {
        report(equipPreset(kit, wallet, p, to), sfx.cash);
      }
    } else if (d.delpreset) {
      if (confirmDelete !== d.delpreset) {
        confirmDelete = d.delpreset;
        message = 'Click Delete again to remove it for good.';
      } else {
        const p = loadPresets().find((x) => x.id === d.delpreset);
        deletePreset(d.delpreset);
        confirmDelete = null;
        message = p ? `Deleted ${p.name}.` : '';
      }
      render();
    }
    else if (d.layout) {
      view?.setApart(true); // moving the magazine rebuilds the gun round it
      fitted(setLayout(kit, weapon, d.layout as RifleLayout), sfx.latch);
    } else if (d.buy) fitted(buyPart(kit, wallet, d.buy, weapon), sfx.cash);
    else if (d.fit) fitted(installPart(kit, weapon, d.fit), sfx.latch);
    else if (d.sell) report(sellPart(kit, wallet, d.sell, CONFIG.shop), sfx.cash);
    else if (d.repack) report(repackSuppressor(kit, wallet, d.repack, CONFIG.shop), sfx.latch);
    else if (d.load) fitted(setAmmo(kit, weapon, d.load), sfx.reload);
    else if (d.ammo) {
      const [cal, v, n] = d.ammo.split(':');
      report(buyAmmo(kit, wallet, cal, v, Number(n)), sfx.cash);
    } else if (d.buyarmor) report(buyArmor(kit, wallet, d.buyarmor), sfx.cash);
    else if (d.wear !== undefined) {
      const [zone, id] = d.wear.split(':');
      report(equipArmor(kit, zone as ZoneKind, id || null), sfx.gear);
    } else if (d.repair) report(repairArmor(kit, wallet, d.repair), sfx.cash);
    else if (d.sellarmor) report(sellArmor(kit, wallet, d.sellarmor, CONFIG.shop), sfx.cash);
    else if (d.buygadget) report(buyGadget(kit, wallet, d.buygadget), sfx.cash);
    else if (d.gadget !== undefined) report(equipGadget(kit, d.gadget || null), sfx.gear);
    else if (d.sellgadget) report(sellGadget(kit, wallet, d.sellgadget, CONFIG.shop), sfx.cash);
    else if (d.buymelee) report(buyMelee(kit, wallet, d.buymelee), sfx.cash);
    else if (d.melee !== undefined) report(equipMelee(kit, d.melee || null), sfx.gear);
    else if (d.sellmelee) report(sellMelee(kit, wallet, d.sellmelee, CONFIG.shop), sfx.cash);
    else if (d.sellammo) {
      const [cal, v] = d.sellammo.split(':');
      report(sellAmmo(kit, wallet, cal, v, CONFIG.shop), sfx.cash);
    } else if (d.borrow) {
      const r = borrow(run, Number(d.borrow), CONFIG.loan, rentAmount(run.rentCycle, cfgFor(run)));
      report(r.ok ? { ok: true, note: `Borrowed ${money(Number(d.borrow))}. He will want it back.` } : r, sfx.cash);
    } else if (d.strip) report(stripGun(kit, wallet, d.strip as WeaponSlot, CONFIG.shop), sfx.cash);
    else if (d.sellrevive !== undefined) report(sellRevive(run, CONFIG.safety.revivePrice, CONFIG.shop.sellShare), sfx.cash); else if (d.repay) report(repay(run, d.repay === 'all' ? run.debt?.owed ?? 0 : Number(d.repay)), sfx.cash);
    else if (d.revive !== undefined) report(buyRevive(run, CONFIG.safety.revivePrice), sfx.cash);
    else if (d.buyslot !== undefined) report(buySecondarySlot(kit, wallet, CONFIG.shop), sfx.cash);
    else if (d.upgrade) {
      const u = UPGRADES.find((x) => x.id === d.upgrade)!;
      report(buyUpgrade(run, u.id, u.price), sfx.cash);
    }
    else if (d.cos) {
      const color = root.querySelector<HTMLInputElement>(`[data-color="${d.cos}"]`)?.value;
      const text = root.querySelector<HTMLInputElement>(`[data-text="${d.cos}"]`)?.value;
      const choice = { ...(color ? { color: parseInt(color.slice(1), 16) } : {}), ...(text !== undefined ? { text } : {}) };
      const owned = kit.cosmetics.includes(d.cos);
      report(owned ? equipCosmetic(kit, weapon, d.cos, choice) : buyCosmetic(kit, wallet, weapon, d.cos, choice), owned ? sfx.latch : sfx.cash);
    }
  });

  // The barrel slider: live while dragging, saved when let go.
  root.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.barrel === undefined || !isGun(tab)) return;
    const r = setBarrel(kit, tab, Number(el.value));
    preview = null;
    const msg = root.querySelector('.msg');
    if (msg) msg.textContent = r.ok ? '' : r.reason;
    refreshLive(tab);
  });
  root.addEventListener('change', (e) => {
    if ((e.target as HTMLInputElement).dataset.barrel !== undefined) save();
  });

  render();
}
