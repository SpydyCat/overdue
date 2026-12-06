// WebSockets for online co-op: each socket becomes a lobby connection (server/rooms.ts), with a
// size limit, a message rate limit, a cap on connections per address and a count of bad messages.
import type { Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { CONFIG } from '../src/config.ts';
import { parseClientMsg, type ServerMsg } from '../src/net/protocol.ts';
import { Lobby, type Conn, type LogFn } from './rooms.ts';

const cfg = CONFIG.net;

export function attachNet(server: Server, log: LogFn): { lobby: Lobby; badMessages: () => number } {
  const lobby = new Lobby(cfg, Date.now, Math.random, log);
  const wss = new WebSocketServer({ noServer: true, maxPayload: cfg.maxMessageBytes });
  const perAddress = new Map<string, number>();
  let badTotal = 0;

  server.on('upgrade', (req, socket, head) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path !== cfg.path) return socket.destroy();
    const ip = req.socket.remoteAddress ?? '?';
    if ((perAddress.get(ip) ?? 0) >= cfg.maxConnectionsPerAddress) {
      log('refused-connection', { ip, why: 'too many from this address' });
      socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => onSocket(ws, ip));
  });

  function onSocket(ws: WebSocket, ip: string): void {
    perAddress.set(ip, (perAddress.get(ip) ?? 0) + 1);
    let windowStart = Date.now();
    let inWindow = 0;
    let bad = 0;
    const conn: Conn = {
      send: (msg: ServerMsg) => {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
      },
      close: (reason: string) => ws.close(1000, reason.slice(0, 120)),
    };
    ws.on('message', (data, isBinary) => {
      const now = Date.now();
      if (now - windowStart >= 1000) {
        windowStart = now;
        inWindow = 0;
      }
      if (++inWindow > cfg.maxMessagesPerSecond) return; // over the rate: dropped
      const msg = isBinary ? null : parseClientMsg(data.toString(), cfg);
      if (!msg) {
        bad++;
        badTotal++;
        if (bad >= cfg.maxBadMessages) {
          log('closed-bad-client', { ip, bad });
          ws.close(1008, 'Too many bad messages.');
        }
        return;
      }
      lobby.message(conn, msg);
    });
    ws.on('close', () => {
      const n = (perAddress.get(ip) ?? 1) - 1;
      if (n > 0) perAddress.set(ip, n);
      else perAddress.delete(ip);
      lobby.disconnect(conn);
    });
    ws.on('error', () => undefined);
  }

  setInterval(() => lobby.tick(), 1000).unref();
  return { lobby, badMessages: () => badTotal };
}
