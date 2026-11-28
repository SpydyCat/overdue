import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { GADGET, GADGETS } from '../src/data/gadgets';
import { applyUsage, buyGadget, equipGadget, gadgetUses, newKit, sellGadget } from '../src/logic/kit';
import { canSee, visionPolygon, type VisionConfig } from '../src/logic/vision';

const wallet = (cash = 5000) => ({ cash, day: 1 });

describe('gadgets', () => {
  it('there is a lethal and a non-lethal choice, and a medkit', () => {
    expect(GADGETS.some((g) => g.lethal)).toBe(true);
    expect(GADGETS.filter((g) => !g.lethal && g.id !== 'medkit').length).toBeGreaterThanOrEqual(2);
    expect(GADGET.medkit).toBeDefined();
  });

  it('buying fills an empty slot; consumables stack, the taser is bought once', () => {
    const k = newKit(CONFIG.shop);
    const w = wallet();
    expect(gadgetUses(k, 3)).toBe(0);
    expect(buyGadget(k, w, 'flash').ok).toBe(true);
    expect(k.gadget).toBe('flash');
    expect(buyGadget(k, w, 'flash').ok).toBe(true);
    expect(k.gadgets.flash).toBe(2);
    expect(buyGadget(k, w, 'taser').ok).toBe(true);
    expect(buyGadget(k, w, 'taser').ok).toBe(false);
    expect(k.gadget).toBe('flash'); // a second purchase does not take the slot
    expect(w.cash).toBe(5000 - 2 * GADGET.flash.price - GADGET.taser.price);
  });

  it('you carry at most a few consumables in; the taser has its charges every mission', () => {
    const k = newKit(CONFIG.shop);
    const w = wallet();
    for (let i = 0; i < 5; i++) buyGadget(k, w, 'frag');
    expect(gadgetUses(k, 3)).toBe(GADGET.frag.carry);
    buyGadget(k, w, 'taser');
    expect(equipGadget(k, 'taser').ok).toBe(true);
    expect(gadgetUses(k, 3)).toBe(3);
    expect(equipGadget(k, 'medkit').ok).toBe(false); // not owned
  });

  it('used consumables are gone after the mission; the taser is not', () => {
    const k = newKit(CONFIG.shop);
    const w = wallet();
    buyGadget(k, w, 'medkit');
    buyGadget(k, w, 'medkit');
    buyGadget(k, w, 'taser');
    applyUsage(k, { roundsLeft: {}, armor: {}, suppressorShots: {}, gadgetsUsed: { medkit: 1, taser: 3 } });
    expect(k.gadgets.medkit).toBe(1);
    expect(k.gadgets.taser).toBe(1);
  });

  it('the pawn shop buys gadgets back and empties the slot when the last one goes', () => {
    const k = newKit(CONFIG.shop);
    const w = wallet(100);
    buyGadget(k, w, 'flash');
    expect(sellGadget(k, w, 'flash', CONFIG.shop).ok).toBe(true);
    expect(k.gadget).toBeNull();
    expect(w.cash).toBe(100 - GADGET.flash.price + Math.round(GADGET.flash.price * CONFIG.shop.sellShare));
  });
});

describe('your vision', () => {
  const cfg: VisionConfig = { fov: (110 * Math.PI) / 180, range: 400, nearRadius: 50, rayStep: Math.PI / 180 };
  const o = { x: 0, y: 0 };
  const wall = { x: 100, y: -50, w: 20, h: 100 }; // in front, to the right (+x)

  it('you see ahead within range, not behind or too far', () => {
    expect(canSee(o, 0, { x: 300, y: 200 }, 14, cfg, [])).toBe(true);
    expect(canSee(o, 0, { x: -200, y: 0 }, 14, cfg, [])).toBe(false);
    expect(canSee(o, 0, { x: 600, y: 0 }, 14, cfg, [])).toBe(false);
  });

  it('you sense anyone right next to you, even behind you', () => {
    expect(canSee(o, 0, { x: -40, y: 0 }, 14, cfg, [])).toBe(true);
  });

  it('walls hide people, but not someone half round a corner', () => {
    expect(canSee(o, 0, { x: 200, y: 0 }, 14, cfg, [wall])).toBe(false);
    expect(canSee(o, 0, { x: 220, y: 100 }, 14, cfg, [wall])).toBe(true);
  });

  it('the view polygon stops at walls and reaches the full range elsewhere', () => {
    const poly = visionPolygon(o, 0, cfg, [wall]);
    const ahead = poly.filter((p) => Math.abs(p.y) < 2 && p.x > 0);
    expect(Math.max(...ahead.map((p) => p.x))).toBeLessThanOrEqual(100.01);
    const far = Math.max(...poly.map((p) => Math.hypot(p.x, p.y)));
    expect(far).toBeCloseTo(400, 0);
    // Behind you it only reaches the near ring.
    const behind = poly.filter((p) => p.x < -1);
    expect(Math.max(...behind.map((p) => Math.hypot(p.x, p.y)))).toBeLessThanOrEqual(50.01);
  });
});
