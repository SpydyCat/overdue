// The picture of the gun on a weapon tab of the workbench: the 3D gun (render3d/gunStage.ts) with a
// label on every part, its line following the part wherever it is. Drag to turn it, scroll to come
// closer, click a part to change it. The workbench says which build to show and which part is being
// changed; this decides nothing about the kit.
import { CONFIG } from '../config';
import { AMMO_VARIANTS } from '../data/calibers';
import { FINISH_LOOKS, FURNITURE_LOOKS, PLAIN_PLATE, TAPE } from '../data/gunLooks';
import { COSMETIC, PART, RIFLE_LAYOUTS, SLOTS, SLOT_NAMES, type Slot } from '../data/weaponParts';
import { labelSide } from '../art3d/gun/frame';
import { WRAP } from '../art3d/gun/pen';
import { cosmeticIn } from '../logic/kit';
import { buildCaliber, type Build } from '../logic/weapons';
import type { GunLook } from '../render3d/gunMaterials';
import { GunStage, gunStageAvailable } from '../render3d/gunStage';
import { sfx } from './sfx';

export type Shown = Slot | 'ammo' | 'cosmetics';

export const GUN_VIEW_CSS = `
  .gv { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(ellipse 62% 78% at 50% 44%, #7b818b 0%, #565b65 34%, #2f333b 68%, #1a1d22 100%); }
  .gv canvas { position: absolute; left: 0; top: 0; cursor: grab; touch-action: none; }
  .gv canvas.over { cursor: pointer; }
  .gv canvas.turning { cursor: grabbing; }
  .gv svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .gv line { stroke: #c3c9d3; stroke-width: 1; opacity: 0.55; }
  .gv circle { fill: #e8ecf2; stroke: #14161a; stroke-width: 1; }
  .gv line.on { stroke: #4fc3f7; opacity: 1; } .gv circle.on { fill: #4fc3f7; }
  .gv-label { position: absolute; left: 0; box-sizing: border-box; height: 38px; padding: 4px 8px; background: #181b20e6; border: 1px solid #454b57; border-radius: 3px; cursor: pointer; overflow: hidden; white-space: nowrap; user-select: none; }
  .gv-label small { display: block; color: #98a0ae; font-size: 10px; letter-spacing: 0.5px; }
  .gv-label b { display: block; font-weight: normal; font-size: 12px; color: #e8ecf2; overflow: hidden; text-overflow: ellipsis; }
  .gv-label:hover, .gv-label.over { border-color: #c3c9d3; }
  .gv-label.on { border-color: #4fc3f7; background: #22303ff0; } .gv-label.on small { color: #4fc3f7; }
  .gv-tools { position: absolute; right: 8px; display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
  .gv-hint { position: absolute; left: 10px; color: #c9ced7; opacity: 0.75; font-size: 11px; line-height: 1.5; max-width: 150px; pointer-events: none; }
`;

const LABEL_H = 38;
const LABEL_W = 132;
const MARGIN = LABEL_H + 18;
/** After a part is fitted, how long it is seen going on before the gun closes up (s). */
const ADMIRE = 0.42;

const last = (id: string) => id.split('_').pop()!;

function lookOf(b: Build): { look: GunLook; worn: boolean } {
  const f = FINISH_LOOKS[last(cosmeticIn(b, 'finish').id)] ?? FINISH_LOOKS.black;
  const u = FURNITURE_LOOKS[last(cosmeticIn(b, 'furniture').id)] ?? FURNITURE_LOOKS.polymer;
  const w = cosmeticIn(b, 'wraps');
  const kind = last(w.id);
  const wrap = kind === 'tape' ? TAPE : kind === 'none' ? PLAIN_PLATE : (w.color ?? 0xcc3333);
  return {
    look: {
      finish: f.color,
      finishLow: f.low ?? f.color,
      camo: { kind: f.camo ? (f.camo.squares ? 2 : 1) : 0, a: f.camo?.a ?? 0, b: f.camo?.b ?? 0 },
      shine: f.shine ?? 0,
      furniture: u.color,
      grain: u.grain,
      wrap,
      wrapZone: kind === 'handguard' ? WRAP.handguard : kind === 'tape' ? WRAP.grip : WRAP.none,
    },
    worn: cosmeticIn(b, 'wear').id === 'c_wear_worn',
  };
}

interface Label {
  slot: Shown;
  el: HTMLDivElement;
  title: HTMLElement;
  value: HTMLElement;
  line: SVGLineElement;
  dot: SVGCircleElement;
  side: 'top' | 'bottom';
  x: number;
  rank: number;
}

export interface GunView {
  readonly el: HTMLElement;
  /** Put it in the page (again): the workbench rewrites its page on every change. */
  mount(into: HTMLElement): void;
  /** Take it out of the page and stop drawing (another tab is open). */
  unmount(): void;
  /** Show a build; `fresh` when it is another gun altogether. */
  show(b: Build, fresh?: boolean): void;
  /** Open a part for changing: the gun comes apart (ammo: only what feeds it). Null: nothing open. */
  open(slot: Shown | null): void;
  /** Take it apart to look, or put it back together with the same part still open. */
  setApart(on: boolean): void;
  readonly apart: boolean;
  /** A part went on (taking the gun apart for it if it was closed): let it be seen, then close the gun up. */
  finish(): void;
  dispose(): void;
}

/** The 3D view, or null where the browser has no WebGL2 (the workbench then shows the flat drawing). */
export function createGunView(on: { pick: (slot: Shown) => void; empty: () => void }): GunView | null {
  if (!gunStageAvailable()) return null;
  const stage = new GunStage();
  const el = document.createElement('div');
  el.className = 'gv';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.append(stage.canvas, svg);
  const tools = document.createElement('div');
  tools.className = 'gv-tools';
  tools.style.top = `${MARGIN - 4}px`;
  const apartButton = document.createElement('button');
  const viewButton = document.createElement('button');
  viewButton.textContent = 'Reset view';
  tools.append(apartButton, viewButton);
  const hint = document.createElement('div');
  hint.className = 'gv-hint';
  hint.style.top = `${MARGIN}px`;
  hint.textContent = 'Drag to turn · scroll to zoom · click a part to change it';
  el.append(tools, hint);

  let build: Build | null = null;
  let open: Shown | null = null;
  let isApart = false;
  let closeIn = 0;
  let over: Shown | null = null;
  let raf = 0;
  let then = 0;
  let was = { w: 0, h: 0 };
  const size = new ResizeObserver(() => fit());

  const labels: Label[] = ([...SLOTS, 'ammo', 'cosmetics'] as Shown[]).map((slot, i) => {
    const box = document.createElement('div');
    box.className = 'gv-label';
    box.dataset.slot = slot; // the workbench's own click handler opens it
    const title = document.createElement('small');
    const value = document.createElement('b');
    box.append(title, value);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '3');
    svg.append(line, dot);
    el.append(box);
    box.addEventListener('mouseenter', () => point(slot));
    box.addEventListener('mouseleave', () => point(null));
    return { slot, el: box, title, value, line, dot, side: 'top', x: NaN, rank: i };
  });

  const apply = () => {
    stage.setMode(!isApart ? 'whole' : open === 'ammo' ? 'fed' : 'apart', open === 'cosmetics' ? null : open);
    apartButton.textContent = isApart ? 'Put it together' : 'Take it apart';
    for (const l of labels) {
      l.el.classList.toggle('on', l.slot === open);
      l.line.classList.toggle('on', l.slot === open);
      l.dot.classList.toggle('on', l.slot === open);
    }
  };

  function point(slot: Shown | null): void {
    if (slot === over) return;
    over = slot;
    stage.point(slot);
    for (const l of labels) l.el.classList.toggle('over', l.slot === slot);
  }

  function fit(): void {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    if (w !== was.w || h !== was.h) {
      was = { w, h };
      stage.resize(w, h, MARGIN);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      for (const l of labels) l.x = NaN;
    }
    frame(performance.now(), true);
  }

  /** Labels in a row above and below, each over its part as near as there is room, sliding as the parts move. */
  function layLabels(dt: number): void {
    const W = el.clientWidth;
    const H = el.clientHeight;
    const p = { x: 0, y: 0 };
    for (const side of ['top', 'bottom'] as const) {
      const row = labels.filter((l) => l.side === side);
      const w = Math.min(LABEL_W, (W - 12) / row.length - 6);
      const at = new Map<Label, { x: number; y: number } | null>();
      for (const l of row) {
        const found = l.slot === 'cosmetics' ? false : l.slot === 'ammo' ? open === 'ammo' && stage.anchor('chambering', p, 'chambering.round') : stage.anchor(l.slot, p);
        at.set(l, found ? { ...p } : null);
      }
      // Where each wants to be; ones with nothing to point at sit at the right-hand end. The order
      // only changes once a part is clearly past its neighbour, so labels do not flicker.
      const want = (l: Label) => (at.get(l)?.x ?? (l.slot === 'ammo' ? W + 1e3 : W + 2e3)) + l.rank * 9;
      row.sort((a, b) => want(a) - want(b));
      row.forEach((l, i) => (l.rank = i));
      const xs: number[] = [];
      for (const l of row) xs.push(Math.max((at.get(l)?.x ?? W) - w / 2, xs.length ? xs[xs.length - 1] + w + 6 : 6));
      for (let i = xs.length - 1; i >= 0; i--) xs[i] = Math.min(xs[i], i === xs.length - 1 ? W - 6 - w : xs[i + 1] - w - 6);
      row.forEach((l, i) => {
        l.x = Number.isNaN(l.x) ? xs[i] : l.x + (xs[i] - l.x) * (1 - Math.exp(-11 * dt));
        const y = side === 'top' ? 6 : H - LABEL_H - 6;
        l.el.style.width = `${w}px`;
        l.el.style.transform = `translate(${l.x.toFixed(1)}px, ${y}px)`;
        const a = at.get(l);
        l.line.style.display = l.dot.style.display = a ? '' : 'none';
        if (!a) return;
        const y0 = side === 'top' ? y + LABEL_H : y;
        for (const [k, v] of [['x1', l.x + w / 2], ['y1', y0], ['x2', a.x], ['y2', a.y]] as const) l.line.setAttribute(k, v.toFixed(1));
        l.dot.setAttribute('cx', a.x.toFixed(1));
        l.dot.setAttribute('cy', a.y.toFixed(1));
      });
    }
  }

  function frame(now: number, once = false): void {
    const dt = Math.min(0.1, Math.max(0, (now - then) / 1000));
    then = now;
    if (closeIn > 0 && (closeIn -= dt) <= 0) {
      isApart = false;
      apply();
    }
    stage.tick(once ? 0 : dt);
    if (build) layLabels(dt);
    if (!once) raf = requestAnimationFrame(frame);
  }

  // The parts are heard: a run of clicks, never more than one at a time, and a solid one as it closes.
  let quiet = 0;
  stage.onClick = (kind, last) => {
    if (last) return sfx.reload(0.55);
    const t = performance.now();
    if (t < quiet) return;
    quiet = t + 85;
    sfx.latch(kind === 'on' ? 0.4 : 0.22);
  };

  // ---- turning it, coming closer, picking a part
  const cv = stage.canvas;
  let held: { x: number; y: number; moved: boolean } | null = null;
  const spot = (e: PointerEvent | MouseEvent) => {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: PointerEvent) => {
    if (e.button > 1) return;
    held = { x: e.clientX, y: e.clientY, moved: false };
    cv.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!held) {
      const s = spot(e);
      const slot = stage.pick(s.x, s.y);
      point(slot);
      cv.classList.toggle('over', !!slot);
      return;
    }
    const dx = e.clientX - held.x;
    const dy = e.clientY - held.y;
    if (!held.moved && Math.hypot(dx, dy) < 4) return;
    held = { x: e.clientX, y: e.clientY, moved: true };
    cv.classList.add('turning');
    stage.orbit(dx * 0.0085, dy * 0.0085);
  };
  const up = (e: PointerEvent) => {
    const click = held && !held.moved;
    held = null;
    cv.classList.remove('turning');
    if (!click) return;
    const s = spot(e);
    const slot = stage.pick(s.x, s.y);
    if (slot) on.pick(slot);
    else on.empty();
  };
  const cancel = () => {
    held = null;
    cv.classList.remove('turning');
  };
  const leave = () => {
    if (!held) point(null);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    stage.zoomBy(Math.exp(-e.deltaY * 0.0011));
  };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', cancel);
  cv.addEventListener('pointerleave', leave);
  el.addEventListener('wheel', wheel, { passive: false });
  viewButton.addEventListener('click', () => stage.resetView());
  apartButton.addEventListener('click', () => view.setApart(!isApart));

  const view: GunView = {
    el,
    mount(into) {
      if (el.parentElement === into) return;
      into.append(el);
      size.observe(el);
      stage.touch();
      fit();
      if (!raf) {
        then = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    unmount() {
      cancelAnimationFrame(raf);
      raf = 0;
      size.disconnect();
      el.remove();
    },
    show(b, fresh = false) {
      build = b;
      const { look, worn } = lookOf(b);
      stage.look(look, worn);
      stage.show(b, fresh);
      for (const l of labels) {
        const slot = l.slot;
        const side = labelSide(slot, b.layout);
        if (side !== l.side) {
          l.side = side;
          l.x = NaN;
        }
        if (slot === 'ammo') {
          l.title.textContent = 'AMMO';
          l.value.textContent = `${buildCaliber(b).name} ${AMMO_VARIANTS[b.ammo].short}`;
        } else if (slot === 'cosmetics') {
          l.title.textContent = 'COSMETICS';
          l.value.textContent = COSMETIC[cosmeticIn(b, 'finish').id]?.name ?? 'Finish';
        } else {
          const where = slot === 'magazine' && b.layout !== 'front' ? ` (${RIFLE_LAYOUTS[b.layout].name.toLowerCase()})` : '';
          l.title.textContent = `${SLOT_NAMES[slot]}${where}`.toUpperCase();
          const name = PART[b.parts[slot]].name;
          l.value.textContent = slot === 'barrel' ? `${name.replace(' profile', '')} ${b.barrelIn} in` : name;
        }
        l.el.title = l.value.textContent ?? '';
      }
    },
    open(slot) {
      open = slot;
      closeIn = 0;
      isApart = slot !== null && slot !== 'cosmetics';
      apply();
    },
    setApart(on) {
      closeIn = 0;
      isApart = on;
      apply();
    },
    get apart() {
      return isApart && closeIn <= 0;
    },
    finish() {
      if (open === null || open === 'cosmetics') return;
      closeIn = ADMIRE;
      if (isApart) return;
      // Fitted with the gun closed (a tap, or a quick click): it still comes apart to take the part.
      closeIn += CONFIG.look.bench.apartTime;
      isApart = true;
      apply();
    },
    dispose() {
      view.unmount();
      stage.onClick = null;
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', cancel);
      cv.removeEventListener('pointerleave', leave);
      cv.classList.remove('over', 'turning');
      stage.dispose();
    },
  };
  apply();
  return view;
}
