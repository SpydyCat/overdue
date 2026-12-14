// Draw the floor plans in LEVELS.md as SVG pictures in docs/levels/, and check them:
//   node scripts/render-levels.mjs
// A plan is a fenced block whose info string is "plan <id> <title>": the map rows, a blank line,
// then the key, one "<digit> <room name>" per line. The legend is at the top of LEVELS.md.
// The check: every row the same width, only legend characters, one start, and every tile you can
// stand on reachable from the start (a sealed-off room is a mistake). Nothing here is game code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOLID = new Set(['#', '=', '%', '~', ':']);
const TERRAIN = new Set(['#', '=', '.', ',', '_', '%', '~', ':']);
const OPENINGS = new Set(['D', 'L', 'S', 'W', 'U']);
const MARKERS = new Set(['P', 'Q', 'X', 'O', 'g', 'k', 'M', 'H', 'R', 'z', 'd', 'v', 'C', 'K', 'F', 'A', 'c', '!']);
const OUTDOOR = new Set([',', '_', 'P', 'Q', 'X']);

/** Every plan in a markdown text. */
export function parseLevels(md) {
  const plans = [];
  const re = /^```plan (\S+) ?(.*)\r?\n([\s\S]*?)^```/gm;
  for (let m; (m = re.exec(md)); ) {
    const [, id, title, body] = m;
    const lines = body.replace(/\r/g, '').split('\n');
    const blank = lines.findIndex((l) => l.trim() === '');
    const rows = blank < 0 ? lines : lines.slice(0, blank);
    const key = {};
    for (const l of blank < 0 ? [] : lines.slice(blank + 1)) {
      const k = /^\s*(\d)\s+(.+?)\s*$/.exec(l);
      if (k) key[k[1]] = k[2];
    }
    plans.push({ id, title: title.trim(), rows, key });
  }
  return plans;
}

/** Problems with a plan (empty if none). */
export function checkPlan(p) {
  const out = [];
  const w = p.rows[0]?.length ?? 0;
  p.rows.forEach((r, y) => {
    if (r.length !== w) out.push(`row ${y} is ${r.length} wide, expected ${w}`);
    [...r].forEach((ch, x) => {
      if (!TERRAIN.has(ch) && !OPENINGS.has(ch) && !MARKERS.has(ch) && !/\d/.test(ch)) out.push(`unknown "${ch}" at ${x},${y}`);
      if (/\d/.test(ch) && !p.key[ch]) out.push(`label ${ch} at ${x},${y} is not in the key`);
    });
  });
  for (const d of Object.keys(p.key)) if (!p.rows.some((r) => r.includes(d))) out.push(`key ${d} is not on the map`);
  const at = (ch) => p.rows.flatMap((r, y) => [...r].map((c, x) => (c === ch ? [x, y] : null)).filter(Boolean));
  const starts = [...at('P'), ...at('Q')];
  if (at('P').length !== 1) out.push(`needs one start P, has ${at('P').length}`);
  if (!starts.length) return out;
  const seen = new Set(starts.map(([x, y]) => `${x},${y}`));
  const todo = [...starts];
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, ch = p.rows[ny]?.[nx];
      if (ch === undefined || SOLID.has(ch) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      todo.push([nx, ny]);
    }
  }
  const cut = [];
  p.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (!SOLID.has(ch) && !seen.has(`${x},${y}`)) cut.push(`${x},${y}`); }));
  if (cut.length) out.push(`${cut.length} tiles can't be reached from the start, e.g. ${cut.slice(0, 6).join(' ')}`);
  return out;
}

/** Doors and gaps from outdoor ground into the building: the ways in. */
export function entrances(p) {
  const out = [];
  p.rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (!OPENINGS.has(ch)) return;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => p.rows[y + dy]?.[x + dx]);
    if (n.some((c) => OUTDOOR.has(c)) && n.some((c) => c === '.' || MARKERS.has(c) || /\d/.test(c ?? ''))) out.push(`${ch} ${x},${y}`);
  }));
  return out;
}

// ---------------------------------------------------------------- drawing

const T = 14; // px per tile
const COLORS = {
  '#': '#2b2f36', '=': '#7a6550', '.': '#ddd6c6', ',': '#6f8456', '_': '#8d9299', '%': '#4c5b6b', '~': '#3f73a3', ':': '#bfe3ef',
  D: '#9b6a3a', L: '#e0b020', S: '#2fb3c8', W: '#e05d5d', U: '#8b6f47',
};
const MARK = {
  g: ['#d64545', ''], k: ['#d64545', 'k'], M: ['#d64545', 'M'], H: ['#d64545', 'H'], R: ['#d64545', 'R'],
  z: ['#9a5c5c', 'z'], d: ['#8a5a2b', 'd'], v: ['#9aa3ad', ''], C: ['#2f7fd6', 'C'], K: ['#2f7fd6', 'K'],
  F: ['#e3a21a', 'F'], A: ['#3c8d4f', 'A'], c: ['#5b4636', 'c'], '!': ['#b04ad6', '!'],
};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** What a marker or label stands on, from the tiles around it. */
function groundUnder(rows, x, y) {
  const count = {};
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const c = rows[y + dy]?.[x + dx];
    if (c === '.' || c === ',' || c === '_') count[c] = (count[c] ?? 0) + 1;
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '.';
}

export function renderSvg(p) {
  const h = p.rows.length, w = p.rows[0].length, top = 26;
  const s = [];
  s.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * T}" height="${h * T + top}" font-family="Segoe UI, Arial, sans-serif">`);
  s.push(`<rect width="100%" height="100%" fill="#16181c"/>`);
  s.push(`<text x="6" y="18" fill="#e8e8e8" font-size="15" font-weight="600">${esc(p.title || p.id)}</text>`);
  s.push(`<g transform="translate(0 ${top})">`);
  const labels = [];
  p.rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const X = x * T, Y = y * T;
    const base = COLORS[ch] ? ch : groundUnder(p.rows, x, y);
    s.push(`<rect x="${X}" y="${Y}" width="${T}" height="${T}" fill="${COLORS[base]}"/>`);
    if (ch === '%') s.push(`<rect x="${X + 1}" y="${Y + 1}" width="${T - 2}" height="${T - 2}" fill="none" stroke="#3a4552"/>`);
    if (ch === ':') s.push(`<rect x="${X}" y="${Y + T / 2 - 1}" width="${T}" height="2" fill="#7fb6c9"/>`);
    if (ch === 'P' || ch === 'Q' || ch === 'X') {
      s.push(`<rect x="${X + 1}" y="${Y + 1}" width="${T - 2}" height="${T - 2}" rx="2" fill="${ch === 'X' ? '#2e9e5b' : '#3b82c4'}"/>`);
      s.push(`<text x="${X + T / 2}" y="${Y + T - 3}" font-size="10" font-weight="700" fill="#fff" text-anchor="middle">${ch}</text>`);
    } else if (ch === 'O') {
      s.push(`<circle cx="${X + T / 2}" cy="${Y + T / 2}" r="6" fill="#f2c230" stroke="#6b4e00"/>`);
      s.push(`<text x="${X + T / 2}" y="${Y + T - 3}" font-size="9" font-weight="700" fill="#3a2a00" text-anchor="middle">O</text>`);
    } else if (MARK[ch]) {
      const [col, letter] = MARK[ch];
      s.push(`<circle cx="${X + T / 2}" cy="${Y + T / 2}" r="${letter ? 6 : 4.5}" fill="${col}" stroke="#1b1e23" stroke-width="0.8"/>`);
      if (letter) s.push(`<text x="${X + T / 2}" y="${Y + T - 4}" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">${esc(letter)}</text>`);
    } else if (/\d/.test(ch)) labels.push([X + T / 2, Y + T / 2, p.key[ch] ?? ch, base]);
  }));
  for (const [x, y, name, base] of labels) {
    const dark = base === '.';
    s.push(`<text x="${x}" y="${y + 4}" font-size="11" font-weight="700" text-anchor="middle" paint-order="stroke" stroke="${dark ? '#ffffff' : '#16181c'}" stroke-width="3" fill="${dark ? '#1b1e23' : '#ffffff'}">${esc(name)}</text>`);
  }
  s.push('</g></svg>');
  return s.join('\n');
}

export function renderLegend() {
  const items = [
    ['#', 'Wall'], ['=', 'Furniture, counters, shelves'], ['.', 'Floor'], [',', 'Ground'], ['_', 'Paving, road, terrace'],
    ['%', 'Outdoor cover: cars, bins, containers'], ['~', 'Water'], [':', 'Glass, fence, bars: see through it'],
    ['D', 'Door'], ['L', 'Locked door'], ['S', 'Security door (keycard)'], ['W', 'Window you can climb through'], ['U', 'Crawl gap'],
    ['P', 'Start'], ['Q', 'Second start'], ['X', 'Extraction'], ['O', 'Objective'], ['g', 'Guard'], ['k', 'Guard with the keycard'],
    ['M', 'Marksman'], ['H', 'Heavy'], ['R', 'Riot shield'], ['z', 'Sleeping guard'], ['d', 'Dog'], ['v', 'Civilian'],
    ['C', 'Camera'], ['K', 'Camera console'], ['F', 'Fuse box or generator'], ['A', 'Gun locker or armory'], ['c', 'Hide spot'], ['!', 'Scripted moment'],
  ];
  const per = Math.ceil(items.length / 2);
  const rows = items.map(([ch, name], i) => {
    const col = Math.floor(i / per), row = i % per;
    const plan = { rows: [`..${ch}..`], key: {} };
    const svg = renderSvg({ ...plan, id: '', title: '' }).replace(/^[\s\S]*?<g transform="translate\(0 26\)">/, '').replace(/<\/g><\/svg>$/, '');
    return `<g transform="translate(${col * 300 + 8} ${row * 20 + 8})"><g transform="translate(${-2 * T} 0)"><clipPath id="c${i}"><rect x="${2 * T}" width="${T}" height="${T}"/></clipPath><g clip-path="url(#c${i})">${svg}</g></g><text x="${T + 8}" y="11" font-size="12" fill="#e8e8e8">${esc(name)}</text></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${per * 20 + 16}" font-family="Segoe UI, Arial, sans-serif"><rect width="100%" height="100%" fill="#16181c"/>${rows.join('')}</svg>`;
}

// ---------------------------------------------------------------- main

const here = fileURLToPath(import.meta.url);
if (path.resolve(process.argv[1] ?? '') === here) {
  const root = path.resolve(path.dirname(here), '..');
  const md = fs.readFileSync(path.join(root, 'LEVELS.md'), 'utf8');
  const plans = parseLevels(md);
  const dir = path.join(root, 'docs', 'levels');
  fs.mkdirSync(dir, { recursive: true });
  let bad = 0;
  for (const p of plans) {
    const problems = checkPlan(p);
    if (problems.length) bad++;
    console.log(`${p.id}: ${p.rows[0].length} x ${p.rows.length}, ways in: ${entrances(p).length}${problems.map((m) => `\n  ! ${m}`).join('')}`);
    fs.writeFileSync(path.join(dir, `${p.id}.svg`), renderSvg(p));
  }
  fs.writeFileSync(path.join(dir, 'legend.svg'), renderLegend());
  console.log(`${plans.length} plans drawn in docs/levels/${bad ? `, ${bad} with problems` : ''}`);
  process.exitCode = bad ? 1 : 0;
}
