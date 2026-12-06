# Running Overdue on the QNAP

One container serves everything on one port (8787): the game itself, accounts and cloud saves, and online co-op. Players open `http://<NAS address>:8787` in a browser. Nothing needs installing on their side.

The container is defined by `Dockerfile` and `docker-compose.yml` in the project root. Accounts and saves live in a Docker volume (`overdue-data`), so rebuilding or updating the container keeps them.

## 1. Check the NAS processor

In QTS: **Control Panel > System > System Status > System Information**, look at the CPU.

- Intel or AMD (x86-64): nothing special.
- ARM (e.g. Annapurna Labs, Cortex): fine too, but if you build the image on your PC (option B), build it for ARM.

Container Station must be installed (App Center), version 3 or later.

## 2. Get the container onto the NAS

Pick one.

### Option A: build on the NAS (simplest)

1. Copy the project folder to a NAS share, for example `\\NAS\Container\overdue`. Skip `node_modules`, `dist`, `data` and `Assets` (they are big and not needed; the build makes its own).
2. Turn on SSH for a moment: **Control Panel > Network & File Services > Telnet / SSH**, tick "Allow SSH connection" (LAN only; never forward port 22 on your router).
3. From your PC: `ssh admin@<NAS address>` (your admin user), then:

   ```sh
   cd /share/Container/overdue
   docker compose up -d --build
   ```

   (On older Container Station, the command is `docker-compose`.) The first build takes a few minutes.
4. Turn SSH off again.

The container now shows under **Container Station > Applications** as `overdue`, and starts by itself after a NAS reboot (`restart: unless-stopped`).

### Option B: build on your PC, import on the NAS

Needs Docker Desktop running on the PC.

1. In the project folder:

   ```sh
   docker build -t overdue:latest .
   # ARM NAS instead:
   docker buildx build --platform linux/arm64 -t overdue:latest --load .
   docker save overdue:latest -o overdue.tar
   ```

2. **Container Station > Images > Import**, pick `overdue.tar`.
3. **Container Station > Applications > Create**, name it `overdue`, and paste `docker-compose.yml` with the `build: .` line removed (the image is already there).

## 3. Play

- On your home network: `http://<NAS address>:8787` (find the address in Qfinder or your router). Co-op > Online co-op works exactly as it did on the PC.
- Check it is healthy: `http://<NAS address>:8787/health` shows `{"ok":true,...}`, with the number of rooms and players.
- Logs: Container Station > the `overdue` container > Logs. Each line is one JSON event (rooms made, joins, drops, timeouts).

If 8787 is taken on the NAS, change the left number in `ports:` (e.g. `"9000:8787"`) and use that port in the address.

Do **not** forward the port on your router. For friends outside your home, use Tailscale (below).

## 4. Friends outside your home: Tailscale (recommended first)

Tailscale puts your NAS and your friends' devices on a private network, with nothing opened on your router.

1. On the NAS: install **Tailscale** from the App Center, open it and log in with your Tailscale account.
2. On the Tailscale admin page (login.tailscale.com > Machines), find the NAS, choose **Share...** and send the link to each friend. They install Tailscale, accept, and can then reach only that machine.
3. Friends open `http://<NAS Tailscale name or 100.x.y.z address>:8787`.

Optional, and worth it: an `https://` address. Browsers only allow controllers on secure pages, so on a plain `http://` address a friend's gamepad may not work (keyboard and mouse always do). Tailscale can give the NAS an HTTPS address that forwards to the game: run `tailscale serve --bg 8787` on the NAS (SSH, or the Tailscale app's terminal), then friends use `https://<nas-name>.<your-tailnet>.ts.net`. Online co-op switches to secure WebSockets by itself on https.

## 5. Later: public players (Cloudflare Tunnel)

When the game should be open to anyone with a link, run a Cloudflare Tunnel (the `cloudflare/cloudflared` container) pointing a hostname at `http://overdue:8787`. That gives an `https://` address without opening router ports. A reverse proxy such as Caddy on a forwarded port 443 also works, but the tunnel avoids exposing your home IP. Either way, expose only this one service.

## Updating

Copy the new project files over (option A) and run `docker compose up -d --build` again, or build and import a new `overdue.tar` (option B) and recreate the application. Accounts and saves stay in the volume. Players should reload the page after an update: an old page talking to a newer server is refused with a message saying so.

## Backups

Everything worth keeping is in the `overdue-data` volume (one SQLite file, `accounts.db`). Container Station can back up volumes, or copy it out with `docker cp overdue:/data/accounts.db .`.

## Limits worth knowing

- Online missions run in the host player's browser. If the host leaves mid-mission, the mission ends for everyone. (A server-run mission is a later milestone.)
- Caps live in `src/config.ts` under `net`: 50 rooms, 4 players per room, 8 connections per address, and message size and rate limits.
