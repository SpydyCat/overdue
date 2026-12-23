# MULTIPLAYER.md: Overdue co-op plan

Handoff file for Claude Code. Read `CLAUDE.md` and `GAME_DESIGN.md` first. This file adds 2 to 4 player online co-op to the finished single-player game.

## Where we are (2026-12-06)

- **MP1 (local co-op): done.** Built before MP0, by choice: shared screen, any input mix, downed / revive / bleed-out, shared money, co-op survival runs.
- **Online co-op, stage one (host relay): done.** The user chose this stepping stone over doing MP0 first. The host's browser runs the mission. The server keeps rooms and relays messages: guests send inputs, the host sends full-state snapshots (about 20 a second) with the effects since the last one. Guests draw from the snapshots with their own camera and HUD. This covers most of MP2 (rooms, codes, handshake, version check, tokens, keep-alive, timeouts, bots, fake network) and part of MP6 (reconnect within the grace window, caps, rate limits, `/health`, JSON logs). Online play is single maps for 2 to 4 players; co-op survival runs stay local for now.
- **Rivals (PvP), MASSIVE_UPDATE U6: done.** 2 to 4 players against each other, free-for-all or teams, split screen on one computer (a view each, so nobody sees the other sides) or over the same host relay. The start message carries the match (`rv`, read back by `readMatch` in `src/logic/pvp.ts`); round results go out as the usual result message; each new round is a fresh start message. Online, the fog lifts only for your own side. Code: `src/logic/pvp.ts`, `src/scenes/RivalsScene.ts`, `src/ui/rivalsSetup.ts`.
- **Not done yet:** MP0 (sim out of `GameScene` so the server can run it), the authoritative server (the host leaving ends the mission), client prediction (a guest's own movement lags by about the round trip plus 100 ms), lag compensation, a shared hub and saved runs online (MP5), and a long soak on the NAS itself (MP6).
- **Deploy files: written.** `Dockerfile`, `docker-compose.yml` and `docs/DEPLOY.md` (QNAP Container Station, Tailscale, later Cloudflare Tunnel). The production build was tested served by the Node server; the image itself has not been built yet (Docker Desktop was not running on the PC).

Code: `server/rooms.ts` (rooms, no sockets), `server/net.ts` (WebSockets, limits), `src/net/protocol.ts` (client-server messages), `src/net/game.ts` (inputs, snapshots, snapshot buffer), `src/net/session.ts` (browser connection), `src/ui/onlineLobby.ts`, and the "online co-op" section of `src/scenes/GameScene.ts`. Tunables are in `CONFIG.net`.

### Testing on one PC and the local network

1. `npm run dev` on the host PC. It starts the game server (port 8787) and Vite (port 5173). The server window prints this PC's network address.
2. On the host PC: open http://localhost:5173, choose **Multiplayer > Online**, enter a name, then **Host a room**. Note the four-letter code.
3. On another device on the same network: open `http://<host PC address>:5173`, choose **Multiplayer > Online**, enter the code and **Join**. The other device needs only a browser. (A device running its own copy of the code can use `?server=<host PC address>:8787` to talk to this server.)
4. The host picks **Co-op mission** (then **Start mission**) or **Rivals (PvP)** (then **Start Rivals**). Esc on the host brings everyone back to the lobby; Esc on a guest leaves the room.
5. Two tabs on one PC also work, but each tab needs its own browser profile (or a private window), because the player token lives in local storage.

Other tools: `npm run bots -- --bots 4 --minutes 10` (headless clients against the server), `?lag=120&jitter=20&loss=3` on the page URL (fake network), and F1 in a mission (shows the role, ping and snapshot size).

## Working rules

- Do **one milestone at a time** (MP0, MP1, ...). Stop after each one, run the acceptance checks, and report before starting the next.
- Single player must keep working exactly as before at every step. Add a regression check at the end of each milestone.
- All tunables (tick rate, snapshot rate, interpolation delay, timeouts, limits) go in the single config file, never as magic numbers.
- All randomness uses the seeded RNG and runs **on the server only** in multiplayer.
- Keep logic separate from rendering. Phaser must only draw and read input.
- Write small unit tests for the sim and message handling. Commit after each milestone with a clear message.

## Decisions (already made)

- **Mode:** co-op, 2 to 4 players. PvP came later as Rivals (MASSIVE_UPDATE.md U6), a separate mode on the same relay.
- **Architecture:** authoritative server. Clients send inputs, the server runs the real game and sends back snapshots and events.
- **Transport:** WebSocket (`wss://` in production), JSON messages first.
- **Hosting:** the user's home server, running in Docker. Access via Tailscale first, a Cloudflare Tunnel later for public players.
- **Identity:** no accounts. A random player id and secret token stored in the browser's local storage.
- **Rejected:** deterministic lockstep (floating-point desyncs, bad for twitchy shooting) and host-authoritative P2P (NAT problems, host leaving ends the game).

## Design rules for co-op (confirm with the user if anything seems wrong)

1. **Death:** when a player's chest or head is hit and not stopped, they are **downed** (not dead). They bleed out over a configurable time (default 20 s). A teammate can revive them by holding interact next to them. A player who bleeds out is dead for the rest of the mission. The run ends when no player is standing or all are dead (game over, score = days survived).
2. **Money and rent:** one shared pool and one rent bill. The rent cycle is whatever the design doc says (3 days).
3. **Morality scale** (Fear vs Mercy) is a team value. Kills by any player affect it.
4. **Friendly fire:** on, using the same body-zone and armor rules as any other hit.
5. **Scaling:** enemy count, enemy armor tier and payout scale with player count. Put the formulas in the config file.
6. **Loadouts:** each player has their own weapons and armor, built in the workshop and paid from the shared pool.
7. **Noise:** every player's noise counts. One loud player alerts enemies for the whole team.

## Repo structure

Convert to an npm workspaces monorepo:

```
packages/
  shared/    pure TypeScript: sim, message types, constants, config, seeded RNG
  server/    Node process: rooms, sessions, sim instances, saves
  client/    Phaser renderer, input, prediction, interpolation, UI
```

`shared` must not import Phaser, the DOM, or Node-only modules. Both `client` and `server` import it.

One command (`npm run dev`) starts the server and the client together. Two browser tabs are two players.

## Network model

- **Tick:** server sim runs at a fixed rate (default 30 Hz) using an accumulator loop, not a naive `setInterval`.
- **Inputs:** clients send `{ seq, tick, moveX, moveY, aim, fire, reload, interact }`. Values are clamped on the server. Clients never send positions.
- **Snapshots:** server sends state (about 20 per second) containing players, enemies (position, state, suspicion), bullets, doors, loot.
- **Events (reliable, ordered):** shot fired, hit (with zone), armor absorbed, wound applied, death/downed/revived, noise, alert, surrender/flee, door/lock, money change, phase change.
- **Prediction:** the client predicts its own movement, keeps unacknowledged inputs, and re-applies them after each snapshot (server reconciliation).
- **Interpolation:** other players and enemies are drawn about 100 ms in the past between two snapshots.
- **Lag compensation:** the server rewinds other entities by the shooter's latency when resolving a hit. Add this in MP4, not before.
- **Body zones:** the server rolls the hit zone with the seeded RNG. Armor durability, wounds and medical costs are server state.

## Connection and session flow

1. **Hello:** client sends `{ protocolVersion, buildHash, name, token }`. Server refuses a version mismatch with a readable message.
2. **Identity:** if the token is unknown, the server creates the player. If known, it restores them (reconnect).
3. **Keep-alive:** ping both ways every few seconds. After about 10 s of silence mark the player disconnected.
4. **Rooms:** a player creates a room and gets a 4 to 5 letter code (no O, 0, I, 1). Others join with the code. Max players per room and max rooms per server come from config.
5. **Leader:** the room creator picks contracts and starts missions. If they leave, leadership passes to the next player.
6. **Phases:** Lobby → Hub (contract board, workshop, shop, rent) → Mission → Results → Hub → ... → Game Over. The server owns the phase and tells clients which screen to show.
7. **Late join:** only in the Hub. During a mission, only a reconnecting player (matched by token) can return, within a grace window (default 60 s). After that the player is downed or a bot takes over.
8. **Seeds:** the run has one seed. Each mission seed is derived from the run seed and day number.
9. **Room cleanup:** an empty room closes after a grace period. The run stays saved.

## Saving a run (server side)

Persist the run as JSON on disk (path from config): run seed, day number, rent timer, shared money, per-player wounds, inventory and weapon builds, morality value. Save at every Hub transition, never mid-mission. Provide a way to resume by reopening the same room. Write saves atomically (write to a temp file, then rename).

## Deployment (user's home server)

- Provide a `Dockerfile` and `docker-compose.yml` that run the server, with `restart: unless-stopped` and a volume for saves.
- The server also serves the built client, so players use one address.
- Document two access paths in `docs/DEPLOY.md`: Tailscale (default) and Cloudflare Tunnel or Caddy (later). Do not expose SSH or any other service.
- Add a `/health` endpoint and structured logs.

## Security and abuse limits

- Rate limit messages per connection and set a maximum message size.
- Validate and clamp every field of every message. Drop malformed messages and count them.
- Cap rooms, players per room and connections per address (all in config).
- Never trust client positions, damage, hit zones, money or phase requests.
- Only the leader may start missions or change contracts, and the server must check this.

## Milestones

### MP0: Sim refactor (no networking yet)

- Move all game rules into `packages/shared` as a pure TypeScript sim: movement, collision, bullets, body-zone damage, armor, wounds, enemy AI, noise events, morale, contracts and economy rules.
- Replace Phaser physics with simple collision in the sim (circles against a tile grid).
- The sim steps at a fixed tick from a list of inputs and produces a serializable state.
- Phaser renders from state and sends input.

**Accept when:** single player plays as before; the sim runs in a plain Node test with no Phaser; the same seed and same inputs give identical state twice; state survives `JSON.stringify` and `JSON.parse`.

### MP1: Local 2-player

- Support multiple player entities in the sim and multiple input sources (keyboard plus gamepad, or two keyboards).
- Add the downed, revive and bleed-out rules, friendly fire, and the shared money pool.
- Scale enemies with player count via config.

**Accept when:** two players can complete a mission on one machine; downing, revive and bleed-out work; the run ends when nobody is standing.

### MP2: Server, rooms and movement

Do this in small steps and report after each:

- **MP2a:** monorepo and `shared` package set up; `npm run dev` starts everything.
- **MP2b:** server with rooms and join by code.
- **MP2c:** handshake, protocol version check, tokens, keep-alive, timeouts.
- **MP2d:** two browser tabs in one room, walking on a shared map using inputs and snapshots (no prediction yet).
- **MP2e:** headless bot clients (Node scripts that join and send scripted inputs) and a fake-network flag (delay, jitter, packet loss) for the client socket.

**Accept when:** two tabs see each other move; a wrong protocol version is refused with a clear message; killing a tab marks the player disconnected within the timeout; 4 bots can join and move for 10 minutes with no crash.

### MP3: Combat and enemies

- Enemy AI runs only on the server. Sync shots, hits, zones, armor, wounds, downed, revive, noise, alerts, surrender and flee as events.
- Draw enemy state and the suspicion icon on clients from snapshots.
- Syncing of doors, loot, weapon pickups and contract objectives.

**Accept when:** two players can finish a full mission together; all damage numbers match the server; enemies react to noise from either player; the F1 overlay shows server tick, ping and snapshot size.

### MP4: Netcode polish

- Client-side prediction with reconciliation, interpolation for others and enemies, lag compensation for hits.
- Time sync estimate and a tunable interpolation delay.

**Accept when:** with the fake-network flag at 120 ms delay and 3% loss your own movement feels instant, other players move smoothly without teleporting, and shots that look like hits on screen mostly register.

### MP5: Session flow

- Lobby screen, shared Hub (contract board, workshop, shop, rent payment), results screen, leader controls, ready checks.
- Run saving and resuming. Late join in the Hub.

**Accept when:** a group can play several in-game days across multiple missions, pay rent together, close the room, and resume the same run later.

### MP6: Robustness and deploy

- Reconnect within the grace window, bot takeover or downed state for dropped players, leader handoff.
- Docker setup, `/health`, logs, `docs/DEPLOY.md`, rate limits and caps.
- Long soak test with bots.

**Accept when:** a player can drop and rejoin mid-mission without breaking it; killing the server and restarting it restores saved runs; the Docker image runs on the home server and is reachable over Tailscale.

## Optional later ideas (do not start without asking)

- Daily seeded run with an online leaderboard (days survived), which needs only a small backend because the RNG is seeded.
- WebRTC data channels if WebSocket jitter becomes a problem.
- Accounts and friends list.
- Spectating a teammate after death.
