// The browser's connection to the game server for online co-op: hello, rooms, relayed messages,
// pings, and reconnecting after a drop. One session for the whole page (it outlives scenes).
//
// URL flags for testing:
//   ?server=192.168.1.20:8787   talk to another server than the page came from
//   ?lag=120&jitter=20&loss=3   fake network: ms delay each way, ms jitter, % of lossy messages lost
import { CONFIG } from '../config';
import { parseServerMsg, type ClientMsg, type PeerInfo, type ServerMsg } from './protocol';

export interface RoomInfo {
  code: string;
  hostId: string;
  players: PeerInfo[];
}

type Listener<T> = (v: T) => void;

const TOKEN_KEY = 'overdue.net.token';
const NAME_KEY = 'overdue.net.name';

/** A random id and secret, kept in this browser so the server knows you when you come back. */
function myToken(): string {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    t = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 40);
    localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

export const savedName = (): string => localStorage.getItem(NAME_KEY) ?? '';
export const saveName = (n: string): void => localStorage.setItem(NAME_KEY, n);

function serverUrl(): string {
  const q = new URLSearchParams(location.search).get('server');
  const host = q || location.host;
  const secure = location.protocol === 'https:' && !q;
  return `${secure ? 'wss' : 'ws'}://${host}${CONFIG.net.path}`;
}

function fakeNet(): { lag: number; jitter: number; loss: number } {
  const q = new URLSearchParams(location.search);
  const n = (k: string) => Math.max(0, Number(q.get(k)) || 0);
  return { lag: n('lag'), jitter: n('jitter'), loss: Math.min(100, n('loss')) / 100 };
}

export class NetSession {
  id = '';
  name = '';
  room: RoomInfo | null = null;
  /** Round trip to the server, ms (smoothed). */
  rtt = 0;
  status: 'offline' | 'connecting' | 'online' | 'reconnecting' = 'offline';

  private ws: WebSocket | null = null;
  private wanted = false; // false once we leave on purpose: no reconnecting
  private retryTimer = 0;
  private pingTimer = 0;
  private droppedAt = 0;
  private fake = fakeNet();
  private lastOut = 0; // fake lag keeps messages in order
  private lastIn = 0;

  private relayFns = new Set<(from: string, data: unknown) => void>();
  private roomFns = new Set<Listener<RoomInfo | null>>();
  private noticeFns = new Set<Listener<string>>();
  private statusFns = new Set<Listener<NetSession['status']>>();

  get isHost(): boolean {
    return !!this.room && this.room.hostId === this.id;
  }
  get connected(): boolean {
    return this.status === 'online';
  }

  /** Connect and say hello. Resolves once the server welcomes you; rejects with a reason. */
  connect(name: string): Promise<void> {
    this.name = name;
    this.wanted = true;
    return new Promise((resolve, reject) => this.open(resolve, reject));
  }

  /** Leave the room and close the connection for good. */
  close(): void {
    this.wanted = false;
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.rawSend({ t: 'leave' });
    this.ws?.close();
    this.ws = null;
    this.room = null;
    this.setStatus('offline');
    this.roomFns.forEach((f) => f(null));
  }

  create(): void {
    this.send({ t: 'create' });
  }
  join(code: string): void {
    this.send({ t: 'join', code });
  }
  leave(): void {
    this.send({ t: 'leave' });
    this.room = null;
    this.roomFns.forEach((f) => f(null));
  }

  /**
   * A game message through the server. Host: to `to`, or to every guest. Guest: to the host.
   * `lossy` messages (inputs, snapshots) may be dropped by the fake-network flag.
   */
  relay(data: unknown, to?: string, lossy = false): void {
    if (lossy && this.fake.loss > 0 && Math.random() < this.fake.loss) return;
    this.send(to === undefined ? { t: 'relay', data } : { t: 'relay', to, data });
  }

  onRelay(fn: (from: string, data: unknown) => void): () => void {
    this.relayFns.add(fn);
    return () => this.relayFns.delete(fn);
  }
  onRoom(fn: Listener<RoomInfo | null>): () => void {
    this.roomFns.add(fn);
    return () => this.roomFns.delete(fn);
  }
  /** Errors and notices from the server, worded for players. */
  onNotice(fn: Listener<string>): () => void {
    this.noticeFns.add(fn);
    return () => this.noticeFns.delete(fn);
  }
  onStatus(fn: Listener<NetSession['status']>): () => void {
    this.statusFns.add(fn);
    return () => this.statusFns.delete(fn);
  }

  // ------------------------------------------------------------------------------------------------

  private open(resolve?: () => void, reject?: (why: string) => void): void {
    this.setStatus(this.status === 'reconnecting' ? 'reconnecting' : 'connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(serverUrl());
    } catch {
      reject?.('Could not reach the server.');
      return;
    }
    this.ws = ws;
    let welcomed = false;
    ws.onopen = () => this.rawSend({ t: 'hello', v: CONFIG.net.protocolVersion, name: this.name, token: myToken() });
    ws.onmessage = (e) => {
      const msg = typeof e.data === 'string' ? parseServerMsg(e.data) : null;
      if (!msg) return;
      if (msg.t === 'welcome') {
        welcomed = true;
        this.id = msg.id;
        this.setStatus('online');
        clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => this.send({ t: 'ping', at: performance.now() }), 2000);
        resolve?.();
        resolve = undefined;
        reject = undefined;
      }
      if (msg.t === 'refused') {
        this.wanted = false;
        reject?.(msg.reason);
        reject = undefined;
        this.noticeFns.forEach((f) => f(msg.reason));
      }
      this.deliver(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      clearInterval(this.pingTimer);
      if (!welcomed && reject) {
        reject('Could not reach the server. Is it running, and is the address right?');
        this.wanted = false;
      }
      if (!this.wanted) {
        this.setStatus('offline');
        return;
      }
      // Dropped: keep trying for the grace window; the server keeps our place.
      if (this.status !== 'reconnecting') this.droppedAt = performance.now();
      this.setStatus('reconnecting');
      if (performance.now() - this.droppedAt > CONFIG.net.reconnectGraceSeconds * 1000) {
        this.wanted = false;
        this.room = null;
        this.setStatus('offline');
        this.roomFns.forEach((f) => f(null));
        this.noticeFns.forEach((f) => f('Lost the connection to the server.'));
        return;
      }
      this.retryTimer = window.setTimeout(() => this.open(), 1000);
    };
  }

  private deliver(msg: ServerMsg): void {
    const run = () => this.handle(msg);
    const { lag, jitter } = this.fake;
    if (!lag && !jitter) return run();
    const at = Math.max(this.lastIn, performance.now() + lag + Math.random() * jitter);
    this.lastIn = at;
    setTimeout(run, at - performance.now());
  }

  private handle(msg: ServerMsg): void {
    switch (msg.t) {
      case 'room':
        this.room = { code: msg.code, hostId: msg.hostId, players: msg.players };
        this.roomFns.forEach((f) => f(this.room));
        return;
      case 'left':
        this.room = null;
        this.roomFns.forEach((f) => f(null));
        this.noticeFns.forEach((f) => f(msg.reason));
        return;
      case 'error':
        this.noticeFns.forEach((f) => f(msg.reason));
        return;
      case 'ping':
        return this.send({ t: 'pong', at: msg.at });
      case 'pong': {
        const rtt = performance.now() - msg.at;
        this.rtt = this.rtt ? this.rtt * 0.8 + rtt * 0.2 : rtt;
        return;
      }
      case 'relay':
        this.relayFns.forEach((f) => f(msg.from, msg.data));
        return;
    }
  }

  private send(msg: ClientMsg): void {
    const { lag, jitter } = this.fake;
    if (!lag && !jitter) return this.rawSend(msg);
    const at = Math.max(this.lastOut, performance.now() + lag + Math.random() * jitter);
    this.lastOut = at;
    setTimeout(() => this.rawSend(msg), at - performance.now());
  }

  private rawSend(msg: ClientMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private setStatus(s: NetSession['status']): void {
    if (this.status === s) return;
    this.status = s;
    this.statusFns.forEach((f) => f(s));
  }
}

let session: NetSession | null = null;
/** The page's one session. */
export function netSession(): NetSession {
  session ??= new NetSession();
  return session;
}
