// Accounts, logins and cloud saves, kept in one SQLite database. No HTTP here, so it can be
// tested with an in-memory database and a fake clock.
//
// Passwords are stored as scrypt hashes with a per-account salt. Login tokens are random and
// only their SHA-256 hash is stored, so a copy of the database cannot be used to log in.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { CONFIG } from '../src/config.ts';

const DAY = 24 * 60 * 60 * 1000;

export type AccountsConfig = typeof CONFIG.accounts;

export class AccountError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface Session {
  token: string;
  name: string;
}

export interface CloudSave {
  data: Record<string, unknown>;
  updatedAt: number;
}

const NAME_RE = /^[A-Za-z0-9_-]+$/;

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

function hashPassword(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, 64);
}

export class Accounts {
  readonly db: DatabaseSync;
  readonly cfg: AccountsConfig;
  readonly now: () => number;

  constructor(path: string, cfg: AccountsConfig = CONFIG.accounts, now: () => number = Date.now) {
    this.cfg = cfg;
    this.now = now;
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        name_key TEXT NOT NULL UNIQUE,
        salt BLOB NOT NULL,
        hash BLOB NOT NULL,
        created_at INTEGER NOT NULL,
        last_seen INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        last_used INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS saves (
        account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS accounts_last_seen ON accounts(last_seen);
    `);
  }

  close(): void {
    this.db.close();
  }

  /** Create an account and log it in. */
  signUp(name: string, password: string): Session {
    name = name.trim();
    const { nameMin, nameMax, passwordMin, passwordMax } = this.cfg;
    if (name.length < nameMin || name.length > nameMax || !NAME_RE.test(name)) {
      throw new AccountError(`Name must be ${nameMin} to ${nameMax} letters, digits, - or _.`, 400);
    }
    if (password.length < passwordMin || password.length > passwordMax) {
      throw new AccountError(`Password must be ${passwordMin} to ${passwordMax} characters.`, 400);
    }
    const key = name.toLowerCase();
    if (this.db.prepare('SELECT 1 FROM accounts WHERE name_key = ?').get(key)) {
      throw new AccountError('That name is taken.', 409);
    }
    const salt = randomBytes(16);
    const t = this.now();
    const r = this.db
      .prepare('INSERT INTO accounts (name, name_key, salt, hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name, key, salt, hashPassword(password, salt), t, t);
    return { token: this.newSession(Number(r.lastInsertRowid)), name };
  }

  /** Check a name and password. Same message for a wrong name and a wrong password. */
  logIn(name: string, password: string): Session {
    const row = this.db.prepare('SELECT id, name, salt, hash FROM accounts WHERE name_key = ?').get(name.trim().toLowerCase()) as
      | { id: number; name: string; salt: Uint8Array; hash: Uint8Array }
      | undefined;
    // Hash even when the name is unknown, so timing does not reveal which names exist.
    const salt = row ? Buffer.from(row.salt) : randomBytes(16);
    const given = hashPassword(password.slice(0, this.cfg.passwordMax), salt);
    if (!row || !timingSafeEqual(given, Buffer.from(row.hash))) {
      throw new AccountError('Wrong name or password.', 401);
    }
    this.db.prepare('UPDATE accounts SET last_seen = ? WHERE id = ?').run(this.now(), row.id);
    return { token: this.newSession(row.id), name: row.name };
  }

  private newSession(accountId: number): string {
    const token = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT INTO sessions (token_hash, account_id, last_used) VALUES (?, ?, ?)').run(hashToken(token), accountId, this.now());
    return token;
  }

  /** The account a token belongs to. Using a token keeps both it and the account alive. */
  authenticate(token: string): { id: number; name: string } {
    const t = this.now();
    const row = this.db
      .prepare('SELECT a.id, a.name, s.last_used FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?')
      .get(hashToken(token)) as { id: number; name: string; last_used: number } | undefined;
    if (!row || t - row.last_used > this.cfg.sessionDays * DAY) {
      throw new AccountError('Not logged in.', 401);
    }
    this.db.prepare('UPDATE sessions SET last_used = ? WHERE token_hash = ?').run(t, hashToken(token));
    this.db.prepare('UPDATE accounts SET last_seen = ? WHERE id = ?').run(t, row.id);
    return { id: row.id, name: row.name };
  }

  logOut(token: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }

  getSave(accountId: number): CloudSave | null {
    const row = this.db.prepare('SELECT data, updated_at FROM saves WHERE account_id = ?').get(accountId) as
      | { data: string; updated_at: number }
      | undefined;
    return row ? { data: JSON.parse(row.data), updatedAt: row.updated_at } : null;
  }

  putSave(accountId: number, data: unknown): number {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new AccountError('A save must be an object.', 400);
    const text = JSON.stringify(data);
    if (Buffer.byteLength(text) > this.cfg.maxSaveBytes) throw new AccountError('Save is too large.', 413);
    const t = this.now();
    this.db
      .prepare('INSERT INTO saves (account_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at')
      .run(accountId, text, t);
    return t;
  }

  /** Delete an account and everything it owns. Needs the password again. */
  deleteAccount(accountId: number, password: string): void {
    const row = this.db.prepare('SELECT name FROM accounts WHERE id = ?').get(accountId) as { name: string } | undefined;
    if (!row) throw new AccountError('Not logged in.', 401);
    this.logIn(row.name, password); // throws on a wrong password
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(accountId);
  }

  /** Remove accounts unused for `inactiveDays` and logins unused for `sessionDays`. */
  sweep(): { accounts: number; sessions: number } {
    const t = this.now();
    const accounts = this.db.prepare('DELETE FROM accounts WHERE last_seen < ?').run(t - this.cfg.inactiveDays * DAY).changes;
    const sessions = this.db.prepare('DELETE FROM sessions WHERE last_used < ?').run(t - this.cfg.sessionDays * DAY).changes;
    return { accounts: Number(accounts), sessions: Number(sessions) };
  }
}
