# Credits

Sound effects in `public/audio` are processed copies of files from these packs (originals kept locally in `Assets/`, not in git). Run `node scripts/import-audio.mjs` to rebuild them.

| Pack (file in Assets/) | Used for | License |
| --- | --- | --- |
| Kenney RPG Audio (`kenney_rpg-audio.zip`), kenney.nl | doors, empty click, latch, gear, gun pickup | CC0 |
| 25 CC0 bang SFX (`25-CC0-bang-sfx.zip`) | explosions | CC0 |
| `impacts.zip` | rifle and pistol shots, bullet hits, armor hits, flashbang | not recorded |
| `silencers_-_wav.zip` | suppressed shots | not recorded |
| `22 Pistol.wav`, `22 Magnum.wav`, `Black Powder.wav`, `Unkown.wav` | pistol, less-lethal and dart, .44 Magnum, 7.62x51 shots | not recorded |
| `gun_reload_-_starninjas.zip` (starninjas), `reload.wav` | reloads | not recorded |
| Fantozzi footsteps (`Fantozzi-footsteps.7z`) | footsteps | not recorded |
| `hurt_01-06.mp3`, `death pain grunts.wav` | pain and death | not recorded |
| `heartbeat_*.wav` | heartbeat when wounded | not recorded |
| `Rain OGG.zip`, `rain_on_window_loop.wav` | rain on missions, rain in the flat | not recorded |
| `MoreSounds.zip` (Money, Paper & Stationery) | cash, picking up intel | not recorded |

## Art

Tilesheets in `public/art` are copied from these packs by `node scripts/import-art.mjs`. The game drains most of their colour and darkens them when it loads them (`look.sheets` in `src/config.ts`); which tile goes where is in `src/data/art.ts`.

| Pack (file in Assets/) | Used for | License |
| --- | --- | --- |
| Kenney Tiny City (`kenney_tiny-city.zip`), kenney.nl | brick walls, concrete, wood and tile floors, cars, bins, planters | CC0 |
| Kenney Desert Shooter Pack (`kenney_desert-shooter-pack_1.0.zip`), kenney.nl | carpet, dirt yard, desks, crates, barrels, shelves, cabinets, dropped guns | CC0 |
| Mini Pixel Pack 2 by GrafxKid (`Mini Pixel Pack 2/`, unzipped); highway and desert graphics by Devurandom (opengameart.org/users/devurandom) | roads, fuel bays and pump islands, grass, sand and snow ground, water, cars and police cars, oil stains (`public/art/roadside`) | CC0 |

## UI

Pieces in `public/ui` are copied from this pack by the same `node scripts/import-art.mjs`. They are light grey; the game tints them dark (`look.ui` in `src/config.ts`) and stretches them as nine-slices (`UI_PIECES` in `src/data/art.ts`).

| Pack (file in Assets/) | Used for | License |
| --- | --- | --- |
| Kenney UI Pack: Space Expansion (`kenney_ui-pack-space-expansion.zip`), kenney.nl | menu and hub buttons, contract cards, panels, reputation bar, mission banners, workbench buttons, mouse pointer, Kenney Future heading font | CC0 |
