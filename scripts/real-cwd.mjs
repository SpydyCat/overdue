// Runs a tool (vite or vitest) from the real on-disk path casing.
// On Windows, VS Code terminals often start in `c:\...` while Node resolves modules to `C:\...`.
// Vite and Vitest then see two spellings of the same file: Vitest fails every suite with
// "Cannot read properties of undefined (reading 'config')" and `vite build` cannot find its
// inline-CSS proxy module. Usage: node scripts/real-cwd.mjs <vite|vitest> [args...]
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BINS = { vite: 'vite/bin/vite.js', vitest: 'vitest/vitest.mjs' };
const [tool, ...args] = process.argv.slice(2);
if (!BINS[tool]) {
  console.error(`unknown tool "${tool}", expected one of: ${Object.keys(BINS).join(', ')}`);
  process.exit(2);
}
const cwd = realpathSync.native(process.cwd());
const bin = realpathSync.native(fileURLToPath(new URL(`../node_modules/${BINS[tool]}`, import.meta.url)));
const r = spawnSync(process.execPath, [bin, ...args], { cwd, stdio: 'inherit' });
process.exit(r.status ?? 1);
