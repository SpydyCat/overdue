// Run a TypeScript script with the project's own Vite (no extra tools):
//   node scripts/run-ts.mjs scripts/simulate-economy.ts [args...]
// The script sees its own arguments in process.argv from index 2, as it would under tsx.
import { createServer } from 'vite';
import path from 'node:path';

const [, , file, ...args] = process.argv;
if (!file) {
  console.error('usage: node scripts/run-ts.mjs <script.ts> [args...]');
  process.exit(1);
}
process.argv = [process.argv[0], file, ...args];
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const rel = path.relative(process.cwd(), path.resolve(file)).split(path.sep).join('/');
  await server.ssrLoadModule('/' + rel);
} finally {
  await server.close();
}
