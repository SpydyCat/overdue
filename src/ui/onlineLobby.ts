// Online co-op lobby: connect to the game server, host a room or join one with its code, see who
// is in, and (host) pick the map and start. A guest is taken into the mission when the host starts.
import { UI_CURSOR } from '../data/art';
import { CONFIG } from '../config';
import { formatSeed, parseSeedString, randomSeedInfo } from '../logic/seed';
import { gameKind, type StartMsg } from '../net/game';
import { fromStart } from '../net/online';
import { cleanName, normaliseCode } from '../net/protocol';
import { netSession, saveName, savedName, type RoomInfo } from '../net/session';
import type { OnlineGame } from '../scenes/GameScene';
import type { SeedInfo } from '../logic/seed';
import { suspendPadBridge } from './controls';
import { loadRivalsSettings, renderRivalsRows, saveRivalsSettings } from './rivalsSetup';
import { newMatch, newMatchCode, roundSeed, type RivalsMatch } from '../logic/pvp';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
}

const BUTTON = 'font:inherit;font-size:14px;padding:7px 14px;background:#2a2e36;color:#e8ecf1;border:1px solid #5a5f6b;cursor:pointer';
const INPUT = 'font:inherit;font-size:14px;padding:6px 8px;background:#0f1114;color:#e8ecf1;border:1px solid #5a5f6b';
const COLORS = CONFIG.coop.hudColors;

export interface LobbyOptions {
  notice?: string;
  /** Into the mission (host: after Start; guest: when the host starts). `rivals`: a Rivals match. */
  start: (seed: SeedInfo, online: OnlineGame, rivals: RivalsMatch | null) => void;
  /** Back to the menu. */
  close: () => void;
}

export function openOnlineLobby(opts: LobbyOptions): void {
  const net = netSession();
  suspendPadBridge(true);
  let seed = randomSeedInfo();
  let mode: 'coop' | 'rivals' = 'coop';
  let rivals = loadRivalsSettings();
  let notice = opts.notice ?? '';
  let busy = false;

  const overlay = el('div', `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000b;z-index:10;font-family:monospace;cursor:${UI_CURSOR}`);
  const box = el('div', 'background:#1b1d22;border:1px solid #5a5f6b;padding:18px 20px;color:#d8dde6;width:600px;max-width:calc(100vw - 32px);box-sizing:border-box');
  overlay.append(box);
  document.body.append(overlay);

  const offs = [
    net.onRoom(() => render()),
    net.onStatus(() => render()),
    net.onNotice((n) => {
      notice = n;
      render();
    }),
    net.onRelay((from, data) => {
      // The host started (or is already in) a mission: in we go.
      if (gameKind(data) !== 'start' || !net.room || from !== net.room.hostId) return;
      const r = fromStart(net, data as StartMsg);
      if (!r.ok) {
        notice = r.reason;
        return render();
      }
      finish();
      opts.start(r.seed, r.online, r.rivals);
    }),
  ];
  const ticker = window.setInterval(() => net.room && renderStatus(), 1000);

  function finish(): void {
    offs.forEach((f) => f());
    clearInterval(ticker);
    overlay.remove();
    setTimeout(() => suspendPadBridge(false), 150);
  }

  function back(): void {
    net.close();
    finish();
    opts.close();
  }

  // Keep keys away from Phaser, which listens on the window and swallows the keys the game uses
  // (WASD and the rest), so they would never reach the name and code boxes.
  overlay.addEventListener('keyup', (e) => e.stopPropagation());
  overlay.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (net.room) net.leave();
      else back();
    }
  });

  /** Connected with this name (reconnecting if the name changed). */
  async function ensureOnline(name: string): Promise<boolean> {
    if (net.connected && net.name === name) return true;
    if (net.status !== 'offline') net.close();
    busy = true;
    notice = 'Connecting...';
    render();
    try {
      await net.connect(name);
      notice = '';
      return true;
    } catch (why) {
      notice = String(why);
      return false;
    } finally {
      busy = false;
      render();
    }
  }

  const statusLine = el('div', 'font-size:12px;color:#8b93a1;margin-bottom:12px;min-height:1.3em');
  function renderStatus(): void {
    const st = net.status === 'online' ? `connected · ping ${Math.round(net.rtt)} ms` : net.status;
    statusLine.textContent = `Server ${location.search.includes('server=') ? new URLSearchParams(location.search).get('server') : location.host} · ${st}`;
  }

  function render(): void {
    box.innerHTML = '';
    box.append(el('div', 'font-size:18px;margin-bottom:4px;color:#fff', 'Online: co-op or Rivals'));
    renderStatus();
    box.append(statusLine);
    if (net.room) renderRoom(net.room);
    else renderEntry();
    const foot = el('div', 'display:flex;justify-content:space-between;align-items:center;margin-top:16px;gap:12px');
    const msg = el('div', 'font-size:12px;color:#ffd34d;flex:1', notice);
    const backBtn = el('button', BUTTON, net.room ? 'Leave room' : 'Back');
    backBtn.onclick = () => (net.room ? net.leave() : back());
    foot.append(msg, backBtn);
    box.append(foot);
  }

  function renderEntry(): void {
    const name = el('input', `${INPUT};width:200px`);
    name.maxLength = CONFIG.net.nameMax;
    name.placeholder = 'Your name';
    name.value = savedName();
    const nameRow = el('div', 'display:flex;gap:10px;align-items:center;margin-bottom:14px');
    nameRow.append(el('span', 'width:90px', 'Name'), name);
    box.append(nameRow);
    const getName = () => {
      const n = cleanName(name.value, CONFIG.net.nameMax);
      saveName(n);
      return n;
    };

    const hostRow = el('div', 'display:flex;gap:10px;align-items:center;margin-bottom:10px');
    const hostBtn = el('button', BUTTON, 'Host a room');
    hostBtn.disabled = busy;
    hostBtn.onclick = async () => {
      if (await ensureOnline(getName())) net.create();
    };
    hostRow.append(el('span', 'width:90px', 'Host'), hostBtn, el('span', 'font-size:12px;color:#8b93a1', 'you run the mission; friends join with the code'));
    box.append(hostRow);

    const joinRow = el('div', 'display:flex;gap:10px;align-items:center');
    const code = el('input', `${INPUT};width:90px;text-transform:uppercase;letter-spacing:3px`);
    code.maxLength = 8;
    code.placeholder = 'CODE';
    const joinBtn = el('button', BUTTON, 'Join');
    joinBtn.disabled = busy;
    const join = async () => {
      const c = normaliseCode(code.value);
      if (c.length !== CONFIG.net.codeLength) {
        notice = `Room codes are ${CONFIG.net.codeLength} letters.`;
        return render();
      }
      if (await ensureOnline(getName())) net.join(c);
    };
    joinBtn.onclick = join;
    code.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') void join();
    });
    joinRow.append(el('span', 'width:90px', 'Join'), code, joinBtn);
    box.append(joinRow);

    box.append(
      el(
        'div',
        'font-size:11px;color:#6f7785;margin-top:14px;line-height:1.5',
        'Friends on other devices open this game at this computer\'s network address (the server window lists it, ' +
          'for example http://192.168.1.20:5173 while developing), then choose Multiplayer, Online and Join.',
      ),
    );
  }

  function renderRoom(room: RoomInfo): void {
    const head = el('div', 'display:flex;align-items:baseline;gap:12px;margin-bottom:10px');
    head.append(el('span', '', 'Room'), el('span', 'font-size:30px;letter-spacing:6px;color:#fff', room.code));
    head.append(el('span', 'font-size:12px;color:#8b93a1', `${room.players.length}/${CONFIG.net.maxPlayersPerRoom} players`));
    box.append(head);
    const list = el('div', 'border:1px solid #3a3f4a;padding:8px 10px;margin-bottom:12px');
    room.players.forEach((p, i) => {
      const row = el('div', 'display:flex;gap:10px;padding:2px 0');
      row.append(el('span', `color:${COLORS[i] ?? '#fff'};width:28px`, `P${i + 1}`));
      row.append(el('span', 'flex:1', `${p.name}${p.id === net.id ? ' (you)' : ''}`));
      row.append(el('span', 'font-size:12px;color:#8b93a1', `${p.id === room.hostId ? 'host' : ''}${p.connected ? '' : ' disconnected'}`));
      list.append(row);
    });
    box.append(list);
    if (!net.isHost) {
      box.append(el('div', 'font-size:13px;color:#8b93a1', 'Waiting for the host to start the mission...'));
      return;
    }
    const modeRow = el('div', 'display:flex;gap:10px;align-items:center;margin-bottom:10px');
    modeRow.append(el('span', 'width:50px', 'Mode'));
    for (const [m, label] of [['coop', 'Co-op mission'], ['rivals', 'Rivals (PvP)']] as const) {
      const b = el('button', `${BUTTON}${mode === m ? ';background:#2f5a3a;border-color:#8fe388' : ''}`, label);
      b.onclick = () => {
        mode = m;
        render();
      };
      modeRow.append(b);
    }
    box.append(modeRow);
    const roomSlots = () => {
      const me = room.players.find((p) => p.id === net.id);
      const others = room.players.filter((p) => p.id !== net.id && p.connected);
      return [...(me ? [me] : []), ...others].map((p) => ({ id: p.id, name: p.name }));
    };
    if (mode === 'rivals') {
      // Rivals: the rules; the match picks its own buildings.
      const rows = el('div', 'margin-bottom:10px');
      renderRivalsRows(rows, rivals, (n) => {
        rivals = n;
        saveRivalsSettings(n);
        render();
      });
      box.append(rows);
      const go = el('button', `${BUTTON};background:#2f5a3a;border-color:#4f8a5a`, 'Start Rivals');
      go.onclick = () => {
        const slots = roomSlots();
        if (slots.length < 2) {
          notice = 'Rivals needs at least two players in the room.';
          return render();
        }
        const match = newMatch(rivals, slots.length, newMatchCode(Date.now()));
        finish();
        opts.start(roundSeed(match), { session: net, slots, localIndex: 0 }, match);
      };
      box.append(go);
      box.append(el('span', 'font-size:12px;color:#8b93a1;margin-left:10px', 'Esc in the match brings everyone back here.'));
      return;
    }
    const seedRow = el('div', 'display:flex;gap:10px;align-items:center;margin-bottom:10px');
    const seedIn = el('input', `${INPUT};width:260px`);
    seedIn.value = formatSeed(seed);
    const newBtn = el('button', BUTTON, 'New');
    newBtn.onclick = () => {
      seed = randomSeedInfo(seed.difficulty);
      seedIn.value = formatSeed(seed);
    };
    seedRow.append(el('span', 'width:50px', 'Seed'), seedIn, newBtn);
    box.append(seedRow);
    const startBtn = el('button', `${BUTTON};background:#2f5a3a;border-color:#4f8a5a`, 'Start mission');
    startBtn.onclick = () => {
      const parsed = parseSeedString(seedIn.value);
      if (!parsed.ok) {
        notice = parsed.error;
        return render();
      }
      seed = parsed.seed;
      const slots = roomSlots();
      finish();
      opts.start(seed, { session: net, slots, localIndex: 0 }, null);
    };
    box.append(startBtn);
    box.append(el('span', 'font-size:12px;color:#8b93a1;margin-left:10px', 'Esc in the mission brings everyone back here.'));
  }

  // Joining (or coming back to) a room whose host is already in a mission: ask to be let in.
  let lastRoom = '';
  offs.push(
    net.onRoom((room) => {
      const key = room ? `${room.code}:${room.hostId}` : '';
      if (room && key !== lastRoom && !net.isHost) net.relay({ k: 'ready' });
      lastRoom = key;
    }),
  );
  if (net.room && !net.isHost) net.relay({ k: 'ready' });
  render();
}
