# Game Design Doc: Top-Down Tactical Shooter (Rent & Contracts)

Nov 27, 2026 · @Sajeev

## Pitch

You are a veteran just trying to pay rent in a city that keeps getting more expensive. Take contracts, break into procedurally generated buildings, get paid, and pay rent. Miss rent or die on a mission and the run is over; your score is the number of days you survived.

**Pillars**

- **Lethal and readable:** you and enemies die quickly. Hits land on layered body zones, so deaths should feel like your own mistake.
- **Money is the clock:** rent rises over time, so standing still loses. Every contract is a risk-versus-reward choice.
- **Quiet versus loud:** noise and line of sight drive enemy behaviour. Guns are a resource decision, not a default.
- **Fast retries, short missions:** a mission takes 2 to 5 minutes, so a 30-day run fits in one session.

**References:** Intravenous II (stealth and loadout planning), Hotline Miami (pace and one-hit lethality), Streets of Rogue (procedural levels and systemic play), Project Zomboid (survive as many days as possible).

## Core loop and rules

Each day you pick one contract, play it, and get paid. A mission takes one in-game day. Rent comes due every 3 days and rises 35% each cycle (first rent $800 on day 3). The board's difficulty, and its pay, rise every 3 days. The first days are capped so a new run never opens on a job you cannot win: days 1 to 3 offer nothing above Medium, few guards, no Wipe out jobs and no modifiers on day 1; Hard comes in on day 4, Veteran on day 7 and Impossible on day 10 (heat and the loan shark cannot push past these caps).

1. **Morning:** review cash, wounds and the rent countdown, then choose a contract from the board.
2. **Loadout:** buy or equip gear and optional recon, within your budget.
3. **Mission:** infiltrate, complete the objective, extract. You may abort at the exit for a reduced payout.
4. **Payout:** earn the contract fee plus bonuses, minus the fixer's cut.
5. **Evening:** pay recurring costs (medical, ammo, upgrades), advance the day, and pay rent if it is due.

A failed job (hostage killed, walking away from the job, or quitting the game in the middle of one) still uses up the day and pays nothing. There are no retries inside a run. Single maps from the menu can be replayed freely.

**Lose conditions**

- You die on a mission, with no replacement character.
- You cannot pay rent on rent day. If the last job before rent leaves you short, you get **rent night**: the evening is held open so you can borrow from the loan shark or pawn your gear (spare parts, whole guns, worn armor, ammo, gadgets, the revive). Then you pay, or you give up the flat and are evicted.

**Score:** days survived, shown on the game-over screen with the cause of death or eviction. A death also shows a verse from the Old Testament (King James Version), on mercy, revenge, sacrifice or destruction, and the loan shark's ending one on debt, picked by the run's seed from `data/verses.ts`; the campaign uses the same pools.

## Systems

**Character.** A single ex-military veteran. There is no hired help and no replacement if you die. The background justifies competence (steady aim, quiet movement) but not durability. Starting kit: a basic 9mm pistol in the primary slot with 100 rounds, a knife and no armor. The secondary weapon slot is bought at the workbench ($500).

**Combat.** Top-down movement with mouse aim. Player and enemies die quickly: hits are resolved against layered body zones (see below). Weapon classes: silenced pistol, pistol, shotgun, melee, throwables. Every gunshot generates a noise event.

**Body zones.** The player and every enemy are built from zones layered on top of each other in a top-down view, for example the chest above the legs. The zones are invisible 2D shapes that move and turn with the character; what you see is its 3D model, drawn from straight above, animated on its own (the zones do not bend with its arms and legs). When a character is hit, draw an invisible line across the body along the bullet's path (for a blow, from the attacker through the body). Every zone the line crosses has a chance of being the one hit, in proportion to the length of line inside it times a weight for its kind (`body.lineWeight` in the config: a shot flies at about chest height, so the torso and head count for more than their outline, the limbs reaching out to the sides less). Exactly one zone is hit, or none if the line crosses nothing (a graze). A hit is far more likely to land on the torso than on the head. The torso is split into the chest (heart and lungs, a smaller oval) and the stomach around it, so a centre-mass hit is roughly as likely to be a survivable gut shot as a lethal chest shot. Each zone has its own effect:

| Zone | Effect of a hit |
| --- | --- |
| Head | Lethal |
| Chest | Lethal unless covered by an armor plate, which breaks instead |
| Stomach | Lethal only on the third gut shot. Each one bleeds, slows you and stops you sprinting. Chest armor covers it. Gut shots carry over between days until treated, so you start the next job closer to the lethal one |
| Arms | Never lethal. Aim sways and becomes harder to control; may drop the weapon; bleeding |
| Legs | Never lethal. Movement becomes slower and harder to control (stumbling, drifting); bleeding |

The same rules apply to enemies, so a guard hit in the legs can be slowed rather than killed. Zone sizes, weights and effects live in the config file.

**Your vision.** You see a cone ahead of you (110 degrees, 16 tiles) plus a small ring of awareness all round, both cut off by walls and closed doors. Anyone outside it is hidden; the map itself stays visible under a dark fog. In a blackout you see only what your light shows, and so do the guards: each carries a flashlight and sees far only along its narrow beam (a couple of tiles outside it). Their beams are visible sweeping the dark where you have a line of sight to the lit floor (not through walls, closed doors or round corners), and your own flashlight or muzzle flash gives you away from further off. **Darkness hides you.** On every mission guards see less far and take longer to notice you the darker the spot you stand in: rooms with the lights off and moonlit yards are darker than lit rooms, a blackout is dark everywhere, and a guard's own flashlight beam, a lit flashlight in your hands, or a muzzle flash or blast lights you up fully. Right beside a guard the dark does not help. The HUD says when you are in shadow. The wall-sight pulse upgrade shows guards through walls. The debug overlay (F1) and the result screen show everyone.

**Concealment.** Press 4 (bindable; unbound on pads, where every button is taken) to put your weapons away. If every gun you carry is concealable (any shape, with a barrel under 8 inches and no stock or a folding one; the workbench marks it) and your melee weapon fits under a jacket (knife, sap, baton; not the machete), you are concealed and look like nobody worth shooting: a guard who sees you notices at 45% of the rate and gets no further than suspicious from further than 4 tiles; once suspicious he walks over to you, eyes on you, and up close needs a second or two of looking you over before he goes for his gun. Walking past a guard who has seen you does not work: concealment buys time, not invisibility. Cameras notice you at 45% of the rate too. Civilians ignore you while concealed; with a weapon out (or a long gun or machete that shows, or a body on your shoulder) within 6 tiles and in sight, they panic. Footsteps never frighten civilians; gunfire, fights and bodies do. It does not work on dogs, on a guard already after you, while you drag a body, in Jericho's lockdown, or at Fear 40 or more (they know your face). Drawing a weapon, or pressing fire, takes it back out. With a long gun on you, putting it away only lowers it. Numbers in `CONFIG.ai.conceal` and `CONFIG.conceal`.

**Public rooms.** A level can mark rooms as public (Club Eshcol: the street, the foyer, the dance floor and the bar). Standing in one, every guard and camera ignores you, armed or not, until a shot or an alarm. Bouncers also let you be in the back rooms until they see you there.

**Enemy AI.** Vision cones with line-of-sight blocked by walls and doors. States: idle or patrol, suspicious (heard noise), alert (saw player), search. Alerted enemies alert nearby allies.

**Contracts.** A contract is an objective, a building type, a client, a pay rate and 0 to 3 modifiers. Objectives: assassinate, steal, plant, rescue, sabotage, wipe out. Modifiers: blackout, rain (louder footsteps), extra guards, time limit (on some contracts only; missions have no timer by default). Bonus objectives (silent, no civilians, fast) add pay. Difficulty and pay are shown before accepting.

**Clients.** Contracts come from underground fixers, private security firms and gangs. Later in a run (tunable, for example after day 15), a wealthy individual may broker a personal deal with the player directly: rarer contracts with high pay and strings attached.

**Economy.** Income is contract pay. Costs are rent, medical bills, ammo, armor, recon and upgrades. Rent rises every cycle so upgrades are required to keep up.

**Wounds.** Non-lethal hits cause lasting wounds by zone (see the table above) that persist across days until treated for money. Arm and leg wounds never kill on their own, but they make aiming and moving harder and less controllable. Medical bills are meant to be a real drain on your cash. A small body diagram on the HUD shows which zones are injured.

**Heat.** Loud or messy missions raise heat, which makes later contracts harder and some clients unavailable. Heat decays over days.

**Morality scale (Fear vs Mercy).** The most important secondary system. One scale tracks how you play, persists across the whole run, and is shown in the hub. It moves after every mission based on who you killed, who you spared and how clean the job was. Neither end is the right answer; each changes how enemies behave and how missions feel.

|  | Fear | Mercy |
| --- | --- | --- |
| Rises when | You get kills, civilian or legitimate | You minimise deaths, especially non-combatants (non-lethal takedowns, clean extractions) |
| Enemy behaviour | More likely to run away | More likely to surrender |
| Mission feel | Messier: fleeing guards raise alarms, civilians panic | Tighter and cleaner: fewer complications, calmer civilians |

**Enemy tiers.** Every guard is one of four tiers, mixed by difficulty (Rookie jobs are mostly tweakers, Impossible mostly mercenaries), and their gear also scales with the difficulty. Each tier has its own colours.

| Tier | Fights like | Breaks | Toughness | Gear |
| --- | --- | --- | --- | --- |
| Tweaker | Slow to react, bad aim, stands in the open, rarely warns anyone | Runs or surrenders at a weak reputation | Dies to 2 gut shots | Pistols, less armor than the job's kit |
| Minimum-wage guard | Decent aim, quicker, usually shouts for help, hides behind cover and peeks out to shoot | Still cowardly | 3 gut shots | The job's kit |
| Grunt | Good aim, always works with allies (radios), changes cover when flanked, slows down and pre-aims corners | Steady | 4 gut shots | Long guns, at least a vest |
| Mercenary | All of the grunt's tactics, plus squads: half advance while half cover, and they clear rooms as a stack | Very steady | 4 gut shots | Best kit: operator carbines, AP ammo, armor up to tier 3 |

Even grunts and mercenaries react slower than a quick player. Head and chest hits are lethal for every tier.

Each enemy has a morale value. When they see allies die or get outmatched, a morale check against the scale decides whether they fight, flee (Fear) or surrender (Mercy). Surrendered enemies stop fighting and can be ignored or tied up. A guard who flees first backs off a moment still facing you, then runs for a way off the map that keeps clear of you (never past you), rethinking the route if you move to cut him off; if every way out goes past you he is cornered and surrenders. He keeps his gun but does not shoot while running. Giving up is not for good until he is tied up or gone. Left with no player's eyes on him, a guard with his hands up may after a few seconds lower them, go back for the gun he dropped, pick it up and fight on; seen before he has it, his hands go back up. A guard backing off may, as he would turn to run, stand his ground and fight on instead (going back for his gun first if it was knocked out of his hand). Either way he comes back a little above his breaking point. Numbers in `CONFIG.morale.rally` and `CONFIG.ai.rearm`. Civilians who see a guard taken down panic, even a quiet takedown (knocked out, tased, tied up), not only a killing. Numbers in `CONFIG.ai.flee` and `CONFIG.ai.escape`. Tuning to decide later: whether the scale decays toward neutral over days, and whether it changes pay or which clients offer contracts.

**The hub is your flat.** Between missions you walk around your flat (WASD) instead of reading a menu: the contract board, workbench, gun locker (presets), phone (pawn shop and loan shark), medicine cabinet (treat wounds) and a desk with your reputation and faction standing. Walk up to one and press E. Day, cash, rent and heat stay on a bar at the top. On the title screen this mode is called Survival Mode. Layout: `FLAT_LAYOUT` in `src/data/places.ts`.

**Weapons and armor.** There is one gun, and the player carries up to two of them (a primary and, once the $500 secondary slot is bought at the workbench, a secondary), each built from the same parts at the workbench in the hub: any action with any chambering, so a build can be a pocket pistol, a carbine, a 9mm rifle or a buckshot machine gun. Bad ideas are allowed and the physics punishes them. The player clicks parts on a picture of the gun, cuts the barrel to length and chooses where the magazine sits (front, bullpup, top, or in a pistol-round grip). Shotguns fire shells (buckshot, birdshot, slug, flechette, rubber, breaching), each shot several pellets. A hit does damage from the bullet's power and velocity (set by caliber, ammo and barrel length). Armor is one piece per body zone in four tiers; it slows bullets by a fixed amount, so the same round that kills an unarmored target can be stopped by heavy armor, and its durability wears down. All parts, calibers, ammo, armor and their rules are in `WEAPONS_AND_ARMOR.md`.

**Firing range and presets.** The title menu has a firing range: an open yard with dummies at set distances (one walks a line), unlimited ammo, and the workbench on Tab with every part free. Target armor tier and facing can be cycled, and a hit log shows distance, zone, damage and outcome. Any build can be saved as a weapon preset. Presets belong to the player, not the run (kept in the browser across runs); in a run, the workbench's Presets tab buys every missing part and fits the build in one click. A weapon's price is the sum of its parts, and parts already owned cost nothing.

**Non-lethal play.** A Mercy run never has to kill. Rubber rounds are sold for every caliber (head, chest and stomach hits knock down for 4 s). Tranquilizer darts (most calibers) do no wound: any hit armor does not stop puts the target to sleep 3 s later for 90 s. Downed, stunned and sleeping enemies can be tied up.

**Gadgets.** One gadget slot, used with G, bought and slotted at the workbench. Frag grenade (lethal, loud, walls shield), flashbang (stuns everyone who sees it for 5 s, non-lethal), taser (bought once, 3 shots a mission, drops whoever it hits for 10 s through armor) and medkit (hold G for 3 s: stops bleeding and heals 3 wound points, gut shots first). Grenades and medkits are used up; you take at most a few into a mission.

**Safety nets (all cost money).** Tiered armor (see above). A single-use revive item. Pawn shop for emergency cash (40% of the price; a whole gun can be pawned, leaving a plain 9mm pistol). A loan shark with brutal interest and nasty contracts, who will not let you owe more than 2.5 times the current rent and lends nothing while you are late. Rent night (see Lose conditions) is the last chance to use them.

**Upgrades.** Sidegrades that change how you play, not raw stats: silent steps, door-kick stun, a noise decoy, a brief wall-sight pulse, a slow-motion burst, quick hands, a field dressing and steady hands. (The second weapon slot is bought at the workbench, on the Secondary tab, not here.)

**Seeds.** Every mission seed ends in three tags, so players can tell at a glance what they are sharing, for example `K7Q2XM-MDM-SSNT-NLL`:

| Tag | Values |
| --- | --- |
| Difficulty | Rookie `RKE`, Easy `ESY`, Medium `MDM`, Hard `HRD`, Veteran `VTR`, Impossible `PSB` |
| Mission type | Rescue `RSCU`, Assassinate `SSNT`, Destroy `DSTYR`, and one Intel code per item to find: hard drive `NTLA`, documents `NTLB`, laptop `NTLC` (more items get the next letters) |
| Special parameters | `NLL` for none. Later ones (for example a time limit or armed civilians) are joined with `+` |

The code before the tags decides the building layout and the objective's spot on its own, so a player can change the difficulty or mission type and keep the same building. The difficulty tag decides the guards: how many per room, with a cap per difficulty so a big building stays fair, and what they carry.

**Building types.** Office, Warehouse, Mansion, Safehouse (small and quick), Apartment block (many flats off long hallways, nearly always civilians), Compound (sprawling, mixes office and warehouse rooms), and the roadside sites: Gas station (a small shop beside a fuel bay), Motel (a long row of rooms behind a car park), Highway services (a diner and shop on a platform over water, beside a highway bridge), Sheriff's station (cells and an armory, police cars out front), Garage (workshop bays with cars on the lifts) and Ski lodge (mansion rooms in the snow). Some places bring their own crowd, whatever the difficulty: the Slums (a warren of squats and drug dens, every guard a tweaker and more of them), the Nightclub (a packed dance floor, bar and VIP lounge: 14 to 22 civilians, and one shot starts a stampede), the Political rally (a hall of chairs facing a stage, a press pen and backstage: 18 to 28 civilians) and the Cartel headquarters (villa rooms, a cook lab, a counting room and kennels; every guard is one tier tougher than the difficulty makes them, there are more of them, and 3 to 5 guard dogs, about half loose in the yard). **Guard dogs** go by nose and ear rather than torch, so a blackout does not slow them. Once they find you they bark (guards come to look) and run at you faster than a guard runs, biting mostly arms and legs; any armor piece stops a bite but wears down. A throat or gut bite can kill. A dog has its own body zones (four legs, belly, chest, head), never surrenders, and runs when beaten. Each building is labelled Small, Medium or Large. The type and size come from the code. **Play a map** opens a setup screen to pick the difficulty, mission and modifiers, and to roll a new code that matches a chosen building type and size.

**Map layout.** The player starts outdoors in a yard around the building, with cover to move between, and can circle the building looking for a way in. The site comes from the code too: a setting (back lot, summer grass, desert, snow, or a highway platform ringed by water), and often a road along a long side of the building, running off the map at both ends, with abandoned cars in the lanes and a paved lot or forecourt (parked cars, pump islands) between it and the building. The objective sits in a room at one end of the building and the entrances are only in outside rooms at the far end, so reaching the objective means crossing most of the building. A guard always holds the objective room. Extraction is in the yard near the start. There is no loot lying around: what you are looking for is the mission objective.

## Tech and conventions for Claude Code

Build a browser game in TypeScript with Vite and Phaser 3. It runs with one command, is easy to share, and iterates fast. Put these rules in a `CLAUDE.md` at the project root.

- Keep game logic (AI, economy, contract generation) separate from rendering, so it can be tested without the canvas.
- Use a seeded random number generator everywhere. Any run or building must be reproducible from its seed.
- Keep content in data files (JSON or TS objects): weapons, upgrades, contract types, modifiers, enemy types.
- Build one milestone at a time. Each ends playable, committed, and with a short note of what to try. Do not build ahead.
- Placeholder art only: coloured shapes and simple sprites until the game is fun.
- Add a debug overlay (toggled with a key) showing vision cones, noise radius, seed and FPS.

## Milestones

Each milestone ends in something you can play. Give Claude Code one prompt at a time, test it, then move on.

### M0: Scaffold

**Goal:** a running project and a moving player.

**Scope:** Vite, TypeScript and Phaser project. A single room with walls. WASD movement with collision and a camera. `CLAUDE.md` with the conventions above. Git repository.

**Done when:** `npm run dev` opens a room and the player moves smoothly and cannot walk through walls.

> Prompt: Set up a Vite + TypeScript + Phaser 3 project for a top-down tactical shooter. Create CLAUDE.md with these conventions: \[paste the conventions\]. Add one room with walls and a player square that moves with WASD and collides with walls. Initialise git and commit.

### M1: Shooting and dying

**Goal:** the core feel. Move, aim, shoot, die, retry.

**Scope:** mouse aim. Pistol with fire rate and bullets that stop at walls. Player and enemies have layered body zones (head, chest, arms, legs). A hit picks a random zone among those overlapping the impact point, weighted by zone area. Head and chest hits are lethal; arm and leg hits cause wounds. Press R to restart instantly.

**Done when:** a restart takes under a second and shooting feels responsive.

> Prompt: Add mouse aiming and a pistol. Bullets travel fast and stop at walls. Add 3 stationary enemies that shoot at the player on sight. Give the player and enemies layered body zones (head, chest, arms, legs). On a hit, pick a random zone among those overlapping the impact point, weighted by zone area. Head and chest hits kill; arm and leg hits apply a wound effect. Put zone sizes and effects in the config file. Press R to restart the room immediately. Keep everything tunable in one config file.

### M2: Enemy AI with sight and sound

**Goal:** enemies that can be sneaked past or provoked.

**Scope:** vision cones blocked by walls. Noise events from gunshots with a radius. States: patrol, suspicious, alert, search. Alerted enemies warn nearby allies. A silenced pistol with a small noise radius. Debug overlay for cones and noise.

**Done when:** you can sneak past a guard, lure one with noise, and cause a fight that spreads to nearby enemies.

> Prompt: Add enemy AI with vision cones blocked by walls, and a noise system where gunshots emit a noise event with a radius. Enemies move through patrol, suspicious, alert and search states. Alerted enemies alert allies within a radius. Add a silenced pistol with a much smaller noise radius. Add a debug overlay toggled with F1 that draws cones and noise radii.

### M3: Procedural building

**Goal:** a different building every time, from a seed.

**Scope:** generate a floor plan from hand-made room prefabs. Doors that open and close. Enemy and objective placement. A start point and an extraction point outdoors, with entrances on the far side of the building from the objective. The same seed gives the same building.

**Done when:** you can load 10 different seeds, each one is fully connected, and the start can always reach the exit.

> Prompt: Generate a building layout from a seed by stitching room prefabs together with doors. Place enemies, a start point and an extraction point. Add a test that generates 200 seeds and checks every building is fully connected and the exit is reachable. Show the seed on screen and let me enter one.

### M4: One complete mission

**Goal:** a mission with a beginning, an objective and an end.

**Scope:** every mission type from the seed tags: assassinate a marked target, take an intel item, plant a charge on equipment and survive the blast, free a hostage and escort them out alive. Win by reaching the exit after completing it. Mission result screen with a payout figure. Optional bonus: no alarms triggered.

**Done when:** you can start a mission, complete it or die, and see a result screen.

> Prompt: Add a mission structure on top of the procedural building. The first objective is to kill a marked target and then reach the exit. Show a result screen with success or failure, payout, and a bonus for never raising an alarm. Keep objectives in a data-driven format so more can be added later.

### M5: Days, rent and game over

**Goal:** the run structure that makes the game a survival game.

**Scope:** a hub screen with a contract board of 3 randomly generated contracts. A day counter. Cash. Rent due every few days and rising each cycle (now every 3 days, +35%). Game over on mission death or missed rent, with a days-survived score. Save the best score.

**Done when:** you can play a full run from day 1 until you die or get evicted, and the game-over screen shows your days survived.

> Prompt: Add a hub screen showing day, cash and days until rent. Generate 3 contracts per day with different pay and difficulty, shown before accepting. Choosing one starts a mission and advances the day. On rent day, deduct rent (rising each cycle) or end the run. On mission death, end the run. Show a game-over screen with days survived and cause, and keep a best score in local storage.

### M6: Morality scale

**Goal:** how you play changes how the game plays back.

**Scope:** civilians in some buildings. A morale value per enemy. Flee and surrender behaviours: fleeing enemies run for exits or raise the alarm, surrendered enemies drop their weapon and can be ignored or tied up. A Fear to Mercy scale that moves after each mission from combatant kills, civilian kills, non-lethal takedowns and accepted surrenders. The scale is shown in the hub and shifts enemy morale thresholds and mission complications.

**Done when:** after a few violent missions guards visibly run, after a few clean ones they surrender, and the hub shows where you sit on the scale.

> Prompt: Add civilians to some buildings and a morale value to each enemy. Add flee and surrender behaviours: fleeing enemies run for an exit or raise the alarm, surrendered enemies drop their weapon and stop fighting. Add a persistent scale from Fear to Mercy that moves after each mission based on combatant kills, civilian kills (weighted more heavily), non-lethal takedowns and accepted surrenders. Show it in the hub. Higher Fear makes enemies more likely to flee and missions messier; higher Mercy makes enemies more likely to surrender and missions cleaner. Keep all weights and thresholds in the config file.

### M7: Gear, costs and wounds

**Goal:** make money matter between missions.

**Scope:** a shop with weapons, ammo and armor (the part lists, stats, prices and armor tiers are in `WEAPONS_AND_ARMOR.md`; the workbench built for it already covers weapons, ammo and armor). Recon you can buy per contract (guard count, floor plan hints). Medical bills and a wound system that persists until treated. Arm and leg wounds never kill but make aiming and moving harder and less controllable. A small HUD body diagram shows which zones are injured. Recurring daily costs.

**Done when:** you regularly face choices like skipping armor to afford rent, and wounds change how the next mission plays.

> Prompt: Add a shop and loadout step before missions with weapons, ammo and armor plates that each cover one body zone and absorb one hit. Add paid recon per contract. Persist the wounds from arm, leg and torso hits across days (arm: aim sway, leg: harder, less controllable movement, torso: bleeding). Limb wounds never kill. Add a small HUD body diagram showing which zones are injured, and a medical cost to remove each wound. Add daily upkeep costs. Keep all prices and effects in data files and tune them so a careful player can survive about 10 days.

### M8: Upgrades, heat and variety

**Goal:** replayability and longer runs.

**Scope:** 6 to 8 sidegrade upgrades. Heat that rises with noise and kills and falls over days. Contract modifiers (blackout, rain, extra guards, time limit). Two or three more objective types (steal, plant, rescue). Two or three more building types.

**Done when:** two runs in a row feel different, and a 20-day run is possible.

> Prompt: Add a data-driven upgrade list with sidegrades (silent steps, door-kick stun, noise decoy, wall-sight pulse, second weapon slot, slow-motion burst). Add heat that affects the contract board and decays daily. Add contract modifiers and three new objective types. Add two new building templates. Rebalance rent growth so runs of 20 or more days are possible.

### M9: Safety nets and polish

**Goal:** make the failure feel fair and the game feel finished.

**Scope:** the single-use revive item, pawn shop and loan shark (with interest and nasty contracts). Abort-at-exit for a partial payout. Sound effects and basic juice (screen shake, muzzle flash, hit feedback). A run recap screen and daily-seed mode. A balance pass using logged results.

**Done when:** a new player understands why they died, a comeback is possible but costly, and a daily seed produces the same run for everyone.

> Prompt: Add a revive item, pawn shop and loan shark with interest and risky contracts. Add abort-at-exit with partial pay. Add sound and basic game feel effects. Add a run recap screen and a daily-seed mode. Log per-run stats (days, cause of death, cash, contract choices) so I can tune balance.

### M10: Faction reputation (late addition)

**Goal:** clients become factions that remember you.

**Scope:** three factions that issue contracts. Reputation rises and falls with the contracts you take and how you complete them, and is influenced by the morality scale (some factions respect Fear, others pay for Mercy). Reputation changes pay, which contracts appear, and whether rivals target you.

**Done when:** helping one faction visibly changes what the others offer, and a long run has different faction relationships each time.

> Prompt: Add three factions as contract clients. Track a reputation value for each that changes with contracts completed, contracts against them, and the player's Fear or Mercy score. Reputation affects contract pay, which contracts appear on the board, and whether a faction sends rival contracts or hits against the player. Keep faction definitions in data files.

## Milestones after co-op (N1 to N5)

These were added on 2026-12-07, while online co-op is parked. They follow the same rules as M0 to M10: one at a time, each ends playable and committed.

| Milestone | Status | What it adds |
| --- | --- | --- |
| N1: Bodies & evidence | Done | Guards who see a dead or tied-up colleague go on alert and raise the alarm. A sleeping colleague gets walked over to and shaken awake. Hold E on a body or a tied-up guard to drag it (slower, no sprinting; firing lets go), tap E to drop it, and hold E at a closet to stash it where nobody finds it. Closets are placed from the code (`hide` stream). Rules are in `logic/evidence.ts`, numbers in `CONFIG.evidence`. |
| N2: Breaching | Mostly done in U4 | Locked doors (pick, kick, breach, charge), a door-charge gadget that stuns guards behind the door, a kick that only hits the far side, breach shells that break the door, and peeking under a door. |
| N3: New objectives | | Kidnap (subdue, tie up and drag the target out), a stealth rule for Plant (seen before the bug is in = pay cut), and the Safe job (find the code, or drill loudly). |
| N4: The Broker | | Missions now pay the contract's fee (fixed in U7). Still to do: from day 15 a wealthy client sometimes offers a private job with terms (ghost, clean hands, calling card, no trace, quick) for much higher pay, plus small bonus objectives on normal jobs. |
| N5: Tutorial + balance | | A hand-made tutorial job that teaches the systems, and a bot harness for contract runs. |

## The massive update (U1 to U8)

Added on 2026-12-10. The full list of ideas, with what was built and what is backlog, is in `MASSIVE_UPDATE.md`; placeholder art to replace is in `ART_NEEDED.md`.

| Milestone | Status | What it adds |
| --- | --- | --- |
| U1: Cut extraction mode | Done | The desert extraction mode is gone. Survival Mode is the game. |
| U2: Rent-day reckoning | Done | When the last job before rent leaves you short, you get one evening to borrow from the loan shark or pawn gear, then pay or give up. |
| U3: New enemies | Done | Riot shield guards, heavies, marksmen and security cameras with a console to loop them. |
| U4: Breaching | Done | Locked doors (pick, kick, breaching rounds, or shoot the padlock off with any gun), security doors with a keycard carrier, and a door charge gadget. Not built from N2: a kick that only hits the far side, peeking under a door. |
| U5: New maps | Done | Hospital, casino and docks: 17 new rooms, guard dogs on the docks. |
| U6: Rivals (PvP) | Done | 2 to 4 players, free-for-all or teams, split screen or online, optional guards, first to 2, 3 or 5 rounds. |
| U7: Economy rebalance | Done | Hazard pay for specialists, cameras, dogs and security doors; rent grows 33% a cycle; runs pay the fee the board shows. |
| U8: Art log | Done | Every placeholder and out-of-place asset logged in `ART_NEEDED.md`. |

**After U8.** Any gun can shoot the padlock off a locked door (numbers in `CONFIG.doors.lock`, rules in `logic/lock.ts`). On rescue jobs the freed hostage follows you until they see the extraction pad, then runs for it on their own; the job is done when the hostage reaches the pad, not when you do (co-op: nobody may be left bleeding out). Numbers in `CONFIG.mission.hostage`, rules in `logic/escort.ts`. A melee slot (3) holds a knife (every run starts with one), machete, baton or sap: kills without ammo, or knockouts with the blunt ones (see Melee weapons in `WEAPONS_AND_ARMOR.md`).

**Campaign.** "Hoshea" is a story mode for one player. The story is in `STORY.md` and its floor plans in `LEVELS.md`; it replaced "Final Notice" (whose outline is in git history; its saves are dropped). It plays on the Survival rules (days, the workbench, factions) without the rent system: no rent day, eviction, living costs, pawn shop or loan shark. Most of every job's pay (70%) goes to the rent as it comes in, and the rest is spending money for the kit; ammo is supplied. It has much less freedom: the board holds only the story's next job, one a day, paying 1.5 times a normal job. There are no other contracts and no heat. Ten story jobs on hand-built levels run over four chapters, plus an epilogue. The Fear vs Mercy scale colours the messages (Fear or Mercy 20), renames him Joshua the first time a job leaves it at Fear 60, and decides the finale at Jericho: at Fear 60 he kills Baal, at Mercy 60 he spares him, and in between you choose. Sparing ends the story as Hoshea; killing leads straight into the epilogue and the Joshua ending. A job that goes wrong (failed, aborted or dead) can be started again on the spot from the result screen, as if just taken. Or you go home: a failed story job comes back the next day, and a death offers a retry from the start of the chapter. Messages and calls arrive in the flat and are kept at the desk. The campaign has its own save slot next to the survival run. Words and jobs are in `data/campaign.ts`, rules in `logic/campaign.ts`, numbers in `CONFIG.campaign`.

## Out of scope

**Out of scope for now:** final art and music. (Multiplayer came in MP1 and U6, and the story in the campaign.) Faction reputation is deferred to the last milestone (M10).
