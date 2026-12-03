import { defineConfig } from 'vite';

// In development the game server (server/main.ts) runs next to Vite; /api goes to it.
const port = Number(process.env.OVERDUE_PORT ?? 8787); // CONFIG.accounts.port

export default defineConfig({
  server: {
    proxy: { '/api': `http://localhost:${port}` },
  },
});
