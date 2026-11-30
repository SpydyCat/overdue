# Desert Extraction Mode: Design

Nov 30, 2026 · @Sajeev

## Concept

In this mode the veteran lives in a desert settlement, scavenges the wasteland for valuables, and sells what he brings back to pay rent. Dying does not end the run: you wake up the next day at the clinic with a medical bill and without anything you carried in. The only way to lose the run is to miss rent.

**Working setting.** The settlement is called Redwell, a walled town on the edge of the salt flats. The landlord is the same kind of quiet pressure as in the base game: rent is due every 3 days and keeps rising up to a ceiling. The wasteland holds wrecked convoys, a dry oil field, a mining complex, a ghost town and an old airfield, placed at random on each raid's map and all fitting the desert art you already have.

**What makes it different from contracts.**

|  | Base game contracts | Desert extraction |
| --- | --- | --- |
| Job | A client hires you for a task | You roam an open map and take what you can |
| Income | Fixed payout | Whatever loot you carry out |
| Death | Run over | Next day, a bill, and your kit is gone |
| Run ends by | Death or missed rent | Missed rent only |
| Main tension | Finish the job quietly or loudly | Stay for more loot or leave while you are ahead |

**Design pillars (adapted from the base game).**

- **Lethal and readable.** Body zones, armor tiers and one-hit lethal torso and head shots stay exactly as they are.
- **Money as the clock.** Rent every 3 days forces a raid nearly every day.
- **Greed against safety.** Everything you carry in or out is at risk, so the question on every raid is when to leave.
- **Contained raids.** 15 to 20 minutes, and one raid a day.

**What the player does each day.** Check the forecast, choose which gear to risk, drop into the map, scavenge, then either extract and sell or wake up in the clinic. Pay rent when it is due.

**Scope.** Single-player first, with the multiplayer plan's co-op as a later step. Everything below reuses the existing sim: body zones, armor, noise, morale, the weapon builder and the Fear/Professionalism scale.

## Day cycle and the hub

Each day is one hub visit and at most one raid, and the hub is a set of menu screens, not a walkable town, which keeps it cheap to build. Rent of $400 is due every 3 days and grows 10% each cycle, up to a ceiling of $2,000 per cycle.

**Rent schedule.**

| Payment | Day due | Rent |
| --- | --- | --- |
| 1 | 3 | $400 |
| 5 | 15 | $586 |
| 10 | 30 | $943 |
| 15 | 45 | $1,519 |
| 18 | 54 | $2,000 (ceiling) |

From day 54 on, rent stays at $2,000 for the rest of the run. That is about $670 a day, so a forever run needs regular tier 3 and 4 POI raids and good gear. The score is still days survived, and the run summary shows when the ceiling was reached.

**A normal day.**

1. **Morning.** The day report shows what happened overnight: rent due in N days, any debt, and the weather forecast for today's raid.
2. **Hub.** Visit any of the screens below, in any order. None of them costs time.
3. **Choose a kit.** Decide which gear from the stash to take in. Anything you take is at risk.
4. **Raid (15 to 20 minutes).** Drop in at the center, travel between points of interest, scavenge and extract.
5. **Evening.** Back in the hub with your loot. Sell, repair, treat wounds, restock, and pay rent if it is due.
6. **Next day.** The day counter goes up. Missing rent on a due day is the only way the run ends.

If you die in step 4, the day ends with a short clinic sequence (see Death, medical bills and gear loss) and the next day starts the same way as any other.

**Hub screens.**

| Screen | What it does |
| --- | --- |
| Apartment | Pay rent, see the rent calendar, open the stash and the weapon workshop |
| Stash | Safe storage of items between raids, 12 slots to start |
| Forecast board | Today's weather, time of day and storm risk, plus rumors you can buy |
| Trader | Sells common parts, ammo and armor. Buys loot at a fixed rate |
| Fence | Buys contraband at a higher rate. Open only on some days |
| Gunsmith | The weapon builder from the base game, using parts from the stash |
| Clinic | Treats wounds and issues medical bills |

**Starting state.** $600 in cash, a stash with a loaner kit (see below), no debt, rent due on day 3. The first three raids use a smaller map with only tier 1 POIs, so the player learns the loop before the first real loss.

**One raid per day.** This keeps the cadence aligned with the rent cycle and with the base game's one-contract-per-day pacing. A "second trip" could be added later as a risky option, but it is not part of the first version.

**Raid forecast.** The board shows today's weather, time of day and storm risk, so the player can pick a kit to match. The map itself is a surprise, which rumors can partly reveal.

## Death, medical bills and gear loss

When the player dies, the raid ends, everything they brought in is lost, the day passes, and they wake up at the clinic with a bill. The run continues, unless the bill and rent together break the player. All numbers below are config values.

**What is lost.** Everything that was equipped or in the backpack when the raid began, and everything picked up during it: weapons with their attachments, armor pieces, ammo, medical items and loot. Wounds are not carried forward, because the clinic treats them as part of the bill.

**What is safe.** The stash, the cash on hand, the rent calendar, trader progress, and anything covered by insurance (see Progression and insurance).

**Medical bill.**

```latex
bill = 250 + 75 \times W + \min(0.10 \times K,\ 500)
```

Here W is the number of body zones that were wounded at the moment of death (0 to 4) and K is the value of the kit and loot that was lost. The bill is capped at $1,200.

| Case | Lost value K | Wounded zones W | Bill |
| --- | --- | --- | --- |
| Loaner kit, died instantly | $0 | 0 | $250 |
| Mid-game kit | $1,500 | 2 | $550 |
| Well equipped with loot | $5,000 | 1 | $825 |
| Ruined kit and a long fight | $9,000 | 4 | $1,050 |

Early in a run a bill is roughly one rent payment, so one death hurts and two in a cycle can end the run. Late in a run the bill is smaller than rent, but the lost kit is worth far more, so death stays expensive. That is the point of the rule.

**Paying the bill.** The bill is taken from cash first. Any shortfall becomes debt.

- Debt grows 10% at each rent cycle and shows on the apartment screen.
- Debt does not end the run on its own. Missing rent does.
- While in debt, the trader pays 10% less for loot until the debt is cleared.

**Safeguards against a death spiral.** A mode with free respawns can punish the player so hard that recovery is impossible. These keep it fair:

- **Loaner kit.** The clinic's charity locker always provides one free kit: a basic 9mm pistol, two magazines and no armor. It cannot be lost in a way that costs the player anything, so a broke player can still raid.
- **Charity ward.** If cash on hand is under $100 when the bill is issued, the bill is waived to zero and becomes a lingering wound (a leg or arm wound for 2 days) instead.
- **Calm inner ring.** The ground around the drop zone is low danger with common loot, so a broke player can scavenge near the start and get back to the extraction zone quickly.
- **Rent warning.** The day report warns clearly when cash will not cover the next rent.

**The clinic scene.** A short, readable sequence with the cause of death (which zone, what weapon), the list of what was lost, the bill and the new cash total. It teaches the zone system and makes each loss feel earned.

**Death count.** Deaths are shown in the run summary and can feed a stat or achievement, but they have no other penalty. The score for a run is the number of days survived, with deaths as a tie-breaker.

## Raids

Every raid happens on one open map. The player always drops in at the center, travels freely between randomly placed points of interest (POIs), and returns to that same spot to extract. The terrain is built from random chunks, so no two raids look alike, and there is no raid to choose beforehand.

**Map structure.** The map is a grid of square chunks. Sizes are config values.

| Setting | Default | Notes |
| --- | --- | --- |
| Grid | 7 by 7 chunks | The first 3 raids use 5 by 5 |
| Chunk size | 64 by 64 tiles | About 448 tiles across the full map |
| Raid length | 15 to 20 min | The raid closes at 20 min |
| Center to the map edge | 60 to 90 s at running speed | Tune with chunk size |

The grid is divided into rings around the center chunk, and each ring has its own danger level.

| Ring | Chunks | Danger | What it holds |
| --- | --- | --- | --- |
| 0 | 1 (the drop and extraction zone) | None for the first 30 s, then only the squads a pickup call draws | The landing site and a few common crates |
| 1 | 8 | Low | Scavengers, common loot, shade and wells |
| 2 | 16 | Medium | Raiders, patrols, uncommon loot |
| 3 | 24 (the outer ring) | High | Elite patrols and the most dangerous POIs |

Ring 1 is the calm inner ring. A player who only wants to scavenge near the start and leave can do that, at the cost of small loot.

**Random chunks.** Each ordinary chunk is chosen by the seed from a set of templates: dunes, rocky ridge, dry riverbed, scrub plain, ruined road, shack cluster, canyon pass and salt flat. A template defines its ground tiles, cover props, shade tiles, loot container slots and enemy spawn slots, plus which edges connect to neighbors. Roads and riverbeds must line up with the next chunk, and the generator checks that every POI can be reached on foot from the drop zone. If not, it re-rolls.

**Points of interest.** The map has a pool of 8 POIs, and each raid places 5 or 6 of the ones the player has unlocked. A raid never has two of the same POI.

| POI | Size | Tier | What is there | Enemies | Loot and notes |
| --- | --- | --- | --- | --- | --- |
| Dry Wells | 1 chunk | 1 | Pumpjacks and sheds | Scavengers | Common loot, a well to refill the canteen |
| Convoy Wreck | 1 chunk | 1 to 2 | Wrecked trucks on a road | Dust Raiders | Supplies, medical, fuel |
| Oasis | 1 chunk | 1 | Palms, water and shade | A few scavengers | Heat drops fast here, a place to regroup |
| Smuggler Camp | 1 chunk | 2 | Tents and crates | Wary smugglers | A stall that sells ammo and bandages and buys loot at 50% (cash is banked on the spot) |
| Marrow (ghost town) | 2 by 2 | 2 | Streets and rooftops | Marrow Gangs | Rare parts, armor pieces, a boss with a key |
| Radar Station | 1 chunk | 3 | Tower and bunker | Warlord's patrols | Electronics, a map fragment that reveals every POI on the map |
| Dustwater Mine | 1 chunk | 3 | Tunnels and shafts, no heat inside | Miners' Syndicate | Epic parts, T3 armor |
| Salt Flats Airfield | 2 by 2 | 4 | Hangars and a runway | Warlord's Guard | Contraband, named parts, a boss |

**Placement rules.**

- Each POI goes into a random valid slot in rings 1 to 3, chosen by the seed. It is never in the drop zone.
- POIs need at least one empty chunk between them.
- At most one tier 3 or 4 POI can land in ring 1, so a bad roll is harsh but not unwinnable.
- Placement ignores danger on purpose. A tier 4 airfield can land next to the drop, and that is a raid where the player has to decide what to do.
- The first 3 raids only draw tier 1 POIs.

**Extraction site.** The center chunk is both the drop point and the only extraction zone, so every raid is a round trip: you leave the zone, travel out to POIs, and have to get back with your loot. The center is one of five site types chosen by the seed, and the chunks around it are generated to fit.

| Site | Layout | Good for defending | Weakness |
| --- | --- | --- | --- |
| Canyon Floor | Enclosed by ridges, two narrow lanes | Few lanes to watch | Shooters on the ridges |
| Highway Junction | Roads from four sides, wrecks as cover | Strong cover on the roads | Wide lanes, easy to flank |
| Rail Yard | Wagons, sheds and a water tower | Plenty of cover | Many flanking routes |
| Dry Reservoir | A concrete bowl with ramps | Strong cover inside | Long sight lines from the rim |
| Hilltop Ruin | Ruined walls on a rise with two ramps | A view of every approach | Exposed to storm and heat |

**Calling extraction.** Stand in the extraction zone and hold interact for 5 seconds to call the pickup. A smuggler truck arrives 30 seconds later, and everyone inside the zone when it arrives leaves with it. The call lights a flare that draws nearby squads, so the last 30 seconds are a short defense.

- **Fast pickup ($150).** Pay from your cash to cut the wait from 30 seconds to 10.
- **Taking damage does not cancel the call.** The wait is the fight.
- **Dying during the wait** counts as dying in the raid: the kit and loot are lost.
- **Early extraction.** The zone works from the first second, so a player can leave at any time with whatever they carry. The cost is the loot they did not collect.
- **Keys.** A boss's key opens a locked cache in the same POI or an adjacent one.

**Raid flow.**

1. **Drop.** The player lands in the center with the first 30 seconds free of enemies.
2. **Travel and scavenge.** Move out through the surrounding chunks to POIs, loot and fight.
3. **Return.** Bring the loot back to the center. The farther the POI, the longer the way back and the heavier the load.
4. **Call extraction.** Hold interact for 5 seconds, then survive 30 seconds (10 with the fast pickup) while squads converge on the flare.
5. **Raid closes** at 20 minutes, or 3 minutes after a sandstorm begins. The pickup is cancelled, and a player still out in the world counts as dead.

**Rumors.** The forecast screen replaces the old raid choice with optional intel that the player can buy for the next raid.

| Rumor | Cost | Reveals |
| --- | --- | --- |
| Scout report | $100 | The type and place of one random POI |
| Patrol report | $200 | The squads patrolling the ring around the extraction site |
| Storm warning | $75 | Whether a storm hits and when, give or take 2 minutes |
| Boss sighting | $250 | A boss, its place and the key it carries |

**Seeded generation.** The map, POIs, extraction site and loot come from the run seed and the day number. Reloading a raid never gives different loot, so there is no save-scumming for better rolls.

**Performance.** The sim only runs full detail for chunks within about 2 chunks of a player. Farther chunks are frozen, and their enemies hold their positions until a player gets close. Chunks are generated at the start of the raid behind a short "dropping in" screen.

**Noise and pursuit.** Loud shots send nearby squads to investigate and, after several, call a reinforcement wave from the outer ring. A quiet raid with suppressed weapons is slower and safer, which keeps the base game's quiet-versus-loud choice.

**Raid summary screen.** After extraction, the player sees the loot value, POIs cleared, kills, Professionalism rating and time spent. The numbers feed the trader screen.

## Desert hazards

The desert adds two pressures that work through the existing armor and noise systems: heat, which punishes heavy armor, and sandstorms, which close the raid and change how fights play out. Both are simple, readable meters, not a survival simulation.

**Heat.** Each player has a heat meter from 0 to 100, shown beside the body diagram.

- **Gain per second:** +0.5 walking in sun, +1.0 sprinting, +2.0 sprinting at midday in scorching weather. Standing in shade, indoors or underground gives −2.
- **Armor multiplier:** heavier armor traps heat, so it multiplies the gain.
- **Drinking:** a canteen has 3 sips, each lowering heat by 25.
- **Effects:** at 50, sprinting drains stamina faster. At 75, aim sway rises 30%. At 100, heatstroke: speed −30% and blurred vision until cooled. Heat never kills directly.

| Armor | Heat gain | Speed (from the weapons reference) | Noise |
| --- | --- | --- | --- |
| None | ×1.0 | 0% | 0% |
| Tier 1 | ×1.15 | −3% | +12% |
| Tier 2 | ×1.4 | −11% | +33% |
| Tier 3 | ×1.8 | −21% | +57% |
| Tier 4 | ×2.3 | −35% | +90% |

This gives heavy armor a third cost beyond speed and noise, so desert raids reward light kits and shade routing, while the underground mine rewards heavy armor, because there is no heat there.

**Time of day.** Each raid has a time: dawn, midday, dusk or night. The forecast shows it.

| Time | Heat | Visibility | Notes |
| --- | --- | --- | --- |
| Dawn | ×0.6 | Normal | Safe and cool, enemies are still waking |
| Midday | ×1.5 | Long | Hot and exposed, best for long-range fights |
| Dusk | ×0.6 | Reduced | Good for stealth |
| Night | ×0.3 | Short, flashlights matter | Darkness hides you and your enemies |

**Water.** The canteen takes one backpack slot. Wells and water tanks on the map refill it. Choosing to carry water costs loot space, which is a small but real decision on every raid.

**Sandstorms.** If the forecast shows storm risk, a storm may arrive at a random minute between 10 and 14.

1. **Warning (60 s before).** A HUD banner and rising wind sound.
2. **Onset.** Vision range halves, noise radii drop by 50%, and long-range accuracy suffers.
3. **The pickup is cancelled 3 minutes after the storm begins.** Anyone still out in the world counts as dead.

The storm is a natural raid timer. It also helps stealthy players, because shots are harder to hear, and hurts snipers. Storm risk shows on the board as a percentage, so players can gamble on a high-risk raid for its rewards.

**Shade and cover.** Tiles under awnings, vehicles, buildings and in caves count as shade. This reuses the cover system and gives routes a second reason to hug walls.

**Build priority.** Heat first, because it ties into armor. Sandstorms second. Time of day third.

**Tuning.** All rates, thresholds and multipliers live in the config file so they can be changed without code.

## Enemies and factions

Five factions populate the wasteland, each with its own armor, weapons and behavior, so raids feel different without new combat rules. All use the same enemy AI (vision, hearing, suspicion, morale, squad calls) and the same weapon parts as the player.

| Faction | Where | Armor | Weapons | Behavior | Morale |
| --- | --- | --- | --- | --- | --- |
| Scavengers | Dry Wells, Convoy Wreck, wilderness | None to T1 | Old pistols and rifles | Many, disorganized, take cover poorly | Low: flee or surrender fast |
| Dust Raiders | Convoy Wreck, wilderness | T1 to T2 | Shotguns, SMGs | Mobile patrols, call reinforcements by radio | Medium |
| Marrow Gangs | Marrow | T1 to T2 | Mixed, a few scoped rifles | Hold rooms and rooftops, guard loot rooms | Medium, rarely surrender |
| Miners' Syndicate | Dustwater Mine | T2 to T3 | Short-barrel rifles, flashbangs | Ambushes in tunnels, hold chokepoints | High |
| Warlord's Guard | Airfield | T3 to T4 | Full custom builds, suppressed | Disciplined squads with roles, flank and suppress | Very high |

**Where factions appear.** Every POI has its own faction, as in the table. Between POIs, the chunks hold roaming patrols that depend on the ring: scavengers in ring 1, raiders and scavengers in ring 2, and raiders with an occasional elite patrol in ring 3. Danger rises toward the edges, so the farthest POIs carry the most risk, and the center is the calmest place on the map until someone calls a pickup.

**Bosses.** Each POI from Marrow onward has one boss with a key, an epic part or a named weapon. A boss has better armor, a short escort and a guaranteed drop. Killing one is optional but pays a lot.

**Enemy loot.** Enemies carry loot that matches their faction. Killing one drops their weapon and armor pieces, which are valuable salvage, with durability already worn. A surrendered enemy lets you take their loot without a fight.

**Reinforcements.** After an alarm, a squad spawns at the map edge and heads to the last noise. A second alarm sends a larger one. This stops a long, loud firefight from being free.

**Morality scale in this mode.** Fear and Professionalism work as in the base game, and they also affect the settlement.

- **Professionalism:** enemies surrender more often. A surrendered enemy who is left alone or taken prisoner (disarmed and tied) adds Professionalism. Shooting a surrendered enemy lowers it. At 70 or above, the trader pays 5% more.
- **Fear:** enemies flee and break formation more often. At 70 or above, the Fence pays 10% more, but the clinic's bill rises 10% because townsfolk avoid you.

**AI behaviors that matter most here.**

- **Reaction delay:** 0.3 s before the first shot at a new contact, so ambushes are fair.
- **Last known position:** enemies search where they last saw you, then return.
- **Squad calls:** an alerted enemy shouts and nearby squads converge unless he is silenced fast.
- **Heat-aware AI (optional):** high-tier enemies drink and seek shade, which makes a patrol more predictable at midday.

**Density.** Each chunk and POI has an enemy count by danger rating, in the config. More players add a few enemies per player, and a raid never has more than about 30 active enemies at once, to keep the sim cheap.

## Loot, weight and economy

Loot is worth money at the trader, takes backpack slots, and is lost on death, so the economy is a loop between risk and rent. Raid income is tuned to the base game's anchor of about $1,300 per 3-day rent cycle against $400 rent early on and $2,000 at the ceiling, so late-game players must clear tier 3 and 4 POIs.

**Loot tiers.**

| Tier | Examples | Sell value | Slots | Found |
| --- | --- | --- | --- | --- |
| Common | Scrap, water, ammo, bandages | $20 to $80 | 1 | Everywhere |
| Uncommon | Medkits, fuel, wire, electronics | $80 to $200 | 1 | Convoy Wreck, Marrow |
| Rare | Weapon parts, armor pieces | $200 to $600 | 1 to 3 | Marrow, Dustwater |
| Epic | T3 armor pieces, named parts | $800 to $1,500 | 2 to 3 | Dustwater, Airfield, bosses |
| Contraband | Crates of goods | $1,000 to $2,500 | 4 | Airfield, boss rooms |

Weapon parts and armor pieces use the same data as the weapon builder, so a rare barrel found in a raid is a real part the player can fit at the gunsmith.

**Backpack and weight.** The backpack has 8 slots to start and can grow to 16 with upgrades. For each slot carried beyond 6, the player's speed drops 2%. Armor worn does not take slots, but it carries its own speed penalty. A full backpack of contraband is therefore slow, loud-ish and easy to chase, which is the extraction tension.

**Trader and fence.**

- The **trader** buys any loot at 70% of its listed value and sells common parts, ammo and armor at 120%.
- The **fence** buys contraband at 100% and appears every second or third day.
- While in debt, the trader pays 10% less.

**Income by POI (sell value if cleared).**

| POI | Typical loot | Death risk for a careful player |
| --- | --- | --- |
| Oasis | $50 to $150 | Low |
| Dry Wells | $250 to $500 | Low |
| Smuggler Camp | $100 to $300, plus the stall | Low to medium |
| Convoy Wreck | $400 to $800 | Low to medium |
| Radar Station | $500 to $1,000 | Medium to high |
| Marrow | $600 to $1,400 | Medium |
| Dustwater Mine | $1,000 to $2,200 | High |
| Salt Flats Airfield | $1,500 to $3,500 | Very high |

Wilderness chunks add about $50 to $150 of common loot each. Most raids clear one or two POIs and bring home $400 to $1,200, which covers early rent. At the $2,000 ceiling a player needs about $670 a day, so late-game raids must clear tier 3 and 4 POIs.

**Costs a player pays.**

- Ammo, about $30 a magazine.
- Armor repair, 35% of the armor's price for a full restore (same rule as the armor reference).
- Wound treatment, $60 to $180 per wound.
- Fast pickup at the extraction zone, $150.
- Medical bills after death, $250 to $1,200.
- Rent, $400 every 3 days, growing 10% per cycle up to a ceiling of $2,000.

**Economy knobs (all in the config file).**

| Setting | Default |
| --- | --- |
| rentBase | $400 |
| rentGrowthPerCycle | 10% |
| rentCycleDays | 3 |
| billBase | $250 |
| billPerWoundedZone | $75 |
| billKitPercent | 10% |
| billKitCap | $500 |
| billMax | $1,200 |
| debtInterestPerCycle | 10% |
| traderBuyRate | 70% |
| fenceBuyRate | 100% |
| backpackSlotsStart | 8 |
| rentCap | $2,000 per cycle |

A balance harness (a headless script that plays thousands of runs with simple bots) can simulate thousands of runs of a simple player bot to confirm that a careful player survives, a reckless one gets evicted, and neither is guaranteed.

## Co-op

Up to 4 players can raid together on the multiplayer plan's server, sharing one apartment, one cash pool and one rent bill, while each player's kit and loot are personal and at risk. A dead teammate's gear can be rescued, which is the best co-op moment in the mode.

**Shared and personal.**

| Shared | Personal |
| --- | --- |
| Cash pool, rent, debt | Equipped weapons and armor for the raid |
| Stash and workshop | Backpack and loot carried |
| Trader progress and upgrades | Wounds and heat |
| Day counter | Clinic bill when that player dies (paid from the pool) |

**Rent for a squad.** The total rent is the base rent (after the $2,000 ceiling) times 1.5 for 2 players, 2.0 for 3 and 2.5 for 4, so a larger squad pays more but each player pays less than alone. Missing the total ends the run for the whole squad.

**Death and downed state.**

- A lethal hit puts a player into the downed state (the multiplayer plan's rule) for 20 seconds. A teammate can revive them with a hold-to-interact.
- If the timer runs out, the player is dead: they become a spectator for the rest of the raid, and the usual rules apply (kit lost, bill issued, next day at the clinic).
- If everyone is down or dead, the raid ends and all of them wake at the clinic.

**Gear bag.** When a player dies, their kit and carried loot drop as a single bag at that spot for 90 seconds. A teammate can pick the bag up (it takes backpack slots) and carry it out. If the bag leaves with a pickup, its contents return to the shared stash and nothing is lost. If it is not recovered, or the timer ends first, it is gone. This is a co-op-only rule and does not exist in single-player.

**Extraction rules.** Anyone can call the pickup, and everyone inside the zone when the truck arrives leaves with it. A player who stays out can call a new pickup later. Leaving early means you become a spectator and keep your loot, and the remaining players continue until the timer or storm cancels the pickup.

**Scaling.**

- Enemies: +15% per extra player.
- Loot: +10% per extra player.
- Bosses and elite squads keep the same stats but gain more escorts.
- Heat, noise and weight apply to each player on their own.

**Roles.** Not classes, but kit choices that complement each other: a light scout with a suppressor, a heavy with T3 armor for the mine, a carrier with a bigger backpack, a medic with extra bandages and a canteen.

**Communication.** A ping wheel for loot, enemy, danger and extraction, plus quick lines. There is no voice requirement.

**Technical needs.** Follows the multiplayer plan. Loot and inventory are server-side, items have a unique id, containers are first-come, and the gear bag is a short-lived entity in the sim. Dropping, trading and picking up items need server validation, so no client can duplicate loot.

**Build timing.** Single-player first. Co-op should wait for MP3 (combat and enemies) to be stable.

## Progression and insurance

Progress comes from the trader and upgrades, and it widens the player's options without making the game easier by default. Gear insurance is a late unlock that protects a few key items, while the default rule stays that you lose what you bring.

**Trader levels.** Each level is earned by total value sold in the run.

| Level | Sold total | Unlocks |
| --- | --- | --- |
| 1 | $0 | POI pool: Dry Wells, Convoy Wreck, Oasis, Smuggler Camp; common parts, T1 armor |
| 2 | $3,000 | Adds Marrow; T2 armor, uncommon parts |
| 3 | $8,000 | Adds Dustwater Mine and Radar Station; rare parts, insurance offer |
| 4 | $16,000 | Adds Salt Flats Airfield; T3 armor |
| 5 | $30,000 | T4 armor, named parts in the shop |

Each level also raises the trader's buy rate by 2 points, from 70% up to 78%. Each raid draws 5 or 6 POIs from the pool the player has unlocked.

**Upgrades (bought with cash).**

- **Stash:** 12 slots to start, then +8 for $300, +8 for $600 and +8 for $1,200, up to 36.
- **Backpack:** 8 slots to start, then +2 for $250, +3 for $500 and +3 for $900, up to 16.
- **Canteen:** 3 sips to start, +1 sip for $200, up to 5.
- **Workshop:** the weapon builder's rarer slots unlock with trader levels.

**Gear insurance.**

- Unlocks at trader level 3.
- Before a raid the player can insure up to 2 weapons or armor pieces they brought, at 25% of each item's value, paid up front and not refunded.
- If the item is lost on death, it returns to the stash the next day. Loot found during the raid cannot be insured.
- Medical bills are not affected.

The premium is a real cost, so insurance is a bet that you will die. Without it, everything you bring is still lost.

**Between runs.** No power carries over. Cosmetics, titles and a run history (best day count, deaths, richest raid) are saved to the profile. This keeps each new run a fresh rent crisis.

**Faction reputation** stays deferred to the base game's last milestone and is not needed here.

## Build plan for Claude Code

Build this in ten milestones, one at a time, with every number read from the config file and a test for each rule. Stop after each milestone, run its checks, and report before starting the next.

**Working rules.**

- Reuse the existing sim: body zones, armor, noise, morale, the weapon builder and seeded RNG. Do not duplicate combat code.
- Keep logic separate from rendering. The death, bill and economy rules must be pure functions with unit tests.
- All new values go in the single config file. Content (POIs, chunk templates, loot, factions) is data-driven JSON.
- Use the desert assets already in the project. Add sound events to the asset manifest by id, and log a warning for any missing sound.
- Single-player first. Co-op waits for the multiplayer plan's MP3.

| # | Milestone | Acceptance checks |
| --- | --- | --- |
| X1 | Raid skeleton: a 5 by 5 map of random chunks around a fixed center drop, from a seed, loot containers, a backpack with slots and weight, an extraction zone at the drop point with a 5 s call and a 30 s pickup, a raid timer | The same seed gives the same map and loot. Every POI is reachable from the drop, which is also the extraction zone. A player can loot and extract and sees the total value. Heavy loads slow the player |
| X2 | Hub and economy: day loop, stash, trader and fence, rent every 3 days with 10% growth and a $2,000 ceiling, missed rent ends the run, save and load | A 10-day run behaves per the economy numbers. Rent due dates are correct and rent stops growing at $2,000 (payment 18, day 54). Save and load restore everything |
| X3 | Death and clinic: death as a pure function with kit loss, bill formula, debt, charity ward and loaner kit; clinic scene | The four bill examples in this doc give $250, $550, $825 and $1,050. A shortfall becomes debt. Cash under $100 waives the bill and adds a wound. Death never ends the run. The stash is untouched |
| X4 | Wounds and treatment: wounds persist after extraction, treatment costs at the clinic | Wounded zones carry to the next raid. Treatment prices match the table. Dying wounded raises the bill |
| X5 | Hazards: heat with armor multipliers, shade, water, time of day, then sandstorms | Heat rates per armor tier match the table. The pickup is cancelled 3 minutes after storm onset. Storm lowers noise radii by 50% |
| X6 | Factions and enemy behavior: five factions, morale and surrender, reinforcements, enemy loot | Each faction matches its table row. Surrender changes Professionalism as described. A second alarm spawns a larger wave |
| X7 | POI system: the 8-POI pool, random placement of one of each type, the 7 by 7 grid and rings, extraction site types, bosses, rumors, unlocks by trader level | POIs unlock by trader level. No raid has two of the same POI. Each boss drops its guaranteed item. The five extraction sites generate valid layouts and the fast pickup works |
| X8 | Progression: trader levels, stash and backpack upgrades, gear insurance | Upgrades cost and apply as listed. Insurance unlocks at trader level 3 and covers up to 2 items. An insured lost item returns next day |
| X9 | Balance harness: bots play thousands of runs headless and report | A careful bot reaches day 30 in at least 50% of 1,000 runs. A reckless bot (always heads for the highest-tier POI, no healing) is evicted before day 15 in at least 80%. No dominant single strategy. Net income per cycle stays positive for a careful bot after rent reaches the $2,000 ceiling |
| X10 | Co-op: shared pool, gear bag recovery, scaling, server-side loot | No item can be duplicated. A rescued gear bag returns its items. Rent scales as listed |

**Sound and art notes.**

- Add event ids for heat warnings, wind and sandstorm loops, clinic and cash sounds. The sound list has no verified CC0 wind or sandstorm loop, so search Freesound with the license filter set to CC0, or record one.
- Use the same filter pass as the other art so the desert packs look consistent.

**Done means** each acceptance check passes, single-player behavior outside this mode is unchanged, and the milestone's rules are covered by tests.

## Decisions and risks

All decisions are confirmed, and the main risk now is that a $2,000 rent ceiling reached by day 54 demands strong late-game income, so the balance harness matters more than ever.

**Confirmed decisions.**

1. **Map layout.** The extraction zone is the drop point at the center. Every raid is a round trip, and the chunks around the center are randomly generated.
2. **Rent.** It starts at $400, grows 10% every rent cycle (every 3 days) and stops at $2,000, reached at payment 18 on day 54. I read "10% per day" as per rent cycle, because that is what the 4% was. If you want it to grow every single day, say so and I will change the schedule.
3. **Loaner kit and charity ward.** Kept as they are. They protect a broke player from being locked out.
4. **Missed rent.** It ends the run, with no grace rule.
5. **One raid per day.** Kept for now.
6. **Gear insurance.** Included as a standard unlock at trader level 3.

**Risks and how this design handles them.**

- **Hard ceiling.** $2,000 every 3 days is about $670 a day. Only tier 3 and 4 POIs pay that, so a forever run needs good gear and the nerve to use it. If the harness shows nobody survives past day 54, lower the ceiling or raise late POI payouts.
- **Death spiral.** Bills of $250 to $1,200 against $400 to $2,000 rent can bankrupt a player after two deaths. The loaner kit, the charity ward, the calm inner ring around the extraction zone, gear insurance and the $1,200 bill cap are the safety net. The balance harness (X9) is the real test, so do not skip it.
- **Defending the extraction.** Because every raid ends at the center, the 30-second pickup can turn into a predictable camp or a trivial step. The five site types, the flare drawing varied squads and a tunable wait are the levers.
- **Round-trip tedium.** Walking back to the center every raid can drag. Keep the trip to 60 to 90 seconds, and let the Oasis and Smuggler Camp give relief along the way.
- **Map generation quality.** Random chunks can produce boring, blocked or unfair maps. The generator validates reachability, uses hand-built POI templates and re-rolls bad seeds. Test thousands of seeds headless before tuning anything else.
- **POI luck.** A tier 4 POI beside the extraction site can feel unfair. The ring 1 limit helps, and the forecast and rumors give players a way to prepare.
- **Inventory complexity.** A grid inventory is a large UI job. This design uses slot counts and a list, which is much cheaper.
- **Economy inflation.** Loot values can climb faster than rent. Keep all prices in config, cap loot value per POI, and review the harness results after each new POI.
- **Information overload.** Heat, noise, weight, wounds and weather are many meters. Show only heat and the body diagram by default, and surface the rest through icons.
- **Performance.** An open map is larger. Simulate only chunks near the player and cap active enemies near 30, so raids stay smooth.

**Suggested first step.** Give Claude Code this doc and ask it to start with X1 only. It is the smallest slice that proves the loop: enter, loot, extract, see the value.

## Implementation status

Built: X1 to X9 in full, X10 as rules only. Play it from the menu: **Desert extraction**.

**Where things are.** Numbers: `CONFIG.extraction` in `src/config.ts`. Content: `src/data/extraction/` (loot, chunk templates, POIs, sites, factions, bosses, weather). Rules as pure functions: `src/logic/extraction/` (`raidMap`, `run`, `economy`, `items`, `loot`, `hazards`, `enemies`, `coop`, `harness`). Scenes: `RaidScene` (built on the mission scene, so combat, armor, noise, AI and morale are the base game's) and `ExtractionHubScene` (the walkable town, on `WalkScene`) with the building windows in `src/ui/extractionHub.ts`. Tests: `tests/extraction.test.ts`, `tests/extraction2.test.ts`.

**Raid keys.** E search / call the pickup (hold), arrows and Space to move loot, Enter take all, H drink, U bandage, F fast pickup, M map, Esc twice to abandon (counts as dying).

**Scripts.** `npx tsx scripts/extraction-harness.ts 1000` runs the balance checks (all four pass). `npx tsx scripts/harness-trace.ts careful` prints one bot run day by day. `npx tsx scripts/raid-stats.ts` checks map generation and loot per POI against the ranges above.

**Where it differs from this document.**

- **No rent (after playtesting).** A new player should be able to die a lot without losing the run, so the landlord is gone: the run never ends. Dying still costs the kit you took in and a clinic bill; what you cannot pay becomes a debt that does not grow, and half of every sale goes to it until it is paid. Everything in Day cycle and the hub, Death and the X2 checks about rent, eviction and the rent ceiling no longer applies, and neither does squad rent in Co-op. The balance harness now measures progress (trader level by day 30, net worth, deaths) instead of survival.
- **You see the whole screen**, all round you, not a vision cone: out in the open there is little to hide behind, and walls still block sight. The weather decides how far: clear days reach past the screen, heat shimmer, wind and dust haze cut it (a new **Dust haze** weather), dust gusts roll in on windy, dusty and scorching days, and a sandstorm drops it to 6 tiles. Guards see less in the same proportion. Night still uses the flashlight rules. Numbers: `extraction.visibility` in the config.
- The sand uses the desert pack's light sand tiles from its own lightly graded copy of the sheet, tinted by the time of day.

- The map is bigger than designed: 9 by 9 chunks of 64 tiles (576 tiles across, about 50 s walking from the centre to the edge). Only the chunks around you exist in the game at a time: the 3 by 3 around you are built (art, walls, crates, squads) and anything more than two chunks away is released. Calm, unhurt guards go back into the map data and come back when you return; the dead leave their body. The first 3 raids are still 5 by 5. Sizes are `raid.grid`, `raid.chunkTiles`, `raid.loadChunks` and `raid.unloadChunks` in the config.
- Loot out in the open is in **outposts**, not crates in the sand: a shack or two behind sandbags with 2 to 3 crates and a few guards from the ring's factions (chance per chunk rises with the ring, `outposts` in the config). The landing site has a supply shed with a few common crates.
- Raids have their own look: no city light map, a warm grade, and the sand tinted by the time of day (`look` under `extraction` in the config).
- Extracting leaves you in the hub for the evening (sell, treat, restock) until you sleep; dying ends the day at once.
- **Redwell is a walkable town**, not a set of menu screens. You walk the square (WASD) and press E at a building to open its window: Home (sleep or rest, upgrades, debt), Stash & kit, Notice board (forecast and rumors), Trader, Fence stall (dim on days he is away), Gunsmith, Clinic and the Town gate. Insurance is picked at the gate, where you pay it on the way out, and the town pump fills your canteens. In the morning you start by your door; back from a raid you come in through the gate. Layout: `TOWN_LAYOUT` in `src/data/places.ts`.
- Heat at 50 reduces the sprint bonus (there is no stamina meter in the game).
- The balance harness plays raids in the abstract: its death risk per POI is a model in `CONFIG.extraction.harness`, with reckless play at 2.5 times the careful risk. Everything else it uses (loot tables, trader, bills, debt) is the real code. Its checks: careful bots reach trader level 3 by day 30 in at least half the runs, careful play ends richest, reckless bots die at least twice as often, and even reckless bots keep climbing the trader levels.
- Co-op (X10) is the server-side rules only: the downed timer, the gear bag and an item ledger that refuses duplicates. Networked play waits for MULTIPLAYER.md's MP3.
- The heat warning, wind, sandstorm, clinic and flare sounds have no recordings yet. They log a warning when played (listed in `PENDING_RECORDINGS` in `src/data/sounds.ts`).
