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

The world, people, dogs, cars, doors, dropped guns and the flat's stations are made for this game: modelled in code in `src/art3d` and rendered with three.js (MIT) when the game starts, black and white with a cel-shaded ink outline. No art packs are used for them.

## UI

Pieces in `public/ui` are copied from this pack by the same `node scripts/import-art.mjs`. They are light grey; the game tints them dark (`look.ui` in `src/config.ts`) and stretches them as nine-slices (`UI_PIECES` in `src/data/art.ts`).

| Pack (file in Assets/) | Used for | License |
| --- | --- | --- |
| Kenney UI Pack: Space Expansion (`kenney_ui-pack-space-expansion.zip`), kenney.nl | menu and hub buttons, contract cards, panels, reputation bar, mission banners, workbench buttons, mouse pointer, Kenney Future heading font | CC0 |
