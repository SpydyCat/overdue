# Overdue: Hoshea, the levels

This file has the floor plans for the ten story jobs in `STORY.md` and the epilogue, and how each plays quietly and loudly. **Built:** `src/logic/plan.ts` reads the plans straight from this file, and `src/data/levels.ts` adds the guard notes, lights and story moments for each. Edit a plan here and the level changes. The story, cast and lines are in `STORY.md`, and the art the levels need is under "Story: Hoshea" in `ART_NEEDED.md`.

Each plan is plain text in this file, and the text is the source of truth. `node scripts/render-levels.mjs` checks the plans and draws them as pictures in `docs/levels/`; run it after changing a plan. The check confirms that every row is the same width, only legend characters are used, there is one start, and every tile you can stand on can be reached from the start.

## How to read a plan

- One character is one tile (32 px in the game), and north is up. Coordinates are (x, y) from the top-left corner, counting from 0. Text characters are taller than they are wide, so the plans in this file look stretched from top to bottom; the pictures are to scale.
- The plans use the game's own map characters where it has them (`#`, `%`, `,`, `D`, `P`, `X`; see `src/data/rooms.ts`). Everything else is new. When a level is built, the markers become the lists a map already has (guards, locks, cameras, civilians), or the new features under "What has to be built" in `STORY.md`.
- A guard's mark is where that guard starts; patrols are described in the text. The plans don't show light either, so the text says which rooms are lit.
- The digits are room names, listed under each plan.

![Legend](docs/levels/legend.svg)

| Mark | Meaning | Mark | Meaning |
| --- | --- | --- | --- |
| `#` | Wall | `P` | Start |
| `=` | Furniture (counters, shelves, beds, desks): blocks movement, sight and shots | `Q` | Second start (job 10) |
| `.` | Floor | `X` | Extraction |
| `,` | Ground: grass, gravel, waste ground | `O` | Objective |
| `_` | Paving: roads, car parks, the quay, the terrace | `g` | Guard |
| `%` | Outdoor cover: cars, bins, containers, sandbags, planters | `k` | Guard carrying the keycard |
| `~` | Water: blocks movement, but not sight or shots | `M` `H` `R` | Marksman, heavy, riot shield |
| `:` | Glass, chain-link or bars: blocks movement, but not sight | `z` | Sleeping guard |
| `D` | Door | `d` | Dog |
| `L` | Locked door: pick it, kick it, shoot the padlock or use a door charge | `v` | Civilian |
| `S` | Security door: needs the keycard or a door charge | `C` `K` | Camera, camera console |
| `W` | Window you can climb through | `F` | Fuse box or generator |
| `U` | Crawl gap: a hedge gap or a storm drain | `A` | Gun locker or armory: refill ammo |
| `1`-`9`, `0` | Room name (see the key under the plan) | `c` | Hide spot: closet, wardrobe, dumpster |
| | | `!` | Scripted moment |

## The levels at a glance

| Job | Level | Tiles | Guards | Quiet way in | Loud way in | Tests |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Carmel Loans | 44 x 30 | 4 | Back door, from the alley | Front door | Both routes (the tutorial) |
| 2 | The cold store | 56 x 36 | 6 | Yard office door, through the boxcars | Roller door on the dock | Darkness, a timed charge |
| 3 | Club Eshcol | 62 x 38 | 10, plus 24 people | Delivery door, staff corridor | Front door, dance floor | Crowds, a keycard |
| 4 | The Scarlet | 64 x 36 | 8 | Service walk, back doors | Car park, front doors | Escort |
| 5 | The Clerk's house | 64 x 46 | 8, 2 dogs | Hedge gap, servants' entrance | Gate, terrace | Dogs, Halberd, cameras |
| 6 | Pier 4 | 70 x 44 | 14, 3 dogs | The quay, from the slipway | The gate (a trap) | Reading a trap |
| 7 | Achor Court | 66 x 46 | 10, plus 8 tenants | Courtyard door, the fuse | Front steps | Fighting at home |
| 8 | Hazor Road depot | 78 x 54 | 13 awake, 9 asleep, 3 dogs | Storm drain, the generator | The gate | Sleepers, getting out after the blast |
| 9 | Gibeon Street precinct | 66 x 46 | 12 | Impound lot, sally port | Front door | Mercy under pressure |
| 10 | Jericho Tower | 70 x 44 | 14 | The cradle, Rahab's window | The elevator | Everything |
| E | Jericho in lockdown | 58 x 32 | 20 | (none) | (none) | Killing everyone |

Every job is at night. None of them has a time limit.

---

## 1. First of the Month

*Easy · steal the pledge book · Carmel Loans, Shiloh Street · the lender's muscle: tweakers and wage guards*

![1. First of the Month: Carmel Loans floor plan](docs/levels/job1.svg)

```plan job1 1. First of the Month: Carmel Loans
############################################
############################################
############################################
############################################
########_____________c____%%_____________###
########________%%_______________________###
########____g_________________6__________###
########_________________________________###
############L#######################_____###
#########..2........#.......#....==#_____###
#########.....=====.#..==...D.....O#__%__###
#########.....=====.D....g..#......#__%__###
#########c..........#..3....#.===..#_____###
##########################D##......#_____###
#########C..............D...#......#_____###
#########.....g.........#...#..g...#_____###
#########============...#...#......#_%___###
#########...............#...D..5...#_____###
#########..===.1...===..#.4.#=.....#_____###
#########...............#...#=.....#_____###
##########:::::#D#:::::#############_____###
____________________________________________
__P_________________________________________
____________________________________________
____________________________________________
_____%%%%___________%%%%____________________
_____%%%%___________%%%%_________%%%%_______
___X_____________________________%%%%_______
______________7_____________________________
____________________________________________

1 Shop
2 Storeroom
3 Office
4 Corridor
5 Back office
6 Alley
7 Shiloh Street
```

**Setting.** A payday lender on a narrow street. The shop and both offices are lit. The storeroom, the alley and the side passage are dark. Streetlights light the pavement.

**Guards (4) and a camera.**
- The counter man, with a shotgun (14,15). He stands behind the counter and can see out through the shop windows onto the pavement.
- The smoker (12,6). Every 40 seconds or so he walks from the back door to the dumpster and back. He is the first thing in the way on the quiet route.
- The office guard (25,11) walks a loop: office, corridor, the back office door, and back.
- The back-office guard (31,15) stands by the book.
- One camera (9,14) watches the till and the counter. There is no console: on Easy, a camera is just something to stay out of.

**The quiet way.**
1. Walk east along the pavement and up the side passage. The bins (38,10) give cover.
2. In the alley, wait until the smoker is at the dumpster. Or take him down and put him in it (21,4).
3. Pick the padlock on the storeroom's back door (12,8). The storeroom is dark, and its closet (9,12) can hold the smoker if the dumpster didn't.
4. The office doorway (20,11) is the only lit gap. Time it to the office guard's loop.
5. Through the office into the back office (28,10). Take down the guard by the book, or wait until he faces the safe. Take the book (34,10) and leave the way you came.

**The loud way.** Go in the front door (16,20). The counter man turns at once. The counter (row 16) stops nothing, so the shelves (row 18) are the only cover in the shop. Everyone else has to come through the staff door (24,14), one at a time: hold the corner by the front door and let them come.

**Moments.** This is the tutorial. Moshe's brief names both doors. The first time the camera's cone is in view: "A camera. Stay out of the cone." The first locked door: "Hold E to pick it. Or kick it, and everyone hears."

## 2. Spoilage

*Easy · destroy the compressor · the Lantern's cold store in the rail yard · tweakers*

![2. Spoilage: the cold store floor plan](docs/levels/job2.svg)

```plan job2 2. Spoilage: the cold store
::::::::::::::::::::::::::::::::::::::::::::::::::::::::
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,###############################,,,,,,,,,,,
,,,,,,,,,,,,,,#.......#.............#.......#,,,,,,,,,,,
,,,,,,,,,,,,,,#...==..#.............#.....O=#,,,,,,,,,,,
,,,,,,,,,,,,,,#.......#..===..===...#......=#,,,,,,,,,,,
,,,,,,,,,,,,,,L....g..D..===..===...#.==....#,,,,,%%,,,,
,,,,,,,,,,,,,,#.1.....#.............#.==....#,,,,,,,,,,,
,,,,,,,,%,,,,,#.....c.#......g....g.D.......#,,,,,,,,,,,
,,,,,,,,%,,,,,#########.............#.......#,,,,,,,,,,,
,,,,,,,,,,,,,,#..........===..===...#...3...#,,,,,%,,,,,
,,,,,,,,,,,,,,#..........===..===...#.......#,,,,,,,,,,,
,,,,,,,,,,,,,,#.===.................#########,,,,,,,,,,,
,,,,,,,,,,,,,,#.===.........................#,,,,,,,,,,,
,,,,%%%,,,,,,,#.............2...............#,,,,,,,,,,,
,,,,,,,,,,,,,,#...................=.........#,,,,,,,,,,,
,,,,,,,,,,,,,,#.............................#,,,,,,,,,,,
,,,,,,,,,,,,,,##########...##################,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,_________________,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,_____g___g___4___,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,_________________,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,%,,,,,,,,,,,,,,,,,%,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,g,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
__%%%%%%__%%%%%%________%%%%%%__________%%%%%%__________
__%%%%%%__%%%%%%________%%%%%%__________%%%%%%__________
,,,,,,,,,,,,,,,,,,,,,,5,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
_P______%%%%%%____%%%%%%________%%%%%%__________%%%%%%__
________%%%%%%____%%%%%%________%%%%%%__________%%%%%%__
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
%%%%%%________%%%%%%________%%%%%%__________%%%%%%______
%%%%%%________%%%%%%________%%%%%%__________%%%%%%______
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,X,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,

1 Yard office
2 Warehouse
3 Cold room
4 Dock
5 Sidings
```

**Setting.** A rail yard at night. Floodlights light the loading dock and nothing else. Between the boxcars it is dark enough to stand three tiles from a guard and not be seen. The warehouse is dim, the yard office is lit, and the cold room is lit cold blue.

**Guards (6).**
- Two at the roller door (23,21) and (27,21), in the floodlights.
- One in the yard office (19,8), at the desk, facing the door to the warehouse.
- One on the warehouse floor (29,10), walking between the pallet stacks.
- One at the cold room door (34,10).
- One with a flashlight (40,24), walking the track between the dock and the boxcars.

**The quiet way.**
1. From the start (1,29), cross the sidings boxcar to boxcar. The guard with the flashlight walks the gap between the dock and the boxcars, so cross behind his back.
2. Go up the dark west side of the yard to the yard office's side door (14,8) and pick it.
3. The office guard faces the other door. Take him down from behind, and hide him in the office closet (20,10).
4. Go through the office (22,8) and along the north wall behind the pallets. The guard at the cold room door (34,10) faces the warehouse floor: come at him along the wall, and go in (36,10).
5. Plant the charge on the compressor (42,6). The fuse gives you time to get back out through the office and in among the boxcars before everyone runs to the noise. Extract at (2,35).

**The loud way.** Take the dock. The two door guards stand in the light, and you don't. The pallets and the forklift (34,17) are the cover inside. When the charge blows, whoever is left comes to the cold room, so plant it and hold the warehouse floor, or plant it and leave.

**Moments.** When you plant the charge: "Charge set. Get clear." That's the existing destroy step; nothing new.

## 3. Eshcol

*Medium · plant a bug · Club Eshcol, the Lantern's nightclub · Lantern: wage guards and grunts*

![3. Eshcol: Club Eshcol floor plan](docs/levels/job3.svg)

```plan job3 3. Eshcol: Club Eshcol
________________________________________________________######
________________________________________________________######
______________________________0_________________________######
________________________________________________________######
________________________________________________________######
______####L###################################################
______#..........#.=====c#...=#......==..#.............#######
______#====....=.#.=====.#.3..#..4.......#........g...=#######
______#......v.=.#...g...#...=#.....g..K.#...........O=#######
______#..1.....=.#2......#..c.#..........#.=........=.=#######
______#..........#.......#....#..........#.=........=v=#######
______#####D#########D#####D#######D######.=..........=#######
______#.............5............k.......S.=.......g...#######
______#.................................C#.=...........#######
______####D#################D#############.=...........#######
______#.......#.=.........=====........=.#.=...........#######
______#=..............v...........v......#.............#######
______#=..=......v.......v.....v.........#.............#######
______#=..=.........=........v.....=.v..g#.............#######
______#=..=.v..........v....7............S.............#######
______#=v.=........v.......v....v...v....#.....v.......#######
______#=..=...#..g......v.....v..........#.............#######
______#=..=...####D#######....#######D####......8......#######
______#=..=.v.#.......#..........#.......#.............#######
______#=..=...#.====..#=.......g.#.=.=.=.#.............#######
______#=..=...#.......#=.........#.......#..===...===..#######
______#=......#.......#=...9.....#.......#..===...===..#######
______#.....6.#.......#..........#.......#.............#######
______#####################D##################################
_________________________g____g_______________________________
_________________________________v_v_v_v______________________
________________________________%%%%%%%%%_____________________
______________________________________________________________
______________________________________________________________
__P_____%%%%________________________________%%%%______________
________%%%%________________________________%%%%______________
____X_________________________________________________________
______________________________________________________________

0 Bins
1 Kitchen
2 Stockroom
3 Toilets
4 Office
5 Staff corridor
6 Bar
7 Dance floor
8 VIP lounge
9 Foyer
```

**Setting.** A packed club. The dance floor is dark, with strobes, and anyone in the crowd is hard to pick out. The VIP lounge is lit. The staff rooms and the corridor are lit, the bar is dim, the alley is dark, and the street is lit.

**Guards (10), a camera, and 24 people.**
- Two bouncers outside the front door (25,29) and (30,29), and one in the foyer (31,24).
- One by the VIP door on the dance floor (40,18), and one at the edge of the dance floor (17,21).
- Jael's two bodyguards in the VIP lounge (50,7) and (51,12).
- One in the stockroom (21,8), and one in the office (36,8) beside the camera console.
- **The VIP host (33,12)** carries the keycard for both VIP doors. He walks a loop from the VIP lounge's staff door (41,12), along the corridor to the staff toilets (27,11), and back.
- The camera (40,13) at the end of the staff corridor faces west, down the corridor. The console (39,8) is in the office.
- Jael (53,10), in her booth. Two staff: the cook (13,8) and the bartender (8,20). Eighteen people on the dance floor and four in the queue outside.

**The quiet way.**
1. Go up the side passage to the bins, and pick the delivery door (10,5) into the kitchen. The cook will scream if he sees you: take him down or wait until his back is turned.
2. Get the keycard. The cleanest place is the staff toilets (27,11): wait in the stall (28,9) and take the host when he comes in. Or loop the camera at the office console first, so the corridor is safe to cross.
3. Go along the corridor to the VIP staff door (41,12) and open it with his card. The camera sees that door unless it is looped.
4. In the lounge, the bug goes under Jael's booth (53,8). Her bodyguards face the room, not the wall behind her. Leave her alone and the lounge never knows.
5. Leave the way you came.

**The crowd way.** Go in through the front door past the bouncers, who let you in (you are a customer). Inside, the crowd hides you, and you can reach the VIP door (41,19) across the dark dance floor. You still need the host's keycard, and you still need to deal with the guard at the VIP door (40,18).

**The loud way.** One shot and the dance floor stampedes toward the front door and the bar. The guards come through the crowd, and every person hit moves the scale toward Fear. Loud works, but it never comes out clean.

**Moments.** Getting into the VIP lounge without being seen: "Jael doesn't look up." The bouncers letting you in: while you stand in a public room (the street, the foyer, the dance floor, the bar) every guard and camera ignores you, until a shot or an alarm. In the back rooms the usual rules apply, softened if your weapons are concealed (key 4: guns with a barrel under 8 in and no stock or a folding one).

## 4. The Scarlet

*Medium · rescue Rahab · the Scarlet Motor Inn · Lantern collectors: tweakers and wage guards*

![4. The Scarlet: the Scarlet Motor Inn floor plan](docs/levels/job4.svg)

```plan job4 4. The Scarlet: the Scarlet Motor Inn
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,__________________________________________________________,,,
,,,_________________%%_________6________%____________________,,,
,,,____________________________________________%_____________,,,
,,,__________________________________________________________,,,
,,,,,####D#####D####D####D####D####L####D####D####D####D###,,,,,
,,,,,#.......#....#....#....#....#....#....#....#....#====#,,,,,
,,,,,#.......#....#....#....#.g..#....#.g..#....#....#....#,,,,,
,%,,,#....g..#....#....#....#....#....#....#....#....#....#,,,,,
,,,,,#.......####D####D####D####D####D####D####D####D#.5..#,,,,,
,,,,,#.=====.#....#....#c...#....#....#....#c...#....#....#,,,%,
,,,,,#.......#..==#..==#..==#..==#..==#..==#..==#v.==#...=#,,,,,
,,,,,#.......#v.==#..==#..==#g.==#.3==#g.==#..==#..==#..g.#,,,,,
,,,,,#..1....#..==#.v==#..==#..==#O.==#..==#..==#..==#....#,,,,,
,,,,,#.......#....#....#....#.2..#....#.4..#....#....#c...#,,,,,
,,,,,####D#####D####D####D####D####L####D####D####D####D###,,,,,
________________________________________________________________
________________________________________________________________
________________%%____%%_______%%____%%_______%%________________
________________%%____%%_______%%____%%_______%%________________
________________%%____%%g______%%____%%_______%%________________
________________%%____%%_______%%____%%___g___%%________________
________________________________________________________________
____________%%%%___________%%%%__________%%%%_______%%%%________
________%___%%%%___________%%%%__________%%%%_______%%%%________
________________________________________________________________
_________________________________7______________________________
________________________________________________________________
________________________________________________________________
_____________________________________________________________P__
__________________________________________________________X_____
________________________________________________________________

1 Office
2 Room 4
3 Room 5
4 Room 6
5 Laundry
6 Service walk
7 Car park
```

The rooms are numbered 1 to 8 from the office end. Each has a bathroom at the back, with a door onto the service walk, and a bedroom at the front, with a door onto the car park.

**Setting.** The red neon sign lights the car park. The service walk behind the rooms is dark. Rooms 4 and 6 are lit, because the collectors are awake in them, and the other rooms are dark.

**Guards (8).**
- One in the office (10,12), at the night desk where Rahab works.
- Two in room 4 (29,16) and (30,11), and two in room 6 (39,16) and (40,11). In each room, one is in the bathroom and one is by the bed.
- Two in the car park (24,24) and (42,25). One walks the length of the car park; the other leans on a car and watches room 5's front door.
- One in the laundry (56,16).
- Guests in rooms 1, 2 and 8. A guest who sees a fight screams.

**The quiet way.**
1. From the start (61,33), go around the east end of the motel to the service walk. The laundry guard watches the laundry's back door (55,9), so pass it while his back is turned.
2. Walk the service walk to room 5. Its back door (35,9) is locked: pick it.
3. Room 4's bathroom guard (30,11) and room 6's (40,11) can hear the lock being picked. Take one or both down first through their own back doors, and hide them in room 3's or room 7's wardrobe (24,14) and (44,14).
4. Untie Rahab (34,17). She follows you back along the service walk. She can't fight and she isn't quiet: walk, don't run.
5. Once she can see the extraction (58,34), she runs for it. The job is done when she reaches it.

**The loud way.** Go across the car park. The cars are cover. The collectors pour out of rooms 4 and 6 through their front doors, and room 5's front door (35,19) is locked: kick it. Rahab has to survive, so clear the car park before you bring her out.

**Moments.** When you open room 5, Rahab: "You're not with them." When she reaches the extraction: "I owe you."

## 5. Nebo

*Hard · steal the Clerk's laptop · the Clerk's house in the Heights · Halberd: grunts*

![5. Nebo: the Clerk's house floor plan](docs/levels/job5.svg)

```plan job5 5. Nebo: the Clerk's house
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,###########U##############################################,,,
,,,#,,,,,,,,,,,,,,,,,,,,,,,,,_______9_______,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,8,,,,,,,,,,,,,,,,,,,_______________,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,d,,,,,,__~~~~~~~~~~~__,,,%,,d,,,,,,,,,#,,,
,,,#,,%%%%%%%,,,,,,,,,,,,,,,,__~~~~~~~~~~~__,,,%,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,,,,,,__~~~~~~~~~~~__,,,%,,,,%%%%%%,,#,,,
,,,#,,,,,,,,,,,,,,%%%%%%%%,,,_______________,,,%,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,,,,,,_______________,,,%,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,####D#######################################,,,,,,#,,,
,,,#,,,,,,#........c#...===#================#.....O.C#,,,,,,#,,,
,,,#,,,,,,#===...===#......#................#...====.#,,,,,,#,,,
,,,#,,,,,,#.........#.g..K.#................#........#,,,,,,#,,,
,,,#,,,,,,#.........#......#...===....===...#........#,,,,,,#,,,
,,,#,,,,,,#....1....#..2...#................#...4....#,,,,,,#,,,
,,,#,,,,,,#.........#......#.......3........#........#,,,,,,#,,,
,,,#,,,,,,#####D#######D###########D############L#####,,,,,,#,,,
,,,#,,,,,,#C..................g...............g......#,,,,,,#,,,
,,,#,,,,,,########D################D############D#####,,,,,,#,,,
,,,#,,,,,,#................#................#........#,,,,,,#,,,
,,,#,,,,,,#................#..===.....===...#..7.....#,,,,,,#,,,
,,,#,,,,,,#...=========....#................#.....==.#,,,,,,#,,,
,,,#,,,,,,#...=========....#...6......g.....#..v..==.#,,,,,,#,,,
,,,#,,,,,,#.......5........#...............c#.....==.#,,,,,,#,,,
,,,#,,,,,,####################:::::#D#:::::###########,,,,,,#,,,
,,,#,,,,,,____________________________________________,,,,,,#,,,
,,,#,,,,,,__________g_________________________________,,,,,,#,,,
,,,#,,,,,,____________________________________________,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,,,,,,,,0_,,,,,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,%%%%%%%,,,,,,,,,,,,,,,,,,__,,,,,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,,,,__________,,,,g,,%%%%%%%%%,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,##D###_______,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,#....#_______,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,#..g.:_______,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,#....#,__,g,,,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,#,,,,,,,,,,,,,,,,,,,,######,__,,,,,,,,,,,,,,,,,,,,,,,,,,,#,,,
,,,############################__############################,,,
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
________________________________________________________________
________%%%%____________________________%%%%____________________
_P______%%%%____________________________%%%%____________________
____X___________________________________________________________
________________________________________________________________

0 Drive
1 Kitchen
2 Security
3 Library
4 Study
5 Dining room
6 Living room
7 Bedroom
8 Garden
9 Pool
```

**Setting.** A walled house. The gatehouse, the drive and the terrace are lit, and so is the living room behind its French windows. The garden, the pool and the back of the house are dark. This is the first time the story puts you against Halberd: they radio each other, use cover and hold corners.

**Guards (8), 2 dogs, 2 cameras.**
- At the gate: one in the gatehouse (27,36) and one at the gate (34,37).
- One walking the terrace (20,29), and one walking the drive (41,33).
- Inside: one in the corridor (30,20), one in the living room (38,25), one in the security room (22,15) at the console, and one outside the study (46,20).
- Two dogs loose in the back garden (22,6) and (50,6). They go by nose, so darkness doesn't hide you from them.
- Cameras at the west end of the corridor (11,20), facing east, and in the study (52,13), facing the door. The console is in the security room (25,15).
- The Clerk (47,25), in his bedroom, in a dressing gown. He is unarmed. If he sees you, he shouts.

**The quiet way.**
1. From the start (1,43), go up the lane outside the west wall and along the north wall to the gap in the hedge (14,3).
2. The dogs walk the garden. Keep moving, keep to the hedges, and stay out of their runs. A dog that smells you barks, and the guards come to look.
3. The servants' entrance (14,12) opens into the dark kitchen. The security room is next door: take its guard (22,15) and loop both cameras at the console (25,15).
4. Go along the corridor. The guard outside the study (46,20) faces the corridor. The study door (48,19) is locked: pick it.
5. Take the laptop (50,13). Leave through the kitchen and the hedge gap.

**The loud way.** Go in through the gate. Take the gatehouse first, or its guard radios the whole house. Then the terrace, the French windows (glass: they can see you coming) and the front door (36,27). Halberd flanks: the corridor guard comes around through the dining room while the living room guard holds the front.

**Other ways.** Over the garden into the house's front door, skipping the gate: from the hedge gap, go down the dark west side of the garden to the terrace's west end.

**Moments.** None scripted inside the level. The twist comes after it.

## 6. Ai

*Hard · destroy the rent books · Baal's counting house, Pier 4 · Halberd: grunts, a marksman and a heavy*

![6. Ai: the counting house, Pier 4 floor plan](docs/levels/job6.svg)

```plan job6 6. Ai: the counting house, Pier 4
_____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,_______~~~~~~~~
_____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,_9___X_~~~~~~~~
_____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,_______~~~~~~~~
_____,:::::::::::::::::::::::::::::::::::::::::::::::::::::___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,##############___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#............#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#............#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,d,,,,,,,,,,,,,,,,,,,,,,#..====......#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#..====......#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#............D___~~~~~~~~
__0__,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#.......====.#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#.......====.#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#.3..........#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#............#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#####D########___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,:___~~~~~~~~
_____,:,,,,,,,g,,,,,,,,,,,,,g,,,,,,,,,,,,,,,,##############___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,%%%%%%,,%%%%,#......g.#...#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%M,%%%%%%,,%%%%,#........#.==#_7_~~~~~~~~
_____,:,,,g,,,,,,,%,,,,,,,,,,,,,,,,,,,,,,,,,,#.==..==.D...#___~~~~~~~~
_____,____________%__________________________D.==..==.#.g.#___~~~~~~~~
____!,______1_______H________________________#........#.6.#___~~~~~~~~
_____,____________%__________________________#.g.4....#...#___~~~~~~~~
_____,:,,,g,,,,,,,%,,,,,,,2,,,,,,,,,,,,,,,,,,#........##D##___~~~~~~~~
_____,:,,,,,,,,g,,,,,,,,,,,,,,,,,,,,,,,,,,,,,####D#####...#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,,,,,,,,,,,,%%#=.......#...#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,,,,,,,,,,,,,%%#=.......#...#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,d,,,,,g%%#=.......#...#_g_~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,%%#=O...g..#...D___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,:::::D:::::,%%#=.......D...#___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,:,,,,,,,,,:,%%#=.......#...#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,:,,,#=...5...#...#___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,:,,,##############___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,:,,=====,,:,%%,,,,,,,,,,,,,:___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,:,,=====,,:,%%,,,,,,,,,,,,,:___~~~~~~~~
_____,:,,,,,d,,,,,,,,,,,,,,,,,,:,,,,g,,,,:,%%,,%%%%%%,,,,,:___~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,:,%%,,%%%%%%,,,,,:___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,:,,,,,,,,,:,%%,,,,,,,,,,,,,:___~~~~~~~~
_____,:,%%%%%%,,%%%%%%,,%%%%%%,:,8,,,,,,,:,%%,,%%%%%%,,,,,:~~~~~~~~~~~
_____,:,,,,,,,,,,,,,,,,,,,,,,,,:::::::::::,,,,,%%%%%%,,,,,:~~~~~~~~~~~
__P__,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,:~~~~~~~~~~~
_____,:::::::::::::::::::::::::::::::::::::::::::::::::::::~~~~~~~~~~~
_____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~~~~~~~~
_____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~~~~~~~~

0 Road
1 Kill box
2 Containers
3 Boat shed
4 Counting room
5 Rent books
6 Office
7 Quay
8 Customs
9 Slipway
```

**Setting.** A container yard on the water. The gate road is floodlit, straight from the gate to the counting house's front door, and the kill box is under those lights. The lanes between the containers are dark. The counting house is lit, and the quay is dark.

**The trap.** Jael's brief says the gate has "two old men and a dog". In fact there are six men in the kill box:
- A heavy (20,21) behind sandbags across the road, with one gap (18,21).
- A marksman (30,18), standing in the gap between two containers, his laser down the road.
- Four grunts in the container lanes either side (10,19), (10,23), (14,16) and (15,24).

From the road (the `!` at (4,21)), a careful player sees the laser and far too many men. On first sight, the line "That's not two old men." comes up.

**Other guards (8) and 3 dogs.**
- In the counting house: two in the counting room (47,22) and (52,17), one in the rent books room (51,28), and one in the office (56,20).
- The smoker on the quay (60,27), by the back door. He looks at the water, not along the quay.
- One in the customs cage (36,35).
- Two walking container lanes (28,16) and (42,27).
- Three dogs in the container yard (22,7), (36,27) and (12,35).

**The quiet way.**
1. From the start (2,40), don't use the gate. Go up the road to the waste ground along the north fence, then east to the slipway (56,1).
2. Walk south down the quay. The boat shed hides you from the yard. Its quay door (58,9) is another way in, through the boat shed and out into the yard; you don't need it.
3. The smoker (60,27) stands between you and the back door (58,28). Take him and drag him into the boat shed through its quay door (58,9), or wait until he goes back inside for a minute.
4. Go in through the back door to the back hall, then through (54,29) into the rent books room. One guard (51,28), with his back to the door.
5. Plant the charge on the cabinets (47,28). Leave the way you came, along the quay to the slipway, where the extraction is (60,1). The kill box waits all night for someone who never comes.

**The loud way.** Going in through the gate is the hardest fight in the game so far, on purpose: the marksman owns the road, and the heavy owns the gap. The better loud way is the quay too. Blow the cabinets, and when the alarm brings the kill box running toward the counting house, fight them in the lanes, where the marksman can't see. The extraction is at the slipway either way.

**Moments.** The first-sight line. When the charge goes, the kill box's radio: "They came in from the water."

## 7. Naboth's Vineyard

*Hard · clear out the evictors (wipe out) · Achor Court, your own building · Halberd evictors: wage guards and grunts*

![7. Naboth's Vineyard: Achor Court floor plan](docs/levels/job7.svg)

```plan job7 7. Naboth's Vineyard: Achor Court
##################################################################
###,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,___
###,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,%,,,,,,,___
###,,,,,,,,,,,,,,,,,%%,,,,,,,,,,0,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,___
###,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,%%,,,,,,,,,,,,,,,,,,,,,___
###,,,,,,,,,,,,,,,,,,,,,,,,,,,g,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,___
###,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,___
###,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,___
########D######################################################___
####.........#.......c.#..===.....A=....====..==#............c#___
####F........#.==......#........................#........==...#___
####.........#.==......#==......................#........==...#___
####.........#.==......#==..........====......==#........==...#___
####..====...#.........#......g.....====......==#.............#___
####..====...#..v......#........................#.......g.....#___
####..====...#.........#........................#.............#___
####.........#.....===.#........................#..====.......#___
####......1..#.........#===.........3...........#.............#___
####.........#....2....#===.....................#......4......#___
####.........#.........#........................#.............#___
########D#########D###############D###################D########___
####................g.........................................#___
####......vvvv....................................g...........#___
#########D############D########....#######D############D#######___
####............#............#......#............#............#___
####............#............#......#............#............#___
####............#............#g.....#............#............#___
####......====..#......====..#.....g#.====.......#.====.......#___
####............#............#......#............#............#___
####..v.........#............#......#...g........#.......v....#___
####............#.......g....#......#............#............#___
####............#............#.====.#....v.......#............#___
####.==.........#.==.........#......#.......==...#.......==...#___
####.==.........#.==.........#......#.......==...#.......==...#___
####.==.........#.==.........#..7...#.......==...#.......==...#___
####.....5......#.....6......#......#.....8......#.....9......#___
####c...........#...........c#......#...........c#...........c#___
################################D##############################___
__________________________________________________________________
__________________________________________________________________
__________________________________g_______________________________
______________________________%%%%________________________________
________%%%%__________________%%%%____________%%%%________________
________%%%%__________________________________%%%%______________P_
_____________________________________________________________X____
__________________________________________________________________

0 Courtyard
1 Boiler room
2 1B
3 4C: yours
4 4D
5 1A: Deborah
6 1C
7 Lobby
8 2A
9 2B
```

The game has one floor per map, so the building is laid out flat: flats from every floor open off one long hallway. Flat 4C is the hub's flat exactly as you know it (`FLAT_LAYOUT` in `src/data/places.ts`), with its gun locker (34,9) working as it does at home.

**Setting.** The hallway and the lobby are lit; the flats are dim. The courtyard is dark, and the street is lit. Pull the fuse in the boiler room and the whole building goes dark: the evictors switch on flashlights, and the blackout rules apply.

**Evictors (10).**
- One at the van (34,40), and two in the lobby (30,26) and (35,27).
- One in the west hallway (20,21), watching the tenants lined up against the wall (10,22) to (13,22).
- One in the east hallway (50,22).
- Two working door to door: one in 2A (40,29) with the tenant there, and one in 1C (24,30).
- One in your flat (30,13), going through your things.
- One in 4D (56,14), Achan's empty flat.
- One smoking in the courtyard (30,5).
- Tenants: the four in the hallway, Deborah in 1A (6,29), and one each in 1B, 2A and 2B. Every flat has a wardrobe to hide a body in.

**The quiet way.**
1. From the start (64,43), go up the side passage to the courtyard. Take the smoker (30,5) quietly.
2. Your key opens the courtyard door (8,8) into the boiler room. Pull the fuse (4,10).
3. In the dark, take the evictors one at a time. Use 1B (18,20) to reach the hallway guard (20,21) from behind. Your flat (34,20) has the gun locker. The wardrobes take the bodies, or the tied-up evictors.
4. The lobby pair (30,26) and (35,27) come to look when the lights go out. Let them come down the hallway, one at a time.
5. The job is done when every evictor is dead, tied up or has surrendered.

**The loud way.** Go up the front steps (32,37). The lobby is a choke point, and the long hallway behind it is a shooting gallery. Neighbours are behind every door, and four of them are standing in the line of fire in the west hallway. Killing a civilian moves the scale far more than anything else.

**Mercy.** Every evictor can be tied up. Surrendered evictors say things like "I'm in the Kidron Street building. He put my rent up too."

**Moments.** Walking into 4C and finding an evictor in it. The tenants in the hallway thank you, or flinch, depending on the scale.

## 8. Chariots

*Hard · destroy the armory · Halberd's depot, Hazor Road · Halberd: grunts and mercenaries*

![8. Chariots: Halberd's depot, Hazor Road floor plan](docs/levels/job8.svg)

```plan job8 8. Chariots: Halberd's depot, Hazor Road
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~
,,,,,,::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,:,,~~~~
,,,,,,:,###############,,,,,#########################,,,#######,#######:,,~~~~
,,,,,,:,#.............#,,,,,#.=...=...=...=...=...=.#,,,#.....#,#.....#:,,~~~~
,,,,,,:,#.............#,,,,,#.z...z...z...z...z...z.#,,,#.....#,#.....#:,,~~~~
,,,,,,:,#....%%%%......,,,,,#.......................#,,,#..F..#,#.d...#:,,~~~~
,,,,,,:,#....%%%%......,,,,,#.......................#,,,#.....#,D.....#:,,~~~~
,,,,,,:,#..............,,,,,D.......2...g...........D,,,#.6...#,#...d.#:,,~~~~
,,,,,,:,#.............#,,,,,#.......................#,,,###D###,#.....#:,,~~~~
,,,,,,:,#.........g...#,,,,,#.......................#,,,,,,,,,,,#..7..#:,,~~~~
,,,,,,:,#.............#,,,,,#...z.......z.......z...#,,,,,,,,,,,#######:,,~~~~
,,,,,,:,#.............#,,,,,#...=.......=.......=...#,,,,,,,,,,,,,,,,,,:,,~~~~
,,,,,,:,#....%%%%......,,,,,############D############,,,,,,,,d,,,,,,,,,:,,~~~~
,,,,,,:,#....%%%%......,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,:,,~~~~
,,,,,,:,#..............,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,############,,,,:,,~~~~
,,,,,,:,#.............#,,,%_______________________%,,,,#.========.#,,,,:,,~~~~
,,,,,,:,#..1..........#,,,_________________________,,,,#..........#,,,,:,,~~~~
,,,,,,:,#.............#,,,_________________________,,,,#..........#,,,,:,,~~~~
,,,,,,:,#.............#,,,_________________________,,g,#..........#,,,,U,,~~~~
,,,,,,:,#....%%%%......,,,_________________________,,,,L.......O..#,,,,:,,~~~~
,,,,,,:,#....%%%%......,,,____________3____________,,,,#..........#,,,,:,0~~~~
,,,,,,:,#..............,,,_________________________,,R,#...4......#,,,,:,,~~~~
,,,,,,:,#.............#,,,____g____________________,,,,#..........#,,,,:,,~~~~
,,,,,,:,#.........g...#,,,_________________________,,,,#.===......#,,,,:,,~~~~
,,,,,,:,#.............#,,,_________________________,,,,######D#####,,,,:,,~~~~
,,,,,,:,#.............#,,,____________________g____,,,,#..........#,,,,:,,~~~~
,,,,,,:,#....%%%%......,,,_________________________,,,,#..==..==..#,,,,:,,~~~~
,,,,,,:,#....%%%%......,,,_________________________,,,,#..==..==..#,,,,:,,~~~~
,,,,,,:,#..............,,,_________________________,,,,D..........#,,,,:,,~~~~
,,,,,,:,#.............#,,,%_______________________%,,,,#..==..==..#,,,,:,,~~~~
,,,,,,:,#.............#,,,,,,,,,,,,,____,,,,,,,,,,,,,,,#..==..==..#,,,,:,,~~~~
,,,,,,:,#.%%.......H..#,,,,,,,,,,,,,____,,,,,,,,,,,,,,,#....5.....#,,,,:,,~~~~
,,,,,,:,#.%%..........#,,,,,,,,,,,,,____,,,,,,,,,,,,,,,############,,,,:,,~~~~
,,,,,,:,#.............#,,,,,,,,,,,,,____,,####D#######D####,,,,,,,,,,,,:,,~~~~
,,,,,,:,###############,,,,,,,,,,,,,____,,#.......#.......#,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,,,,,,,____,,#.===...#....===#,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,##D##,____,,#.......#.......#,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,#...:,____,,#..g....D.......#,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,#.M.:,____,,#.......#...g...#,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,#...:,_g_g,,#...8...#.......#,,,,,,,,,,,,:,,~~~~
,,,,,,:,,,,,,,,,,,,,,,,,,,,,,,#####,____,,#################,,,,,,,,,,,,:,,~~~~
,,,,,,::::::::::::::::::::::::::::::____::::::::::::::::::::::::::::::::,,~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,____,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,~~~~
__________________________________________________________________________~~~~
__________%%%%____________________________________________________________~~~~
__P_______%%%%______9_____________________________________________________~~~~
____X_____________________________________________________________________~~~~
__________________________________________________________________________~~~~

0 Storm drain
1 Motor pool
2 Barracks
3 Parade ground
4 Armory
5 Fuel store
6 Generator
7 Kennels
8 Sisera's office
9 Hazor Road
```

**Setting.** A fenced compound. The parade ground is floodlit, and the generator behind the barracks (59,11) runs the floodlights: cut it and the yard goes dark. The barracks are dark, and nine of the ten men in them are asleep. The armory and the HQ are lit.

**Guards: 13 awake, 9 asleep, 3 dogs.** This is more than a generated Hard job allows (15), on purpose: the sleepers are the level.
- At the gate: two guards (37,45) and (39,45), and a marksman in the watchtower (32,44) whose windows face the gate.
- On the parade ground: two walking (30,28) and (46,31).
- In the motor pool: two (18,15) and (18,29), and a heavy by the fuel bowser (19,37).
- At the armory: one at the door (53,24) and a riot shield (53,27).
- In the HQ: the duty officer (45,43), at Sisera's desk, and the radio operator (54,44). Sisera himself is at Jael's club tonight (see `STORY.md`).
- In the barracks: one awake on watch (40,13), and nine asleep in their bunks. Sleepers wake to gunfire, explosions, alarms or a body dropping beside them.
- Two dogs in the kennels (66,11) and (68,13), and one loose (61,18). Opening the kennel door lets the other two out.

**The quiet way.**
1. From the start (2,51), go east along Hazor Road to the river bank and up the bank to the storm drain (71,24). Crawl under the fence.
2. The loose dog (61,18) walks between the kennels and the armory. Wait it out, or deal with it. Leave the kennels shut.
3. Go north to the generator shed (59,14) and cut the generator. The parade ground goes dark, and the guards there switch on flashlights.
4. The armory door (55,25) is locked and guarded. Take the door guard in the dark, then pick the lock. The riot shield turns slowly; get behind him.
5. Plant the charge on the armory (63,25). The fuel store next door goes up with it and takes the motor pool's fuel too.
6. Now everyone is awake, including the nine in the barracks. Getting back to the storm drain is the real test. The extraction (4,52) is on the road, so go out through the drain and along the bank.

**The loud way.** Go in through the front gate, under the marksman, past the HQ. Heavies and the riot shield come from the motor pool and the armory, and every sleeper wakes with the first shot. It is a war against Halberd's best: bring a lot of ammo.

**Other ways.** Through the barracks, if you are very quiet: in by its west door (28,13), out by its east door (52,13). It is faster, and it puts you among nine sleepers and one man awake.

**Moments.** When the armory blows, the motor pool's trucks go up one after another along the row. A truck burns for the rest of the mission and lights the yard.

## 9. Ruhamah

*Veteran · rescue Ru · the Gibeon Street precinct · police: wage guards and grunts in blue*

![9. Ruhamah: the Gibeon Street precinct floor plan](docs/levels/job9.svg)

```plan job9 9. Ruhamah: the Gibeon Street precinct
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,
,,,,,,::::::::::::::::::::::::::::::::::::::::::::::::::::::,,,,,,
,,,,,,:____________________________________________________:,,,,,,
,,,,,,:___%%%%__%%%%__%%%%________%%%%__%%%%__%%%%__%%%%___:,,,,,,
,,,,,,:___%%%%__%%%%__%%%%________%%%%__%%%%__%%%%__%%%%___:,,,,,,
,,,,,,L______________________g_____________________________:,,,,,,
,,,,,,:_____________1______________________________________:,,,,,,
,,,,,,:___%%%%__%%%%__%%%%________%%%%__%%%%__%%%%__%%%%___:,,,,,,
,,,,,,:___%%%%__%%%%__%%%%________%%%%__%%%%__%%%%__%%%%___:,,,,,,
,,,,,,:____________________________________________________:,,,,,,
,,,,,,:____________________________________________________:,,,,,,
,,,,,,#########################S############################,,,,,,
,,,,,,#.........#.........#.........#...#...#...#...#...#..#,,,,,,
,,,,,,#.K.......#.=======.#%%%%.....#...#...#.O.#.v.#...#v.#,,,,,,
,,,,,,#...===...#.........#%%%%.....#...#...#...#...#...#..#,,,,,,
,,,,,,#.........#.=======.#%%%%.....D:L:::L:::L:::L:::L::L:#,,,,,,
,,,,,,#...2...g.#.........#%%%%..4..#C.....................#,,,,,,
,,,,,,#.........#....3....#.........#...g......5..........C#,,,,,,
,,,,,,#####D#########L#########D###############D############,,,,,,
,,,,,,#......................................g.............#,,,,,,
,,,,,,#....................................................#,,,,,,
,,,,,,#########D#############.....#########D#########L######,,,,,,
,,,,,,#.................#.............#.........#..........#,,,,,,
,,,,,,#..............g..#.............#.........#........=.#,,,,,,
,,,,,,#..==..==..==.....#......k......#.........#........=.#,,,,,,
,,,,,,#.................#..=========..#........c#........=.#,,,,,,
,,,,,,#....g............#.............#.........#...9....=.#,,,,,,
,,,,,,#.................D.............D.........#........=.#,,,,,,
,,,,,,#..==..==..==.....#......7......#.........#.....H..=.#,,,,,,
,,,,,,#.................#...g.........#...8.....#........=.#,,,,,,
,,,,,,#............g....#.............#.........#........=.#,,,,,,
,,,,,,#.....6...........#.===.....===.#.........#........=.#,,,,,,
,,,,,,#.................#.............#=========#====......#,,,,,,
,,,,,,#########################D############################,,,,,,
,,,,,,______________________________________________________,,,,,,
,,,,,,___________________________0__________________________,,,,,,
,,,,,,___%%%%__%%%%__%%%%_______________%%%%__%%%%__%%%%____,,,,,,
,,,,,,___%%%%__%%%%__%%%%_______________%%%%__%%%%__%%%%____,,,,,,
,,,,,,______________________________________________________,,,,,,
,,,,,,____________________g________g________________________,,,,,,
,,,,,,______________________________________________________,,,,,,
__________________________________________________________________
__________________________________________________________________
__P_______________________________________________________________
____X_____________________________________________________________
__________________________________________________________________

0 Front lot
1 Impound lot
2 Watch commander
3 Evidence
4 Sally port
5 Cells
6 Bullpen
7 Lobby
8 Lockers
9 Armory
```

**Setting.** A police station at night. The front lot and the inside of the station are lit; the cell block is dim, and the impound lot behind the station is dark. These are ordinary officers, not Halberd. Rahab's brief says most of them don't know why Ru is there.

**Officers (12) and 2 cameras.**
- The desk sergeant (31,24), behind the front desk. **He carries the keycard** for the sally port.
- One in the lobby (28,29), three in the bullpen (11,26), (19,30) and (21,23), and one in the corridor (45,19).
- One in the cell block (40,17), and the watch commander (14,16) in his office with the camera console (8,13).
- A heavy in the armory (54,28).
- Two in the front lot (26,39) and (35,39), and one walking the impound lot (29,5).
- Cameras in the cell block at both ends (37,16) and (58,17).
- Ru is in the third cell (46,13). Two other prisoners (50,13) and (57,13) will shout if they see a fight.

**The quiet way.**
1. From the start (2,43), go up the lane to the impound lot's gate (6,5) and pick it. Inside, the lot's officer (29,5) walks the rows of impounded cars.
2. The sally port (31,11) needs the desk sergeant's card. There are two ways to get it: go around the building and in through the front to the desk, which is a long, lit walk; or use a door charge on the sally port, which is one bang, after which someone comes to look.
3. Inside the sally port, go behind the prisoner van and through the cell block door (36,15).
4. Loop the cell cameras first from the watch commander's console (8,13), or move along the bars behind each camera's cone.
5. Pick Ru's cell (46,15). She follows you out through the sally port and the impound lot to the extraction (4,44).

**The loud way.** A gunfight in a police station is possible, and terrible. Every officer you kill rents from Baal, the same as you, and the scale will show it. Tasers, rubber rounds and the sap are made for this level.

**Mercy.** Officers surrender readily here: they are not paid enough. An officer who surrenders says something like "I don't even know who she is."

**Moments.** Ru, when you open her cell: "Hosh?" (or "Joshua?" if that is his name now).

## 10. Jericho

*Veteran · reach Baal · Jericho Tower, the top floor · Halberd's best: mercenaries*

![10. Jericho: the top floor of Jericho Tower floor plan](docs/levels/job10.svg)

```plan job10 10. Jericho: the top floor of Jericho Tower
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::
:____________________________________________________________________:
:___________________%%______________________%%_______________________:
:___________________%%______________________%%____________________P__:
:____________________________________________________________________:
:__%_________________________________________________________________:
:_____##########################################################_____:
:_____#.........=c#...........#===================#=====#......#_____:
:_____#.==..==....#.K===..4...#...................#.....#....F.#__%__:
:_____#...........#...........#.........O.........#.....#.==...#_____:
:_____#...g2......D...........#=.....=======......L..A..#.==...#_____:
:_____#.......g...#......g....#=..................#.....#.==...#_____:
:_____#.==........#...........#..............5....#.....#......#_____:
:_____#...........#...........#...................#.....#......#_____:
:_____######D###########D###############S##################D####_____:
:__%__#.C.........#.........g....................C.............#_%%__:
:_____#...........S.......................k....................#_%%__:
:_____#.......g...#:::::::::::::::D:::::::::::::::#..###########_____:
:_____#...........#C..............................#..#.=======.#_____:
:_____#.....=.....#...............................#..#.........#_____:
:_____#.....=.....#.................=...g.....=...#..#.........#_____:
:_____#Q....=..H..#.....=.........................#..D....7....#_____:
:_____#.....=.....#...............................#..#.........W__%__:
:_____#.....=...R.S...........=...........=.......#..#.........#_____:
:_____#...........#...............6...............D..#...=.=...#_____:
:_____#...........#...........g...................#..#.........#_____:
:_____#.......g...#.....=.........................#..#........c#_____:
:_____#..1........#.................=.............#..###########_____:
:_____#...........#............................M..#..#.........#_____:
:_____####D########...............................#..D.==..==..#_%%__:
:__%__#...........#::::::D::::::#::::::::D::::::::#..#....v....#_%%__:
:_____#...........#.............#.................#..#.........#_____:
:_____#.....=====.#.............#...........===...#..###########_____:
:_____#.....=====.#..=========..#...........===...#..#.=======.#_____:
:_____#.X...=====.#..=========..#.....g.....===...#..D.........#__g__:
:_____#...........#.v...........#.................#..#....v....#_____:
:_____#...3.......#.......9.....#.................#..#...8.....#_____:
:_____###################L######################################_____:
:_______________________________________________________________C____:
:____________________________________________________________________:
:_________%______________%_________0_________%______________%________:
:____________________________________________________________________:
:____________________________________________________________________:
::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::

0 Terrace
1 Lobby
2 Ready room
3 Stairwell
4 Camera room
5 Baal's office
6 Gallery
7 Laundry
8 Kitchen
9 Dining room
```

**Setting.** The thirtieth floor and its roof terrace, at night. The gallery and the lobby are lit, the staff wing is dim, and the terrace is dark: up here there are no streetlights. The plant room's fuse box (61,8) cuts the power to the whole floor: the gallery goes dark, the cameras die, and the guards switch on flashlights and start searching.

**You choose how you go up.** When the mission starts, you pick the window-cleaning cradle, which lands you on the terrace (66,3), or the private elevator, which opens in the lobby (7,21). This is new: a choice of start.

**Guards (14), cameras (4), the household (3).**
- In the lobby: two (14,17) and (14,26), a heavy (15,21) and a riot shield (16,23), all facing the elevator.
- In the ready room: two (10,10) and (14,11).
- One in the camera room (25,11), with the console (20,8).
- In the gallery: two (30,25) and (40,20), and a marksman (47,28) who can see the whole gallery and through its glass walls.
- In the corridor: **Baal's bodyguard (42,16), who carries the keycard to the office**, and one more (28,15).
- One in Baal's bedroom (38,34), and one walking the terrace (66,34) along the south and east sides.
- Cameras: in the lobby (8,15), at the gallery's west end (19,18), at the corridor's east end (49,15), and on the terrace's south-east corner (64,38), watching the south terrace.
- The household: the cook (58,35), the maid (58,30) and the butler (20,35). Unarmed in this job.

**The quiet way (the cradle).**
1. From the cradle (66,3), go down the east terrace past the air-conditioning units. The terrace guard walks the south side; time him.
2. Climb in through Rahab's window (63,22), which has the red cord in it, into the laundry. The laundry closet (62,26) is there if you need it.
3. Go along the staff corridor to the main corridor, then east to the plant room (59,14). Cut the power. Until you do, the corridor's camera (49,15) watches the way to the office.
4. In the dark, the corridor guard (28,15) and the bodyguard (42,16) are both in reach. Take the bodyguard's keycard without a sound.
5. Open the office (40,14).

**The loud way (the elevator).** The doors open on four men facing you. Behind them, two security doors (18,16) and (18,23) need the bodyguard's card or a door charge. The gallery's marksman covers everything past the lobby, through the glass. It is the hardest fight in the story, and a fair one: there is cover in the lobby, and the ready room's door (12,14) is a way around.

**Other ways.** From the terrace, the dining room's locked terrace door (25,37) leads into the south rooms, under the south-east camera.

**Baal.** Baal can't be hurt, and his office stays locked, until you reach it. He is at his desk (40,9), with the Rent Roll on the shelves behind him (row 7) and the fireplace on the west wall (31,10). His armory (50,10) stays locked in this job. Walk up to him and the scene plays (see "The choice" in `STORY.md`).

**After the scene.** If Baal is spared, the walk out goes from the office to the stairwell (8,34), past the same guards, and nobody raises a gun. If he dies, the epilogue starts where you stand.

## Epilogue. Let None Escape

*Veteran · kill everyone on the floor · Jericho in lockdown · Halberd's best, its reserve, and the household*

![Epilogue. Let None Escape: Jericho in lockdown floor plan](docs/levels/epilogue.svg)

```plan epilogue Epilogue. Let None Escape: Jericho in lockdown
##########################################################
#.........=c#...........#===================#=====#......#
#.==..==....#.K===..4...#...................#.....#....F.#
#...........#...........#.........P.........#.....#.==...#
#...g2......D...........#=.....=======......D.AAA.#.==...#
#.......g...#......g....#=..................#.....#.==...#
#.==........#...........#..............5....#.....#......#
#...........#...........#...................#.....#......#
######D###########D###############S##################D####
#.C.........#.........g....................C.............#
#...........S.......................k....................#
#.......g...#:::::::::::::::D:::::::::::::::#..###########
#...........#C..............................#..#.=======.#
#.....=.....#...............................#..#.........#
#.....=.....#.................=...g.....=...#..#.........#
#.....=..H..#.....=.........................#..D....7....#
#.....=.....#...............................#..#.........#
#.....=...R.S...........=...........=.......#..#.........#
#...........#...............6...............D..#...=.=...#
#...........#...........g...................#..#.........#
#.......g...#.....=.........................#..#........c#
#..1........#.................=.............#..###########
#...........#............................M..#..#.........#
####D########...............................#..D.==..==..#
#...........#::::::D::::::#::::::::D::::::::#..#....g....#
#..g.g......#.............#.................#..#.........#
#.....=====.#.............#...........===...#..###########
#...g.=====.#..=========..#...........===...#..#.=======.#
#.X...=====.#..=========..#.....g.....===...#..D.........#
#..g........#.g...........#.................#..#....g....#
#...3.......#.......9.....#.................#..#...8.....#
##########################################################

1 Lobby
2 Ready room
3 Stairwell
4 Camera room
5 Baal's office
6 Gallery
7 Laundry
8 Kitchen
9 Dining room
```

The same floor as job 10, cropped to the building: the terrace is behind steel shutters. What changes:

- **You start at Baal's desk** (34,3 on this plan), with whatever you brought up, and Baal's armory beside the office is open: three racks (`A`) to refill ammo, take armor and take any gun.
- **Shutters** have dropped over Rahab's window and the terrace door. The red cord lies on the laundry floor. **The elevator is locked.**
- **Everyone is hostile and alert.** The guards you left alive in job 10 are where you left them. Halberd's reserve of four mercenaries comes up the stairwell (3,25) to (5,29). They free everyone you tied up and wake everyone you put to sleep, room by room, working from the stairwell toward the office.
- **The household is armed.** The cook, the maid and the butler have taken guns from the ready room. They fight like tweakers.
- **Nobody surrenders.** Guards who break run and hide in the rooms they know (the ready room, the bedroom, the kitchen) and have to be found.
- **Only death counts.** The stairwell door to the extraction (2,28) opens when nobody else on the floor is alive. The HUD counts down: "20 left" if you came up without a kill.
- The scale doesn't move during the epilogue.

The way down is the way you came up, reversed, and everyone you spared on the way up is waiting on it. There is no quiet way. Darkness still helps: the plant room's fuse box (55,2) still works.
