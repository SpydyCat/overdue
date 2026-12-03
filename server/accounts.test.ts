import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Accounts } from './accounts.ts';

const DAY = 24 * 60 * 60 * 1000;

function setup() {
  let t = 1_000_000_000_000;
  const a = new Accounts(':memory:', CONFIG.accounts, () => t);
  return { a, advance: (days: number) => (t += days * DAY) };
}

describe('accounts', () => {
  it('signs up, logs in and checks the password', () => {
    const { a } = setup();
    const s = a.signUp('Vet_01', 'hunter2hunter2');
    expect(s.name).toBe('Vet_01');
    expect(a.authenticate(s.token).name).toBe('Vet_01');
    expect(a.logIn('vet_01', 'hunter2hunter2').name).toBe('Vet_01'); // names ignore case
    expect(() => a.logIn('Vet_01', 'wrong-password')).toThrow('Wrong name or password');
    expect(() => a.logIn('nobody', 'hunter2hunter2')).toThrow('Wrong name or password');
  });

  it('rejects bad names, short passwords and taken names', () => {
    const { a } = setup();
    expect(() => a.signUp('ab', 'longenough')).toThrow(/Name must be/);
    expect(() => a.signUp('has space', 'longenough')).toThrow(/Name must be/);
    expect(() => a.signUp('Rookie', 'short')).toThrow(/Password must be/);
    a.signUp('Rookie', 'longenough');
    expect(() => a.signUp('ROOKIE', 'longenough')).toThrow('That name is taken');
  });

  it('stores only token hashes, and logout ends the session', () => {
    const { a } = setup();
    const s = a.signUp('Ghost', 'password123');
    const rows = a.db.prepare('SELECT token_hash FROM sessions').all() as { token_hash: string }[];
    expect(rows.map((r) => r.token_hash)).not.toContain(s.token);
    a.logOut(s.token);
    expect(() => a.authenticate(s.token)).toThrow('Not logged in');
  });

  it('saves and loads a cloud save', () => {
    const { a } = setup();
    const me = a.authenticate(a.signUp('Saver', 'password123').token);
    expect(a.getSave(me.id)).toBeNull();
    a.putSave(me.id, { 'overdue.best': { days: 12, cause: 'rent' } });
    expect(a.getSave(me.id)?.data).toEqual({ 'overdue.best': { days: 12, cause: 'rent' } });
    expect(() => a.putSave(me.id, [1, 2])).toThrow('must be an object');
    expect(() => a.putSave(me.id, { big: 'x'.repeat(CONFIG.accounts.maxSaveBytes) })).toThrow('too large');
  });

  it('deletes an account and its save only with the right password', () => {
    const { a } = setup();
    const me = a.authenticate(a.signUp('Quitter', 'password123').token);
    a.putSave(me.id, { x: 1 });
    expect(() => a.deleteAccount(me.id, 'nope-nope-nope')).toThrow('Wrong name or password');
    a.deleteAccount(me.id, 'password123');
    expect(() => a.logIn('Quitter', 'password123')).toThrow();
    expect(a.db.prepare('SELECT COUNT(*) AS n FROM saves').get()).toEqual({ n: 0 });
    a.signUp('Quitter', 'password123'); // the name is free again
  });

  it('sweeps accounts unused for inactiveDays, keeps active ones', () => {
    const { a, advance } = setup();
    const days = CONFIG.accounts.inactiveDays;
    const idle = a.authenticate(a.signUp('Idle', 'password123').token);
    a.putSave(idle.id, { x: 1 });
    const busy = a.signUp('Busy', 'password123');
    advance(days - 10);
    a.logIn('Busy', 'password123');
    expect(a.sweep().accounts).toBe(0);
    advance(11); // Idle is now past the limit, Busy logged in 11 days ago
    expect(a.sweep().accounts).toBe(1);
    expect(() => a.logIn('Idle', 'password123')).toThrow();
    expect(a.db.prepare('SELECT COUNT(*) AS n FROM saves').get()).toEqual({ n: 0 });
    expect(a.logIn('Busy', 'password123').name).toBe('Busy');
    expect(() => a.authenticate(busy.token)).toThrow('Not logged in'); // that first login expired
  });
});
