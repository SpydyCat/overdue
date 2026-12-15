// The gun on the workbench, drawn from its parts as an SVG side view (placeholder art: plain
// shapes), with a clickable label on every part. There is one gun, so one drawing: stock, layout,
// barrel length and every part change it, and a short stockless build reads as a pistol while a
// stocked long one reads as a rifle. Clicking a part or its label picks that slot (data-slot); the
// workbench lists the options for it.
import { AMMO_VARIANTS } from '../data/calibers';
import { COSMETIC, PART, RIFLE_LAYOUTS, SLOT_NAMES, type Slot } from '../data/weaponParts';
import { cosmeticIn } from '../logic/kit';
import { buildCaliber, overallLength, type Build } from '../logic/weapons';

const W = 960;
const H = 340;
const STEEL = '#4a4e55';
const DARK = '#1b1d21';
const FURNITURE: Record<string, string> = { polymer: '#1f2023', walnut: '#6b4226', laminate: '#8a6a45', carbon: '#2d2f36', rubber: '#2a2a2a' };

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Anchor {
  slot: string;
  x: number;
  y: number;
  side: 'top' | 'bottom';
  title: string;
  value: string;
}

/** Draws in inches along the gun: x(i) is the screen x of a point i inches from the rear. */
class Pen {
  out: string[] = [];
  x0: number;
  scale: number;
  selected: string;
  constructor(x0: number, scale: number, selected: string) {
    this.x0 = x0;
    this.scale = scale;
    this.selected = selected;
  }
  x(i: number): number {
    return this.x0 + i * this.scale;
  }
  /** A clickable part group. */
  part(slot: string, body: string): void {
    this.out.push(`<g class="wp-part${slot === this.selected ? ' on' : ''}" data-slot="${slot}">${body}</g>`);
  }
  rect(i0: number, i1: number, y0: number, y1: number, fill: string, extra = ''): string {
    return `<rect x="${this.x(i0).toFixed(1)}" y="${y0}" width="${Math.max(1, (i1 - i0) * this.scale).toFixed(1)}" height="${y1 - y0}" fill="${fill}" ${extra}/>`;
  }
  poly(pts: [number, number][], fill: string, extra = ''): string {
    return `<polygon points="${pts.map(([i, y]) => `${this.x(i).toFixed(1)},${y}`).join(' ')}" fill="${fill}" ${extra}/>`;
  }
}

/** The SVG for a build. `selected` is the slot whose options are open. */
export function weaponPicture(b: Build, selected: string): string {
  const finishId = cosmeticIn(b, 'finish').id;
  const finish = COSMETIC[finishId]?.color ?? 0x222222;
  const furnitureId = cosmeticIn(b, 'furniture').id.split('_').pop()!;
  const colors = { finish: hex(finish), furniture: FURNITURE[furnitureId] ?? FURNITURE.polymer };
  const { pen, anchors, zoom } = drawGun(b, selected, colors);
  const cal = buildCaliber(b);
  anchors.push({ slot: 'ammo', x: W - 200, y: 0, side: 'bottom', title: 'Ammo', value: `${cal.name} ${AMMO_VARIANTS[b.ammo].short}` });
  anchors.push({ slot: 'cosmetics', x: W - 60, y: 0, side: 'bottom', title: 'Cosmetics', value: COSMETIC[finishId]?.name ?? 'Finish' });
  return `<svg class="wp" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#1c2027"/>
    <g opacity="0.06" stroke="#fff">${Array.from({ length: 24 }, (_, i) => `<line x1="${i * 40}" y1="60" x2="${i * 40}" y2="${H - 60}"/>`).join('')}</g>
    <g stroke="#6f7784" stroke-width="${(1 / zoom).toFixed(2)}" transform="translate(${W / 2},${BORE}) scale(${zoom}) translate(${-W / 2},${-BORE})">${pen.out.join('\n')}</g>
    ${labels(anchors, selected)}
  </svg>`;
}

/** Labels in a row above and below the gun, each with a leader line to its part, pushed apart so they never overlap. */
function labels(anchors: Anchor[], selected: string): string {
  const boxW = 126;
  const boxH = 38;
  const out: string[] = [];
  for (const side of ['top', 'bottom'] as const) {
    const row = anchors.filter((a) => a.side === side).sort((p, q) => p.x - q.x);
    const xs: number[] = [];
    for (const a of row) xs.push(Math.max(a.x - boxW / 2, xs.length ? xs[xs.length - 1] + boxW + 6 : 6));
    // Pull back from the right edge if the row ran off it.
    for (let i = xs.length - 1; i >= 0; i--) {
      const limit = i === xs.length - 1 ? W - 6 - boxW : xs[i + 1] - boxW - 6;
      xs[i] = Math.min(xs[i], limit);
    }
    const y = side === 'top' ? 6 : H - boxH - 6;
    row.forEach((a, i) => {
      const lx = xs[i];
      const ly = side === 'top' ? y + boxH : y;
      const on = a.slot === selected;
      const leader = a.y ? `<line x1="${lx + boxW / 2}" y1="${ly}" x2="${a.x}" y2="${a.y}" class="wp-lead"/><circle cx="${a.x}" cy="${a.y}" r="3" class="wp-dot"/>` : '';
      out.push(`<g class="wp-label${on ? ' on' : ''}" data-slot="${a.slot}">${leader}
        <rect x="${lx}" y="${y}" width="${boxW}" height="${boxH}" rx="3"/>
        <text x="${lx + 8}" y="${y + 15}" class="wp-t">${esc(a.title.toUpperCase())}</text>
        <text x="${lx + 8}" y="${y + 30}" class="wp-v">${esc(a.value.length > 17 ? `${a.value.slice(0, 16)}…` : a.value)}</text></g>`);
    });
  }
  return out.join('\n');
}

const partName = (b: Build, slot: Slot) => PART[b.parts[slot]].name;

const BORE = 160; // y of the bore line
const PX_PER_IN = 20; // drawing scale, the same for every gun so nothing stretches
const MAX_ZOOM = 1; // never zoom in (a short gun's grip and magazine would leave the frame); very long guns shrink evenly to fit

function drawGun(b: Build, selected: string, col: { finish: string; furniture: string }): { pen: Pen; anchors: Anchor[]; zoom: number } {
  const oal = overallLength(b);
  // Fit the whole gun (plus a little room) across the picture; small guns are drawn larger.
  // Always the same inches-to-pixels scale, so nothing stretches as the barrel changes; the whole
  // picture is zoomed out evenly (both directions) if a very long gun would not fit.
  const scale = PX_PER_IN;
  const zoom = Math.min(MAX_ZOOM, 760 / (Math.max(oal, 8) * scale));
  const pen = new Pen((W - oal * scale) / 2, scale, selected);
  const anchors: Anchor[] = [];
  const bore = 160;
  const stockIn = PART[b.parts.stock].stockIn ?? 0;
  const bull = b.layout === 'bullpup';
  const inGrip = b.layout === 'grip';
  const onTop = b.layout === 'top';
  const recIn = RIFLE_LAYOUTS[b.layout].receiverIn;
  const cal = buildCaliber(b);
  const shell = cal.family === 'shotgun';
  const big = cal.family === 'rifle' || shell;
  const revolver = !!PART[b.parts.magazine].mag?.cylinder;
  const L = b.barrelIn;
  // Where things sit: the receiver starts after the stock (a bullpup's sits inside it).
  const r0 = bull ? Math.max(0, stockIn - 6) : stockIn;
  const r1 = bull ? stockIn : stockIn + recIn;
  const c0 = r1; // chamber / start of the barrel
  const handgun = !stockIn && L <= 8;
  const recTop = bore - (big ? 18 : 22);
  const recBot = bore + (big ? 18 : 12);
  const u = scale / 19; // pixels per inch relative to the old rifle drawing, for fixed-size details
  const topMag = onTop ? (revolver ? (big ? 22 : 18) : big ? 16 : 12) : 0; // a top magazine (or cylinder) lifts the sights above it

  // ---- stock
  const stock = b.parts.stock;
  let s = '';
  if (stockIn) {
    const sx = bull ? r0 : stockIn;
    if (stock === 'stk_skeleton') s += `<polyline points="${pen.x(sx)},${recTop + 4} ${pen.x(0.4)},${recTop} ${pen.x(0.4)},${bore + 36} ${pen.x(sx)},${bore + 16}" fill="none" stroke="${STEEL}" stroke-width="6"/>`;
    else if (stock === 'stk_folding') s += pen.rect(0.6, sx, recTop + 6, recTop + 12, STEEL) + pen.rect(0.6, sx, bore + 14, bore + 20, STEEL) + pen.rect(0.2, 0.8, recTop + 2, bore + 32, col.furniture);
    else if (stock === 'stk_brace') s += pen.rect(0.6, sx, bore - 2, bore + 6, STEEL) + pen.rect(0, 0.9, bore - 14, bore + 30, col.furniture, 'rx="4"');
    else {
      const tall = stock === 'stk_precision';
      s += pen.poly([[sx, recTop + 2], [0.3, tall ? recTop - 10 : recTop], [0, tall ? recTop - 10 : recTop], [0, bore + 38], [sx, bore + 20]], col.furniture);
      if (stock === 'stk_padded') s += pen.rect(-0.8, 0, recTop, bore + 38, '#3b2b26');
    }
  }
  pen.part('stock', s || pen.rect(r0 - 0.3, r0, bore - 6, bore + 6, 'transparent'));
  anchors.push({ slot: 'stock', x: pen.x(stockIn ? stockIn / 2 : r0), y: bore + 30, side: 'bottom', title: SLOT_NAMES.stock, value: partName(b, 'stock') });

  // ---- barrel (behind the handguard)
  const prof = b.parts.barrel;
  const th = (shell ? 7 : prof === 'bar_heavy' ? 7 : 4) * Math.min(1.4, Math.max(0.8, u));
  let bar = pen.rect(c0, c0 + L, bore - th, bore + th, STEEL);
  if (prof === 'bar_long') for (let i = c0 + 3; i < c0 + L - 1; i += 1.5) bar += pen.rect(i, i + 0.9, bore - 1, bore + 1, DARK);
  pen.part('barrel', bar);
  // A handguard on a long barrel. A short barrel on a stocked gun stays bare until something hangs
  // under it, then gets a stubby handguard to mount on (a slide carries a handgun's attachments).
  const hung = b.parts.underbarrel !== 'ub_none' || b.parts.rail !== 'rail_none';
  const hgLen = L >= 8 ? Math.max(3, Math.min(13, L * 0.6)) : !handgun && hung ? Math.min(L - 0.5, Math.max(2, L * 0.75)) : 0;
  anchors.push({ slot: 'barrel', x: pen.x(c0 + Math.max(hgLen + 1, L * 0.85)), y: bore - th, side: 'top', title: SLOT_NAMES.barrel, value: `${partName(b, 'barrel').replace(' profile', '')} ${L} in` });

  // ---- receiver (the action), handguard
  let r = '';
  if (handgun) {
    // A slide over the barrel.
    r += pen.rect(r0 - 0.2, c0 + L, recTop, bore + 4, col.finish, 'rx="3"');
    for (let i = r0; i < r0 + 1.2; i += 0.25) r += pen.rect(i, i + 0.1, recTop + 4, bore, DARK);
  } else {
    r += pen.rect(r0, r1 + 0.5, recTop, recBot, col.finish, 'rx="3"');
    r += pen.rect(r1 - 1.6, r1 - 0.2, recTop + 6, recTop + 14, DARK); // ejection port
  }
  if (hgLen) r += pen.rect(c0 + 0.5, c0 + 0.5 + hgLen, bore - 11, bore + 13, col.furniture);
  if (b.parts.action === 'act_pump') r += pen.rect(c0 + 1, c0 + Math.min(L - 1, 6), bore + 6, bore + 18, col.furniture, 'rx="3"');
  r += pen.rect(r0 + 0.3, Math.max(r1, c0 + hgLen), recTop - 4, recTop, STEEL); // top rail
  pen.part('action', r);
  anchors.push({ slot: 'action', x: pen.x(r0 + (r1 - r0) * 0.3), y: recTop, side: 'top', title: SLOT_NAMES.action, value: partName(b, 'action') });
  anchors.push({ slot: 'chambering', x: pen.x(r1 - 0.9), y: recTop + 10, side: 'top', title: SLOT_NAMES.chambering, value: partName(b, 'chambering') });

  // ---- grip: under the receiver, ahead of the magazine on a bullpup, at the back of a short receiver
  const grip = b.parts.grip;
  const gx = bull ? r1 + 0.5 : handgun ? r0 + 0.3 : recIn < 6 ? r0 + 0.5 : r1 - 4.6;
  const gLen = grip === 'grip_compact' ? 52 : 72;
  let g = pen.poly([[gx, recBot], [gx + 1.5, recBot], [gx + 1.1, recBot + gLen], [gx - 0.5, recBot + gLen]], col.furniture);
  if (grip === 'grip_magwell') g += pen.poly([[gx - 0.6, recBot + gLen - 6], [gx + 1.3, recBot + gLen - 6], [gx + 1.4, recBot + gLen + 2], [gx - 0.7, recBot + gLen + 2]], STEEL);
  if (grip === 'grip_twohand' || grip === 'grip_comp') g += pen.poly([[gx + 1.5, recBot], [gx + 2.2, recBot], [gx + 1.9, recBot + 22]], col.furniture);
  g += `<path d="M${pen.x(gx + 1.6)},${recBot} q${scale * 1.2},28 ${scale * 2.4},0" fill="none" stroke="${col.finish}" stroke-width="3"/>`; // trigger guard
  pen.part('grip', g);
  anchors.push({ slot: 'grip', x: pen.x(gx + 0.6), y: recBot + 40, side: 'bottom', title: SLOT_NAMES.grip, value: partName(b, 'grip') });

  // ---- magazine: up the grip, behind the grip on a bullpup, flat on top, or in front of the grip
  const mag = PART[b.parts.magazine];
  const cap = mag.mag?.capacity ?? 30;
  let m = '';
  const mw = shell ? 2.2 : big ? 1.6 : 1.3;
  const mx = onTop ? r0 + 0.3 : inGrip ? gx - 0.2 : bull ? r0 + 1 : r1 - 2.9;
  const top = onTop ? recTop - 4 - topMag : inGrip ? recBot + gLen - 4 : recBot;
  // A revolver cylinder: in line with the bore ahead of the trigger, behind the grip on a bullpup, or
  // lying above the receiver (the barrel then fires from below it).
  const cylX = onTop ? r0 + 0.3 : bull ? r0 + 1 : r1 - 2.2;
  const cylTop = onTop ? recTop - 4 - topMag : recTop - 4;
  const cylBot = onTop ? recTop - 4 : recBot + 4;
  if (revolver) {
    const len = shell ? 3 : 2.2;
    m += pen.rect(cylX, cylX + len, cylTop, cylBot, STEEL, 'rx="6"');
    for (let i = cylX + 0.2; i < cylX + len - 0.2; i += 0.5) m += pen.rect(i, i + 0.15, cylTop + 4, cylBot - 4, DARK);
    pen.part('magazine', m);
  } else if (onTop) {
    // Lying flat along the receiver, rounds feeding down at the back.
    const len = Math.min(16, 3 + cap * (mag.mag?.sides ? 0.2 : 0.18)) * (shell ? 1.3 : 1);
    m += pen.rect(mx, mx + len, top, top + topMag, DARK, `rx="3" stroke="${STEEL}"`);
    if (mag.mag?.sides) m += pen.rect(mx, mx + len, top - topMag * 0.6, top, DARK, `rx="3" stroke="${STEEL}"`);
    pen.part('magazine', m);
  } else if (!revolver) {
    if (b.parts.magazine === 'mag_50' || b.parts.magazine === 'mag_75') {
      const rad = b.parts.magazine === 'mag_75' ? 40 : 32;
      m += pen.rect(mx, mx + mw, top, top + 12, DARK) + `<circle cx="${pen.x(mx + mw / 2)}" cy="${top + rad + 10}" r="${rad}" fill="${DARK}" stroke="${STEEL}"/>`;
    } else if (b.parts.magazine === 'mag_belt') {
      m += pen.rect(mx - 1, mx + 2.6, top, top + 70, '#3a3f2a', 'rx="4"');
    } else {
      const h = Math.min(130, (inGrip ? 4 : 20) + cap * (inGrip ? 3 : 2.6));
      const lean = inGrip ? 0 : Math.min(1.6, cap / 25);
      const shape = (o: number) => pen.poly([[mx + o, top], [mx + mw + o, top], [mx + mw + o + lean, top + h], [mx + o + lean, top + h]], DARK, `stroke="${STEEL}"`);
      m += shape(0);
      if (mag.mag?.sides) m += shape(mw + 0.1);
    }
    pen.part('magazine', m);
  }
  anchors.push({
    slot: 'magazine',
    x: pen.x(revolver ? cylX + 1 : onTop ? mx + 1 : mx + mw / 2),
    y: revolver ? (onTop ? cylTop : cylBot) : onTop ? top : top + 20,
    side: onTop ? 'top' : 'bottom',
    title: `${SLOT_NAMES.magazine}${b.layout === 'front' ? '' : ` (${RIFLE_LAYOUTS[b.layout].name.toLowerCase()})`}`,
    value: partName(b, 'magazine'),
  });

  // ---- muzzle device
  const muzzle = PART[b.parts.muzzle];
  const mz = muzzle.muzzleIn ?? 0;
  const m0 = c0 + L;
  let d = '';
  const id = b.parts.muzzle;
  if (muzzle.suppressor) {
    const r2 = id === 'mz_suph' ? 15 : id === 'mz_sup' ? 12 : 10;
    d += pen.rect(m0, m0 + mz, bore - r2, bore + r2, '#2a2c30', 'rx="5"');
  } else if (id === 'mz_bayonet') {
    d += pen.poly([[m0 - 1.5, bore + 6], [m0 + 6, bore + 9], [m0 - 1.5, bore + 13]], '#b8bec4');
  } else if (mz > 0) {
    const r2 = id === 'mz_brake' ? 9 : id === 'mz_spreader' ? 10 : 7;
    d += pen.rect(m0, m0 + mz, bore - r2, bore + r2, id === 'mz_weight' ? STEEL : DARK);
    if (id !== 'mz_weight' && id !== 'mz_choke') for (let i = 0.4; i < mz - 0.2; i += 0.6) d += pen.rect(m0 + i, m0 + i + 0.25, bore - r2 + 2, bore + r2 - 2, '#55585e');
  }
  pen.part('muzzle', d || `<circle cx="${pen.x(m0)}" cy="${bore}" r="5" fill="none" stroke="${STEEL}" stroke-dasharray="2 2"/>`);
  anchors.push({ slot: 'muzzle', x: pen.x(m0 + Math.max(0.3, mz / 2)), y: bore - 10, side: 'top', title: SLOT_NAMES.muzzle, value: partName(b, 'muzzle') });

  // ---- optic on the top rail
  const optic = b.parts.optic;
  const ox = handgun ? r0 + 1.4 : bull ? r1 + 1.5 : r1 - 1;
  const railY = recTop - 4 - topMag;
  let o = '';
  const scope = (len: number, r2: number) =>
    pen.rect(ox - len / 2, ox + len / 2, railY - 14 - r2, railY - 14 + r2, DARK, 'rx="4"') +
    pen.rect(ox + len / 2 - 1.2, ox + len / 2, railY - 16 - r2, railY - 12 + r2, DARK) +
    pen.rect(ox - 0.6, ox + 0.6, railY - 10, railY, STEEL);
  if (optic === 'op_iron' || optic === 'op_night') {
    const front = Math.max(ox + 2, c0 + Math.min(L, hgLen || L) - 0.4);
    o += pen.rect(ox - 0.3, ox + 0.3, railY - 10, railY, STEEL) + pen.rect(front, front + 0.4, railY - 12, railY, STEEL);
    if (optic === 'op_night') o += `<circle cx="${pen.x(ox)}" cy="${railY - 6}" r="2" fill="#8fe388"/><circle cx="${pen.x(front + 0.2)}" cy="${railY - 8}" r="2" fill="#8fe388"/>`;
  } else if (optic === 'op_dot' || optic === 'op_reflex') {
    o += pen.rect(ox - 0.8, ox + 0.8, railY - 18, railY, DARK, 'rx="3"') + `<circle cx="${pen.x(ox)}" cy="${railY - 10}" r="2" fill="#ff4d4d"/>`;
    if (optic === 'op_reflex') o += pen.rect(ox - 0.5, ox + 0.6, railY - 16, railY - 6, '#3d6b7a');
  } else if (optic === 'op_holo') o += pen.rect(ox - 1.3, ox + 1.3, railY - 22, railY, DARK, 'rx="3"') + pen.rect(ox - 0.6, ox + 0.9, railY - 19, railY - 9, '#3d6b7a');
  else if (optic === 'op_2x') o += scope(5, 6);
  else if (optic === 'op_4x') o += scope(8, 7);
  else if (optic === 'op_8x') o += scope(11, 9);
  else if (optic === 'op_thermal') o += pen.rect(ox - 2.5, ox + 2.5, railY - 32, railY, '#2f3a2f', 'rx="4"') + pen.rect(ox + 2.5, ox + 3.1, railY - 26, railY - 6, '#7a2a2a');
  pen.part('optic', o);
  anchors.push({ slot: 'optic', x: pen.x(ox), y: railY - 18, side: 'top', title: SLOT_NAMES.optic, value: partName(b, 'optic') });

  // ---- underbarrel, under the handguard (or the front of the slide)
  const ub = b.parts.underbarrel;
  const ux = c0 + Math.max(0.5, Math.min((hgLen || L) - 1.5, 3.5));
  const uy = hgLen ? bore + 13 : bore + 4;
  let un = '';
  if (ub === 'ub_vert') un += pen.rect(ux, ux + 1, uy, uy + 48, col.furniture, 'rx="3"');
  else if (ub === 'ub_angled') un += pen.poly([[ux - 1.5, uy], [ux + 1, uy], [ux + 1, uy + 17]], col.furniture);
  else if (ub === 'ub_bipod') un += `<path d="M${pen.x(ux + 1)},${uy} l-28,62 M${pen.x(ux + 1)},${uy} l26,62" stroke="${STEEL}" stroke-width="5"/>`;
  pen.part('underbarrel', un || pen.rect(ux, ux + 1.5, uy, uy + 4, 'transparent'));
  anchors.push({ slot: 'underbarrel', x: pen.x(ux + 0.5), y: uy + (ub === 'ub_none' ? 0 : 12), side: 'bottom', title: SLOT_NAMES.underbarrel, value: partName(b, 'underbarrel') });

  // ---- rail accessory, near the front
  const rl = b.parts.rail;
  const rx = c0 + Math.max(0.5, (hgLen || L) - 2.4);
  const ry = hgLen ? bore + 13 : bore + 4;
  let ra = '';
  if (rl === 'rail_laser' || rl === 'rail_combo') ra += pen.rect(rx, rx + 1.2, ry, ry + 12, DARK) + `<line x1="${pen.x(rx + 1.2)}" y1="${ry + 6}" x2="${pen.x(rx + 4)}" y2="${ry + 6}" stroke="#ff4d4d" opacity="0.6"/>`;
  if (rl === 'rail_light' || rl === 'rail_combo') ra += pen.rect(rx + (rl === 'rail_combo' ? 1.25 : 0), rx + 2.2, ry, ry + 14, DARK, 'rx="3"') + pen.rect(rx + 2.05, rx + 2.2, ry + 1, ry + 13, '#fff1a8');
  pen.part('rail', ra || pen.rect(rx, rx + 1.2, ry, ry + 4, 'transparent'));
  anchors.push({ slot: 'rail', x: pen.x(rx + 0.8), y: ry + (rl === 'rail_none' ? 0 : 12), side: 'bottom', title: SLOT_NAMES.rail, value: partName(b, 'rail') });

  // Leader lines go to where each part ends up after the zoom.
  for (const a of anchors) {
    a.x = W / 2 + (a.x - W / 2) * zoom;
    a.y = BORE + (a.y - BORE) * zoom;
  }
  return { pen, anchors, zoom };
}
