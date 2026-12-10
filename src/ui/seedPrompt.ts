import { UI_CURSOR } from '../data/art';
import { BUILDING_TYPES, SETTING_NAMES } from '../data/buildingTypes';
import { DIFFICULTIES, MISSION_PARAMS, MISSION_TYPES, type DifficultyCode, type MissionCode } from '../data/missionTags';
import { buildingFor } from '../buildingFor';
import type { BuildingSize } from '../logic/building';
import { randomSeed } from '../logic/rng';
import { baseCode, formatSeed, parseSeedString, type SeedInfo } from '../logic/seed';

// Map setup: a small DOM overlay for picking a single map. The seed box is the source of truth
// and can be typed or pasted; the controls below edit its tags, and "New building" rolls a fresh
// code that matches the building filters. The layout still comes from the code alone, so the
// filters only choose which code you get. Lives outside the canvas so text editing works.

export interface SeedPromptOptions {
  current: string;
  /** Return an error message to keep the prompt open, or null to accept. */
  submit(text: string): string | null;
  close(): void;
}

const SIZES: BuildingSize[] = ['Small', 'Medium', 'Large'];
const COLORS: Record<DifficultyCode, string> = {
  RKE: '#8fd0ff',
  ESY: '#6fdc6f',
  MDM: '#ffd34d',
  HRD: '#ffa23d',
  VTR: '#ff7a45',
  PSB: '#ff5555',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

const BTN = 'font:13px monospace;padding:5px 9px;background:#2a2e36;color:#d8dde6;border:1px solid #5a5f6b;cursor:inherit';
const SELECT = 'font:13px monospace;padding:4px 6px;background:#111;color:#fff;border:1px solid #888';

export function openSeedPrompt(opts: SeedPromptOptions): void {
  const parsed = parseSeedString(opts.current);
  let seed: SeedInfo = parsed.ok ? parsed.seed : { base: baseCode(randomSeed()), difficulty: 'MDM', mission: 'SSNT', params: [] };

  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  const box = el('div', 'background:#1b1d22;border:1px solid #5a5f6b;padding:18px 20px;color:#d8dde6;width:560px;max-width:calc(100vw - 32px);box-sizing:border-box');
  const heading = el('div', 'font-size:18px;margin-bottom:12px;color:#fff', 'Play a map');
  const row = (label: string) => {
    const r = el('div', 'display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap');
    r.append(el('div', 'width:92px;color:#8b93a1;font-size:12px', label));
    box.append(r);
    return r;
  };

  // Seed text
  const input = el('input', 'flex:1;min-width:0;box-sizing:border-box;font:16px monospace;padding:6px 8px;background:#111;color:#fff;border:1px solid #888;text-transform:uppercase');
  input.spellcheck = false;
  const error = el('div', 'margin-top:6px;color:#ff6b6b;min-height:1em;font-size:12px');

  box.append(heading);
  const seedRow = row('Seed');
  seedRow.append(input);
  box.append(error);

  // Difficulty
  const diffRow = row('Difficulty');
  const diffButtons = (Object.keys(DIFFICULTIES) as DifficultyCode[]).map((code) => {
    const b = el('button', BTN, DIFFICULTIES[code]);
    b.addEventListener('click', () => update({ difficulty: code }));
    diffRow.append(b);
    return { code, b };
  });

  // Mission
  const missionRow = row('Mission');
  const mission = el('select', SELECT);
  for (const [code, m] of Object.entries(MISSION_TYPES)) mission.append(new Option(`${m.name} (${code})`, code));
  mission.addEventListener('change', () => update({ mission: mission.value as MissionCode }));
  missionRow.append(mission);

  // Modifiers
  const paramRow = row('Modifiers');
  const paramBoxes = Object.entries(MISSION_PARAMS).map(([code, name]) => {
    const label = el('label', 'display:flex;align-items:center;gap:4px;font-size:13px;cursor:inherit');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.addEventListener('change', () => {
      const params = paramBoxes.filter((p) => p.cb.checked).map((p) => p.code).sort();
      update({ params });
    });
    label.append(cb, document.createTextNode(name));
    paramRow.append(label);
    return { code, cb };
  });

  // Building filters and reroll
  const buildRow = row('Building');
  const typeSel = el('select', SELECT);
  typeSel.append(new Option('Any type', ''));
  for (const t of BUILDING_TYPES) typeSel.append(new Option(t.name, t.id));
  const sizeSel = el('select', SELECT);
  sizeSel.append(new Option('Any size', ''));
  for (const s of SIZES) sizeSel.append(new Option(s, s));
  const reroll = el('button', BTN, 'New building');
  reroll.addEventListener('click', () => newBuilding());
  typeSel.addEventListener('change', () => newBuilding());
  sizeSel.addEventListener('change', () => newBuilding());
  buildRow.append(typeSel, sizeSel, reroll);

  const preview = el('div', 'margin-top:14px;padding:8px 10px;background:#111;border:1px solid #333;font-size:13px;color:#d8dde6;min-height:2.6em;white-space:pre-wrap');
  box.append(preview);

  const actions = el('div', 'display:flex;justify-content:flex-end;gap:8px;margin-top:14px');
  const cancel = el('button', BTN, 'Cancel (Esc)');
  const play = el('button', `${BTN};background:#2f5a34;border-color:#6fdc6f;color:#fff`, 'Play (Enter)');
  actions.append(cancel, play);
  const hint = el('div', 'margin-top:8px;font-size:11px;color:#6b7280', 'The code decides the building. Change tags freely and keep the same layout.');
  box.append(actions, hint);
  overlay.append(box);
  document.body.append(overlay);

  /** Reflect the seed in the controls and the preview (not the text box, which may be mid-edit). */
  function render(): void {
    for (const { code, b } of diffButtons) {
      const on = code === seed.difficulty;
      b.style.background = on ? '#3a4250' : '#2a2e36';
      b.style.borderColor = on ? COLORS[code] : '#5a5f6b';
      b.style.color = on ? COLORS[code] : '#d8dde6';
    }
    mission.value = seed.mission;
    for (const p of paramBoxes) p.cb.checked = seed.params.includes(p.code);
    describe();
  }

  function describe(): void {
    try {
      const b = buildingFor(seed);
      const civ = b.data.civilians?.length ? `${b.data.civilians.length} civilians` : 'no civilians';
      const dogs = b.data.guards.filter((g) => g.tier === 'dog').length;
      const note = BUILDING_TYPES.find((t) => t.id === b.type)?.note;
      preview.textContent =
        `${b.typeName} · ${b.size} (${b.cols}x${b.rows} cells, ${b.rooms.length} rooms)` +
        `${b.site ? ` · ${SETTING_NAMES[b.site.setting]}${b.site.road ? ', by the road' : ''}` : ''}\n` +
        `${b.data.guards.filter((g) => g.tier !== 'dog').length} guards${dogs ? ` + ${dogs} dogs` : ''} · ${civ} · ${b.entrances.length} ways in` +
        `${note ? `
${note}` : ''}`;
    } catch (e) {
      preview.textContent = `Could not build this map: ${(e as Error).message}`;
    }
  }

  function update(change: Partial<SeedInfo>): void {
    seed = { ...seed, ...change };
    error.textContent = '';
    input.value = formatSeed(seed);
    render();
  }

  /** Roll codes until one matches the type and size filters. */
  function newBuilding(): void {
    const type = typeSel.value;
    const size = sizeSel.value;
    const n = randomSeed();
    for (let i = 0; i < 400; i++) {
      const base = baseCode(n + i * 2654435761);
      const b = buildingFor({ ...seed, base });
      if ((!type || b.type === type) && (!size || b.size === size)) {
        update({ base });
        return;
      }
    }
    error.textContent = 'No building found with that type and size. Try another combination.';
  }

  const done = () => {
    overlay.remove();
    opts.close();
  };
  const submit = () => {
    const err = opts.submit(input.value);
    if (err) error.textContent = err;
    else done();
  };

  input.addEventListener('input', () => {
    const p = parseSeedString(input.value);
    if (p.ok) {
      seed = p.seed;
      error.textContent = '';
      render();
    } else error.textContent = p.error;
  });
  // Stop keys reaching Phaser, which listens on window and would swallow WASD etc.
  overlay.addEventListener('keyup', (e) => e.stopPropagation());
  overlay.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') done();
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) submit();
  });
  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) done();
  });
  cancel.addEventListener('click', done);
  play.addEventListener('click', submit);

  input.value = formatSeed(seed);
  render();
  input.focus();
  input.select();
}
