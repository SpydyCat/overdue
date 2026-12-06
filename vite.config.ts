import { defineConfig } from 'vite';

// In development the game server (server/main.ts) runs next to Vite; /api and the online co-op
// WebSocket (/ws) go to it. `host: true` lets other devices on your network open the game.
const port = Number(process.env.OVERDUE_PORT ?? 8787); // CONFIG.accounts.port

export default defineConfig({
  server: {
    host: true,
    proxy: {
      '/api': `http://localhost:${port}`,
      '/ws': { target: `ws://localhost:${port}`, ws: true },
    },
  },
});
