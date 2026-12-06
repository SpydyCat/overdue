// The game server: a small JSON API for accounts and cloud saves, plus the built game from dist/
// when it exists (so one address serves everything on the home server).
//
//   node server/main.ts            data in ./data/accounts.db
//   OVERDUE_DB=/path/to.db PORT=80 node server/main.ts
//
// API (JSON, "Authorization: Bearer <token>" where a login is needed):
//   POST   /api/signup   { name, password }  -> { token, name }
//   POST   /api/login    { name, password }  -> { token, name }
//   POST   /api/logout                        -> {}
//   GET    /api/save                          -> { name, save: { data, updatedAt } | null }
//   PUT    /api/save     { data }             -> { updatedAt }
//   DELETE /api/account  { password }         -> {}
//   GET    /health                            -> { ok, rooms, players, uptime }
//
// Online co-op: WebSocket rooms at CONFIG.net.path (server/net.ts, server/rooms.ts).
import { networkInterfaces } from 'node:os';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG } from '../src/config.ts';
import { AccountError, Accounts } from './accounts.ts';
import { attachNet } from './net.ts';

/** One JSON line per event, so logs can be searched and parsed. */
function log(event: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...fields }));
}

const cfg = CONFIG.accounts;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = process.env.OVERDUE_DB ?? join(root, 'data', 'accounts.db');
mkdirSync(dirname(dbPath), { recursive: true });
const accounts = new Accounts(dbPath);

// --- Old accounts -------------------------------------------------------------------------------
function sweep(): void {
  const r = accounts.sweep();
  if (r.accounts || r.sessions) console.log(`[sweep] removed ${r.accounts} inactive accounts, ${r.sessions} expired logins`);
}
sweep();
setInterval(sweep, cfg.sweepHours * 60 * 60 * 1000).unref();

// --- Failed-attempt limit per address -----------------------------------------------------------
const fails = new Map<string, number[]>();
function tooManyFails(ip: string): boolean {
  const since = Date.now() - cfg.failWindowMinutes * 60 * 1000;
  const list = (fails.get(ip) ?? []).filter((t) => t > since);
  fails.set(ip, list);
  return list.length >= cfg.failLimit;
}
const noteFail = (ip: string) => fails.set(ip, [...(fails.get(ip) ?? []), Date.now()]);
setInterval(() => {
  for (const ip of [...fails.keys()]) {
    tooManyFails(ip); // drops attempts older than the window
    if (!fails.get(ip)!.length) fails.delete(ip);
  }
}, 60 * 1000).unref();

// --- HTTP plumbing ------------------------------------------------------------------------------
function send(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(text);
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req as AsyncIterable<Buffer>) {
    size += c.length;
    if (size > cfg.maxSaveBytes + 1024) throw new AccountError('Request is too large.', 413);
    chunks.push(c);
  }
  if (!size) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return v && typeof v === 'object' ? v : {};
  } catch {
    throw new AccountError('Bad JSON.', 400);
  }
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const bearer = (req: IncomingMessage): string => /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';

async function api(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
  const ip = req.socket.remoteAddress ?? '?';
  const route = `${req.method} ${path}`;
  if (route === 'POST /api/signup' || route === 'POST /api/login') {
    if (tooManyFails(ip)) throw new AccountError('Too many attempts. Wait a few minutes and try again.', 429);
    const body = await readJson(req);
    try {
      const s = route === 'POST /api/signup' ? accounts.signUp(str(body.name), str(body.password)) : accounts.logIn(str(body.name), str(body.password));
      return send(res, 200, s);
    } catch (e) {
      noteFail(ip);
      throw e;
    }
  }
  if (route === 'POST /api/logout') {
    accounts.logOut(bearer(req));
    return send(res, 200, {});
  }
  const me = accounts.authenticate(bearer(req));
  if (route === 'GET /api/save') return send(res, 200, { name: me.name, save: accounts.getSave(me.id) });
  if (route === 'PUT /api/save') {
    const body = await readJson(req);
    return send(res, 200, { updatedAt: accounts.putSave(me.id, body.data) });
  }
  if (route === 'DELETE /api/account') {
    if (tooManyFails(ip)) throw new AccountError('Too many attempts. Wait a few minutes and try again.', 429);
    const body = await readJson(req);
    try {
      accounts.deleteAccount(me.id, str(body.password));
    } catch (e) {
      noteFail(ip);
      throw e;
    }
    return send(res, 200, {});
  }
  throw new AccountError('Not found.', 404);
}

// --- The built game -----------------------------------------------------------------------------
const dist = join(root, 'dist');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

function serveStatic(res: ServerResponse, path: string): void {
  let file = normalize(join(dist, decodeURIComponent(path)));
  if (!file.startsWith(dist)) return send(res, 403, { error: 'Forbidden.' });
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('No build found. Run "npm run build", or use "npm run dev" while developing.');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}

const started = Date.now();
const server = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path === '/health') {
    return send(res, 200, { ok: true, rooms: net.lobby.roomCount, players: net.lobby.playerCount, badMessages: net.badMessages(), uptime: Math.round((Date.now() - started) / 1000) });
  }
  if (!path.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed.' });
    return serveStatic(res, path);
  }
  api(req, res, path).catch((e: unknown) => {
    if (e instanceof AccountError) return send(res, e.status, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Server error.' });
  });
});

const net = attachNet(server, log);

const port = Number(process.env.PORT ?? cfg.port);
server.listen(port, () => {
  console.log(`[overdue] server on http://localhost:${port}  (accounts: ${dbPath})`);
  // Addresses other devices on the network can use.
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`[overdue]   on your network: http://${a.address}:${port}`);
  }
});
