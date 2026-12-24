# ART_NEEDED.md: placeholder art to replace

Two kinds of entries are logged here:

- **Placeholders:** things drawn in code as coloured shapes, or played as synthesized tones, because there was no asset for them.
- **Out of place:** existing art that works but looks wrong where it is used, such as office furniture in a hospital ward.

Each entry says where it shows up, what it looks like today, and what to look for. Sizes are in game pixels (one tile is 32 px; people are about 28 px across, seen from straight above, facing right). The sections are in the order they were added: one per milestone of this update (U3 to U6), then the audit of everything that was already in the game before it (U8), then sounds, then the art the new story's levels will need (Story: Hoshea).

**Since the cel-shaded art:** the world, people, dogs, cars, doors, dropped guns and the flat's stations are no longer sprite sheets. They are modelled in code (`src/art3d`) and drawn by three.js in 3D every frame through a straight-down camera (`src/render3d`), then inked. Levels and your flat are drawn in grey: clothes, floors, ground and furniture carry a muted colour in their data (each a grey tinted with a hue from `src/art3d/tone.ts`), but a level takes it back out (`CONFIG.look.levelGrey`), so only effects and accents keep colour: blood, screens and LEDs, muzzle flashes and blasts, lasers, markers you play by (the keycard badge, a security door's plate, padlocks, the extraction pad, camera cones) and the neon light leaking from the players' eyes, which is how players are told apart (`src/render3d/eyes.ts`). A tone keeps its colour in a grey level only if it glows or is marked `accent`. People are built to read as grown, serious figures, not toys: tapered chests and limbs, a head about a seventh of the body with a jaw and brow, gloved fists, boots with soles. The player is Hoshea in every mode: a veteran in a dark field jacket with the collar up. Everything is drawn at the screen's own resolution (`src/ui/resolution.ts`) with smooth outlines about a game pixel wide, not as game pixels blown up into blocks, so sizes below are layout sizes, not texture sizes. People and dogs are rigged models: they walk, run, crouch, aim, reload, swing, throw, flinch, fall and get up, and a wounded body part turns red. The hit zones under them are invisible 2D shapes, so a model no longer has to stay inside its zone boxes, and the layer boxes and frame lists in How to draw people only matter for the art before this change. The entries below that point at `public/art/` sheets, `people.png`, `riot.png` or the import scripts also describe the art before that change. New art should be modelled the same way. To look at the people and the dog from the side or the front, where the game never shows them, use **Model viewer** on the main menu (`src/scenes/ModelScene.ts`): the same models and animations as in a mission, with the camera turned by dragging, and the pose, gear, walk and speed of time set from the panel.

To match: straight top-down (you see the tops of heads), greys with bright accents (a surface may still carry a muted `HUE` from `src/art3d/tone.ts`, which only shows where levels are not grey), a black ink outline.

If the browser draws without the graphics card (hardware acceleration off), the game detects it, draws at 1x with no supersampling, and the menu says how to turn acceleration back on. `?gpu=soft` in the address forces that mode for testing.

## How to draw people (read this first)

Every person in the game (players, guards, civilians, targets, hostages) is built from the same kit, so one rig and one set of animations can be reused across all of them. The rows further down say which kit each character needs and what is special about them. The player sprites (`public/art/people.png`, cut by `scripts/import-people.mjs`) already follow this layout; the riot officer (`public/art/riot.png`) does not yet, and shows what goes wrong without it (see Riot shield guard below).

### Delivering a sheet

- **Transparent background.** No black or coloured backdrop, no labels, arrows or measurements on the sheet. The riot officer sheet came on black with "24 px" labels and had to be cut out by colour, which nibbled at the dark outlines.
- **Drawn at game size, or a whole multiple of it** (2x or 4x), on a pixel grid. One game pixel is one screen pixel at normal zoom. Art painted much larger (the riot sheet is about 14x) loses its detail when shrunk.
- **Facing right (east)**, seen from straight above. The game turns the sprite to face the aim direction, so only one facing is needed.
- **One 48 x 48 px cell per frame**, the middle of the head at the centre of the cell (24, 24). Everything in a set lines up on that point, so layers can be swapped without shifting.
- **Lit from the top left**, with a dark outline, like the rest of the art.

### Layers (one image per layer, per frame)

The body is drawn in layers, bottom first. Each layer must stay inside its hit zone, because the game picks the zone a bullet hits by what is visible, and wounded zones are shown by turning that layer red (the game makes the red copies itself: they don't need drawing). Boxes are in px from the cell centre; x is forward (right), y is toward the character's right side (down the screen):

| Layer | Hit zones | Box (x, y, width x height) | Notes |
| --- | --- | --- | --- |
| 1. Legs | left leg, right leg | x -10.5, y -7, 21 x 14 | Both legs and feet. The walk frames swap this layer only. Left leg toward the top of the cell, right toward the bottom |
| 2. Torso | stomach, chest | x -7, y -11, 14 x 22 | Shoulders, vest, belt. The chest is the front-centre oval of this layer, so plate carriers and armor show here |
| 3. Arms | left arm, right arm | x 0, y -10.5, 12 x 21 | Both arms reaching forward. One set per way of holding something (below). Left and right arm on separate images if possible |
| 4. Gun | none | from x 10 forward | The weapon in hand, drawn by the game between the arms and the head. One image per gun class (see "A gun in someone's hand") |
| 5. Head | head | x -4, y -4.5, 9 x 9 | Hair, cap or helmet, seen from above. Hats and helmets may stick out a pixel but not past the shoulders |

A heavy or other big character keeps the same layers and is scaled up by the game (the heavy is drawn at 1.18x), so draw them at normal size and let the extra bulk come from the gear.

### Arm sets (one Arms layer per hold)

| Hold | Used for | In the game today |
| --- | --- | --- |
| Long gun | Rifles, shotguns, SMGs with a stock: both hands forward, the rear hand at the chest | Yes (one arms pose for everything) |
| Pistol | Handguns: both arms out, hands together at about x 12 | Yes (same pose) |
| Unarmed | Civilians, the hostage following you, guards who dropped their gun: arms at the sides | Yes (same pose) |
| Melee | Knife, machete, baton, sap: the weapon hand forward, the other arm back | Yes (same pose) |
| Shield | The riot shield guard: the shield arm across the front, the pistol hand beside it | Its own one-piece sprite |

Today every hold uses the same arms; the game will switch sets once they exist.

### Frames and poses

"Today" means the game already shows it and the art just needs replacing. "New" means the art is wanted but the game needs a bit of code to play it: that is fine, draw it anyway.

| Frames | Layer | Count | Today or new | What it shows |
| --- | --- | --- | --- | --- |
| Stand | all | 1 | Today | Standing still, the base of everything else |
| Walk | Legs | 4 | Today | One stride: left foot forward, passing, right foot forward, passing. The game advances one frame every 14 px walked |
| Run | Legs | 4 | New | A longer stride for sprinting |
| Sneak | Legs | 4 | New | Short, crouched steps; the torso can be the same |
| Recoil | Arms | 2 | New | The gun kicking back a pixel or two and settling, per hold |
| Reload | Arms | 4 | New | Long gun and pistol: hand to the magazine, mag out, mag in, back on the grip |
| Melee swing | Arms | 3 | New | Wind up, strike, follow through. One slash (blades) and one blunt swing (baton, sap) |
| Throw | Arms | 3 | New | Grenade: arm back, release, follow through |
| Down | whole body | 1 | Today | Knocked out (baton, sap, taser): slumped on the floor, eyes shut, about 30 x 20 px |
| Dead | whole body | 2 or 3 | Today (1) | Lying on the back or side, arms out. Two or three variants so a room of bodies doesn't look cloned. The game adds the blood pool |
| Surrender | whole body | 1 | Today (guards) | Kneeling, hands on the head, no gun |
| Tied | whole body | 1 | Today (guards, hostages) | Sitting on the floor, hands zip-tied behind the back |
| Dragged | whole body | 1 | New | A body on its back with the arms up over the head, as if pulled along |
| Stunned | whole body | 2 | New | Tased: rigid and jittering, two frames to flicker between |

Hurt frames (red copies of each zone, and of the legs for each walk frame) are made by the import script from the layers: don't draw them.

### Dogs

Dogs use their own layout (`dogZones` in `src/config.ts`), nose to the right, in the same 48 x 48 cell with the middle of the body at the centre. Layers: legs (four, with the tail), body (belly and chest), head (head and snout). The box is about x -19 to 19, y -8 to 8.

## Enemies (U3)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Riot shield guard | Missions, Easy and up | **In.** Drawn from `riot.png` (cut from the Top-Down Riot Officer sheet by `scripts/import-riot.mjs`): the officer behind the shield, the officer without it, and the shield lying on the floor. It is one piece, not layered, so wounds show as red boxes over it, the dead body is the standing sprite darkened, and nothing animates. The navy and black gear is hard to see in dark rooms | The same officer redone as the standard person kit (see How to draw people): legs with 4 walk frames, torso, a Shield arm set with the shield and pistol, a Pistol arm set for when the shield is down, a helmet head, and down, dead, surrender and tied poses. The shield as its own image (about 130 degrees of arc, 26 px across, 8 px deep) so it can drop away, plus the dropped shield on the floor (about 24 x 8 px, already in). A lighter rim or visor glint so the figure reads in the dark |
| Heavy | Missions, Medium and up | A normal guard in olive, scaled up 1.18x | The standard person kit, drawn at normal size (the game scales it up to about 34 px across): olive plate armor on the torso with shoulder plates, armored sleeves, armored knee pads on the legs, a full helmet with a visor for the head. A Long gun arm set braced lower for a belt-fed machine gun with a box magazine (the gun layer, about 26 px long). Slow, heavy walk frames. Down, dead and surrender poses (they rarely give up, but can) |
| Marksman | Missions, Medium and up | A normal guard in khaki | The standard person kit: khaki shirt and a chest rig, a boonie hat for the head (may stick out a pixel past the head box). A Long gun arm set holding a long scoped rifle up at the shoulder (gun layer about 28 px, scope visible from above). Down, dead, surrender and tied poses |
| Marksman laser | Over the fog, along his aim | A thin red line and a dot | Fine as it is; optionally a soft glow sprite for the dot |

## Security (U3)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Security camera | Room corners, Easy and up | **In.** Modelled in `src/art3d/things.ts`: a small box camera on its bracket; the light still shows working, looped and shot out | A small wall-mounted dome or box camera seen from above, about 12 px, with three states: working (red light), looped (green light), broken (cracked, sparking) |
| Camera cone | In front of each working camera | A pale blue triangle, red while it notices you | Fine as it is |
| Camera console | Against a wall in a security room | **In.** Modelled in `src/art3d/things.ts`, back to the wall beside it | A top-down desk with two or three monitors showing camera feeds, about 26 x 16 px |

## Breaching (U4)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Padlock on a locked door | The middle of a locked door | **In.** Modelled in `src/art3d/things.ts` | A tiny padlock or a lock plate seen from above, about 8 px, readable over the door plank |
| A padlock shot off | On the floor by the door, once a lock is shot off | Nothing: the padlock just disappears, with sparks and "LOCK SHOT OFF" | A broken padlock lying on the floor beside the door, about 6 px, and a small spark burst for each hit |
| Security door | Every door into the objective room, on some jobs | The door plank tinted red, with a modelled keypad on it | A heavy steel door plank (32 x 6 px closed, lying along the wall when open) with a card reader |
| Keycard | On its carrier (a badge) and on the floor once dropped | **In.** Modelled in `src/art3d/things.ts`, with the pulsing ring on the floor | A small access card, about 9 x 6 px, with a clip; a soft glint for the floor version |
| Door charge | Stuck to a door until it blows | **In.** Modelled in `src/art3d/things.ts` | A small rectangular charge with a blinking LED, about 8 x 5 px |
| Blown door | The doorway after a charge | A soft-edged scorch mark (`src/ui/marks.ts`) and four brown splinters | Splintered door fragments and a scorch decal for a 32 px doorway |
| Door charge icon | Gadget lists in the workbench and the HUD | Text only, like every gadget (see Gadget icons under U8) | Part of one gadget icon set |

## New maps (U5)

The hospital, casino and docks reuse the office and warehouse tile sheet. The floors are passable, but the furniture reads as desks, chairs and crates, which looks wrong in a ward or on a gaming floor. Entries live in `FLOOR` and `FURNITURE` in `src/data/art.ts`; each piece of furniture is one 32 px tile (a `pair` is two tiles side by side). Every furniture tile blocks movement and shots, so it should look solid.

| What | Rooms | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Hospital beds | Ward | **In.** Modelled in `src/art3d/world.ts` | A top-down hospital bed, 32 x 64 px (two tiles), white sheets, a rail, optionally a patient shape |
| Operating table and machines | Operating theatre | **In.** Modelled in `src/art3d/world.ts`: table, trolley, vitals monitor | An operating table under a lamp (3 x 3 tiles), trolleys and monitor stands, one tile each |
| Pharmacy shelves and counter | Pharmacy | **In.** The shelves are modelled in `src/art3d/world.ts`; there is no long counter yet | Medicine shelves with boxes and bottles, and a long pharmacy counter |
| Morgue drawers and slabs | Morgue | **In.** Modelled in `src/art3d/world.ts` | A wall of steel cold-storage drawers (one tile per drawer face) and a steel autopsy slab |
| Waiting room chairs | Waiting room | **In.** Modelled in `src/art3d/world.ts` | Rows of joined plastic waiting chairs, a small table with magazines |
| Nurses' station | Nurses' station | Office desks, terminals and cabinets | A curved reception counter with a computer and files |
| Gurneys | Hospital corridor | **In.** Modelled in `src/art3d/world.ts` | A gurney or wheelchair parked against the wall |
| Hospital floors | All hospital rooms | **In.** Pale vinyl in the wards and corridors, tile in the theatre and morgue | Pale vinyl or linoleum for wards and corridors, green or white tile for the theatre and morgue |
| Gaming tables | Gaming floor | **In.** Modelled in `src/art3d/world.ts`: card tables and roulette | Green felt card tables (blackjack, poker) and a roulette or craps table, 32 x 64 px each |
| Slot machines | Slots | **In.** Modelled in `src/art3d/world.ts`, three kinds | A slot machine seen from above with a lit screen, one tile, in two or three colours so rows don't look cloned |
| Cashier cage | Cashier cage | **In.** Tills on wood, modelled in `src/art3d/world.ts`; there is no barred window yet | A counter with a barred window and stacks of chips; a cage-mesh wall tile would help |
| Vault strongboxes | Vault | **In.** Modelled in `src/art3d/world.ts`: deposit boxes, safes, cash pallets | Deposit-box walls, cash pallets, a vault door decal |
| Monitor wall | Camera room | **In.** Modelled in `src/art3d/world.ts` | A desk with a bank of CCTV monitors |
| Casino carpet | Gaming floor, slots, camera room | **In.** A patterned lozenge carpet, grey like every floor | A loud patterned casino carpet (red or purple with gold) |
| Shipping containers | Container yard | **In.** Modelled in `src/art3d/world.ts`, two kinds, also in the story's rail yard and Pier 4 | Shipping containers seen from above, 2 x 1 or 3 x 1 tiles, in three or four faded colours with corrugated roofs |
| Boats | Boat shed | **In.** Modelled in `src/art3d/world.ts` | A small boat on a trailer or on blocks, 2 x 1 tiles, plus rope coils and fuel drums |
| Nets and buoys | Net store | **In.** Modelled in `src/art3d/world.ts` | Piles of fishing nets, buoys, lobster pots |
| Customs fencing | Customs cage | Inspection tables and crates; there are no cage panels yet | Chain-link cage panels and inspection tables with open cases |
| Dock floors | Container yard, net store, customs cage | **In.** Tarmac in the yard, planks in the boat shed and net store | Weathered tarmac with painted bay lines; wet wooden planks for the boat shed |
| Harbour office | Harbour office | Office desks on wood | Desks with charts and radios; fine to keep the office desks if the rest is replaced |

## Rivals (U6)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Team colours on the players | Rivals, teams | Players keep their own eye colour (P1 blue, P2 orange, P3 green, P4 purple); only the name tag shows the team, so P3 is green on the blue team | Team variants of the four player sprites: a blue and an orange armband, vest or helmet stripe that reads at 32 px |
| Name tags | Over each player | Plain text "P1" (with the online name) in the side's colour, drawn by `RivalsScene.create` | Fine as text; optionally a small team chevron or badge |
| Round and match result | Middle of the screen between rounds | The glass panel with text | A short stinger card or banner art for "round won", "round lost" and "match won" |
| Rivals menu and lobby rows | Multiplayer menu, the setup screen, the online lobby | Plain DOM buttons | Icons for free-for-all, teams and guards on/off |

## Before this update (U8 audit)

What was already in the game before U1 and is still a placeholder, or feels out of place. The tile sheets (`city_tiles.png`, `desert_tiles.png`), the weapon icons (`desert_weapons.png`) and the four player sprites (`people.png`) are real art and fit; everything else below is drawn in code.

### People

Only the players and the riot shield guard are sprites. Everyone else is made of layered coloured shapes (head, chest, stomach, arms, legs), drawn by `GameScene.redraw` with a palette from `CONFIG.colors`. The shapes double as the hit zones, so replacements follow the standard person kit in How to draw people: same cell, same layer boxes, facing right.

Because the layers are separate, one set of walk frames, arm sets and poses can be shared: a new character only needs new torso, arms and head layers if they move the same way. The cheapest order is one fully animated base body first, then outfits drawn over it.

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Guards, four tiers | Every mission: tweakers (mostly Rookie and Easy), wage guards, grunts (Medium and up), mercs (Hard and up) | The same body in four colours (`CONFIG.colors.enemyTiers`): a grubby vest with bare arms, a grey security uniform, rust fatigues, dark gear with a helmet | Four outfits on the standard person kit that read as a step up each time. **Tweaker:** a dirty yellow-olive vest, bare tan arms, scruffy hair, no armor; Pistol and Unarmed arm sets. **Wage guard:** a cheap grey-blue security shirt with a badge, dark trousers, short hair or a cap; Pistol and Long gun. **Grunt:** rust-red fatigues with a plate carrier on the torso, bare head or a cap; Long gun and Pistol. **Merc:** dark green full kit, plate carrier with pouches, armored sleeves, a helmet; Long gun. Each needs walk, down, dead (two variants), surrender and tied, which they all use today |
| Civilians | Most buildings | One olive palette for everyone, so hospital staff, casino gamblers and dock workers all look like the same office worker | The standard person kit with the Unarmed arm set only, plus a hands-up "panic" arm set (new) for when shooting starts. Three or four base outfits (office shirt and tie, casual jacket, hoodie, blouse), and outfits by building: scrubs and patient gowns (hospital), suits and dresses (casino), hi-vis and overalls (docks). Heads in a few hair styles and skin tones, so they can be mixed. Walk, run (fleeing), down, dead, surrender (cowering) and tied |
| The target | Assassination jobs | A guard body in purple | The standard person kit: a distinct VIP in a sharp suit or a loud jacket, readable at a glance in a crowd of guards. Pistol and Unarmed arm sets. Walk, run (fleeing), down, dead |
| The hostage | Rescue jobs | A pale grey body with rope lines while tied | The standard person kit with the Unarmed arm set: plain clothes, a bit roughed up. Tied (sitting on the floor, rope round the wrists and ankles), standing, and walk frames for following you. Down and dead |
| Guard dogs | Docks, some other jobs | Coloured shapes on a dog-shaped zone layout (`dogZones`) | A top-down German shepherd or similar in a brown coat, about 38 x 16 px, on the dog layers in How to draw people. Frames: stand, a 4-frame run (legs layer), a 2-frame bite lunge (head pushed forward), lying down (beaten), and dead |
| Firing range targets | Firing range | Guard bodies standing still | Paper or steel silhouettes on stands, seen from above, the same size as a person (about 22 px wide). A hit and a knocked-over version for steel |
| A gun in someone's hand | Everyone holding a weapon | A 3 px wide bar in the gun's finish colour (`GameScene.drawGun`) | The Gun layer: small top-down guns pointing right, grip at x 10 from the cell centre, by class: pistol (9 px), SMG (14 px), carbine and rifle (18 to 24 px; the game draws long guns longer with the gun's overall length), shotgun (20 px), belt-fed (26 px, box magazine), scoped rifle (28 px). In a light neutral grey, so the game can tint it in the weapon's finish colour. A 3-frame muzzle flash for the end of each. The floor icons from `desert_weapons.png` are fine as they are |

### Mission objects

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Intel | Intel jobs: the item to take | **In.** Modelled in `src/art3d/things.ts`: documents, a hard drive or a laptop | A folder, a laptop or a hard drive seen from above |
| Equipment to destroy | Destroy jobs | **In.** Modelled in `src/art3d/things.ts`: a machine, the same with a charge on it, and burnt out | A server rack, a generator or a crate of product, about one tile, with a burnt version after |
| Plant spot | Plant jobs | A blue ring on the floor | A small marker decal, and the planted bug or package |
| Exit pad | Every mission | A green rectangle with the word "EXTRACT" | A painted floor marking or a van's back doors at the yard's edge |
| Start square | Every mission | A faint blue square | Fine as it is, or the same van |
| Closets (hide spots) | Inside buildings | **In.** Modelled in `src/art3d/things.ts`, back to the wall beside it | A top-down wardrobe or locker with its doors shut |
| Grenades in flight | Frag and flashbang throws | **In.** Modelled in `src/art3d/things.ts`: frag and flashbang | Small grenade sprites, 6 px |
| Muzzle flash, blood, stains | Combat | **In.** Drawn in code (`src/ui/marks.ts`): a star-shaped flash, drops, pools and scorch marks | A short muzzle-flash sheet (3 frames), blood spray and pooled stain decals |
| Taser wire | Taser hits | A straight line | Fine as it is |

### Furniture in the older buildings

Same problem as the new maps, smaller scale. Entries are in `FURNITURE` in `src/data/art.ts`.

| What | Rooms | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Beds and mattresses | Bedroom, motel room and suite, flophouse, squat | **In.** Modelled in `src/art3d/world.ts` | A top-down bed (32 x 64 px), a bare mattress for the squat and flophouse |
| Cell bunks | Cells | **In.** Modelled in `src/art3d/world.ts` | A steel bunk and a steel toilet |
| Toilet stalls and sinks | Restroom | **In.** Modelled in `src/art3d/world.ts` | Stall walls, toilets, a row of sinks |
| Kennels | Kennels | **In.** Dog crates, modelled in `src/art3d/world.ts`; there are no chain-link runs yet | Dog crates and chain-link runs |
| Speakers and stage | Dance floor, DJ booth, rally hall | **In.** Speakers, a DJ desk and a lectern, modelled in `src/art3d/world.ts`; there is no stage edge yet | Speaker stacks, a DJ desk, a stage edge and a lectern |

### Your flat (the hub)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Stations | Contract board, gun locker, workbench, phone, medicine cabinet, reputation desk, front door | Flat coloured rectangles with a name over them (`WalkScene`, colours in `FLAT_STATIONS`) | One top-down piece each: a cork board with pinned papers, a gun safe, a cluttered workbench with a vice, a wall phone, a bathroom cabinet, a desk with a lamp, a front door. About 32 x 32 to 128 x 32 px, matching the station's size in `FLAT_LAYOUT` |
| Furniture | The `=` blocks in the flat | The same three tiles the main hall and VIP lounge use (`CONFIG.place.flat.furniture`) | Cheap apartment furniture: a worn sofa, a bed, a kitchen counter, a TV on a crate. It is somebody's home and should look lived-in and a bit broke |

### Menus and screens

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Gadget icons | Workbench, HUD, pawn screen | Text only for every gadget: frag, flashbang, taser, medkit, door charge | One icon set, about 16 x 16 px, in the style of the weapon icons |
| Melee icons | Workbench Melee tab, pawn shop, HUD | Text only: knife, machete, baton, sap | Four icons in the same set as the gadgets, about 16 x 16 px |
| Melee weapons in hand | A player holding the melee slot (3) | A thin bar in front of the body: grey for the knife and machete, black for the baton, brown for the sap (`GameScene.drawGun`) | Gun-layer images (pointing right, grip at x 10) used with the Melee arm set: a combat knife (8 px), a machete (15 px), a police baton (13 px), a leather sap (7 px). The riot officer sheet has a baton that could be redrawn at this size |
| Melee swing | In front of whoever swings | A pale arc that fades in 0.16 s (white for blades, blue for blunt) | A 3-frame swipe smear, one for a slash and one for a blunt swing |
| Campaign messages | The story panel in the flat (letters, calls, chapter cards) | Text on the plain panel, with the speaker's name in their colour (`SPEAKERS` in `data/campaign.ts`) | A phone icon for calls. The Final Notice portraits (Ruth Okafor, Marlow, Mara Voss, the Dentist, Ivy Tran, Teo Alvarez, Felix Hart) and Meridian's letterhead are no longer needed: the new story replaces that cast (see Story: Hoshea) |
| Campaign endings | The ending screen after the finale | Text only | Replaced by the new story's two endings (see Story: Hoshea). Final Notice's three stills are no longer needed |
| Menu backdrop | Main menu | **In.** Floorboards with light falling through blinds, drawn in code (`MenuScene`) | A still of a building at night from above, or a dim city street |
| Game over screen | After death or eviction | Text only | An eviction notice or a toe tag card, with the days survived written on it |
| Logo | Main menu | The word "OVERDUE" in the UI font | A logo: a stamped "OVERDUE" like on a final rent demand |

## Sounds

| What | Placeholder today | What to look for |
| --- | --- | --- |
| A bullet hitting a riot shield | The armor-blocked thud | A sharp metallic clang |
| A camera being shot out | The armor-blocked thud | Glass breaking with a short electric fizz |
| A camera calling the alarm | Nothing of its own (the alarm plays when the guards go alert) | A short electronic warble from the camera |
| Picking a lock | Silence | Quiet metallic scratching and a click when it gives |
| Trying a locked door | Silence | A handle rattling against a lock |
| A door charge counting down | Silence | Fast beeps for the 2 s fuse |
| A door charge going off | The grenade explosion | A sharp, shorter breaching bang with wood splintering |
| A keycard opening a door | The door opening | A short beep and a lock clunk |
| A bullet hitting a padlock, and the lock breaking off | The armor-blocked thud for each hit, nothing extra when it breaks | A metallic clank, then a lock snapping and dropping to the floor |
| A round of Rivals starting | Nothing | A short countdown beep or a radio click |
| Winning a round of Rivals | The cash register (the mission payout sound) | A short win sting that is not about money |
| Losing a round, or the match | Nothing | A low, short lose sting |
| A melee swing | A synthesized noise whoosh (`sfx.swing`) | A short whoosh, lighter for the knife and sap, heavier for the machete and baton |
| A knife or machete landing | The bullet flesh hit | A stab and a cut |
| A baton or sap landing | The armor-blocked thud | A dull blunt thump, and a grunt as they drop |
| The alarm | A synthesized sawtooth tone (`sfx.alarm`) | A building alarm bell or a siren loop that can fade out |
| A civilian screaming | The player's hurt sound pitched up | Two or three short panicked screams, male and female |
| Menu and UI clicks | A synthesized blip (`sfx.ui`) | A soft click and a confirm sound |
| Bullet time | A synthesized falling tone (`sfx.slowmo`) | A low whoosh going in and a reversed one coming out |
| A taser hit | The armor-blocked thud | An electric crackle while the wire is live |
| A bayonet stab | Nothing of its own | A short knife stab |
| Kicking a door in | The door opening | A boot hitting wood and the door slamming into the wall |
| Guard dogs | Silence, apart from the flesh hit when one bites | Barking when alert, a growl, a yelp when hit |
| Grenades | Only the explosion or the bang | A pin pull and a metal bounce on the floor |
| Tying someone up | Silence | Zip ties pulled tight |
| Dragging a body | Silence | Cloth scraping on the floor (a loop) |
| Using a medkit | Silence | A bandage wrap or a pouch being torn open |
| Guard voices | None (only text over their heads) | Short barks: "Hey!", "Over there!", "Man down!", "I give up!" |
| Music | None | A quiet hub track, a tense mission bed, and a short sting for rent day |

## Story: Hoshea (built with placeholder art)

The art the new story's levels will need, from `STORY.md`. Nothing here is in the game yet, so there is no placeholder column: when a level is built, its placeholders go here the same way as above. Where an earlier entry already covers something (the docks' containers, the motel's beds, the cells), it isn't repeated.

### People

All of these use the standard person kit (see How to draw people): new torso, arms and head layers on the shared legs, walk frames and poses, unless a row says otherwise.

| What | Where it shows | What to look for |
| --- | --- | --- |
| Baal | Job 10, at his desk | A small, tidy old man in a cardigan, seen from above: seated at the desk, standing, and a dead pose (Joshua ending). Unarmed, unremarkable |
| Rahab | Job 4, the hostage | A woman in a motel night-desk cardigan: tied up on the floor, then standing and following |
| Ru | Job 9, the hostage | A woman in nurse's scrubs (they took her from work): sitting on a cell bench, then following |
| The Clerk | Job 5, at home | A thin man in a dressing gown, a civilian |
| Jael and her bodyguards | Job 3, the VIP lounge | A woman in a sharp suit, seated in a booth; two bodyguards in dark suits |
| Halberd evictors | Job 7 | The Halberd guards with a hi-vis bib over their gear that reads EVICTIONS |
| Tenants | Job 7 | Civilians in house clothes, dressing gowns and slippers; an old woman for Deborah Nabors |
| Police officers | Job 9 | Blue uniforms, in the wage-guard and grunt tiers; a desk sergeant with stripes |
| Sleeping guards | Job 8 | Grunts lying in bunks, asleep, and a waking pose |
| Halberd at Jericho | Job 10 and the epilogue | The mercenary tier in black suits with plate carriers over them (the tower's dress code) |
| Baal's household | Job 10 and the epilogue | A cook, a maid and a butler: unarmed in job 10, and the same three holding guns in the epilogue |
| Hoshea | Every story job | Optional: the P1 sprite works, or a look of his own (an old army jacket over civvies) |

### Portraits, letters and screens

| What | Where it shows | What to look for |
| --- | --- | --- |
| Speaker portraits | The story panel in the flat | About 64 x 64 px each: Hoshea, Baal, Moshe, Ru, Rahab, Jael, Deborah Nabors, Achan Carmi. Hoshea also needs a Joshua version: the same face, harder, in colder light |
| Baal Holdings letterhead | Rent notices | A cold, typed company letter. The tagline "We own the ground you stand on" |
| Baal's own notepaper | His personal letters, including "A new name" | Heavy cream paper with a small "B." |
| The Army envelope | The flat, and the endings | An opened brown envelope: "Department of the Army". It is a prop in the flat, so it needs to read at about 10 x 7 px on a table |
| Campaign title | The save slot and the title card | The word HOSHEA, the word JOSHUA, and JOSHUA crossed out with HOSHEA written over it (when sparing Baal gives him his name back) |
| Chapter cards | Chapters 1 to 4 and the epilogue | Optional stills: a rent notice under a door; a shoe-repair shop at night; the river at night; Jericho Tower; a steel shutter coming down |
| Ending: Hoshea | The ending screen | The ledgers burning in Baal's fireplace, or the empty contract board on the wall of the flat |
| Ending: Joshua | The ending screen | Jericho Tower at dawn from the street, or the contract board with one card on it in his own handwriting |
| End cards | The last screen of each ending | Text only: one verse on black (see "End cards" in `STORY.md`). Needs no art, only a serif typeface that suits scripture. The death screen's verse uses Georgia for now |

### The flat

| What | Where it shows | What to look for |
| --- | --- | --- |
| The envelope on the table | The kitchen table, from day 1 (press E to read it) | The Army envelope above, lying on the table |
| The contract board's last states | The two endings | An empty cork board with pin holes; the same board with one handwritten index card |

### Levels

Every room is dressed by its name on the plan, with the furniture and floors the other buildings use (`src/data/storyArt.ts`); the outdoor cover is parked cars, containers or hedges where the plan says so. What is listed here is what would make each place its own.

| Job | What | What to look for |
| --- | --- | --- |
| 1 | Carmel Loans | A pawn counter with glass, shelves of pawned goods (TVs, guitars, a jewellery case), a safe, and the pledge book (a fat ledger, as the intel item). Bins in the back alley |
| 2 | Rail yard cold store | Boxcars seen from above (2 x 1 or 3 x 1 tiles, rusty), rail track on the ground, floodlight towers, a frosted cold-room door, and the compressor to destroy (one tile, with a burnt version) |
| 3 | Club Eshcol | A neon grape-cluster sign over the door, a velvet-rope queue, a VIP booth (a curved sofa and table, 2 x 1 tiles) with the bug spot under it, and a delivery door by the bins. The dance floor, DJ booth and speakers are under the U8 entries |
| 4 | Scarlet Motor Inn | A red neon SCARLET sign, numbered room doors, washing machines and an ice machine, a night desk with a bell, and bins along the service walk |
| 5 | The Clerk's house | A pool (water tiles and a ladder), hedges (solid) with one gap to crawl through, terrace loungers and a parasol, a gatehouse booth, and a study desk for the laptop |
| 6 | Pier 4 counting house | Counting tables with stacks of notes, ledger cabinets to destroy (with a burnt version), a sandbag emplacement (2 x 1 tiles), and the quay: a water's-edge tile, bollards and a slipway |
| 7 | Achor Court | A tenement hallway (a worn carpet runner), numbered flat doors, eviction notices taped to doors (a decal), a boiler, the building's fuse box (one wall tile, on and cut), washing lines and bins in the courtyard, and Halberd's van out front (2 x 1 tiles) |
| 8 | Hazor Road depot | Armored trucks (2 x 1 tiles, Halberd blue-grey, with burnt wrecks), a fuel bowser and fuel tanks, bunk beds (1 x 2 tiles), a watchtower with a marksman's platform (2 x 2), floodlight towers and their generator (on and cut), parade-ground markings, armory racks, chain-link fence, and a storm-drain grate where you come in |
| 9 | Gibeon Street precinct | Police cars out front, an impound lot (chain-link and impounded cars), the sally port (a wide security door) with a prisoner van in it (2 x 1 tiles), evidence shelves with boxes, and lockers. The cells are under the U8 entries |
| 10 | Jericho Tower | Roof-terrace planters and air-conditioning units (one tile each); a window-cleaning cradle (2 x 1); the scarlet cord, hanging from a window and lying coiled on the laundry floor in the epilogue; a laundry (machines, linen trolleys) and a smart kitchen; glass gallery walls with art on plinths; the private elevator doors (two tiles wide); a lobby desk; Baal's long desk (3 x 1); a wall of shelves of leather ledgers (the Rent Roll); a fireplace (2 x 1: lit, and with ledgers burning); Baal's armory (gun racks, ammo crates, an armor stand); and a start card with two pictures, the cradle and the elevator, for choosing how you go up |
| Epilogue | Jericho in lockdown | Steel shutters dropping over the windows and doors, and a red rotating alarm beacon |

### Sounds

| What | What to look for |
| --- | --- |
| A letter under the door | Paper sliding across a floor, for each of Baal's letters |
| The new name | A short, low sting when Baal's letter "A new name" arrives |
| Cutting a fuse box | A heavy breaker clunk, and lights humming down |
| The shot in Baal's office | One dry shot, then the room goes quiet: no music |
| Jericho's lockdown horn | A long, low horn blast that repeats through the epilogue |
| Shutters | Steel shutters slamming down, one after another |
| The Rent Roll burning | A fire crackling, and paper catching |
| "It's Joshua!" | A guard bark, if guard voices are added (see Guard voices under Sounds) |
| Ending themes | Optional: a short theme for each ending |
