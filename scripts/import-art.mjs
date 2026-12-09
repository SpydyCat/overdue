// Copy the tilesheets the game uses from the Kenney packs in Assets/ into public/art/, the UI
// pieces (panels, buttons, bars, cursor, font) into public/ui/, and the roads, cars and ground of
// GrafxKid's Mini Pixel Pack 2 (an unzipped folder in Assets/) into public/art/roadside/.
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
const pub = path.join(root, 'public');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'overdue-art-'));
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';

const UI = 'kenney_ui-pack-space-expansion.zip';
const FILES = [
  // [archive, file inside it, path under public/]
  ['kenney_desert-shooter-pack_1.0.zip', 'PNG/Tiles/Tilemap/tilemap_packed.png', 'art/desert_tiles.png'], // 16 px, 18 x 13
  ['kenney_desert-shooter-pack_1.0.zip', 'PNG/Weapons/Tilemap/tilemap_packed.png', 'art/desert_weapons.png'], // 24 px, 10 x 4
  ['kenney_tiny-city.zip', 'Tilemap/tilemap_packed.png', 'art/city_tiles.png'], // 16 px, 12 x 11
  // UI: light grey pieces, tinted dark in the game (src/data/art.ts, UI_PIECES)
  [UI, 'PNG/Extra/Default/button_rectangle_depth.png', 'ui/button.png'],
  [UI, 'PNG/Grey/Default/bar_square_large.png', 'ui/chip.png'],
  [UI, 'PNG/Extra/Default/panel_rectangle_screws.png', 'ui/panel.png'],
  [UI, 'PNG/Extra/Default/panel_glass_screws.png', 'ui/glass.png'],
  [UI, 'PNG/Extra/Default/bar_shadow_square_small.png', 'ui/bar_track.png'],
  [UI, 'PNG/Red/Default/bar_square_small.png', 'ui/bar_red.png'],
  [UI, 'PNG/Blue/Default/bar_square_small.png', 'ui/bar_blue.png'],
  [UI, 'PNG/Green/Default/button_square_header_small_rectangle_screws.png', 'ui/card_green.png'],
  [UI, 'PNG/Yellow/Default/button_square_header_small_rectangle_screws.png', 'ui/card_yellow.png'],
  [UI, 'PNG/Red/Default/button_square_header_small_rectangle_screws.png', 'ui/card_red.png'],
  [UI, 'PNG/Extra/Default/cursor_a.png', 'ui/cursor.png'],
  [UI, 'Font/Kenney Future.ttf', 'ui/kenney-future.ttf'],
];

// [file in the Mini Pixel Pack 2 folder, path under public/]
const PIXEL = 'Mini Pixel Pack 2';
const PIXEL_FILES = [
  ...['Summer', 'Desert', 'Winter'].flatMap((s) => [
    [`Levels/${s}_road (64 x 64).png`, `art/roadside/${s.toLowerCase()}_road.png`], // 4 x 4, a road running down
    [`Levels/${s}_details (16 x 16).png`, `art/roadside/${s.toLowerCase()}_details.png`], // ground, tufts, flowers, bush or rock
    [`Levels/${s}_gas_station (128 x 304).png`, `art/roadside/${s.toLowerCase()}_station.png`], // 8 x 19, road with a fuel bay
  ]),
  ['Levels/Highway_road (96 x 64).png', 'art/roadside/highway_road.png'], // 6 x 4, a bridge over water
  ['Levels/Highway_water_color (16 x 16).png', 'art/roadside/water.png'],
  ['Cars/NPC_cars (16 x 16).png', 'art/roadside/cars.png'], // 4 x 4: a colour per row, facing up, right, down, left
  ['Cars/Police (16 x 16).png', 'art/roadside/police.png'], // 8 x 1
  ['Props/Misc_props (16 x 16).png', 'art/roadside/props.png'], // 8 x 1
];
for (const [file, name] of PIXEL_FILES) {
  fs.mkdirSync(path.dirname(path.join(pub, name)), { recursive: true });
  fs.copyFileSync(path.join(assets, PIXEL, file), path.join(pub, name));
  console.log(`${name.padEnd(24)} from ${PIXEL}`);
}

for (const [archive, file, name] of FILES) {
  const dir = path.join(tmp, archive);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    execFileSync(tar, ['-xf', path.join(assets, archive), '-C', dir]);
  }
  fs.mkdirSync(path.dirname(path.join(pub, name)), { recursive: true });
  fs.copyFileSync(path.join(dir, file), path.join(pub, name));
  console.log(`${name.padEnd(24)} from ${archive}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
