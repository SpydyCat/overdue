import { describe, expect, it } from 'vitest';
import { Lobby, type Conn, type LobbyConfig } from './rooms.ts';
import { parseClientMsg, type ClientMsg, type ServerMsg } from '../src/net/protocol.ts';

const CFG: LobbyConfig = {
  protocolVersion: 3,
  maxRooms: 2,
  maxPlayersPerRoom: 3,
  codeLength: 4,
  pingEverySeconds: 3,
  timeoutSeconds: 10,
  reconnectGraceSeconds: 60,
  emptyRoomCloseSeconds: 60,
};

class FakeConn implements Conn {
  got: ServerMsg[] = [];
  closed: string | null = null;
  send(m: ServerMsg): void {
    this.got.push(m);
  }
  close(reason: string): void {
    this.closed = reason;
  }
  last<T extends ServerMsg['t']>(t: T): Extract<ServerMsg, { t: T }> | undefined {
    return [...this.got].reverse().find((m) => m.t === t) as Extract<ServerMsg, { t: T }> | undefined;
  }
}

function setup() {
  let now = 0;
  let seed = 1;
  const lobby = new Lobby(CFG, () => now, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  const say = (c: FakeConn, m: ClientMsg) => lobby.message(c, m);
  const hello = (c: FakeConn, token: string, name = 'Ann') => say(c, { t: 'hello', v: 3, name, token });
  return { lobby, say, hello, advance: (ms: number) => (now += ms) };
}

const T1 = 'aaaaaaaaaaaaaaaaaaaa';
const T2 = 'bbbbbbbbbbbbbbbbbbbb';
const T3 = 'cccccccccccccccccccc';

describe('lobby', () => {
  it('refuses another protocol version with a readable reason', () => {
    const { say } = setup();
    const c = new FakeConn();
    say(c, { t: 'hello', v: 2, name: 'x', token: T1 });
    expect(c.last('refused')?.reason).toMatch(/older than the server/);
    expect(c.closed).not.toBeNull();
  });

  it('makes a room and lets others join by code', () => {
    const { say, hello } = setup();
    const a = new FakeConn();
    const b = new FakeConn();
    hello(a, T1, 'Ann');
    hello(b, T2, 'Bob');
    say(a, { t: 'create' });
    const code = a.last('room')!.code;
    expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    say(b, { t: 'join', code });
    const room = b.last('room')!;
    expect(room.players.map((p) => p.name)).toEqual(['Ann', 'Bob']);
    expect(room.hostId).toBe(a.last('welcome')!.id);
    expect(a.last('room')!.players).toHaveLength(2);
  });

  it('says so for a wrong code and a full room', () => {
    const { say, hello } = setup();
    const conns = [T1, T2, T3, 'dddddddddddddddddddd'].map((t) => {
      const c = new FakeConn();
      hello(c, t);
      return c;
    });
    say(conns[1], { t: 'join', code: 'ZZZZ' });
    expect(conns[1].last('error')?.reason).toMatch(/No room/);
    say(conns[0], { t: 'create' });
    const code = conns[0].last('room')!.code;
    say(conns[1], { t: 'join', code });
    say(conns[2], { t: 'join', code });
    say(conns[3], { t: 'join', code });
    expect(conns[3].last('error')?.reason).toMatch(/full/);
  });

  it('relays: guests reach only the host, the host reaches one or all', () => {
    const { say, hello } = setup();
    const [a, b, c] = [new FakeConn(), new FakeConn(), new FakeConn()];
    hello(a, T1);
    hello(b, T2);
    hello(c, T3);
    say(a, { t: 'create' });
    const code = a.last('room')!.code;
    say(b, { t: 'join', code });
    say(c, { t: 'join', code });
    const bId = b.last('welcome')!.id;
    say(b, { t: 'relay', to: c.last('welcome')!.id, data: { k: 'in' } }); // `to` ignored for guests
    expect(a.last('relay')).toEqual({ t: 'relay', from: bId, data: { k: 'in' } });
    expect(c.last('relay')).toBeUndefined();
    say(a, { t: 'relay', data: { k: 'snap' } });
    expect(b.last('relay')?.data).toEqual({ k: 'snap' });
    expect(c.last('relay')?.data).toEqual({ k: 'snap' });
    say(a, { t: 'relay', to: bId, data: { k: 'start' } });
    expect(b.last('relay')?.data).toEqual({ k: 'start' });
    expect(c.last('relay')?.data).toEqual({ k: 'snap' });
  });

  it('passes the host on when the host leaves, and closes an empty room later', () => {
    const { lobby, say, hello, advance } = setup();
    const [a, b] = [new FakeConn(), new FakeConn()];
    hello(a, T1);
    hello(b, T2);
    say(a, { t: 'create' });
    const code = a.last('room')!.code;
    say(b, { t: 'join', code });
    say(a, { t: 'leave' });
    expect(b.last('room')!.hostId).toBe(b.last('welcome')!.id);
    say(b, { t: 'leave' });
    expect(lobby.roomCount).toBe(1);
    advance(61_000);
    lobby.tick();
    expect(lobby.roomCount).toBe(0);
  });

  it('times out a silent player, keeps their seat for the grace window, and takes them back', () => {
    const { lobby, say, hello, advance } = setup();
    const [a, b] = [new FakeConn(), new FakeConn()];
    hello(a, T1);
    hello(b, T2);
    say(a, { t: 'create' });
    const code = a.last('room')!.code;
    say(b, { t: 'join', code });
    advance(5_000);
    say(a, { t: 'pong', at: 0 }); // a is alive; b says nothing
    advance(6_000);
    lobby.tick();
    expect(b.closed).not.toBeNull();
    expect(a.last('room')!.players.find((p) => p.name === 'Ann' && !p.connected)).toBeTruthy();
    // b comes back on a new connection with the same token: same id, same room.
    const b2 = new FakeConn();
    hello(b2, T2);
    expect(b2.last('welcome')!.id).toBe(b.last('welcome')!.id);
    expect(b2.last('room')!.code).toBe(code);
    expect(a.last('room')!.players.every((p) => p.connected)).toBe(true);
  });

  it('drops a player who does not come back within the grace window', () => {
    const { lobby, say, hello, advance } = setup();
    const [a, b] = [new FakeConn(), new FakeConn()];
    hello(a, T1);
    hello(b, T2);
    say(a, { t: 'create' });
    say(b, { t: 'join', code: a.last('room')!.code });
    lobby.disconnect(b);
    for (let i = 0; i < 7; i++) {
      advance(10_000);
      say(a, { t: 'pong', at: 0 });
      lobby.tick();
    }
    expect(a.last('room')!.players).toHaveLength(1);
  });

  it('caps the number of rooms', () => {
    const { say, hello } = setup();
    const cs = [T1, T2, T3].map((t) => {
      const c = new FakeConn();
      hello(c, t);
      say(c, { t: 'create' });
      return c;
    });
    expect(cs[2].last('error')?.reason).toMatch(/full/);
  });

  it('wants hello before anything else', () => {
    const { say } = setup();
    const c = new FakeConn();
    say(c, { t: 'create' });
    expect(c.last('error')?.reason).toMatch(/hello/);
  });
});

describe('client messages', () => {
  const lim = { nameMax: 8, codeLength: 4 };
  it('drops malformed messages', () => {
    for (const raw of ['', 'nope', '[]', '{}', '{"t":"zap"}', '{"t":"join","code":5}', '{"t":"ping"}', '{"t":"hello","v":1,"token":"short"}', '{"t":"relay"}']) {
      expect(parseClientMsg(raw, lim)).toBeNull();
    }
  });
  it('cleans names and codes', () => {
    expect(parseClientMsg(JSON.stringify({ t: 'hello', v: 1, name: '  <b>Robert Tables</b> ', token: T1 }), lim)).toEqual({ t: 'hello', v: 1, name: 'bRobert', token: T1 });
    expect(parseClientMsg(JSON.stringify({ t: 'join', code: ' ab-cd ' }), lim)).toEqual({ t: 'join', code: 'ABCD' });
    expect(parseClientMsg(JSON.stringify({ t: 'join', code: 'AB0D' }), lim)).toBeNull(); // no 0 in codes
  });
});
