# Overdue

A top-down tactical shooter. You are an ex-military veteran trying to pay rent. Take procedurally generated contracts, get paid, and pay rent every cycle. Miss rent or die on a mission and the run is over; score is days survived.

The full design is in `GAME_DESIGN.md`. Read it before starting any work, and follow its milestones (M0 to M10) in order. Weapons, parts, calibers, ammo and armor are specified in `WEAPONS_AND_ARMOR.md`.
Rules for Weapons and Armor is in `Weapons_&_Armor`

## How to work

- Build one milestone at a time, and only when I ask for it. Do not build ahead.
- Each milestone must end playable. Run it, fix what breaks, then tell me what to try.
- Commit when a milestone works, with a clear message. Do not push unless I ask.
- Placeholder art only (coloured shapes, simple sprites) until the game is fun.

## Tech and conventions

- TypeScript + Vite + Phaser 3. The game runs with `npm run dev`.
- Keep game logic (AI, economy, contract generation, morality scale) separate from rendering so it can be tested without the canvas.
- Use a seeded random number generator everywhere. Any run or building must be reproducible from its seed.
- Seeds look like `K7Q2XM-MDM-SSNT-NLL`: a code, then difficulty, mission type and special-parameter tags (see Seeds in `GAME_DESIGN.md`). The layout must depend only on the code, so changing a tag keeps the building.
- Keep content in data files (weapons, upgrades, contract types, modifiers, enemy types). Keep tunable numbers (zone sizes, weights, prices, rent growth) in one config file.
- Add a debug overlay toggled with F1 that shows vision cones, noise radius, seed and FPS.

## Core rules to keep in mind

- Characters are built from layered body zones (head, chest, stomach, arms, legs). A hit draws an invisible line across the body (along the bullet, or from the attacker for a blow); one zone it crosses is hit, chosen at random by the length of line inside each times its kind's weight. Head and chest hits are lethal; stomach hits kill only on the third; arm and leg hits never kill but impair aim and movement.
- Time limits are only an optional modifier on some contracts.
- The morality scale (Fear vs Mercy) is a persistent system added in M6.
- There is no hiring and no persistent open world map.
