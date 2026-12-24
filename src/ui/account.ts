// Logging in to the game server and keeping saves in the cloud (server/main.ts).
//
// The game always plays from local storage. While logged in, every change to a synced key marks
// the save dirty and uploads it shortly after. On login or page load the cloud save replaces the
// local one, unless this device has changes it never managed to upload (played offline), which
// are uploaded instead. Logging out removes the synced saves from this device, so the next person
// at a shared computer does not play your run. Without a server everything works as before.
import { CONFIG } from '../config';

const ACCOUNT_KEY = 'overdue.account';
const DIRTY_KEY = 'overdue.account.dirty';
/** Local-storage keys that belong to the account: survival run, best score, desert run, sound. */
export const SYNCED_KEYS = ['overdue.run', 'overdue.best', 'overdue.muted', 'overdue.campaign', 'overdue.campaign.checkpoint', 'overdue.campaign.done', 'overdue.santa', 'overdue.santa.done'] as const;

export interface AccountInfo {
  name: string;
  token: string;
}

export type SyncStatus = 'guest' | 'syncing' | 'synced' | 'offline';

function get(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function set(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage blocked: the account still works for this page load
  }
}

let info: AccountInfo | null = (() => {
  try {
    const a = JSON.parse(get(ACCOUNT_KEY) ?? 'null');
    return a && typeof a.name === 'string' && typeof a.token === 'string' ? a : null;
  } catch {
    return null;
  }
})();
let status: SyncStatus = info ? 'syncing' : 'guest';
let pushTimer: ReturnType<typeof setTimeout> | null = null;

const statusListeners = new Set<() => void>();
const reloadListeners = new Set<() => void>();

export const account = (): AccountInfo | null => info;
export const syncStatus = (): SyncStatus => status;

/** Called when anything about the account or its status changes. Returns an unsubscribe. */
export function onAccountChange(fn: () => void): () => void {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}

/** Called after local saves were replaced (cloud save loaded, or logged out). Stores clear caches here. */
export function onSavesReplaced(fn: () => void): () => void {
  reloadListeners.add(fn);
  return () => reloadListeners.delete(fn);
}

function setStatus(s: SyncStatus): void {
  status = s;
  statusListeners.forEach((f) => f());
}

function setInfo(a: AccountInfo | null): void {
  info = a;
  set(ACCOUNT_KEY, a ? JSON.stringify(a) : null);
}

/** A request to the server. Throws an Error with the server's message, or a network message. */
async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(info ? { Authorization: `Bearer ${info.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the game server.'), { offline: true });
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Server error (${res.status}).`), { status: res.status });
  return data as T;
}

const isAuthError = (e: unknown): boolean => (e as { status?: number }).status === 401;

/** The synced keys as they are in local storage right now. */
function localSave(): Record<string, string> {
  const data: Record<string, string> = {};
  for (const k of SYNCED_KEYS) {
    const v = get(k);
    if (v !== null) data[k] = v;
  }
  return data;
}

function replaceLocal(data: Record<string, unknown>): void {
  for (const k of SYNCED_KEYS) set(k, typeof data[k] === 'string' ? (data[k] as string) : null);
  set(DIRTY_KEY, null);
  reloadListeners.forEach((f) => f());
}

/** The server forgot this login (expired, or the account was removed): back to playing as a guest. */
function dropLogin(): void {
  setInfo(null);
  set(DIRTY_KEY, null);
  setStatus('guest');
}

async function push(): Promise<void> {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  if (!info) return;
  setStatus('syncing');
  try {
    await call('PUT', 'save', { data: localSave() });
    set(DIRTY_KEY, null);
    setStatus('synced');
  } catch (e) {
    if (isAuthError(e)) dropLogin();
    else setStatus('offline'); // stays dirty, uploaded on the next change or page load
  }
}

/** Bring this device and the cloud together: upload unsent local changes, else take the cloud save. */
async function sync(): Promise<void> {
  if (!info) return;
  setStatus('syncing');
  try {
    if (get(DIRTY_KEY)) return await push();
    const r = await call<{ save: { data: Record<string, unknown> } | null }>('GET', 'save');
    if (r.save) {
      replaceLocal(r.save.data);
      setStatus('synced');
    } else await push(); // new account: it adopts what this device has
  } catch (e) {
    if (isAuthError(e)) dropLogin();
    else setStatus('offline');
  }
}

/** Storage calls this after writing a key. Synced keys are uploaded shortly after. */
export function savedLocally(key: string): void {
  if (!info || !(SYNCED_KEYS as readonly string[]).includes(key)) return;
  set(DIRTY_KEY, '1');
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void push(), CONFIG.accounts.pushDelayMs);
}

export async function signUp(name: string, password: string): Promise<void> {
  const s = await call<AccountInfo>('POST', 'signup', { name, password });
  setInfo(s);
  set(DIRTY_KEY, '1'); // a new account starts with what this device has
  await sync();
}

export async function logIn(name: string, password: string): Promise<void> {
  const s = await call<AccountInfo>('POST', 'login', { name, password });
  setInfo(s);
  set(DIRTY_KEY, null); // an existing account brings its own save
  await sync();
}

/** Upload anything pending, end the login, and remove the account's saves from this device. */
export async function logOut(): Promise<void> {
  if (!info) return;
  if (get(DIRTY_KEY)) await push();
  await call('POST', 'logout').catch(() => undefined);
  setInfo(null);
  replaceLocal({});
  setStatus('guest');
}

/** Permanently delete the account and its cloud save. The saves on this device go too. */
export async function deleteAccount(password: string): Promise<void> {
  await call('DELETE', 'account', { password });
  setInfo(null);
  replaceLocal({});
  setStatus('guest');
}

/** On page load. */
export function initAccount(): void {
  void sync();
  // Last chance to upload a pending change; if it fails the dirty flag uploads it next time.
  window.addEventListener('pagehide', () => {
    if (!info || !get(DIRTY_KEY)) return;
    void fetch('/api/save', {
      method: 'PUT',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${info.token}` },
      body: JSON.stringify({ data: localSave() }),
    }).catch(() => undefined);
  });
}
