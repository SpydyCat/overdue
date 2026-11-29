// The weapon on the workbench, drawn from its parts as an SVG side view (placeholder art: plain
// shapes), with a clickable label on every part. Barrel length, magazine layout and the parts all
// change the drawing, so you can see the build you are making. Clicking a part or its label picks
// that slot (data-slot); the workbench lists the options for it.
import { AMMO_VARIANTS } from '../data/calibers';
import { COSMETIC, PART, RIFLE_LAYOUTS, SLOT_NAMES } from '../data/weaponParts';
import { cosmeticIn } from '../logic/kit';
import { buildCaliber, type Build } from '../logic/weapons';

const W = 960;
const H = 340;
const STEEL = '#4a4e55';
const DARK = '#1b1d21';
const FURNITURE: Record<string, string> = { polymer: '#1f2023', walnut: '#6b4226', laminate: '#8a6a45', carbon: '#2d2f36', rubber: '#2a2a2a', wood: '#7a4a2a' };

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
  constructor(
    readonly x0: number,
    readonly scale: number,
    readonly selected: string,
  ) {}
  x(i: number): number {
    return this.x0 + i * this.scale;
  }
  /** Start a clickable part group. */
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
  const furnitureId = cosmeticIn(b, b.weapon === 'rifle' ? 'furniture' : 'grips').id.split('_').pop()!;
  const colors = { finish: hex(finish), furniture: FURNITURE[furnitureId] ?? FURNITURE.polymer };
  const { pen, anchors } = b.weapon === 'rifle' ? drawRifle(b, selected, colors) : drawPistol(b, selected, colors);
  const cal = buildCaliber(b);
  anchors.push({ slot: 'ammo', x: anchors.find((a) => a.slot === 'magazine')?.x ?? W / 2, y: 0, side: 'bottom', title: 'Ammo', value: `${cal.name} ${AMMO_VARIANTS[b.ammo].short}` });
  anchors.push({ slot: 'cosmetics', x: W - 80, y: 0, side: 'bottom', title: 'Cosmetics', value: COSMETIC[finishId]?.name ?? 'Finish' });
  return `<svg class="wp" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#1c2027"/>
    <g opacity="0.06" stroke="#fff">${Array.from({ length: 24 }, (_, i) => `<line x1="${i * 40}" y1="60" x2="${i * 40}" y2="${H - 60}"/>`).join('')}</g>
    <g stroke="#6f7784" stroke-width="1">${pen.out.join('\n')}</g>
    ${labels(anchors, selected)}
  </svg>`;
}

/** Labels in a row above and below the gun, each with a leader line to its part, pushed apart so they never overlap. */
function labels(anchors: Anchor[], selected: string): string {
  const boxW = 136;
  const boxH = 38;
  const out: string[] = [];
  for (const side of ['top', 'bottom'] as const) {
    const row = anchors.filter((a) => a.side === side).sort((p, q) => p.x - q.x);
    const xs: number[] = [];
    for (const a of row) xs.push(Math.max(a.x - boxW / 2, (xs.length ? xs[xs.length - 1] + boxW + 6 : 6)));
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
        <text x="${lx + 8}" y="${y + 30}" class="wp-v">${esc(a.value.length > 19 ? `${a.value.slice(0, 18)}…` : a.value)}</text></g>`);
    });
  }
  return out.join('\n');
}

const partName = (b: Build, slot: string) => PART[b.parts[slot]].name;

// ---------------------------------------------------------------- rifle

function drawRifle(b: Build, selected: string, col: { finish: string; furniture: string }): { pen: Pen; anchors: Anchor[] } {
  const pen = new Pen(60, 19, selected);
  const bull = b.layout === 'bullpup';
  const C = RIFLE_LAYOUTS[b.layout].chamberIn;
  const L = b.barrelIn;
  const muzzle = PART[b.parts.muzzle];
  const mz = muzzle.muzzleIn ?? 0;
  const bore = 160;
  const anchors: Anchor[] = [];
  const rearRx = bull ? 0 : C - 7; // rear of the receiver
  const hgLen = Math.max(3, Math.min(13, L * 0.6));
  const hg0 = C + 2;

  // Stock.
  const stock = b.parts.stock;
  let s = '';
  const sx = bull ? 0 : rearRx;
  if (bull) {
    // A bullpup's stock is the butt of the receiver: only the pad changes.
    const pad = stock === 'r_stk_none' ? 0 : stock === 'r_stk_padded' ? 0.9 : stock === 'r_stk_precision' ? 0.7 : 0.4;
    if (pad) s += pen.rect(-pad, 0, 140, 196, stock === 'r_stk_padded' ? '#3b2b26' : col.furniture);
    if (stock === 'r_stk_precision') s += pen.rect(0.5, 4, 128, 140, col.furniture);
  } else if (stock === 'r_stk_none') {
    s += pen.rect(sx - 0.6, sx, 150, 170, STEEL);
  } else if (stock === 'r_stk_skeleton') {
    s += `<polyline points="${pen.x(sx)},150 ${pen.x(0.4)},146 ${pen.x(0.4)},196 ${pen.x(sx)},176" fill="none" stroke="${STEEL}" stroke-width="6"/>`;
  } else if (stock === 'r_stk_folding') {
    s += pen.rect(0.6, sx, 152, 158, STEEL) + pen.rect(0.6, sx, 176, 182, STEEL) + pen.rect(0.2, 0.8, 148, 192, col.furniture);
  } else {
    const tall = stock === 'r_stk_precision';
    s += pen.poly([[sx, 148], [0.3, tall ? 136 : 146], [0, tall ? 136 : 146], [0, 198], [sx, 180]], col.furniture);
    if (tall) s += pen.rect(1.5, sx - 0.5, 128, 138, col.furniture);
    if (stock === 'r_stk_padded') s += pen.rect(-0.8, 0, 146, 198, '#3b2b26');
  }
  pen.part('stock', s || pen.rect(sx - 0.2, sx, 150, 170, 'transparent'));
  anchors.push({ slot: 'stock', x: pen.x(Math.max(0.5, sx / 2)), y: 196, side: 'bottom', title: SLOT_NAMES.stock, value: partName(b, 'stock') });

  // Barrel (behind the handguard).
  const prof = b.parts.barrel;
  const th = prof === 'r_bar_heavy' ? 7 : 4;
  let bar = pen.rect(C, C + L, bore - th, bore + th, STEEL);
  if (prof === 'r_bar_long') for (let i = C + 3; i < C + L - 1; i += 1.5) bar += pen.rect(i, i + 0.9, bore - 1, bore + 1, DARK);
  pen.part('barrel', bar);
  anchors.push({ slot: 'barrel', x: pen.x(C + Math.max(hgLen + 2.5, L * 0.85)), y: bore - th, side: 'top', title: SLOT_NAMES.barrel, value: `${partName(b, 'barrel').replace(' profile', '')} ${L} in` });

  // Receiver, grip, handguard: the action.
  const rx1 = C + 2;
  let r = pen.rect(rearRx, rx1, bull ? 140 : 145, bull ? 184 : 178, col.finish, 'rx="3"');
  r += pen.rect(C - 1.6, C - 0.2, bull ? 146 : 150, bull ? 154 : 158, DARK); // ejection port
  r += pen.rect(hg0, hg0 + hgLen, 149, 173, col.furniture);
  r += pen.rect(rearRx + 0.3, hg0 + hgLen, bull ? 136 : 141, bull ? 140 : 145, STEEL); // top rail
  const gx = bull ? C + 3 : C - 4.6;
  r += pen.poly([[gx, 178], [gx + 1.4, 178], [gx + 0.9, 232], [gx - 0.6, 232]], col.furniture);
  r += `<path d="M${pen.x(gx + 1.5)},178 q${pen.scale * 1.2},28 ${pen.scale * 2.6},0" fill="none" stroke="${col.finish}" stroke-width="3"/>`;
  pen.part('action', r);
  anchors.push({ slot: 'action', x: pen.x(bull ? 2.2 : rearRx + 2), y: bull ? 140 : 145, side: 'top', title: SLOT_NAMES.action, value: partName(b, 'action') });
  anchors.push({ slot: 'chambering', x: pen.x(C - 0.9), y: bull ? 150 : 154, side: 'top', title: SLOT_NAMES.chambering, value: partName(b, 'chambering') });

  // Magazine: behind the grip for a bullpup, in front of it otherwise.
  const mag = PART[b.parts.magazine];
  const mx = bull ? C - 3.2 : C - 2.9;
  const cap = mag.mag?.capacity ?? 30;
  let m = '';
  const top = bull ? 184 : 178;
  if (b.parts.magazine === 'r_mag_drum') {
    m += pen.rect(mx, mx + 1.6, top, top + 12, DARK) + `<circle cx="${pen.x(mx + 0.8)}" cy="${top + 52}" r="40" fill="${DARK}" stroke="${STEEL}"/>`;
  } else if (b.parts.magazine === 'r_mag_belt') {
    m += pen.rect(mx - 1, mx + 2.6, top, top + 70, '#3a3f2a', 'rx="4"');
  } else {
    const h = Math.min(130, 20 + cap * 2.6);
    const lean = Math.min(1.6, cap / 25);
    const shape = (o: number) => pen.poly([[mx + o, top], [mx + 1.6 + o, top], [mx + 1.6 + o + lean, top + h], [mx + o + lean, top + h]], DARK, `stroke="${STEEL}"`);
    m += shape(0);
    if (mag.mag?.sides) m += shape(1.7);
  }
  pen.part('magazine', m);
  anchors.push({ slot: 'magazine', x: pen.x(mx + 0.8), y: top + 30, side: 'bottom', title: `${SLOT_NAMES.magazine} (${bull ? 'bullpup' : 'normal'})`, value: partName(b, 'magazine') });

  // Muzzle device.
  const m0 = C + L;
  let d = '';
  const id = b.parts.muzzle;
  if (muzzle.suppressor) {
    const r2 = id === 'r_mz_suph' ? 15 : id === 'r_mz_sup' ? 12 : 10;
    d += pen.rect(m0, m0 + mz, bore - r2, bore + r2, '#2a2c30', 'rx="5"');
  } else if (id === 'r_mz_bayonet') {
    d += pen.poly([[m0 - 1.5, bore + 6], [m0 + 6, bore + 9], [m0 - 1.5, bore + 13]], '#b8bec4');
  } else if (mz > 0) {
    const r2 = id === 'r_mz_brake' ? 9 : 7;
    d += pen.rect(m0, m0 + mz, bore - r2, bore + r2, DARK);
    for (let i = 0.4; i < mz - 0.2; i += 0.6) d += pen.rect(m0 + i, m0 + i + 0.25, bore - r2 + 2, bore + r2 - 2, '#55585e');
  }
  pen.part('muzzle', d || `<circle cx="${pen.x(m0)}" cy="${bore}" r="5" fill="none" stroke="${STEEL}" stroke-dasharray="2 2"/>`);
  anchors.push({ slot: 'muzzle', x: pen.x(m0 + Math.max(0.3, mz / 2)), y: bore - 10, side: 'top', title: SLOT_NAMES.muzzle, value: partName(b, 'muzzle') });

  // Optic on the top rail.
  const optic = b.parts.optic;
  const ox = bull ? C + 3.5 : C - 1;
  const railY = bull ? 136 : 141;
  let o = '';
  const scope = (len: number, r2: number) =>
    pen.rect(ox - len / 2, ox + len / 2, railY - 14 - r2, railY - 14 + r2, DARK, 'rx="4"') +
    pen.rect(ox + len / 2 - 1.2, ox + len / 2, railY - 16 - r2, railY - 12 + r2, DARK) +
    pen.rect(ox - 0.6, ox + 0.6, railY - 10, railY, STEEL);
  if (optic === 'r_op_iron') o += pen.rect(ox - 0.3, ox + 0.3, railY - 10, railY, STEEL) + pen.rect(hg0 + hgLen - 0.4, hg0 + hgLen, railY - 14, railY, STEEL);
  else if (optic === 'r_op_dot') o += pen.rect(ox - 0.8, ox + 0.8, railY - 18, railY, DARK, 'rx="3"') + `<circle cx="${pen.x(ox)}" cy="${railY - 10}" r="2" fill="#ff4d4d"/>`;
  else if (optic === 'r_op_holo') o += pen.rect(ox - 1.3, ox + 1.3, railY - 22, railY, DARK, 'rx="3"') + pen.rect(ox - 0.6, ox + 0.9, railY - 19, railY - 9, '#3d6b7a');
  else if (optic === 'r_op_2x') o += scope(5, 6);
  else if (optic === 'r_op_4x') o += scope(8, 7);
  else if (optic === 'r_op_8x') o += scope(11, 9);
  else if (optic === 'r_op_thermal') o += pen.rect(ox - 2.5, ox + 2.5, railY - 32, railY, '#2f3a2f', 'rx="4"') + pen.rect(ox + 2.5, ox + 3.1, railY - 26, railY - 6, '#7a2a2a');
  pen.part('optic', o);
  anchors.push({ slot: 'optic', x: pen.x(ox), y: railY - 18, side: 'top', title: SLOT_NAMES.optic, value: partName(b, 'optic') });

  // Underbarrel.
  const ub = b.parts.underbarrel;
  const ux = hg0 + Math.min(hgLen - 1.5, 3.5);
  let u = '';
  if (ub === 'r_ub_vert') u += pen.rect(ux, ux + 1, 173, 222, col.furniture, 'rx="3"');
  else if (ub === 'r_ub_angled') u += pen.poly([[ux - 1.5, 173], [ux + 1, 173], [ux + 1, 190]], col.furniture);
  else if (ub === 'r_ub_bipod') u += `<path d="M${pen.x(ux + 1)},173 l-28,62 M${pen.x(ux + 1)},173 l26,62" stroke="${STEEL}" stroke-width="5"/>`;
  else if (ub === 'r_ub_laser' || ub === 'r_ub_combo')
    u += pen.rect(ux, ux + 1.6, 173, 184, DARK) + `<line x1="${pen.x(ux + 1.6)}" y1="178" x2="${pen.x(ux + 6)}" y2="178" stroke="#ff4d4d" stroke-width="1" opacity="0.6"/>`;
  if (ub === 'r_ub_light' || ub === 'r_ub_combo') u += pen.rect(ux + (ub === 'r_ub_combo' ? 1.7 : 0), ux + 3.2, 173, 186, DARK, 'rx="3"') + pen.rect(ux + 3, ux + 3.2, 174, 185, '#fff1a8');
  pen.part('underbarrel', u || pen.rect(ux, ux + 1.5, 173, 177, 'transparent'));
  anchors.push({ slot: 'underbarrel', x: pen.x(ux + 0.8), y: ub === 'r_ub_none' ? 173 : 186, side: 'bottom', title: SLOT_NAMES.underbarrel, value: partName(b, 'underbarrel') });

  return { pen, anchors };
}

// ---------------------------------------------------------------- pistol

function drawPistol(b: Build, selected: string, col: { finish: string; furniture: string }): { pen: Pen; anchors: Anchor[] } {
  const pen = new Pen(250, 46, selected);
  const bore = 150;
  const L = b.barrelIn;
  const revolver = b.parts.action === 'p_act_revolver';
  const slideLen = revolver ? 2.8 + L : L + 2.6;
  const anchors: Anchor[] = [];

  // Brace or stock, behind the grip.
  const br = b.parts.brace;
  let s = '';
  if (br === 'p_br_brace') s += pen.rect(-2.4, 0.2, 176, 184, STEEL) + pen.rect(-2.9, -2.2, 164, 214, col.furniture, 'rx="4"');
  else if (br === 'p_br_stock') s += pen.rect(-4, 0.2, 172, 179, STEEL) + pen.rect(-4, 0.2, 196, 203, STEEL) + pen.rect(-4.6, -3.8, 160, 228, col.furniture, 'rx="3"');
  pen.part('brace', s || pen.rect(-0.6, 0, 176, 184, 'transparent'));
  anchors.push({ slot: 'brace', x: pen.x(br === 'p_br_none' ? -0.3 : br === 'p_br_brace' ? -2.5 : -4.2), y: br === 'p_br_none' ? 180 : 214, side: 'bottom', title: SLOT_NAMES.brace, value: partName(b, 'brace') });

  // Grip.
  const grip = b.parts.grip;
  const gTop = 170;
  const gLen = grip === 'p_grip_compact' ? 62 : 82;
  let g = pen.poly([[0.2, gTop], [1.7, gTop], [1.35, gTop + gLen], [-0.35, gTop + gLen]], col.furniture);
  if (grip === 'p_grip_magwell') g += pen.poly([[-0.5, gTop + gLen - 6], [1.55, gTop + gLen - 6], [1.6, gTop + gLen + 2], [-0.6, gTop + gLen + 2]], STEEL);
  if (grip === 'p_grip_twohand' || grip === 'p_grip_comp') g += pen.poly([[1.7, gTop], [2.4, gTop], [2.1, gTop + 22]], col.furniture);
  pen.part('grip', g);
  anchors.push({ slot: 'grip', x: pen.x(0.8), y: gTop + 40, side: 'bottom', title: SLOT_NAMES.grip, value: partName(b, 'grip') });

  // Magazine, sticking out of the grip.
  const mag = PART[b.parts.magazine];
  const cap = mag.mag?.capacity ?? 15;
  let m = '';
  const mBottom = gTop + gLen;
  if (revolver) {
    // The cylinder replaces the magazine.
  } else if (b.parts.magazine === 'p_mag_50') {
    m += `<circle cx="${pen.x(0.55)}" cy="${mBottom + 34}" r="34" fill="${DARK}" stroke="${STEEL}"/>`;
  } else {
    const extra = Math.max(0, (cap - 12) * 5);
    m += pen.poly([[-0.3, mBottom - 2], [1.35, mBottom - 2], [1.35 - extra / 300, mBottom + extra + 4], [-0.3 - extra / 300, mBottom + extra + 4]], DARK, `stroke="${STEEL}"`);
  }
  if (m) pen.part('magazine', m);
  anchors.push({ slot: 'magazine', x: pen.x(0.5), y: revolver ? bore : mBottom + 6, side: 'bottom', title: revolver ? 'Cylinder' : SLOT_NAMES.magazine, value: revolver ? '6 rounds' : partName(b, 'magazine') });

  // Slide (or revolver frame and cylinder): the action. The visible barrel length follows barrelIn.
  let a = '';
  if (revolver) {
    a += pen.rect(-0.2, 2.4, 132, 172, col.finish, 'rx="5"');
    a += pen.rect(0.9, 2.7, 128, 172, STEEL, 'rx="6"');
    for (let i = 1.1; i < 2.6; i += 0.5) a += pen.rect(i, i + 0.15, 132, 168, DARK);
  } else {
    a += pen.rect(-0.2, slideLen, 128, 160, col.finish, 'rx="3"');
    for (let i = 0.1; i < 1.2; i += 0.25) a += pen.rect(i, i + 0.1, 132, 156, DARK); // serrations
    a += pen.rect(1.3, 2.4, 132, 141, DARK); // ejection port
  }
  a += pen.rect(-0.1, slideLen - (revolver ? 0 : 1.2), 160, 172, col.finish); // frame under the slide
  a += `<path d="M${pen.x(1.8)},172 q${pen.scale * 0.6},26 ${pen.scale * 1.5},0" fill="none" stroke="${col.finish}" stroke-width="3"/>`;
  pen.part('action', a);
  anchors.push({ slot: 'action', x: pen.x(0.6), y: 128, side: 'top', title: SLOT_NAMES.action, value: partName(b, 'action') });
  anchors.push({ slot: 'chambering', x: pen.x(revolver ? 1.8 : 1.85), y: revolver ? 130 : 136, side: 'top', title: SLOT_NAMES.chambering, value: partName(b, 'chambering') });

  // Barrel: on a revolver the exposed tube, on a pistol the muzzle end of the slide.
  const b0 = revolver ? 2.7 : slideLen - 0.25;
  const bend = revolver ? 2.7 + L : slideLen + 0.1;
  const thick = b.parts.barrel === 'p_bar_match' ? 9 : 7;
  pen.part('barrel', pen.rect(b0, bend, bore - thick - (revolver ? 0 : 2), bore + thick - (revolver ? 0 : 2), revolver ? col.finish : STEEL));
  anchors.push({ slot: 'barrel', x: pen.x(revolver ? 2.7 + L * 0.6 : slideLen - 1.5), y: 128, side: 'top', title: SLOT_NAMES.barrel, value: `${partName(b, 'barrel').replace(/ (slide|barrel)$/, '')} ${L} in` });

  // Muzzle device.
  const mzId = b.parts.muzzle;
  const m0 = bend;
  let d = '';
  if (mzId === 'p_mz_supc') d += pen.rect(m0, m0 + 3.5, bore - 16, bore + 14, '#2a2c30', 'rx="6"');
  else if (mzId === 'p_mz_sup') d += pen.rect(m0, m0 + 5.5, bore - 18, bore + 16, '#2a2c30', 'rx="6"');
  else if (mzId !== 'p_mz_none') {
    d += pen.rect(m0, m0 + 1, bore - 10, bore + 8, mzId === 'p_mz_weight' ? STEEL : DARK);
    if (mzId !== 'p_mz_weight') for (let i = 0.2; i < 0.9; i += 0.3) d += pen.rect(m0 + i, m0 + i + 0.12, bore - 8, bore + 6, '#55585e');
  }
  pen.part('muzzle', d || `<circle cx="${pen.x(m0)}" cy="${bore - 2}" r="5" fill="none" stroke="${STEEL}" stroke-dasharray="2 2"/>`);
  anchors.push({ slot: 'muzzle', x: pen.x(m0 + (mzId === 'p_mz_sup' ? 2.7 : mzId === 'p_mz_supc' ? 1.7 : 0.4)), y: bore - 12, side: 'top', title: SLOT_NAMES.muzzle, value: partName(b, 'muzzle') });

  // Sight on top of the slide.
  const sg = b.parts.sight;
  const sx = 1.4;
  let o = '';
  if (sg === 'p_sg_iron' || sg === 'p_sg_night') {
    o += pen.rect(0.1, 0.4, 120, 128, STEEL) + pen.rect(slideLen - 0.5, slideLen - 0.3, 120, 128, STEEL);
    if (sg === 'p_sg_night') o += `<circle cx="${pen.x(0.25)}" cy="123" r="2" fill="#8fe388"/><circle cx="${pen.x(slideLen - 0.4)}" cy="123" r="2" fill="#8fe388"/>`;
  } else if (sg === 'p_sg_dot' || sg === 'p_sg_reflex') {
    o += pen.rect(sx - 0.5, sx + 0.7, 108, 128, DARK, 'rx="3"');
    if (sg === 'p_sg_reflex') o += pen.rect(sx - 0.3, sx + 0.5, 110, 120, '#3d6b7a');
    o += `<circle cx="${pen.x(sx + 0.1)}" cy="116" r="2" fill="#ff4d4d"/>`;
  } else if (sg === 'p_sg_2x') {
    o += pen.rect(sx - 1, sx + 2.4, 106, 120, DARK, 'rx="4"') + pen.rect(sx + 0.3, sx + 0.9, 120, 128, STEEL);
  }
  pen.part('sight', o);
  anchors.push({ slot: 'sight', x: pen.x(sg === 'p_sg_iron' || sg === 'p_sg_night' ? 0.3 : sx), y: sg === 'p_sg_iron' || sg === 'p_sg_night' ? 120 : 108, side: 'top', title: SLOT_NAMES.sight, value: partName(b, 'sight') });

  // Rail accessory under the front of the frame.
  const rl = b.parts.rail;
  const rx = Math.max(2.6, slideLen - 2.4);
  let u = '';
  if (rl === 'p_rail_laser' || rl === 'p_rail_combo') u += pen.rect(rx, rx + 1.2, 172, 184, DARK) + `<line x1="${pen.x(rx + 1.2)}" y1="178" x2="${pen.x(rx + 4)}" y2="178" stroke="#ff4d4d" opacity="0.6"/>`;
  if (rl === 'p_rail_light' || rl === 'p_rail_combo') u += pen.rect(rx + (rl === 'p_rail_combo' ? 1.25 : 0), rx + 2.2, 172, 186, DARK, 'rx="3"') + pen.rect(rx + 2.05, rx + 2.2, 173, 185, '#fff1a8');
  pen.part('rail', u || pen.rect(rx, rx + 1.2, 172, 176, 'transparent'));
  anchors.push({ slot: 'rail', x: pen.x(rx + 0.8), y: rl === 'p_rail_none' ? 172 : 184, side: 'bottom', title: SLOT_NAMES.rail, value: partName(b, 'rail') });

  return { pen, anchors };
}
