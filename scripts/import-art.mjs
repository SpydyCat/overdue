// Copy the tilesheets the game uses from the Kenney packs in Assets/ into public/art/.
//   node scripts/import-art.mjs [assetsDir]
// The sheets are copied as they are; the game grades them (desaturate, darken) when it loads them,
// so the look can be tuned in config.ts without re-importing. Which tile is used where is in
// src/data/art.ts.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const assets = path.resolve(process.argv[2] ?? path.join(root, 'Assets'));
const out = path.join(root, 'public', 'art');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'overdue-art-'));
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';

const SHEETS = [
  // [archive, file inside it, name in public/art]
  ['kenney_desert-shooter-pack_1.0.zip', 'PNG/Tiles/Tilemap/tilemap_packed.png', 'desert_tiles.png'], // 16 px, 18 x 13
  ['kenney_desert-shooter-pack_1.0.zip', 'PNG/Weapons/Tilemap/tilemap_packed.png', 'desert_weapons.png'], // 24 px, 10 x 4
  ['kenney_tiny-city.zip', 'Tilemap/tilemap_packed.png', 'city_tiles.png'], // 16 px, 12 x 11
];

fs.mkdirSync(out, { recursive: true });
for (const [archive, file, name] of SHEETS) {
  const dir = path.join(tmp, archive);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync(tar, ['-xf', path.join(assets, archive), '-C', dir]);
  }
  fs.copyFileSync(path.join(dir, file), path.join(out, name));
  console.log(`${name.padEnd(20)} from ${archive}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
