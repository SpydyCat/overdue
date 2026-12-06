// Rooms for online co-op: players say hello, make or join a room by code, and pass `relay`
// messages through it. No sockets in here (server/net.ts wires this to WebSockets), so it can be
// tested with fake connections and a fake clock.
import { makeRoomCode, type ClientMsg, type PeerInfo, type ServerMsg } from '../src/net/protocol.ts';

export interface LobbyConfig {
  protocolVersion: number;
  maxRooms: number;
  maxPlayersPerRoom: number;
  codeLength: number;
  pingEverySeconds: number;
  timeoutSeconds: number;
  reconnectGraceSeconds: number;
  emptyRoomCloseSeconds: number;
}

/** One open connection, as the lobby sees it. */
export interface Conn {
  send(msg: ServerMsg): void;
  close(reason: string): void;
}

interface Player {
  id: string;
  token: string;
  name: string;
  conn: Conn | null;
  room: string | null;
  lastSeen: number; // ms
  droppedAt: number | null; // ms, while disconnected
}

interface Room {
  code: string;
  hostId: string;
  players: string[]; // ids, in join order
  emptySince: number | null;
}

export type LogFn = (event: string, fields?: Record<string, unknown>) => void;

export class Lobby {
  private players = new Map<string, Player>(); // by id
  private byToken = new Map<string, Player>();
  private byConn = new Map<Conn, Player>();
  private rooms = new Map<string, Room>();
  private lastPing = 0;
  private nextId = 1;

  private cfg: LobbyConfig;
  private now: () => number;
  private random: () => number;
  private log: LogFn;

  constructor(cfg: LobbyConfig, now: () => number = Date.now, random: () => number = Math.random, log: LogFn = () => undefined) {
    this.cfg = cfg;
    this.now = now;
    this.random = random;
    this.log = log;
  }

  get roomCount(): number {
    return this.rooms.size;
  }
  get playerCount(): number {
    return [...this.players.values()].filter((p) => p.conn).length;
  }

  /** A message from a connection (already checked by parseClientMsg). */
  message(conn: Conn, msg: ClientMsg): void {
    const me = this.byConn.get(conn);
    if (me) me.lastSeen = this.now();
    if (msg.t === 'hello') return this.hello(conn, msg);
    if (!me) return conn.send({ t: 'error', reason: 'Say hello first.' });
    switch (msg.t) {
      case 'create':
        return this.create(me);
      case 'join':
        return this.join(me, msg.code);
      case 'leave':
        this.leave(me, 'You left the room.');
        return;
      case 'ping':
        return conn.send({ t: 'pong', at: msg.at });
      case 'pong':
        return;
      case 'relay':
        return this.relay(me, msg.to, msg.data);
    }
  }

  /** The connection closed (or timed out). The player keeps their room for the grace window. */
  disconnect(conn: Conn): void {
    const p = this.byConn.get(conn);
    this.byConn.delete(conn);
    if (!p || p.conn !== conn) return;
    p.conn = null;
    p.droppedAt = this.now();
    this.log('disconnect', { player: p.id, room: p.room });
    if (p.room) this.broadcastRoom(p.room);
  }

  /** Call about once a second: pings, timeouts, players who did not come back, empty rooms. */
  tick(): void {
    const now = this.now();
    if (now - this.lastPing >= this.cfg.pingEverySeconds * 1000) {
      this.lastPing = now;
      for (const p of this.players.values()) p.conn?.send({ t: 'ping', at: now });
    }
    for (const p of [...this.players.values()]) {
      if (p.conn && now - p.lastSeen > this.cfg.timeoutSeconds * 1000) {
        const c = p.conn;
        this.log('timeout', { player: p.id });
        this.disconnect(c);
        c.close('No reply from you for too long.');
      }
      if (!p.conn && p.droppedAt !== null && now - p.droppedAt > this.cfg.reconnectGraceSeconds * 1000) {
        if (p.room) this.leave(p, null);
        this.players.delete(p.id);
        this.byToken.delete(p.token);
      }
    }
    for (const r of [...this.rooms.values()]) {
      if (r.emptySince !== null && now - r.emptySince > this.cfg.emptyRoomCloseSeconds * 1000) {
        this.rooms.delete(r.code);
        this.log('room-closed', { room: r.code });
      }
    }
  }

  // ------------------------------------------------------------------------------------------------

  private hello(conn: Conn, msg: Extract<ClientMsg, { t: 'hello' }>): void {
    if (msg.v !== this.cfg.protocolVersion) {
      const newer = msg.v < this.cfg.protocolVersion ? 'Your game is older than the server' : 'Your game is newer than the server';
      conn.send({ t: 'refused', reason: `${newer} (version ${msg.v}, server ${this.cfg.protocolVersion}). Reload the page to update.` });
      conn.close('version mismatch');
      return;
    }
    if (this.byConn.has(conn)) return conn.send({ t: 'error', reason: 'Already said hello.' });
    let p = this.byToken.get(msg.token);
    if (p) {
      // Coming back (or the same browser in a second tab: the old connection gives way).
      if (p.conn && p.conn !== conn) {
        const old = p.conn;
        this.byConn.delete(old);
        old.send({ t: 'left', reason: 'You connected again from somewhere else.' });
        old.close('replaced');
      }
    } else {
      p = { id: `p${this.nextId++}`, token: msg.token, name: msg.name, conn: null, room: null, lastSeen: 0, droppedAt: null };
      this.players.set(p.id, p);
      this.byToken.set(p.token, p);
    }
    p.conn = conn;
    p.name = msg.name;
    p.lastSeen = this.now();
    p.droppedAt = null;
    this.byConn.set(conn, p);
    conn.send({ t: 'welcome', id: p.id });
    this.log('hello', { player: p.id, name: p.name, back: !!p.room });
    if (p.room && this.rooms.has(p.room)) this.broadcastRoom(p.room);
    else p.room = null;
  }

  private create(p: Player): void {
    if (p.room) this.leave(p, null);
    if (this.rooms.size >= this.cfg.maxRooms) return p.conn?.send({ t: 'error', reason: 'The server is full. Try again later.' });
    let code = '';
    for (let i = 0; i < 50 && (!code || this.rooms.has(code)); i++) code = makeRoomCode(this.cfg.codeLength, this.random);
    if (this.rooms.has(code)) return p.conn?.send({ t: 'error', reason: 'Could not make a room code. Try again.' });
    this.rooms.set(code, { code, hostId: p.id, players: [p.id], emptySince: null });
    p.room = code;
    this.log('room-created', { room: code, host: p.id });
    this.broadcastRoom(code);
  }

  private join(p: Player, code: string): void {
    const r = this.rooms.get(code);
    if (!r) return p.conn?.send({ t: 'error', reason: `No room with the code ${code}.` });
    if (r.players.includes(p.id)) return this.broadcastRoom(code);
    if (r.players.length >= this.cfg.maxPlayersPerRoom) return p.conn?.send({ t: 'error', reason: `Room ${code} is full.` });
    if (p.room) this.leave(p, null);
    r.players.push(p.id);
    r.emptySince = null;
    if (!this.players.get(r.hostId)) r.hostId = p.id;
    p.room = code;
    this.log('room-joined', { room: code, player: p.id });
    this.broadcastRoom(code);
  }

  /** Out of the room. The host's job passes to the next player; an empty room waits, then closes. */
  private leave(p: Player, reason: string | null): void {
    const r = p.room ? this.rooms.get(p.room) : undefined;
    p.room = null;
    if (reason) p.conn?.send({ t: 'left', reason });
    if (!r) return;
    r.players = r.players.filter((id) => id !== p.id);
    this.log('room-left', { room: r.code, player: p.id });
    if (r.hostId === p.id) r.hostId = r.players[0] ?? '';
    if (!r.players.length) r.emptySince = this.now();
    this.broadcastRoom(r.code);
  }

  private relay(p: Player, to: string | undefined, data: unknown): void {
    const r = p.room ? this.rooms.get(p.room) : undefined;
    if (!r) return;
    const out: ServerMsg = { t: 'relay', from: p.id, data };
    if (p.id !== r.hostId) {
      // Guests only talk to the host.
      this.players.get(r.hostId)?.conn?.send(out);
      return;
    }
    if (to !== undefined) {
      if (r.players.includes(to)) this.players.get(to)?.conn?.send(out);
      return;
    }
    for (const id of r.players) if (id !== p.id) this.players.get(id)?.conn?.send(out);
  }

  private broadcastRoom(code: string): void {
    const r = this.rooms.get(code);
    if (!r) return;
    const players: PeerInfo[] = r.players.map((id) => {
      const q = this.players.get(id)!;
      return { id, name: q.name, connected: !!q.conn };
    });
    for (const id of r.players) this.players.get(id)?.conn?.send({ t: 'room', code, hostId: r.hostId, players });
  }
}
