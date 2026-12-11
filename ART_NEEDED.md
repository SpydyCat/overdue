# ART_NEEDED.md: placeholder art to replace

Everything below is drawn in code as coloured shapes for now. Each entry says where it shows up, what it looks like today, and what to look for. Sizes are in game pixels (one tile is 32 px; people are about 28 px across, seen from straight above, facing right).

To match the sheets already in `public/art/`: straight top-down, light from the top left, muted colours, a dark outline.

## Enemies (U3)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Riot shield guard | Missions, Easy and up | A navy-uniformed guard with a pale blue arc in front (the shield), drawn by `GameScene.drawShield` | A top-down guard in navy riot gear and helmet, holding a tall ballistic shield across the front (about 130 degrees of arc, 32 px wide) with a pistol beside it. Also the shield lying flat on the floor (dropped), about 24 x 6 px |
| Heavy | Missions, Medium and up | A normal guard in olive, scaled up 1.18x | A bulky top-down figure in olive plate armor and a full helmet, carrying a belt-fed machine gun with a box magazine. About 34 px across |
| Marksman | Missions, Medium and up | A normal guard in khaki | A top-down figure in khaki with a boonie hat and a long scoped rifle |
| Marksman laser | Over the fog, along his aim | A thin red line and a dot | Fine as it is; optionally a soft glow sprite for the dot |

## Security (U3)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Security camera | Room corners, Easy and up | A dark circle with a stub for the lens, a red light (green when looped, a grey X when shot out), drawn by `GameScene.drawCameras` | A small wall-mounted dome or box camera seen from above, about 12 px, with three states: working (red light), looped (green light), broken (cracked, sparking) |
| Camera cone | In front of each working camera | A pale blue triangle, red while it notices you | Fine as it is |
| Camera console | Against a wall in a security room | A blue desk with two light blue screens | A top-down desk with two or three monitors showing camera feeds, about 26 x 16 px |

## Breaching (U4)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Padlock on a locked door | The middle of a locked door | A small yellow padlock shape, drawn by `GameScene.drawLock` | A tiny padlock or a lock plate seen from above, about 8 px, readable over the door plank |
| Security door | Every door into the objective room, on some jobs | The normal door plank tinted red, with a red plate and a cyan keypad stripe | A heavy steel door plank (32 x 6 px closed, lying along the wall when open) with a card reader |
| Keycard | On its carrier (a badge) and on the floor once dropped | A cyan rectangle, with a pulsing ring on the floor | A small access card, about 9 x 6 px, with a clip; a soft glint for the floor version |
| Door charge | Stuck to a door until it blows | A blinking red dot | A small rectangular charge with a blinking LED, about 8 x 5 px |
| Blown door | The doorway after a charge | A scorch mark and four brown splinters | Splintered door fragments and a scorch decal for a 32 px doorway |
| Door charge icon | Gadget slot in the workbench and the HUD | Text only | An icon to match the other gadgets |

## New maps (U5)

The hospital, casino and docks reuse the office and warehouse tile sheet. The floors are passable, but the furniture reads as desks, chairs and crates, which looks wrong in a ward or on a gaming floor. Entries live in `FLOOR` and `FURNITURE` in `src/data/art.ts`; each piece of furniture is one 32 px tile (a `pair` is two tiles side by side). Every furniture tile blocks movement and shots, so it should look solid.

| What | Rooms | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Hospital beds | Ward | Office desk pairs (`d:229`/`d:230`) | A top-down hospital bed, 32 x 64 px (two tiles), white sheets, a rail, optionally a patient shape |
| Operating table and machines | Operating theatre | Filing cabinets (`d:223`/`d:224`) | An operating table under a lamp (3 x 3 tiles), trolleys and monitor stands, one tile each |
| Pharmacy shelves and counter | Pharmacy | The office shelf tiles | Medicine shelves with boxes and bottles, and a long pharmacy counter |
| Morgue drawers and slabs | Morgue | A filing cabinet | A wall of steel cold-storage drawers (one tile per drawer face) and a steel autopsy slab |
| Waiting room chairs | Waiting room | Office chairs | Rows of joined plastic waiting chairs, a small table with magazines |
| Nurses' station | Nurses' station | Office desks | A curved reception counter with a computer and files |
| Gurneys | Hospital corridor | A filing cabinet and a chair | A gurney or wheelchair parked against the wall |
| Hospital floors | All hospital rooms | The bathroom tile and the steel plate | Pale vinyl or linoleum for wards and corridors, green or white tile for the theatre and morgue |
| Gaming tables | Gaming floor | Office desk pairs | Green felt card tables (blackjack, poker) and a roulette or craps table, 32 x 64 px each |
| Slot machines | Slots | Filing cabinets | A slot machine seen from above with a lit screen, one tile, in two or three colours so rows don't look cloned |
| Cashier cage | Cashier cage | Office desks on wood | A counter with a barred window and stacks of chips; a cage-mesh wall tile would help |
| Vault strongboxes | Vault | The office shelf tiles on steel plate | Deposit-box walls, cash pallets, a vault door decal |
| Monitor wall | Camera room | Office desks | A desk with a bank of CCTV monitors |
| Casino carpet | Gaming floor, slots, camera room | The office carpet | A loud patterned casino carpet (red or purple with gold) |
| Shipping containers | Container yard | Warehouse crates | Shipping containers seen from above, 2 x 1 or 3 x 1 tiles, in three or four faded colours with corrugated roofs |
| Boats | Boat shed | Warehouse crates on wood | A small boat on a trailer or on blocks, 2 x 1 tiles, plus rope coils and fuel drums |
| Nets and buoys | Net store | Warehouse crates | Piles of fishing nets, buoys, lobster pots |
| Customs fencing | Customs cage | Warehouse crates | Chain-link cage panels and inspection tables with open cases |
| Dock floors | Container yard, net store, customs cage | Plain concrete | Weathered tarmac with painted bay lines; wet wooden planks for the boat shed |
| Harbour office | Harbour office | Office desks on wood | Desks with charts and radios; fine to keep the office desks if the rest is replaced |

## Rivals (U6)

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Team colours on the players | Rivals, teams | Players keep their own palette (P1 blue, P2 tan, P3 green, P4 purple); only the name tag shows the team, so P3 is green on the blue team | Team variants of the four player sprites: a blue and an orange armband, vest or helmet stripe that reads at 32 px |
| Name tags | Over each player | Plain text "P1" (with the online name) in the side's colour, drawn by `RivalsScene.create` | Fine as text; optionally a small team chevron or badge |
| Round and match result | Middle of the screen between rounds | The glass panel with text | A short stinger card or banner art for "round won", "round lost" and "match won" |
| Rivals menu and lobby rows | Multiplayer menu, the setup screen, the online lobby | Plain DOM buttons | Icons for free-for-all, teams and guards on/off |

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
| A round of Rivals starting | Nothing | A short countdown beep or a radio click |
| Winning a round of Rivals | The cash register (the mission payout sound) | A short win sting that is not about money |
| Losing a round, or the match | Nothing | A low, short lose sting |
