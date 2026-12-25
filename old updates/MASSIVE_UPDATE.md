# MASSIVE_UPDATE.md: what could be added to Overdue

A full list of what could go into a big update, grouped by area. The milestones marked **U1 to U8** are being built in this update, in order; everything else is the backlog to choose from later. Placeholder art made along the way is logged in `ART_NEEDED.md`.

Status: **Built** = in the game, **Planned** = being built in this update, **Backlog** = not started.

## Milestones in this update

| Milestone | Status | What it adds |
| --- | --- | --- |
| U1: Cut extraction mode | Built | The desert extraction mode (Redwell, raids, loot) is removed: menu entry, scenes, logic, data, tests and docs. Survival Mode is the game. |
| U2: Rent-day reckoning | Built | When the last job before rent leaves you short, you get one evening to find the money before eviction: borrow from the loan shark or pawn your gear (spare parts, whole guns, worn armor, ammo, gadgets, the revive), then pay or give up. |
| U3: New enemies | Built | Riot shield guards (a ballistic shield stops every round and taser dart from the front: flank them, or knock them down and the shield drops), heavies (plate everywhere, a belt-fed gun, slow, never break), marksmen (long sight down a narrow cone, a laser that shows where they aim) and security cameras (a sweeping cone that calls nearby guards; shoot them out, loop them all from the camera console, and a blackout kills them). Recon lists specialists and cameras. |
| U4: Breaching | Built | Locked doors (more on harder jobs, never every way in): hold E to pick the lock (quiet, 4.5 s), kick it (the door-kick upgrade) or shoot it with breaching rounds. From Medium up, the objective room may sit behind security doors: one guard you can reach carries the keycard (a cyan badge) and drops it when he goes down or gives up. A new door charge gadget ($70) blows any door off its hinges, security doors too, and stuns everyone just behind it. Guards have keys. |
| U5: New maps | Built | Three new building types with 17 rooms of their own. Hospital: wards, an operating theatre, a pharmacy, a morgue, a waiting room, a nurses' station and long corridors, crowded with patients and staff. Casino: two gaming floors, slot rows, cashier cages, a vault and a camera room, packed with gamblers and twice the cameras. Docks: a container yard you weave through, boat sheds, a harbour office, a net store and a customs cage, with guard dogs. The camera console sits in the camera room, nurses' station or harbour office. Recon notes say which you are walking into. |
| U6: PvP mode | Built | Rivals (Multiplayer > Rivals on one screen, or Multiplayer > Online and pick Rivals in the lobby): 2 to 4 players. Free-for-all (a lethal hit kills) or teams (P1 and P3 blue, P2 and P4 orange; you go down and a teammate can get you up). Each side starts outside its own entrance, as far apart as the map allows (on one screen, as far as the screen allows). Last side standing takes the round; after 3 minutes the side with more players up does. First to 2, 3 or 5 rounds; every round is a new building from the match code. Guards optional (Easy to Veteran), shooting at everyone, with a 5 s grace at the start. Online, you only see the other side when your side can; once you are out you watch a teammate. |
| U7: Economy rebalance | Built | Hazard pay: specialists, cameras, guard dogs and a security door each add to a contract's fee (on average +1% Rookie up to +33% Impossible, capped at +35%), shown on the card as "incl. hazard pay". Rent grows 33% a cycle instead of 35%; Easy pays 0.8x (was 0.75x) and Medium 1.05x (was 1.0x). Fixed: a run now pays the fee the board showed (faction standing and a rival's bonus were shown but never paid). The economy simulator now plays the real board (modifiers, heat, factions, hazard pay from real buildings), loses success to a building's threats, pays the shark back, and compares against the game before this update. |
| U8: Art log | Built | `ART_NEEDED.md` lists every placeholder made for U3 to U6, then an audit of the rest of the game: people (only the players are sprites), mission objects, furniture that is out of place in the older buildings, the flat's stations and furniture, menus and gadget icons, and 25 sounds that are synthesized, borrowed or missing (no music, dog sounds or guard voices yet). |

## New maps (building types)

| Building | Rooms and features | Status |
| --- | --- | --- |
| Hospital | Wards of beds with patients, a nurses' station, an operating theatre, a pharmacy, a morgue | Built (U5) |
| Hospital extras | Stealable drugs in the pharmacy, morgue drawers to hide bodies in | Backlog |
| Casino | A gaming floor (tables, slot rows), a cashier cage, a vault, a camera room, lots of guests | Built (U5) |
| Casino extras | A counting room, a vault with its own lock | Backlog |
| Docks | Container stacks in a large yard, boat sheds, a harbour office, a net store, a customs cage, guard dogs | Built (U5) |
| Docks extras | Water on one side, a crane office | Backlog |
| Bank | A public hall, offices, a vault behind a timed door; robbery jobs with a getaway window | Backlog |
| Prison | Cell blocks, a yard, guard towers, an infirmary; break someone out | Backlog |
| Parking garage | Several floors joined by ramps (the first multi-level map), cars as cover | Backlog |
| Construction site | Scaffolding, half-built walls you can see through, cranes, open floors | Backlog |
| Airfield hangar | A hangar with a plane, a control tower, a fuel depot; big open sight lines | Backlog |
| Train yard | Rows of wagons to slip between, a signal box, a moving train that blocks lanes | Backlog |
| Embassy | Gated grounds, strict security, diplomatic guards who must not be killed | Backlog |
| Penthouse | A tall tower's top floor; arrive by the roof or the service lift | Backlog |
| Underground fight club | A basement ring with a loud crowd that hides gunshots | Backlog |
| Data centre | Server aisles, cold rooms, a security office; heavy camera coverage | Backlog |
| Rooftops | Linked roofs between buildings; jump gaps, snipers | Backlog |
| Sewers | Tight tunnels that link to several buildings' basements | Backlog |
| Weather and time | Fog (short sight for everyone), snowstorm (slow, quiet), dawn jobs (light rises during the mission) | Backlog |

## New enemies

| Enemy | How it fights, how you beat it | Status |
| --- | --- | --- |
| Riot shield guard | A ballistic shield covers the front (rounds and taser darts); walks straight at you. Flank it, or flash or knock it down and the shield drops | Built (U3) |
| Heavy | Heavy armor everywhere, a machine gun, slow, never flees or surrenders. AP rounds, explosives or patience | Built (U3) |
| Marksman | Very long sight down a narrow cone, a visible laser shows where it aims, slow to switch targets; only holds a post | Built (U3) |
| Security camera | A fixed, sweeping cone; seeing you for a moment calls the guards nearby. Shoot it out (noise) or loop every camera at the console | Built (U3) |
| Undercover guard | Looks like a civilian until alerted, then draws a pistol | Backlog |
| Medic | Revives a downed colleague unless you get there first | Backlog |
| Officer | Radios orders: while alive, alerted guards flank and coordinate better; kill or tie him and they fall apart | Backlog |
| Breacher | Kicks in doors and throws flashbangs into the room you are in | Backlog |
| K9 handler | Walks a dog on a lead; the dog finds you by scent trail | Backlog |
| Drone | A small flying camera that patrols outside; shoot it down (loud) | Backlog |
| Rival contractor | Another hired gun on the same job: fast, smart, takes the objective if you are slow | Backlog |
| Bodyguard detail | Two or three guards who stay glued to the target and shield it | Backlog |
| Police response | After a long loud alarm, police arrive at the yard edge; leave before they cordon it | Backlog |
| Armed civilians | A modifier: some civilians carry and will shoot back | Backlog |

## New mechanics

| Mechanic | What it does | Status |
| --- | --- | --- |
| Rent-day reckoning | One last chance on rent day: borrow or pawn to cover the gap | Built (U2) |
| Locked doors and lockpicks | Pick (quiet, slow), kick, blow it open with breaching rounds, or charge a locked door | Built (U4) |
| Shooting locks | Any gun can shoot the padlock off a locked door: aim at the middle of the door. 9mm takes 3 hits, 5.56 or 10mm 2, 7.62 or .44 one, a close buckshot shell one; rubber and darts bounce off. The door stays shut but opens now. Loud, and security doors will not give | Built (after U8) |
| Melee slot | A third slot (3) for a knife (start), machete, baton or sap: no ammo. Knife and machete kill from behind and cut from the front; baton and sap knock out from behind and stun from the front, and never kill. V swings it without putting the gun away. Bought at the workbench, sold at the pawn shop | Built (after U8) |
| Campaign: Hoshea (replaced Final Notice) | A story mode for one player (`STORY.md`, `LEVELS.md`): four chapters, ten story jobs on hand-built levels and an epilogue, on the Survival rules; the Fear vs Mercy scale renames him Joshua and decides the finale, with two endings. The board holds only the story's next job, one a day, paying 1.5x: no other contracts, shark jobs or heat. No rent system: 70% of each job's pay goes to the rent, the rest is spending money for the kit, and ammo is supplied (no pawn shop or loan shark). A job that goes wrong can be restarted on the spot; going home after a failure costs the day, and after a death retries the chapter. Own save slot | Built (after U8) |
| Hostage runs for the extraction | A freed hostage follows you until they see the extraction pad (14 tiles, clear line), then stops following and runs for it, faster than they follow. The rescue is done when the hostage reaches the pad, wherever you are (co-op: nobody left bleeding out) | Built (after U8) |
| Door charge gadget | Blows a door off its hinges and stuns everyone just behind it | Built (U4) |
| Keycards | One guard carries the card to the security doors around the objective; he drops it when he goes down | Built (U4) |
| Security cameras and the camera console | Cameras call the guards; loop them from the console (in a security room when there is one) | Built (U3) |
| Kidnap objective | Subdue the target, tie him and drag him to the van | Backlog (was N3) |
| Safe objective | Find the code on a guard or desk, or drill the safe (loud, slow) | Backlog (was N3) |
| The Broker | From day 15, private jobs with strict terms and big pay (was N4) | Backlog |
| Disguises | Take a guard's uniform: guards see you later unless they are close or you run | Backlog |
| Vents and crawlspaces | Slow, quiet routes between rooms | Backlog |
| Power box | Cut the lights yourself (a blackout on demand) at the fuse box | Backlog |
| Alarm panel | Guards run to a panel to raise a full alarm; intercept them | Backlog |
| Throwables you find | Bottles and bricks to throw as a noise lure | Backlog |
| Leaning and peeking | Peek round a corner or under a door without stepping out | Backlog |
| Suppressive fire | Sustained fire pins guards in cover and lowers their aim | Backlog |
| Body armor damage | Plates crack visibly; armor can be patched in the field | Backlog |
| Getaway driver | Pay extra for a closer extraction point that leaves after a timer | Backlog |
| Intel phone | Read a guard's phone for patrol routes or the target's location | Backlog |
| Hostage taking | Grab a guard as a human shield | Backlog |
| Dynamic events | A delivery truck arrives, a shift change, a fire alarm, a power cut mid-mission | Backlog |
| Tutorial job | A hand-made first job that teaches the systems (was N5) | Backlog |

## PvP and multiplayer

| Feature | What it does | Status |
| --- | --- | --- |
| Rivals: free-for-all | 2 to 4 players in a generated building, last one standing wins the round | Built (U6) |
| Rivals: teams | 2 v 2 (P1 and P3 against P2 and P4), team-coloured name tags, revive your own side only | Built (U6) |
| Rivals: guards on or off | Guards that shoot at everyone, for a messier fight | Built (U6) |
| Rivals online and local | Works over the host relay (each player their own camera) and on one screen | Built (U6) |
| Rivals loadouts | Pick a gun and armor before each round (today everyone gets the starter kit) | Backlog |
| Rivals kill feed and stats | Who killed whom, kills per player over the match | Backlog |
| Contract race | Two teams, one contract: first to finish the objective and extract wins | Backlog |
| Defend the building | One team guards an objective, the other breaks in; swap sides | Backlog |
| Bounty | One player is the mark; the others are paid to hit them | Backlog |
| Ranked rooms and a leaderboard | Rating per account on the server | Backlog |
| Spectator mode | Dead players watch a living one until the round ends | Built (U6: online, follows a teammate first) |
| Saved co-op runs online | Shared hub and runs over the network (MULTIPLAYER.md MP5) | Backlog |
| Authoritative server | The server runs the mission so the host can leave (MP0) | Backlog |

## Economy and progression

| Feature | What it does | Status |
| --- | --- | --- |
| Rebalance for this update | Re-tune pay, prices and rent around the new content | Built (U7) |
| Apartment upgrades | Better locks (fewer home hits), a training room, a safe for cash | Backlog |
| Move house | A cheaper flat in a rough area (more home hits) or a better one (perks) | Backlog |
| Side income | Sell intel, fence stolen goods from jobs | Backlog |
| Insurance | Pay weekly; dying on a job pays a lump sum to continue a run once | Backlog |
| Black market days | Rare stock with discounts on certain days | Backlog |
| Contacts | Recurring characters who offer discounts or tips as reputation rises | Backlog |
| Run modifiers | Hard mode (rent grows faster), Iron mode (no loans), Daily challenge rules | Backlog |

## Presentation and quality of life

| Feature | What it does | Status |
| --- | --- | --- |
| Final art | Replace every placeholder in `ART_NEEDED.md` | Backlog |
| Music | A quiet stealth track that turns loud when the alarm goes | Backlog |
| Mission replays | Watch the last mission from above with everyone's paths | Backlog |
| Accessibility | Colour-blind palettes for tiers and teams, text size, hold-to-toggle | Backlog |
| Steam Deck and controller-first menus | Every menu fully usable with a pad | Backlog |
