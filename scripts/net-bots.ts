// Headless bot clients for the online co-op server: one makes a room and plays host (sending
// snapshot-sized messages), the rest join and send inputs, for as long as you like. Reports
// messages sent and received, and anything that went wrong. Also checks that a client with the
// wrong protocol version is refused.
//
//   npm run bots                                  4 bots, 1 minute, ws://localhost:8787/ws
//   npm run bots -- --bots 4 --minutes 10 --url ws://192.168.1.20:8787/ws
import WebSocket from 'ws';
import { CONFIG } from '../src/config.ts';
import type { ServerMsg } from '../src/net/protocol.ts';

const arg = (name: string, dflt: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const URL_ = arg('url', `ws://localhost:${CONFIG.accounts.port}${CONFIG.net.path}`);
const BOTS = Math.max(1, Math.min(CONFIG.net.maxPlayersPerRoom, Number(arg('bots', '4'))));
const MINUTES = Number(arg('minutes', '1'));

const token = (i: number) => `bot${i}`.padEnd(20, 'x') + Math.random().toString(36).slice(2, 10);
const stats = { sent: 0, received: 0, relays: 0, snapsSent: 0, inputsSent: 0, errors: [] as string[] };

function connect(name: string, tok: string, v = CONFIG.net.protocolVersion): Promise<{ ws: WebSocket; id: string; refused: string; next: (t: ServerMsg['t']) => Promise<ServerMsg> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(URL_);
    const waiting: { t: string; fn: (m: ServerMsg) => void }[] = [];
    const next = (t: ServerMsg['t']) => new Promise<ServerMsg>((res) => waiting.push({ t, fn: res }));
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v, name, token: tok })));
    ws.on('error', (e) => reject(e));
    ws.on('close', (code, reason) => {
      if (code !== 1000) stats.errors.push(`${name} closed ${code} ${reason}`);
    });
    ws.on('message', (raw) => {
      stats.received++;
      const m = JSON.parse(raw.toString()) as ServerMsg;
      if (m.t === 'ping') ws.send(JSON.stringify({ t: 'pong', at: m.at }));
      if (m.t === 'relay') stats.relays++;
      if (m.t === 'error') stats.errors.push(`${name}: ${m.reason}`);
      if (m.t === 'welcome') resolve({ ws, id: m.id, refused: '', next });
      if (m.t === 'refused') resolve({ ws, id: '', refused: m.reason, next });
      const i = waiting.findIndex((w) => w.t === m.t);
      if (i >= 0) waiting.splice(i, 1)[0].fn(m);
    });
  });
}

const send = (ws: WebSocket, m: unknown) => {
  if (ws.readyState !== ws.OPEN) return;
  stats.sent++;
  ws.send(JSON.stringify(m));
};

async function main(): Promise<void> {
  console.log(`[bots] ${BOTS} bots for ${MINUTES} min against ${URL_}`);

  // A wrong version is refused with a reason.
  const { refused } = await connect('old', token(99), CONFIG.net.protocolVersion - 1);
  console.log(refused ? `[bots] old version refused: "${refused}"` : '[bots] FAIL: old version was not refused');
  if (!refused) process.exitCode = 1;
  stats.errors = stats.errors.filter((e) => !e.startsWith('old'));

  const host = await connect('host-bot', token(0));
  const roomP = host.next('room');
  send(host.ws, { t: 'create' });
  const room = (await roomP) as Extract<ServerMsg, { t: 'room' }>;
  console.log(`[bots] room ${room.code}`);
  const guests = [];
  for (let i = 1; i < BOTS; i++) {
    const g = await connect(`guest-bot-${i}`, token(i));
    send(g.ws, { t: 'join', code: room.code });
    await g.next('room');
    guests.push(g);
  }

  // Host: a snapshot-sized message 20 times a second. Guests: inputs 30 times a second.
  const fakeSnap = { k: 'snap', time: 0, guards: Array.from({ length: 30 }, (_, i) => ({ x: i, y: i, f: 0, st: 'patrol', aw: 0, a: 1, arm: 1, z: '' })) };
  const timers = [
    setInterval(() => {
      stats.snapsSent++;
      send(host.ws, { t: 'relay', data: { ...fakeSnap, time: Date.now() } });
    }, 1000 / CONFIG.net.snapshotHz),
    ...guests.map((g, i) => {
      let seq = 0;
      return setInterval(() => (stats.inputsSent++, send(g.ws, { t: 'relay', data: { k: 'in', seq: ++seq, held: (seq >> 4) & 15, pressed: 0, sx: Math.cos(seq / 20 + i), sy: Math.sin(seq / 20 + i), ax: 100, ay: 100 } })), 1000 / CONFIG.net.inputHz);
    }),
  ];
  const started = Date.now();
  const report = setInterval(() => {
    const s = Math.round((Date.now() - started) / 1000);
    console.log(`[bots] ${s}s  sent ${stats.sent}  received ${stats.received}  relays ${stats.relays}  errors ${stats.errors.length}`);
  }, 10_000);

  await new Promise((r) => setTimeout(r, MINUTES * 60_000));
  timers.forEach(clearInterval);
  clearInterval(report);

  // Let the last messages land. The host should have had every input; each guest every snapshot.
  await new Promise((r) => setTimeout(r, 500));
  const expected = stats.snapsSent * guests.length + stats.inputsSent;
  const rate = (n: number) => `${Math.round(n / (MINUTES * 60))}/s`;
  console.log(`[bots] done: host sent ${stats.snapsSent} snapshots (${rate(stats.snapsSent)}), guests ${stats.inputsSent} inputs (${rate(stats.inputsSent)})`);
  console.log(`[bots] relays delivered ${stats.relays} of ${expected}`);
  for (const e of stats.errors.slice(0, 10)) console.log(`[bots] error: ${e}`);
  if (stats.errors.length || stats.relays < expected) process.exitCode = 1;
  for (const c of [host, ...guests]) {
    send(c.ws, { t: 'leave' });
    c.ws.close(1000);
  }
  console.log(process.exitCode ? '[bots] FAILED' : '[bots] OK');
}

main().catch((e) => {
  console.error('[bots] could not run:', e?.message ?? e);
  process.exit(1);
});
