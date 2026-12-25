# Weapons and Armor Reference

Nov 28, 2026 · @Sajeev

## Rules and stats

There is **one gun**. The player carries two of them, a **primary** and a **secondary** (keys 1 and 2, Q swaps), and builds each from the same parts: any action, any chambering, any barrel, any stock. Whether a build ends up a pocket pistol, a carbine, a sniper rifle or a buckshot machine gun depends only on the parts. Owning a part lets both guns use it, and so does owning a cosmetic. Nothing ties a slot to a kind of gun: two rifles, two shotguns or two pistols are all fine, and the cost is weight (see Weight below).

Almost anything goes: a 9mm in a 16 in barrel, a rifle round in a 4 in barrel, 12 gauge through a belt-fed full-auto. **Bad ideas are allowed and the physics punishes them**: velocity, range and noise compare the barrel with the round's own reference barrel, weight and length come from the parts, and ammo cost comes from the round. Only what cannot physically work is refused:

- A **revolver cylinder** (a magazine) takes pistol rounds and shells, not rifle rounds.
- A **belt box** needs an automatic action (full-auto, high-rate or select-fire).
- A **bullpup** needs a stock for the action to sit in.
- A **magazine in the grip** needs a pistol-sized round (9mm, .45, 5.7, 10mm, .44), and a compact grip then only fits magazines of 10 rounds or fewer.
- A **revolver cylinder** does not fit inside the grip: front, bullpup or top only.
- The gun can be at most **42 in** long.

A gun's final stats are the baseline, plus the caliber and ammo variant, plus every part, plus barrel length and overall length. Percentage modifiers on the same stat add together (a -10% and a +5% make -5%), then apply to the baseline once. The exception is Noise: reductions multiply (a 35% cut and a 50% cut leave 32.5% of the baseline), and noise never drops below 10% of the caliber's base value. All values are tunable and live in `src/data/weaponParts.ts`, `src/data/calibers.ts` and `src/config.ts`.

| Stat | Meaning | Unit |
| --- | --- | --- |
| Rate | Shots per minute while the trigger is held | RPM |
| Spread | Width of the bullet cone, narrower is more accurate | degrees |
| Recoil | Cone widening added by each shot, recovering over time | degrees per shot |
| Sway | Constant aim wobble; arm wounds multiply it | degrees |
| Range | Distance at which bullets stop being effective | tiles |
| Noise | Radius in which enemies hear a shot | tiles |
| Flash | Radius at which the muzzle flash is visible in the dark | tiles |
| Handling | How fast the gun turns and settles; 100% is baseline | % |
| Ready | Time to raise the gun after drawing or sprinting: 0.1 s + 0.11 s per kg | seconds |
| Mag | Rounds held before reloading | rounds |
| Reload | Time to swap a magazine | seconds |
| Weight | Slows the player all mission: the weight of **both guns you carry** above 4.5 kg costs 2% move speed per kg (never below half speed). A rifle and a pistol (about 4.6 kg) are about free; two rifles cost about 5%; a belt-fed shotgun and a rifle about 10%. A gun you drop stops counting. | kg |
| Pellets | Projectiles per shot (shells); each is its own hit | count |
| Cost | Purchase price; the pawn shop buys parts back at 40% | dollars |

**The bare gun** is a 0.6 kg receiver: Spread 5.0 from a 4.5 in barrel (longer barrels tighten it), Recoil 2.0 and Sway 1.5 with a fixed stock (+20% each with no stock), Flash 10 tiles, Settle 0.15 s, and 280 RPM for semi-auto on select-fire actions. Weight is the receiver, the barrel (kg per inch from its profile) and every part; the chambering kit carries most of it, because a rifle round needs a bigger bolt and receiver than a pistol round.

**One base gun.** Every gun in the game, yours, the enemies' and the trader's, is the same base gun with parts swapped: a plain semi-auto 9mm with its standard barrel cut to 4.5 in, no stock, a standard grip and a 15-round magazine. Enemy guns are written as recipes on it (`src/data/enemyLoadouts.ts`).

**Starting gun.** A new run carries one gun: the pistol build below (the base gun) in the primary slot, with 100 rounds of 9mm FMJ. The secondary slot is locked. Buying it at the workbench ($500, `CONFIG.shop.secondarySlot`) puts a second pistol build in it, and nothing else. The three parts the rifle needs beyond the pistol's (the 5.56x45mm chamber $200, the fixed standard stock $100 and the Standard 30 magazine $40) are sold at the workbench like any other part, slot or not: $340 turns either gun into the rifle below, and 5.56 ammo is bought separately. Runs saved before the slot existed keep both guns and those parts. Single maps from the menu and the firing range still give a rifle primary and a pistol secondary.

|  | Rifle build ($340 of parts on the pistol) | Pistol build (the base gun: the starting primary) |
| --- | --- | --- |
| Build | Semi-auto, 5.56mm, standard barrel cut to 16 in, fixed stock, standard grip, 30-round magazine, iron sights | Semi-auto, 9mm, standard barrel cut to 4.5 in, no stock, standard grip, 15-round magazine, iron sights |
| Rate | 280 RPM | 280 RPM |
| Spread | 4.0 | 5.0 |
| Recoil | 2.0 | 2.4 |
| Sway | 1.5 | 1.8 |
| Length | 29 in | 10.5 in |
| Handling | 98.5% | 115% |
| Ready | 0.49 s | 0.21 s |
| Reload | 2.2 s | 1.6 s |
| Weight | 3.56 kg | 1.02 kg |

A gun with a stock, or 20 in or longer, is carried and drawn like a rifle; anything else like a pistol. That only changes how it looks and sounds, never a rule.

**Ammo between the two guns.** Each gun takes the rounds you own of what it loads. If both guns load the same caliber and variant they split it (the primary takes the odd round), and what is left in both comes home together. Without the secondary slot the primary takes all of its ammo.

**Economy assumptions** (so part prices make sense): an early contract pays about $300 to $700, the first rent is $800 on day 3 and rises 35% every 3 days, and a typical week brings in about $3,000. Cheap parts cost $20 to $150, mid-range $150 to $500, premium $500 to $1,500, and endgame parts more. Ammo is priced per round (per shell for shotguns) and should be a real, visible cost of every mission.

## Calibers

Any chambering fits any gun. A caliber's **family** (rifle, pistol or shotgun) says which reference barrel its numbers are measured from and which box it comes in; its **class** says how many fit in a magazine. Cartridge names here are generic designations; use original names for enemy weapon presets in the shipped game.

**Damage.** A hit does **power x velocity / 100** damage. **Power** is the bullet's weight and build (per pellet for shells); **velocity** is its muzzle speed in m/s, which grows with barrel length (see barrel length). Armor slows the bullet before the damage is worked out (see the armor rules). Velocity and damage here assume the family's reference barrel. Speed is how fast the bullet crosses the screen, scaled by velocity.

| Caliber | Family (reference barrel) | Class | Power | Velocity (m/s) | Damage | Speed (tiles/s) | Range | Noise | Recoil | Price per round |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5.7x28mm | Pistol (4.5 in) | Standard | 25 | 600 | 150 | 85 | 16 | 10 | 0.70 | $1.80 |
| 5.56x45mm | Rifle (16 in) | Intermediate | 40 | 900 | 360 | 95 | 24 | 16 | 1.00 | $1.20 |
| 7.62x39mm | Rifle (16 in) | Intermediate | 60 | 730 | 438 | 78 | 22 | 17 | 1.25 | $1.40 |
| .300 Blackout | Rifle (16 in) | Intermediate | 50 | 670 | 335 | 85 | 20 | 14 | 0.95 | $1.80 |
| 7.62x51mm | Rifle (16 in) | Full-power | 75 | 830 | 623 | 105 | 34 | 20 | 1.70 | $2.60 |
| 9mm Luger | Pistol (4.5 in) | Standard | 50 | 360 | 180 | 55 | 14 | 9 | 1.00 | $0.80 |
| .45 ACP | Pistol (4.5 in) | Standard | 80 | 255 | 204 | 40 | 12 | 8 | 1.20 | $1.20 |
| 10mm Auto | Pistol (4.5 in) | Heavy | 60 | 400 | 240 | 60 | 15 | 11 | 1.50 | $1.50 |
| .44 Magnum | Pistol (4.5 in) | Heavy | 100 | 420 | 420 | 70 | 17 | 14 | 2.20 | $2.50 |
| 12 gauge | Shotgun (18 in) | Shell | 30 per pellet | 400 | 120 | 60 | 10 | 18 | 1.90 | $1.50 |

**What damage does.** A head, chest or stomach hit needs 100 damage to count: to kill, or to count as a gut shot. That holds on bare skin too. Every bullet clears it, so an unarmored head or chest hit from a real bullet always kills; buckshot, slug and flechette pellets clear it as well, even from a 6 in sawn-off. Birdshot pellets and breaching powder do not: a vital hit from one leaves a torso wound (bleeding, no sprinting) instead of killing. Armor can bring any hit under 100, and then it holds and leaves a bruise. A limb hit's wound severity comes from its damage: under 200 is 1 (light bleeding, small penalty), under 380 is 2, and 380 or more is 3 (heavy bleeding, large penalty). An armored limb hit under 40 damage is stopped with no wound.

**Magazines** list their capacity in standard rounds. Intermediate rifle and standard pistol rounds fill it; full-power rifle and heavy pistol rounds hold two thirds as many; 12 gauge shells hold a quarter (rounded down, at least 1). So a Standard 30 holds 30 rounds of 5.56 or 9mm, 20 of 7.62x51 or .44 Magnum, and 7 shells; a belt box holds 25 shells. A revolver cylinder holds 6 standard rounds, or 5 heavy rounds or shells, and is loaded a round at a time. It is a magazine like any other, so any action works it at its own rate (a pump-action revolver shotgun, a full-auto revolver), and it sits in front of the trigger, behind it in a bullpup, or on top above the barrel.

The .45 ACP is natively subsonic and has no separate subsonic variant.

## Ammo variants

Every caliber can be bought in several variants. Price per round is the caliber's price multiplied by the variant's multiplier. A box is 30 rounds of a rifle caliber, 50 of a pistol caliber, or 25 shells. Changing the chambering loads that caliber's default (FMJ, or buckshot for 12 gauge) if the old variant is not made for it.

| Variant | Price multiplier | Effect |
| --- | --- | --- |
| Full metal jacket (FMJ) | x1.0 | The baseline. No changes. |
| Hollow point (HP) | x1.3 | Power +20%. Armor slows it 50% more. Limb bleeding +50%. |
| Armor piercing (AP) | x2.2 | Armor slows it 40% less. Power -20%. |
| Subsonic | x1.4 | Noise -35%. A suppressor works much better with it (see muzzle devices). Range -25%. Velocity capped at 320 m/s; .300 Blackout fires a heavier bullet (power x1.8) to make up for it. |
| Overpressure (+P) | x1.5 | Velocity +12%, Range +10%, Noise +10%, Recoil +15%. Suppressors wear 50% faster. |
| Rubber (less-lethal) | x1.8 | Any armor stops it; no lethal damage and no bleeding. A head, chest or stomach hit knocks the target down for 4 seconds. Range -50%. Counts toward Mercy. |
| Tranquilizer dart | x2.5 | Any armor stops it; no wound. A hit puts the target to sleep 3 seconds later, for 90 seconds. Noise -60%, Speed -55%, Range -45%. Counts toward Mercy. |

**Availability for bullets** (No means the variant is not sold for that caliber):

| Caliber | FMJ | HP | AP | Subsonic | +P | Rubber | Tranq |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5.7x28mm | Yes | Yes | Yes | No | No | Yes | No |
| 5.56x45mm | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| 7.62x39mm | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| .300 Blackout | Yes | Yes | Yes | Yes | No | Yes | Yes |
| 7.62x51mm | Yes | Yes | Yes | No | Yes | Yes | No |
| 9mm Luger | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| .45 ACP | Yes | Yes | No | Native | Yes | Yes | Yes |
| 10mm Auto | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| .44 Magnum | Yes | Yes | Yes | No | No | Yes | No |

**12 gauge shells.** Each shell fires its pellets in a cone around the aim (on top of the gun's spread); each pellet is its own projectile and its own hit, so one shell can wound, kill, or hit two people. Power is per pellet (the caliber's 30 times the shell's multiplier). One shell is one round of ammo. Chokes on the muzzle tighten or widen the cone.

| Shell | Price multiplier | Pellets | Cone | Power per pellet | Effect |
| --- | --- | --- | --- | --- | --- |
| Buckshot (default) | x1.0 | 8 | 9° | 30 | 8 pellets in a wide cone. Deadly up close, falls off fast, armor stops pellets easily. |
| Birdshot | x0.6 | 20 | 13° | 6 | 20 weak pellets. Rarely kills: wounds arms and legs and spoils aim. Any armor shrugs it off. Range -30%. |
| Slug | x1.6 | 1 | 0° | 111 | One heavy lead slug: hits harder than any rifle round, goes into armor well. Range +60%, recoil +15%. |
| Flechette | x2.4 | 10 | 6° | 29 | 10 steel darts in a tight cone. Armor slows them half as much. Range +20%. Expensive. |
| Rubber buckshot | x1.5 | 6 | 10° | 30 | 6 rubber balls. Never lethal; head, chest or stomach hits knock down. Any armor stops them. Range -40%. |
| Breaching round | x2.0 | 1 | 0° | 20 | Blows a closed door open. Crumbles to powder after a tile or so: weak against people, useless against armor. Loud. |

A breaching round that hits a closed door blows it open (and is loud); it crumbles to powder after a tile or so.

**Example:** 30 rounds of 5.56mm FMJ cost $36. The same box of armor piercing costs $79. A 25-round belt of buckshot costs $37.50, so a buckshot machine gun burns through cash as fast as it burns through people.

## Slots

The gun is one receiver with ten part slots and a set of cosmetic slots. Enemy guns are built from the same slots and parts.

| Slot | What it is | What it controls |
| --- | --- | --- |
| Action | The mechanism that cycles the gun | Rate and fire mode |
| Chambering | The bolt, bore and receiver sized for a round | Caliber, and therefore power, velocity, noise, range, ammo cost and most of the weight |
| Barrel | The barrel profile, cut on the bench to any length it allows | Velocity (and so damage), range, spread, noise, weight and length |
| Stock | What goes against the shoulder, or nothing | Sway, recoil, handling, length; a stock makes it a long gun |
| Grip | The grip module | Sway, recoil, handling, reload speed, the largest magazine it fits |
| Magazine | What feeds the gun | Capacity, reload time and balance |
| Muzzle | A device on the end of the barrel | Noise, flash, recoil, pellet cone and length |
| Optic | The sight | Aim zoom (how far the camera looks along your aim) and settle time |
| Underbarrel | A grip or bipod under the front | Sway, recoil, bipod stability |
| Rail | A laser or light | Hip-fire spread, aim dot, lighting |
| Cosmetics | Finish, furniture, sling, charm, engraving, wraps, wear | Appearance only |

## Parts

Weights are what the part adds to the 0.6 kg receiver; a barrel also weighs its profile's kg per inch. Starter parts are owned from day 1 and cannot be sold.

**Action**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| Semi-auto (starter) | 280 RPM. One shot per pull. | 0 | Owned |
| Burst | 3-round bursts at 850 RPM, 0.32 s between bursts. Recoil +20%. | +0.1 | $320 |
| Full-auto | 650 RPM. Recoil builds +35% over sustained fire, spread +20% while holding the trigger. | +0.2 | $850 |
| High-rate auto | 950 RPM. Recoil builds +55% and spread +35% while holding the trigger. Empties anything fast. | +0.15 | $950 |
| Select-fire | Toggle (B) between semi-auto 280 RPM and full-auto 650 RPM. | +0.3 | $1,400 |
| Bolt-action | 50 RPM. Spread -45%, range +30%, recoil +50%, handling -10%. | -0.2 | $450 |
| Pump-action | 75 RPM, worked by hand between shots. Spread -10%, recoil -5%. Never jams on odd loads. | +0.2 | $300 |
| Heavy semi-auto | 150 RPM. Range +20%, spread -15%, recoil +40%, handling -6%. Built for big rounds. | +0.6 | $900 |

**Chambering**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| 5.56x45mm (starter) | Light and fast. | +0.9 | $200 |
| 7.62x39mm | Heavier bullet, harder hits, more recoil. | +1 | $200 |
| .300 Blackout | Quiet with subsonic ammo and short barrels. | +0.9 | $240 |
| 7.62x51mm | Full-power: long range, big recoil. Magazines hold two thirds as many. | +1.3 | $350 |
| 9mm Luger (starter) | Cheap and balanced. A long barrel wrings a little more out of it. | 0 | Owned |
| .45 ACP | Naturally quiet, heavier hits, slow bullet. | +0.05 | $120 |
| 5.7x28mm | Light recoil, good armor penetration, pricey ammo. | 0 | $260 |
| 10mm Auto | Hot pistol round. Magazines hold two thirds as many. | +0.1 | $200 |
| .44 Magnum | Massive recoil. Magazines hold two thirds as many. | +0.2 | $320 |
| 12 gauge | Shells: buckshot, birdshot, slugs, flechettes, rubber, breaching. Magazines hold a quarter as many. | +1.1 | $300 |

**Barrel**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| Match short profile | 3.5 to 10 in. Spread -6%. | +0.05 | $260 |
| Standard profile (starter) | Any length from 2.5 in (a pocket pistol) to 20 in (a rifle). Both guns start on it, so either can be cut to anything in that range. | 0 | Owned |
| Heavy profile | 10 to 20 in, thicker walls. Range +3%, spread -8%, recoil -5%. | +0.2 | $240 |
| Precision profile | 14 to 26 in: the only barrel that goes past 20 in. Spread -6%. | +0.2 | $520 |

**Stock**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| None (starter) | Held in the hands like a pistol. Sway +20%, recoil +20%. Short and light. | 0 | Owned |
| Brace | Sway +8%, recoil +10%. 4 in. | +0.25 | $110 |
| Skeleton | Sway +12%, recoil +10%, handling +8%. 7 in. | +0.4 | $60 |
| Folding | Sway +6%, recoil +8%, ready -0.1 s. Move speed +4% while not aiming. 7 in. | +0.6 | $150 |
| Fixed standard (starter) | The baseline. 7 in. | +0.8 | $100 |
| Padded recoil | Recoil -25%, sway -8%, handling -6%. 8 in. | +1.3 | $240 |
| Heavy precision | Sway -25%, recoil -18%, handling -12%. 9 in. | +1.6 | $320 |

**Grip**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| Standard (starter) | The baseline. | 0 | Owned |
| Compact | With the magazine in the grip, fits magazines up to 10 rounds. Handling +6%, sway +6%. | -0.08 | $60 |
| Competition | Recoil -18%, sway -12%, handling -6%. | +0.35 | $220 |
| Ergonomic | Sway -4%. The sway penalty from arm wounds is 25% smaller. | +0.05 | $140 |
| Two-hand | Sway -15%, ready +0.1 s. | +0.2 | $180 |
| Flared magwell | Reload -20%. | +0.05 | $90 |

**Magazine**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| Flush 10 | 10 rounds, 1.4 s. Handling +4%. | +0.1 | $15 |
| Standard 15 (starter) | 15 rounds, 1.6 s. | +0.15 | Owned |
| Quick-release 15 | 15 rounds, 1.25 s. | +0.17 | $70 |
| Standard 20 | 20 rounds, 1.9 s. | +0.2 | $30 |
| Standard 30 (starter) | 30 rounds, 2.2 s. | +0.3 | $40 |
| Quick-pull 30 | 30 rounds, 1.65 s. | +0.33 | $90 |
| Extended 40 | 40 rounds, 2.6 s. Handling -3%. | +0.45 | $60 |
| Dual clamp (2 x 30) | 2 x 30: 1.0 s swap to the second magazine, then 2.2 s. Handling -5%. | +0.75 | $140 |
| Drum 50 | 50 rounds, 3.2 s. Handling -8%, sway +6%. | +0.8 | $320 |
| Drum 75 | 75 rounds, 3.8 s. Handling -10%, sway +10%. | +1.5 | $380 |
| Belt box 100 | 100 rounds, 5.5 s. Automatic actions only. Handling -18%. | +2.3 | $700 |
| Revolver cylinder | 6 pistol rounds, 5 big ones or shells, loaded by hand: 2.8 s full, 0.6 s a round. Spread -12%, recoil +45%. Pistol rounds and shells only. Front, bullpup or top; never in the grip. Fires at the action's own rate. | +0.4 | $420 |

**Muzzle**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Flash hider | Flash -80%. 2 in. | +0.1 | $60 |
| Compensator | Recoil -20%, noise +10%. 2 in. | +0.12 | $90 |
| Muzzle brake | Recoil -30%, noise +18%. 2.5 in. | +0.2 | $120 |
| Weighted muzzle | Sway -8%, recoil -5%. 1 in. | +0.15 | $60 |
| Full choke | Shells: pellets spread 40% less, range +10%. 1.5 in. | +0.1 | $80 |
| Spreader choke | Shells: pellets spread 50% wider, range -15%. 1.5 in. | +0.1 | $80 |
| Compact suppressor | Noise -50% (-70% subsonic), flash -85%, range -3%. Lasts 300 shots. 3 in. | +0.25 | $300 |
| Suppressor | Noise -68% (-87% subsonic), flash -90%, range -5%, speed -3%. Lasts 450 shots. 5 in. | +0.4 | $500 |
| Heavy suppressor | Noise -80% (-95% subsonic), flash -95%, range -8%, speed -5%. Lasts 800 shots. 8 in. | +0.9 | $900 |
| Bayonet | Silent melee stab (V) at close range; an instant kill from behind. | +0.2 | $60 |

**Optic**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| Iron sights (starter) | Settle 0.15 s. The baseline. | 0 | Owned |
| Night sights | Settle -10%. Glow in the dark, so you can aim in a blackout. | +0.02 | $90 |
| Red dot | Settle -15%. | +0.08 | $100 |
| Reflex | Settle -20%. Spread -5% while moving. | +0.1 | $160 |
| Holographic | Settle -25%. Spread -8% while moving. | +0.2 | $180 |
| 2x scope | Aim zoom +20%, settle +10%, spread -5%. | +0.3 | $240 |
| 4x scope | Aim zoom +40%, settle +25%, handling -3%. | +0.5 | $520 |
| 8x scope | Aim zoom +80%, settle +50%, handling -8%. Narrower side view while aiming. | +0.7 | $900 |
| Thermal | Aim zoom +30%, settle +30%. Shows enemies through smoke and in the dark. | +0.9 | $2,400 |

**Underbarrel**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Vertical foregrip | Sway -10%, recoil -8%, handling -4%. | +0.2 | $40 |
| Angled grip | Sway -6%, recoil -5%, handling +4%. | +0.15 | $50 |
| Bipod | Sway -40% and recoil -20% after standing still for 1 s. Handling -6%. | +0.4 | $160 |

**Rail**

| Part | Effects | Weight (kg) | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Laser | Spread -10% from the hip. Draws an aim dot that enemies within 6 tiles can see. | +0.05 | $100 |
| Flashlight | Lights a cone ahead. Enemies spot you from 8 tiles in the dark. | +0.12 | $55 |
| Laser and light module | Laser and flashlight. | +0.15 | $140 |

## Layout and length

The magazine sits in one of four places:

- **Front** (the long-gun default): in front of the trigger.
- **Bullpup**: behind the trigger, the action inside the stock, so the same barrel makes a much shorter gun. Needs a stock.
- **Top**: lying flat along the top of the receiver, sights raised above it. Shorter than front and a little steadier, but awkward and slow to reload. Fits any round.
- **Grip**: up the pistol grip, like a handgun or a compact SMG. Short and quick to reload. Needs a pistol-sized round, and is where a compact grip's 10-round limit applies. A stockless pistol-round gun starts this way.

Fitting a part the layout cannot take (taking the stock off a bullpup, a rifle round in a grip-magazine gun, a revolver cylinder in the grip) moves the magazine to the front, and says so. A rifle round in a revolver cylinder swaps the cylinder for the biggest magazine you own that takes it.

- **Overall length (OAL)** = receiver (from the layout) + barrel + muzzle device + stock.
- **Ballistics use barrel length alone.** Velocity, range, spread and noise come from the barrel, so a bullpup keeps a long barrel in a short gun.
- **Handling from length:** Handling is 100%, minus 1.5% per inch of OAL over 28 in, or plus 1% per inch under 28 in (up to +15%). A stockless 4.5 in handgun with the magazine in the grip is 7.5 in long and gets the full +15%.
- **Maximum OAL is 42 in.** The barrel slider stops at the longest barrel that fits. Fitting a longer muzzle device or stock, or moving the magazine somewhere longer, cuts the barrel to fit, and says so.

| Layout | Receiver | OAL (16 in barrel, fixed stock, no muzzle) | Reload | Sway | Recoil | Handling | Needs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Front | 6 in | 29 in | Baseline | Baseline | Baseline | Baseline | - |
| Bullpup | 0 in | 23 in | +20% | -20% | -10% | Baseline | A stock |
| Top | 3 in | 26 in | +30% | -10% | Baseline | Baseline | - |
| Grip | 3 in | 26 in | -10% | Baseline | Baseline | +3% | A pistol round (not a revolver cylinder) |

A revolver cylinder takes the layout's reload change like any magazine: on top it is 30% slower to load, both the full reload and each round.

**Worked example:** the same 20 in barrel with a fixed stock and no muzzle. As a bullpup the OAL is 27 in, Handling +1%, with the bullpup's slower reload and steadier aim. With the magazine on top it is 30 in. In front the OAL is 33 in and Handling is -7.5%. The ballistics are identical.

## Barrel length

**Velocity.** Muzzle velocity follows v ~ 1 - e^(-L/k), scaled so the family's reference barrel gives the caliber's listed velocity: k = 6 in for rifle rounds (16 in reference), 2 in for pistol rounds (4.5 in) and 3 in for shells (18 in). Most of the speed comes in the first few inches, so cutting a long barrel costs little and cutting a short one costs a lot. A 5.56 gives about 710 m/s from 8 in, 900 from 16 in and 955 from 26 in, but only about 510 m/s from a 4.5 in pistol barrel. A 9mm gains only about 12% going from 4.5 in to 16 in. Velocity sets damage, so it decides what armor a round gets through.

**Range** scales with the velocity the barrel gives, and again by 0.3 x ln(barrel / reference) (between -40% and +40%): a longer sight radius and a steadier bullet.

**Noise** rises by 0.3 x ln(reference / barrel) (between -10% and +50%): a rifle round from a short barrel is very loud, a pistol round from a long one a little quieter.

**Spread** comes from the absolute length:

| Barrel | 2.5 in | 4.5 in | 8 in | 12 in | 16 in | 20 in | 26 in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Spread | +20% | Baseline | -8% | -14% | -20% | -28% | -40% |

**Distance** does not slow bullets: fights are close-quarters, so a round hits as hard at the end of its range as at the muzzle. Range is still where it stops being effective.

The workbench shows the gun as a picture with a label on every part (click one to see its options), drawn from the parts (a short stockless build reads as a pistol, a stocked long one as a rifle), the barrel slider with live readouts for velocity, damage, OAL and Handling, and the Front / Bullpup / Top / Grip choice (a layout the gun cannot take is greyed out, with the reason).

## Cosmetics

Cosmetics change appearance only and never affect stats. Bought once, they can be worn on both guns. Some are locked until the run reaches a number of days survived.

| Slot | Options | Cost |
| --- | --- | --- |
| Finish | Matte black (default), stainless, desert tan, olive drab, urban gray, two-tone, arctic white | $0 to $40 |
| Finish (patterned) | Woodland camo, desert camo, urban digital camo, gloss red | $30 to $50 |
| Finish (luxury) | Gold plating, unlocked at 50 days survived | $600 |
| Furniture | Black polymer (default), rubber, walnut wood, laminate, carbon fiber | $0 to $150 |
| Sling | None, paracord lanyard, single-point, two-point, bungee | $0 to $30 |
| Charm | Dog tag, rabbit's foot, past-due notice, challenge coin, pine air freshener | $5 to $25 |
| Engraving | Name plate, custom text | $25 to $40 |
| Wraps | Grip tape, handguard wrap in any color, magazine pull-tabs, coloured base plate | $5 to $15 |
| Wear | Factory fresh or worn edges | $0 |

**Old saves.** Runs, presets and range builds from before the rifle and pistol became one gun load with the rifle as the primary and the pistol as the secondary; every old part becomes the shared part that replaced it (a pistol brace becomes the Brace stock, pistol sights become optics, the rifle's underbarrel laser and light move to the rail).

## Melee weapons

One melee slot, beside the two gun slots. No ammo. Every run starts with the knife in it; the others are bought at the workbench (Melee tab) and sold at the pawn shop. Single maps carry the knife; the firing range bench lets you carry any of them.

**Using it.** Press 3 to put your gun away and hold the melee weapon, then shoot (left click, RT) to swing. Swap (Q, pad Y) cycles primary, secondary and melee. V (pad B) swings it at any time without putting your gun away; if the gun in your hands has a bayonet, V stabs with that instead. A swing hits the nearest guard or dog in reach in front of you.

**What a swing does.**

- From behind, or on someone already down, stunned, asleep, tied up or giving up: a lethal weapon kills; a blunt one knocks them out cold (they can be tied up or dragged, and a colleague who finds them can shake them awake).
- From the front: a lethal weapon cuts one body zone, picked along a line from you across their body like a bullet's (head and chest kill, limbs wound); armor stops it if it would slow a round by at least the weapon's pierce. A blunt weapon knocks them down for a moment; hit them again while they are down to knock them out.
- A raised riot shield stops any swing from the front.
- Blunt weapons never kill, however often they land.

| Weapon | Price | Kind | Reach | Swings/s | Noise | From the front | From behind |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Knife | $40 (start) | Lethal | 30 px | 1.8 | 0.5 tiles | Severity 2 cut; tier 2 armor and up stops it | Kill |
| Machete | $160 | Lethal | 42 px | 1.1 | 1.5 tiles | Severity 3 cut, heavy bleeding; tier 3 armor and up stops it | Kill |
| Baton | $90 | Knocks out | 38 px | 1.3 | 1.5 tiles | Down 2.5 s | Out cold 60 s |
| Sap | $140 | Knocks out | 26 px | 2.0 | 0.5 tiles | Down 0.8 s | Out cold 90 s |

Stats live in `src/data/melee.ts`; the rules in `src/logic/melee.ts`.

## Armor rules

There is one armor piece per body zone: head, chest, arms and legs. Each piece comes in four tiers. Chest armor also covers the stomach. **Higher tiers always make the player louder and slower**, in every zone.

**How a hit works**

- Each piece has a **Slows** value (m/s it takes off a bullet) and a **Durability** (hits before it breaks).
- A bullet that hits an armored zone loses Slows x the ammo's armor multiplier of its velocity (AP x0.6, hollow point x1.5), down to zero. Rubber rounds and darts are stopped by any intact piece.
- The damage is then power x remaining velocity / 100. A head, chest or stomach hit under 100 damage is held: the zone is unharmed, but a chest or stomach hit leaves a bruise (bleeding, no sprinting). An arm or leg hit under 40 damage is stopped; above that it wounds with a severity from the damage.
- Durability drops by 1 on every hit, held or not. At 0 the piece breaks and gives no protection until repaired at the workbench for 35% of its price.
- So the same round that kills an unarmored target can be held by heavy armor: a 5.56 FMJ from a 16 in barrel (900 m/s, 360 damage) keeps 380 m/s through a tier 2 plate (152 damage, a kill) but only 220 m/s through tier 3 (88 damage, held). `scripts/simulate-armor.ts` prints this for every round and barrel.

**Speed and noise**

- **Speed penalty:** the penalties of all worn pieces add up, to a maximum of -45% move speed.
- **Noise penalty:** footstep noise radius is multiplied by 1 plus the sum of all worn pieces, to a maximum of +120%. Base footstep noise is 1 tile when sneaking, 3 when walking and 8 when sprinting.
- Weapon weight slows the player separately (see the rules section).
- Tier 3 and 4 arm armor also adds aim sway, shown in the arms table.

**What each tier holds** against a chest hit (reference barrels unless noted)

| Tier | Slows | Held | Gets through |
| --- | --- | --- | --- |
| 1 | 180 m/s | 9mm, .45 ACP and subsonic pistol rounds, pistol hollow points, all less-lethal rounds | 5.7mm, 10mm, .44 Magnum and every rifle round; 9mm +P or AP |
| 2 | 520 m/s | Tier 1, plus every pistol round except .44 Magnum AP from a 7 in barrel, .300 Blackout FMJ, rifle hollow points, 5.56 and 7.62x39 from an 8 in barrel | 5.56 and 7.62x39 FMJ, every rifle AP, 7.62x51 FMJ |
| 3 | 680 m/s | Tier 2, plus 5.56 and 7.62x39 FMJ | 5.56 FMJ from a 26 in barrel, 7.62x51 FMJ, 5.56, 7.62x39 and .300 AP |
| 4 | 1000 m/s | Tier 3, plus 7.62x51 FMJ and most AP | 7.62x51 AP; 5.56 and 7.62x39 AP from a 26 in barrel |

## Armor tiers by body zone

Speed is the move speed change and Noise is the footstep noise change for wearing the piece. Weight is for reference; the penalties are what the game applies.

**Head**

| Tier | Piece | Slows | Durability | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | Free |
| 1 | Padded cap | 180 m/s | 1 | 0.4 kg | 0% | +2% | $90 |
| 2 | Combat helmet | 520 m/s | 2 | 1.4 kg | -1% | +5% | $320 |
| 3 | Ballistic helmet | 680 m/s | 2 | 2.2 kg | -2% | +8% | $800 |
| 4 | Heavy helm with visor | 1000 m/s | 3 | 3.5 kg | -4% | +12% | $1,700 |

**Chest**

| Tier | Piece | Slows | Durability | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | Free |
| 1 | Soft vest | 180 m/s | 1 | 1.5 kg | -2% | +5% | $180 |
| 2 | Steel plate carrier | 520 m/s | 2 | 4.0 kg | -6% | +15% | $520 |
| 3 | Ceramic plate carrier | 680 m/s | 2 | 6.5 kg | -10% | +25% | $1,300 |
| 4 | Heavy assault rig | 1000 m/s | 3 | 10.0 kg | -16% | +40% | $2,800 |

**Arms**

| Tier | Piece | Slows | Durability | Weight | Speed | Noise | Aim sway | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | 0% | Free |
| 1 | Elbow pads | 180 m/s | 1 | 0.5 kg | 0% | +2% | 0% | $70 |
| 2 | Padded sleeves | 520 m/s | 2 | 1.2 kg | -1% | +5% | 0% | $240 |
| 3 | Ballistic sleeves | 680 m/s | 2 | 2.4 kg | -3% | +9% | +5% | $600 |
| 4 | Heavy arm guards | 1000 m/s | 3 | 4.0 kg | -5% | +14% | +10% | $1,300 |

**Legs**

| Tier | Piece | Slows | Durability | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | Free |
| 1 | Knee pads | 180 m/s | 1 | 0.6 kg | -1% | +3% | $80 |
| 2 | Padded leg guards | 520 m/s | 2 | 1.8 kg | -3% | +8% | $280 |
| 3 | Ballistic leg guards | 680 m/s | 2 | 3.6 kg | -6% | +15% | $700 |
| 4 | Heavy greaves | 1000 m/s | 3 | 6.0 kg | -10% | +24% | $1,500 |

**Full sets** (the same tier on all four zones)

| Tier | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- |
| 1 | 3.0 kg | -3% | +12% | $420 |
| 2 | 8.4 kg | -11% | +33% | $1,360 |
| 3 | 14.7 kg | -21% | +57% | $3,400 |
| 4 | 23.5 kg | -35% | +90% | $7,300 |

A full tier 4 set costs more than two weeks of early income and leaves the player slow and loud, so it should be a late-run choice for hard contracts, not a default.

## Example builds

Costs are for parts bought on top of the starter parts, not including ammo. They check that the numbers feel right and that the systems fit together.

| Build | Parts bought | Result | Cost |
| --- | --- | --- | --- |
| Sniper rifle | Bolt-action, 7.62x51mm kit, precision barrel cut to 25 in, heavy precision stock, 8x scope, bipod, heavy suppressor, bullpup layout | About 50 tiles of range and under 4 tiles of noise, one shot every 1.2 s, Handling a little under half of normal. Only fits under 42 in as a bullpup. | $3,600 |
| Quiet bullpup carbine | .300 Blackout kit, quick-pull magazine, holographic sight, angled grip, suppressor, bullpup layout | Short and handy; with subsonic ammo the noise is about 1.4 tiles. Subsonic ammo costs about $2.52 per round. | $1,060 |
| Kalashnikov-style rifle | Full-auto action, 7.62x39mm kit | 650 RPM, hard-hitting intermediate rounds, loud, simple and robust. | $1,050 |
| Handcannon | Heavy semi-auto, .44 Magnum kit, match short barrel at 7 in, competition grip, reflex sight, compensator, no stock | 150 RPM, ten rounds, about 455 damage (severity 3 limb wounds), ammo at $2.50 per round. | $1,950 |
| Machine pistol | High-rate auto, brace, barrel at 6 in, Standard 30 | 950 RPM, empties 30 rounds in under 2 s. | $1,060 |
| Pump shotgun | Pump-action, 12 gauge kit, full choke | 75 RPM, 7 shells, 8 pellets of 120 damage each in a 5.4° cone: one shell kills anything unarmored close up. Slugs for armor, birdshot for crowds. | $680 |
| Buckshot machine gun | Full-auto action, 12 gauge kit, belt box | 650 RPM, 25 shells: 200 pellets in under 3 s, over 6 kg, $37.50 a belt in buckshot. | $1,850 |
| 9mm carbine | 9mm kit on the carbine (a starter part) | Quiet, light recoil, cheap ammo, about 20 tiles of range, but 9mm armor penetration: steel plates hold it. A bad idea against armor, a fine one against the unarmored. | $0 |

The sniper build costs more than a full week of early income, the machine pistol and the buckshot machine gun burn ammo fast, and the quiet carbine's ammo is expensive. That is the intent: the strongest options cost real money, so the rent clock keeps pushing back.

## Balance notes and follow-ups

**Data format.** Every part is one record in `src/data/weaponParts.ts`, so adding parts needs no new code:

```ts
barrel({ id: 'bar_long', name: 'Precision profile', cost: 520, weight: 0.2, barrel: { minIn: 14, maxIn: 26, kgPerIn: 0.06 }, mods: { spread: -0.06 }, effect: '...' })
```

**Things to watch when playtesting**

- Full-auto actions may overshadow semi-auto at close range; check that ammo cost and recoil keep semi-auto competitive.
- Buckshot is very strong against unarmored targets at close range. Its limits are the short range, armor (pellets lose 40% more speed to it), the per-shell price and, on automatic actions, the weight and recoil. Raise the shell price or the armor multiplier if shotguns crowd everything else out.
- Subsonic ammo plus a suppressor gives near-silent shots. The 10% noise floor and the high ammo price are the limits; raise either if stealth becomes too easy.
- Armor piercing ammo should feel necessary against tier 3 and 4 enemies, but not mandatory against everyone.
- A full tier 4 set should rarely be affordable before about day 20.
- Enemies should wear armor tiers that scale with contract difficulty, so ammo choice matters.
