# ART_NEEDED.md: placeholder art to replace

Two kinds of entries are logged here:

- **Placeholders:** things drawn in code as coloured shapes, or played as synthesized tones, because there was no asset for them.
- **Out of place:** existing art that works but looks wrong where it is used, such as office furniture in a hospital ward.

Each entry says where it shows up, what it looks like today, and what to look for. Sizes are in game pixels (one tile is 32 px; people are about 28 px across, seen from straight above, facing right). The sections are in the order they were added: one per milestone of this update (U3 to U6), then the audit of everything that was already in the game before it (U8), then sounds, then the art the new story's levels will need (Story: Hoshea, not built yet).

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
| A padlock shot off | On the floor by the door, once a lock is shot off | Nothing: the padlock just disappears, with sparks and "LOCK SHOT OFF" | A broken padlock lying on the floor beside the door, about 6 px, and a small spark burst for each hit |
| Security door | Every door into the objective room, on some jobs | The normal door plank tinted red, with a red plate and a cyan keypad stripe | A heavy steel door plank (32 x 6 px closed, lying along the wall when open) with a card reader |
| Keycard | On its carrier (a badge) and on the floor once dropped | A cyan rectangle, with a pulsing ring on the floor | A small access card, about 9 x 6 px, with a clip; a soft glint for the floor version |
| Door charge | Stuck to a door until it blows | A blinking red dot | A small rectangular charge with a blinking LED, about 8 x 5 px |
| Blown door | The doorway after a charge | A scorch mark and four brown splinters | Splintered door fragments and a scorch decal for a 32 px doorway |
| Door charge icon | Gadget lists in the workbench and the HUD | Text only, like every gadget (see Gadget icons under U8) | Part of one gadget icon set |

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

## Before this update (U8 audit)

What was already in the game before U1 and is still a placeholder, or feels out of place. The tile sheets (`city_tiles.png`, `desert_tiles.png`), the weapon icons (`desert_weapons.png`) and the four player sprites (`people.png`) are real art and fit; everything else below is drawn in code.

### People

Only the players are sprites. Everyone else is made of layered coloured shapes (head, chest, stomach, arms, legs), drawn by `GameScene.redraw` with a palette from `CONFIG.colors`. The shapes double as the hit zones, so replacement sprites must keep the same footprint: about 28 px across, facing right.

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Guards, four tiers | Every mission: tweakers (mostly Rookie and Easy), wage guards, grunts (Medium and up), mercs (Hard and up) | The same body in four colours (`CONFIG.colors.enemyTiers`): a grubby vest with bare arms, a grey security uniform, rust fatigues, dark gear with a helmet | Four top-down guard sprites that read as a step up each time: a scruffy tweaker in a dirty vest, a rent-a-cop in a cheap grey uniform, a grunt in fatigues and a plate carrier, a merc in full kit and a helmet. A "down" pose and a dead pose for each |
| Civilians | Most buildings | One olive palette for everyone, so hospital staff, casino gamblers and dock workers all look like the same office worker | Three or four civilian sprites, plus outfits by building: scrubs and patient gowns (hospital), suits and dresses (casino), hi-vis and overalls (docks) |
| The target | Assassination jobs | A guard body in purple | A distinct VIP: a suit or a loud jacket, readable at a glance |
| The hostage | Rescue jobs | A pale grey body with rope lines while tied | A tied-up person sitting on the floor, and the same person standing and following you |
| Guard dogs | Docks, some other jobs | Coloured shapes on a dog-shaped zone layout (`DOG_BODY`) | A top-down German shepherd or similar, running and lying down, about 30 x 14 px |
| Firing range targets | Firing range | Guard bodies standing still | Paper or steel silhouettes on stands |
| A gun in someone's hand | Everyone holding a weapon | A 3 px wide bar in the gun's finish colour (`GameScene.drawGun`) | Small top-down guns by class (pistol, SMG, rifle, shotgun, belt-fed), about 14 to 24 px long. The floor icons from `desert_weapons.png` are fine as they are |

### Mission objects

| What | Where it shows | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Intel | Intel jobs: the item to take | A 12 x 9 px rectangle with a glint ring | A folder, a laptop or a hard drive seen from above |
| Equipment to destroy | Destroy jobs | A teal 22 x 22 px square, with the fuse as text | A server rack, a generator or a crate of product, about one tile, with a burnt version after |
| Plant spot | Plant jobs | A blue ring on the floor | A small marker decal, and the planted bug or package |
| Exit pad | Every mission | A green rectangle with the word "EXTRACT" | A painted floor marking or a van's back doors at the yard's edge |
| Start square | Every mission | A faint blue square | Fine as it is, or the same van |
| Closets (hide spots) | Inside buildings | An 18 x 18 px dark brown square with an outline | A top-down wardrobe or locker with its doors shut |
| Grenades in flight | Frag and flashbang throws | 4 px circles: olive (frag), white (flash) | Small grenade sprites, 6 px |
| Muzzle flash, blood, stains | Combat | Plain circles | A short muzzle-flash sheet (3 frames), blood spray and pooled stain decals |
| Taser wire | Taser hits | A straight line | Fine as it is |

### Furniture in the older buildings

Same problem as the new maps, smaller scale. Entries are in `FURNITURE` in `src/data/art.ts`.

| What | Rooms | Placeholder today | What to look for |
| --- | --- | --- | --- |
| Beds and mattresses | Bedroom, motel room and suite, flophouse, squat | Office desk pairs (`d:229`/`d:230`) | A top-down bed (32 x 64 px), a bare mattress for the squat and flophouse |
| Cell bunks | Cells | A filing cabinet (`d:223`) | A steel bunk and a steel toilet |
| Toilet stalls and sinks | Restroom | A filing cabinet | Stall walls, toilets, a row of sinks |
| Kennels | Kennels | Warehouse crates | Dog crates and chain-link runs |
| Speakers and stage | Dance floor, DJ booth, rally hall | Filing cabinets, pillars and chairs | Speaker stacks, a DJ desk, a stage edge and a lectern |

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
| Melee weapons in hand | A player holding the melee slot (3) | A thin bar in front of the body: grey for the knife and machete, black for the baton, brown for the sap (`GameScene.drawGun`) | Small top-down sprites held out in front: a combat knife (8 px), a machete (15 px), a police baton (13 px), a leather sap (7 px) |
| Melee swing | In front of whoever swings | A pale arc that fades in 0.16 s (white for blades, blue for blunt) | A 3-frame swipe smear, one for a slash and one for a blunt swing |
| Campaign messages | The story panel in the flat (letters, calls, chapter cards) | Text on the plain panel, with the speaker's name in their colour (`SPEAKERS` in `data/campaign.ts`) | A phone icon for calls. The Final Notice portraits (Ruth Okafor, Marlow, Mara Voss, the Dentist, Ivy Tran, Teo Alvarez, Felix Hart) and Meridian's letterhead are no longer needed: the new story replaces that cast (see Story: Hoshea) |
| Campaign endings | The ending screen after the finale | Text only | Replaced by the new story's two endings (see Story: Hoshea). Final Notice's three stills are no longer needed |
| Menu backdrop | Main menu | A grid drawn in code with a few wall blocks | A still of a building at night from above, or a dim city street |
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

## Story: Hoshea (not built yet)

The art the new story's levels will need, from `STORY.md`. Nothing here is in the game yet, so there is no placeholder column: when a level is built, its placeholders go here the same way as above. Where an earlier entry already covers something (the docks' containers, the motel's beds, the cells), it isn't repeated.

### People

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
