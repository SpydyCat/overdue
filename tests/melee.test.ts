import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { MELEE, MELEE_BY_ID, STARTING_MELEE } from '../src/data/melee';
import { armorSet } from '../src/logic/armor';
import type { ZoneDef } from '../src/logic/body';
import { makeCharacter, type Character } from '../src/logic/character';
import { buyMelee, equipMelee, migrateKit, newKit, sellMelee, type Kit } from '../src/logic/kit';
import { fromBehind, inReach, meleeStrike, pickMeleeTarget } from '../src/logic/melee';
import { rangeKit } from '../src/logic/range';
import { Rng } from '../src/logic/rng';

const ZONES = CONFIG.body.zones as unknown as ZoneDef[];
const ctx = (seed = 1) => ({ zones: ZONES, scatter: CONFIG.body.impactScatter, lineWeight: CONFIG.body.lineWeight, wounds: CONFIG.wounds, rng: new Rng(seed) });
const knife = MELEE_BY_ID.knife;
const baton = MELEE_BY_ID.baton;
const machete = MELEE_BY_ID.machete;

/** A guard at the origin facing right (+x). */
const guard = (armor: { id: string }[] = []): Character => makeCharacter('g', 'enemy', { x: 0, y: 0 }, 0, CONFIG.enemy.hitRadius, 0, armorSet(armor));
const BEHIND = { x: -20, y: 0 }; // he faces away from here
const FRONT = { x: 20, y: 0 };
const SIDE_L = { x: 10, y: -20 }; // beside him, a little ahead
const SIDE_R = { x: 10, y: 20 };

describe('melee weapons', () => {
  it('the knife and machete are lethal; the baton and sap are not', () => {
    expect(MELEE.filter((m) => m.lethal).map((m) => m.id).sort()).toEqual(['knife', 'machete']);
    expect(MELEE.filter((m) => !m.lethal).map((m) => m.id).sort()).toEqual(['baton', 'sap']);
    for (const m of MELEE.filter((x) => !x.lethal)) expect(m.knockout).toBeGreaterThan(CONFIG.evidence.sleepAfter); // out cold, not just stunned
  });

  it('knows behind from in front', () => {
    expect(fromBehind(BEHIND, guard())).toBe(true);
    expect(fromBehind(FRONT, guard())).toBe(false);
  });

  it('reaches only what is close and in front of you', () => {
    const g = guard();
    expect(inReach({ x: -30, y: 0 }, 0, g, knife)).toBe(true);
    expect(inReach({ x: -30, y: 0 }, Math.PI, g, knife)).toBe(false); // facing the other way
    expect(inReach({ x: -100, y: 0 }, 0, g, knife)).toBe(false); // too far
    expect(inReach({ x: -(machete.reach + g.hitRadius - 1), y: 0 }, 0, g, machete)).toBe(true);
  });

  it('picks the nearest living target in reach', () => {
    const near = { char: makeCharacter('a', 'enemy', { x: 20, y: 0 }, 0, 14, 0) };
    const far = { char: makeCharacter('b', 'enemy', { x: 35, y: 0 }, 0, 14, 0) };
    const dead = { char: { ...makeCharacter('c', 'enemy', { x: 10, y: 0 }, 0, 14, 0), alive: false } };
    expect(pickMeleeTarget({ x: 0, y: 0 }, 0, [far, dead, near], knife)).toBe(near);
    expect(pickMeleeTarget({ x: 0, y: 0 }, Math.PI, [far, near], knife)).toBeNull();
  });

  it('a knife from behind kills silently', () => {
    const g = guard();
    expect(meleeStrike(knife, g, BEHIND, false, ctx())).toEqual({ kind: 'kill' });
    expect(g.alive).toBe(false);
    expect(g.deathCause).toBe('Knife');
  });

  it('a baton from behind knocks out, never kills, and they count as asleep', () => {
    const g = guard();
    expect(meleeStrike(baton, g, BEHIND, false, ctx())).toEqual({ kind: 'knockout' });
    expect(g.alive).toBe(true);
    expect(g.downFor).toBe(baton.knockout);
  });

  it('a baton from the front stuns; a second blow while they are down knocks them out', () => {
    const g = guard();
    expect(meleeStrike(baton, g, FRONT, false, ctx())).toEqual({ kind: 'stun' });
    expect(g.downFor).toBe(baton.stun);
    expect(meleeStrike(baton, g, FRONT, false, ctx())).toEqual({ kind: 'knockout' });
    expect(g.downFor).toBe(baton.knockout);
    expect(g.alive).toBe(true);
  });

  it('a baton never kills, however often it lands', () => {
    const g = guard();
    for (let i = 0; i < 50; i++) meleeStrike(baton, g, i % 2 ? FRONT : BEHIND, i % 3 === 0, ctx(i));
    expect(g.alive).toBe(true);
    expect(g.wounds.zones).toEqual([]);
  });

  it('someone tied up or giving up is helpless: the knife kills from the front too', () => {
    const g = guard();
    expect(meleeStrike(knife, g, FRONT, true, ctx())).toEqual({ kind: 'kill' });
  });

  it('a cut to the arm knocks the gun out of his hands, if he has one in them', () => {
    const wounds = { ...CONFIG.wounds, arm: { ...CONFIG.wounds.arm, dropChance: 1 } };
    const arms = { armed: 0, empty: 0 };
    for (let i = 0; i < 1000; i++) {
      for (const armed of [true, false]) {
        const g = guard();
        g.armed = armed;
        const r = meleeStrike(knife, g, i % 2 ? SIDE_L : SIDE_R, false, { ...ctx(i), wounds }); // across the arm held out
        if (r.kind !== 'wound') continue;
        if (r.zone !== 'arm') {
          expect(r.dropWeapon).toBe(false);
          continue;
        }
        arms[armed ? 'armed' : 'empty']++;
        expect(r.dropWeapon).toBe(armed);
        expect(g.armed).toBe(false);
      }
    }
    expect(arms.armed).toBeGreaterThan(3);
    expect(arms.empty).toBeGreaterThan(3);
  });

  it('a knife from the front wounds, and sometimes kills (head or chest)', () => {
    let kills = 0;
    let wounds = 0;
    for (let i = 0; i < 200; i++) {
      const r = meleeStrike(knife, guard(), FRONT, false, ctx(i));
      expect(r.kind).toBe('wound');
      if (r.kind === 'wound') r.lethal ? kills++ : wounds++;
    }
    expect(kills).toBeGreaterThan(10);
    expect(wounds).toBeGreaterThan(10);
  });

  it('tier 2 armor stops a knife from the front but not a machete; tier 3 stops both', () => {
    const all = (tier: number) => ['head', 'chest', 'arm', 'leg'].map((z) => ({ id: `${z}_${tier}` }));
    for (let i = 0; i < 30; i++) {
      expect(meleeStrike(knife, guard(all(2)), FRONT, false, ctx(i)).kind).toBe('blocked');
      expect(meleeStrike(machete, guard(all(2)), FRONT, false, ctx(i)).kind).toBe('wound');
      expect(meleeStrike(machete, guard(all(3)), FRONT, false, ctx(i)).kind).toBe('blocked');
    }
    // From behind, armor does not help.
    expect(meleeStrike(knife, guard(all(3)), BEHIND, false, ctx()).kind).toBe('kill');
  });

  it('a raised riot shield stops a swing from the front, not from behind', () => {
    const g = guard();
    g.shield = { arc: (130 * Math.PI) / 180, up: true };
    expect(meleeStrike(knife, g, FRONT, false, ctx())).toEqual({ kind: 'blocked', zone: null });
    expect(meleeStrike(baton, g, FRONT, false, ctx())).toEqual({ kind: 'blocked', zone: null });
    expect(meleeStrike(baton, g, BEHIND, false, ctx())).toEqual({ kind: 'knockout' });
  });
});

describe('the melee slot in the kit', () => {
  const wallet = (cash: number) => ({ cash, day: 1 });

  it('every run starts with the knife carried', () => {
    const kit = newKit(CONFIG.shop);
    expect(kit.meleeOwned).toEqual([STARTING_MELEE]);
    expect(kit.melee).toBe('knife');
  });

  it('buying puts it in the slot; you can switch between owned ones or carry none', () => {
    const kit = newKit(CONFIG.shop);
    const w = wallet(500);
    expect(buyMelee(kit, w, 'baton').ok).toBe(true);
    expect(w.cash).toBe(500 - baton.price);
    expect(kit.melee).toBe('baton');
    expect(buyMelee(kit, w, 'baton').ok).toBe(false);
    expect(equipMelee(kit, 'knife').ok).toBe(true);
    expect(equipMelee(kit, 'machete').ok).toBe(false);
    expect(equipMelee(kit, null).ok).toBe(true);
    expect(kit.melee).toBeNull();
    expect(buyMelee(kit, wallet(10), 'machete').ok).toBe(false);
  });

  it('the pawn shop buys them back; selling the carried one carries the next', () => {
    const kit = newKit(CONFIG.shop);
    const w = wallet(500);
    buyMelee(kit, w, 'sap');
    const before = w.cash;
    expect(sellMelee(kit, w, 'sap', CONFIG.shop).ok).toBe(true);
    expect(w.cash).toBe(before + Math.round(MELEE_BY_ID.sap.price * CONFIG.shop.sellShare));
    expect(kit.melee).toBe('knife');
    sellMelee(kit, w, 'knife', CONFIG.shop);
    expect(kit.melee).toBeNull();
    expect(sellMelee(kit, w, 'knife', CONFIG.shop).ok).toBe(false);
  });

  it('a save from before the melee slot gets the knife', () => {
    const old = JSON.parse(JSON.stringify(newKit(CONFIG.shop))) as Partial<Kit>;
    delete old.meleeOwned;
    delete old.melee;
    const kit = migrateKit(old as Kit);
    expect(kit.meleeOwned).toEqual(['knife']);
    expect(kit.melee).toBe('knife');
  });

  it('a save that sold its knife stays empty', () => {
    const kit = newKit(CONFIG.shop);
    kit.meleeOwned = [];
    kit.melee = null;
    migrateKit(kit);
    expect(kit.melee).toBeNull();
  });

  it('the firing range owns every melee weapon', () => {
    expect(rangeKit(CONFIG.shop).meleeOwned.sort()).toEqual(MELEE.map((m) => m.id).sort());
  });
});
