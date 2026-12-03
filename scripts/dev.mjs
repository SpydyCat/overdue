// `npm run dev`: the game server (restarts when its files change) and Vite together.
// Ctrl+C stops both.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const procs = [
  spawn(process.execPath, ['--watch-path=server', '--watch-path=src/config.ts', here('../server/main.ts')], { stdio: 'inherit' }),
  spawn(process.execPath, [here('./real-cwd.mjs'), 'vite', '--open'], { stdio: 'inherit' }),
];
const stop = () => procs.forEach((p) => p.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', (code) => {
  stop();
  process.exitCode = code ?? 0;
});
