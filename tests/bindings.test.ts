import { describe, expect, it } from 'vitest';
import { ACTIONS, defaultBindings, parseBindings, rebind } from '../src/logic/bindings';

describe('bindings', () => {
  it('defaults bind every action on the keyboard and leave no accidental doubles', () => {
    const b = defaultBindings();
    for (const a of ACTIONS) expect(b.kb[a.id]).not.toBeNull();
    const kb = Object.values(b.kb);
    expect(new Set(kb).size).toBe(kb.length);
    // On the pad only the bayonet and kick share a button (B).
    const pad = Object.entries(b.pad).filter(([, v]) => v !== null);
    const shared = pad.filter(([, v]) => pad.filter(([, w]) => w === v).length > 1).map(([k]) => k).sort();
    expect(shared).toEqual(['bayonet', 'kick']);
  });

  it('keeps defaults for missing or broken stored values', () => {
    const b = parseBindings({ kb: { reload: 'key:70', fire: 'banana', sneak: null }, pad: { reload: 99, aim: 4 } });
    expect(b.kb.reload).toBe('key:70');
    expect(b.kb.fire).toBe('mouse:0'); // malformed: default
    expect(b.kb.sneak).toBeNull(); // cleared on purpose
    expect(b.pad.reload).toBe(2); // out of range: default
    expect(b.pad.aim).toBe(4);
    expect(parseBindings('nonsense')).toEqual(defaultBindings());
    expect(parseBindings(null)).toEqual(defaultBindings());
  });

  it('moving an action onto a used key unbinds the old one', () => {
    const b = defaultBindings();
    const lost = rebind(b, 'kb', 'reload', 'key:81'); // Q, which was swap
    expect(lost).toEqual(['swap']);
    expect(b.kb.reload).toBe('key:81');
    expect(b.kb.swap).toBeNull();
  });

  it('lets the bayonet and kick share, and clears a binding with null', () => {
    const b = defaultBindings();
    expect(rebind(b, 'pad', 'kick', 3)).toEqual(['swap']);
    expect(rebind(b, 'pad', 'bayonet', 3)).toEqual([]);
    expect(b.pad.kick).toBe(3);
    expect(b.pad.bayonet).toBe(3);
    expect(rebind(b, 'kb', 'map', null)).toEqual([]);
    expect(b.kb.map).toBeNull();
  });

  it('survives a JSON round trip', () => {
    const b = defaultBindings();
    rebind(b, 'kb', 'fire', 'mouse:4');
    expect(parseBindings(JSON.parse(JSON.stringify(b)))).toEqual(b);
  });
});
