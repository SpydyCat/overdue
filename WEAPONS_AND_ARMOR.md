# Weapons and Armor Reference

Nov 28, 2026 · @Sajeev

## Rules and stats

The player owns two base weapons, a rifle and a pistol, and builds everything else from parts. A weapon's final stats are its baseline, plus the caliber and ammo variant, plus every part. Percentage modifiers on the same stat add together (a -10% and a +5% make -5%), then apply to the baseline once. The exception is Noise: reductions multiply (a 35% cut and a 50% cut leave 32.5% of the baseline), and noise never drops below 10% of the caliber's base value. All values are tunable and belong in data files.

| Stat | Meaning | Unit |
| --- | --- | --- |
| Rate | Shots per minute while the trigger is held | RPM |
| Spread | Width of the bullet cone, narrower is more accurate | degrees |
| Recoil | Cone widening added by each shot, recovering over time | degrees per shot |
| Sway | Constant aim wobble; arm wounds multiply it | degrees |
| Range | Distance at which bullets stop being effective | tiles |
| Noise | Radius in which enemies hear a shot | tiles |
| Flash | Radius at which the muzzle flash is visible in the dark | tiles |
| Handling | How fast the weapon turns and settles; 100% is baseline | % |
| Ready | Time to raise the weapon after drawing or sprinting | seconds |
| Mag | Rounds held before reloading | rounds |
| Reload | Time to swap a magazine | seconds |
| Weight | Slows the player; each kg above 3.0 kg of weapon costs 1.5% move speed | kg |
| Cost | Purchase price; the pawn shop buys parts back at 40% | dollars |

**Baseline starter weapons** (the veteran's own kit, owned from day 1):

|  | Starter rifle | Starter pistol |
| --- | --- | --- |
| Build | Semi-auto, 5.56mm, 16 in barrel, fixed stock, 30-round magazine, iron sights | Semi-auto, 9mm, 4.5 in barrel, standard grip, 15-round magazine, iron sights |
| Rate | 240 RPM | 300 RPM |
| Spread | 4.0 | 5.0 |
| Recoil | 2.0 | 2.4 |
| Sway | 1.5 | 1.8 |
| Handling | 100% | 100% |
| Ready | 0.5 s | 0.25 s |
| Reload | 2.2 s | 1.6 s |
| Weight | 3.6 kg | 1.0 kg |

**Economy assumptions** (so part prices make sense): an early contract pays about $300 to $700, the first rent is $800 on day 3 and rises 35% every 3 days, and a typical week brings in about $3,000. Cheap parts cost $20 to $150, mid-range $150 to $500, premium $500 to $1,500, and endgame parts more. Ammo is priced per round and should be a real, visible cost of every mission.

## Calibers

Each caliber belongs to a class. A weapon's action decides which class it accepts, and a chambering kit picks the caliber within that class. Rifles have an intermediate class and a full-power class; pistols have a standard class and a heavy class. Cartridge names here are generic designations; use original names for enemy weapon presets in the shipped game.

**Penetration (PV)** is compared with an armor piece's Stops value (see the armor section). **Wound** is the severity of a limb hit, from 1 (light bleeding, small penalty) to 3 (heavy bleeding, large penalty). Reference values assume the starter barrel length.

| Caliber | Weapon | Class | PV | Wound | Speed (tiles/s) | Range | Noise | Recoil | Price per round |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5.56x45mm | Rifle | Intermediate | 3 | 2 | 95 | 24 | 16 | 1.00 | $1.20 |
| 7.62x39mm | Rifle | Intermediate | 3 | 3 | 78 | 22 | 17 | 1.25 | $1.40 |
| .300 Blackout | Rifle | Intermediate | 2 | 2 | 85 | 20 | 14 | 0.95 | $1.80 |
| 7.62x51mm | Rifle | Full-power | 4 | 3 | 105 | 34 | 20 | 1.70 | $2.60 |
| 9mm Luger | Pistol | Standard | 1 | 1 | 55 | 14 | 9 | 1.00 | $0.80 |
| .45 ACP | Pistol | Standard | 1 | 2 | 40 | 12 | 8 | 1.20 | $1.20 |
| 5.7x28mm | Pistol | Standard | 2 | 1 | 85 | 16 | 10 | 0.70 | $1.80 |
| 10mm Auto | Pistol | Heavy | 2 | 2 | 60 | 15 | 11 | 1.50 | $1.50 |
| .44 Magnum | Pistol | Heavy | 3 | 3 | 70 | 17 | 14 | 2.20 | $2.50 |

The .45 ACP is natively subsonic and has no separate subsonic variant. Magazine capacity listed for each magazine assumes the intermediate or standard class; full-power and heavy class magazines hold two thirds as many rounds, rounded down.

## Ammo variants

Every caliber can be bought in several variants. Price per round is the caliber's price multiplied by the variant's multiplier. A box is 30 rounds for rifles and 50 for pistols.

| Variant | Price multiplier | Effect |
| --- | --- | --- |
| Full metal jacket (FMJ) | x1.0 | The baseline. No changes. |
| Hollow point (HP) | x1.3 | Penetration -1 (minimum 0, stopped by any armor). Limb bleeding +50%. |
| Armor piercing (AP) | x2.2 | Penetration +1 (maximum 5). Wound -1 (minimum 1). |
| Subsonic | x1.4 | Noise -35%. A suppressor works twice as well with it (see muzzle devices). Range -25%. Penetration -1, except .300 Blackout which loses nothing. |
| Overpressure (+P) | x1.5 | Speed +12%, Range +10%, Noise +10%, Recoil +15%. Parts wear 50% faster. |
| Rubber (less-lethal) | x1.8 | Penetration 0, no lethal damage and no bleeding. A head, chest or stomach hit knocks the target down for 4 seconds. Range -50%. Counts toward Professionalism. |
| Tranquilizer dart | x2.5 | Penetration 0 (any armor stops it), no wound. A hit puts the target to sleep 3 seconds later, for 90 seconds. Noise -60%, Speed -55%, Range -45%. Counts toward Professionalism. |

**Availability** (No means the variant is not sold for that caliber):

| Caliber | FMJ | HP | AP | Subsonic | +P | Rubber | Tranq |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5.56x45mm | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| 7.62x39mm | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| .300 Blackout | Yes | Yes | Yes | Yes | No | Yes | Yes |
| 7.62x51mm | Yes | Yes | Yes | No | Yes | Yes | No |
| 9mm Luger | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| .45 ACP | Yes | Yes | No | Native | Yes | Yes | Yes |
| 5.7x28mm | Yes | Yes | Yes | No | No | Yes | No |
| 10mm Auto | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| .44 Magnum | Yes | Yes | Yes | No | No | Yes | No |

**Example:** 30 rounds of 5.56mm FMJ cost $36. The same box of armor piercing costs $79. A 45-round fight with an AP rifle costs about $119.

## Rifle: slots

The rifle is one fixed receiver with nine part slots and a set of cosmetic slots. Recipes for enemy rifles use the same slots.

| Slot | What it is | What it controls |
| --- | --- | --- |
| Receiver | The fixed core of the rifle. 1.8 kg. Carries the magazine slider. Cannot be swapped. | Overall length reference point (see magazine placement) |
| Action | The mechanism that cycles the rifle | Rate, fire mode, recoil pattern, and which caliber class it accepts |
| Chambering | A conversion kit that picks the caliber within the action's class | Caliber, and therefore penetration, noise, range and ammo cost |
| Barrel | The barrel's length and profile | Range, bullet speed, spread, noise and weight |
| Stock | The part against the shoulder | Sway, recoil and handling |
| Magazine | What feeds the rifle, plus where on the receiver it sits | Capacity, reload time, balance and overall length |
| Muzzle | A device on the end of the barrel | Noise, flash, recoil and overall length |
| Optic | The sight | Aim zoom (how far the camera looks along your aim) and settle time |
| Underbarrel | A grip or accessory under the front | Sway, recoil, bipod stability, laser or light |
| Cosmetics | Finish, furniture, sling, charm, engraving, wraps | Appearance only |

## Rifle parts: action, chambering, barrel, stock

Stat changes are relative to the starter rifle. Weight is the change from the starter part. Cost is the purchase price; the starter part is owned.

**Action**

| Part | Accepts | Effects | Weight | Cost |
| --- | --- | --- | --- | --- |
| Semi-auto gas (starter) | Intermediate | 240 RPM. The baseline. | 0 | Owned |
| Burst gas | Intermediate | 3-round bursts at 800 RPM with 0.35 s between bursts. Recoil per burst +20%. | +0.1 | $350 |
| Full-auto gas | Intermediate | 600 RPM. Recoil builds +35% over sustained fire and Spread +20% while holding the trigger. Burns ammo fast. | +0.2 | $900 |
| Select-fire gas | Intermediate | Toggle between the semi-auto and full-auto behavior above. | +0.3 | $1,400 |
| Bolt-action | Intermediate and full-power | 50 RPM (1.2 s cycle). Spread -45%, Range +30%, Recoil +50% (one large kick), Handling -10%. | -0.2 | $450 |
| Heavy semi-auto (marksman) | Full-power | 150 RPM. Range +20%, Spread -20%, Recoil +25%, Handling -8%. | +0.8 | $1,100 |

**Chambering kit**

| Kit | Class | Notes | Weight | Cost |
| --- | --- | --- | --- | --- |
| 5.56x45mm (starter) | Intermediate | Light and fast. | 0 | Owned |
| 7.62x39mm | Intermediate | Heavier bullet, harder hits, more recoil. | +0.1 | $200 |
| .300 Blackout | Intermediate | Quiet with subsonic ammo and short barrels. | 0 | $240 |
| 7.62x51mm | Full-power | Needs a bolt-action or marksman action. Magazines hold two thirds as many rounds. | +0.3 | $350 |

**Barrel** (starter is 16 in; Handling changes come from overall length, see magazine placement)

| Barrel | Effects | Weight | Cost |
| --- | --- | --- | --- |
| 8 in stub | Range -35%, Speed -18%, Spread +25%, Noise +25% | -0.6 | $90 |
| 12 in compact | Range -18%, Speed -9%, Spread +10%, Noise +12% | -0.3 | $140 |
| 16 in standard (starter) | The baseline. | 0 | Owned ($180 to rebuy) |
| 16 in heavy | Range +3%, Spread -8%, Recoil -5% | +0.5 | $240 |
| 20 in long | Range +15%, Speed +7%, Spread -10%, Noise -5% | +0.3 | $260 |
| 26 in precision | Range +35%, Speed +13%, Spread -25%, Noise -8% | +0.8 | $520 |

**Stock**

| Stock | Effects | Weight | Cost |
| --- | --- | --- | --- |
| Fixed standard (starter) | The baseline. | 0 | Owned |
| None | Sway +30%, Recoil +25%, Handling +15% | -0.8 | $40 |
| Skeleton | Sway +12%, Recoil +10%, Handling +8% | -0.4 | $60 |
| Folding | Sway +6%, Recoil +8%, Ready -0.1 s. Move speed +4% while not aiming. | -0.2 | $150 |
| Padded recoil | Recoil -25%, Sway -8%, Handling -6% | +0.5 | $240 |
| Heavy precision | Sway -25%, Recoil -18%, Handling -12% | +0.8 | $320 |

## Rifle parts: magazine, muzzle, optic, underbarrel

**Magazine** (capacity shown for the intermediate class; full-power holds two thirds, rounded down)

| Magazine | Capacity | Reload | Other effects | Weight | Cost |
| --- | --- | --- | --- | --- | --- |
| Short | 10 | 1.8 s | Handling +4% | -0.2 | $25 |
| Standard 20 | 20 | 2.0 s | None | -0.1 | $30 |
| Standard 30 (starter) | 30 | 2.2 s | The baseline | 0 | Owned |
| Quick-pull 30 | 30 | 1.65 s | Reload -25% | +0.05 | $90 |
| Extended 40 | 40 | 2.6 s | Handling -3% | +0.3 | $60 |
| Dual clamp (2 x 30) | 60 | 1.0 s first swap, then 2.2 s | Handling -5% | +0.5 | $140 |
| Drum 75 | 75 | 3.8 s | Handling -10%, Sway +10% | +1.2 | $380 |
| Belt box 100 | 100 | 5.5 s | Full-auto and select-fire actions only. Handling -18%. | +2.0 | $700 |

**Muzzle**

| Muzzle | Effects | Length | Weight | Cost |
| --- | --- | --- | --- | --- |
| None (starter) | The baseline. | 0 in | 0 | Owned |
| Flash hider | Flash -80% | 2 in | +0.1 | $60 |
| Compensator | Recoil -20%, Noise +10% | 2 in | +0.15 | $90 |
| Muzzle brake | Recoil -30%, Noise +18% | 2.5 in | +0.2 | $120 |
| Compact suppressor | Noise -45%, Flash -85%, Range -3%. Lasts 250 shots. | 3 in | +0.2 | $280 |
| Suppressor | Noise -65%, Flash -90%, Range -5%, Speed -3%. Lasts 400 shots. | 5 in | +0.4 | $450 |
| Heavy suppressor | Noise -80%, Flash -95%, Range -8%, Speed -5%. Lasts 800 shots. | 8 in | +0.9 | $900 |
| Bayonet | Silent melee stab at close range; an instant kill from behind. | 0 in | +0.2 | $60 |

With subsonic ammo, suppressors work better: the compact one cuts noise by 65%, the standard one by 85% and the heavy one by 95%. After its shot limit a suppressor loses 10 percentage points of noise reduction per 100 further shots; repacking it at the workbench costs 30% of its price.

**Optic**

| Optic | Aim zoom | Settle time | Other effects | Weight | Cost |
| --- | --- | --- | --- | --- | --- |
| Iron sights (starter) | 0 | 0.15 s | The baseline | 0 | Owned |
| Red dot | 0 | -15% | None | +0.1 | $90 |
| Holographic | 0 | -25% | Spread -8% while moving | +0.2 | $180 |
| 2x scope | +20% | +10% | Spread -5% | +0.3 | $240 |
| 4x scope | +40% | +25% | Handling -3% | +0.5 | $520 |
| 8x scope | +80% | +50% | Handling -8%, narrower side view while aiming | +0.7 | $900 |
| Thermal | +30% | +30% | Shows enemies through smoke and in the dark | +0.9 | $2,400 |

**Underbarrel**

| Part | Effects | Weight | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Vertical foregrip | Sway -10%, Recoil -8%, Handling -4% | +0.2 | $40 |
| Angled grip | Sway -6%, Recoil -5%, Handling +4% | +0.15 | $50 |
| Bipod | Sway -40% and Recoil -20% after standing still for 1 s. Handling -6%. | +0.4 | $160 |
| Laser | Spread -8% when firing from the hip. Draws an aim dot; enemies within 6 tiles can see it. | +0.1 | $120 |
| Flashlight | Lights a cone ahead. Enemies spot you from 8 tiles in the dark. | +0.15 | $60 |
| Laser and light module | Both effects above. | +0.2 | $160 |

## Rifle: magazine placement and barrel length

The magazine can slide along the receiver from the stock to the front of the rifle. The position **p** runs from 0 (rearmost, behind the trigger, a bullpup) to 1 (frontmost). Moving it moves the chamber with it, which changes how much barrel fits and how long the rifle is.

**The rules**

- **Chamber offset** (distance from the rear of the rifle to the chamber) = 5 + 16 x p inches.
- **Overall length (OAL)** = chamber offset + barrel length + muzzle device length.
- **Ballistics use barrel length alone.** Range, bullet speed, spread and noise come from the barrel, so a bullpup keeps a long barrel in a short rifle.
- **Handling from length:** Handling is 100%, minus 1.5% per inch of OAL over 28 in, or plus 1% per inch under 28 in (up to +15%).
- **Maximum OAL is 42 in.** A part that would push the rifle past it is greyed out in the workbench with the reason shown. The longest barrel that fits is 42 minus chamber offset minus muzzle length.
- **Position also changes balance.** Values between the anchors are interpolated.

| Position | Name | Chamber offset | OAL (16 in barrel, no muzzle) | Reload | Sway | Recoil |
| --- | --- | --- | --- | --- | --- | --- |
| 0.00 | Bullpup (rear) | 5 in | 21 in | +20% | -20% | -10% |
| 0.25 | Rear-biased | 9 in | 25 in | +10% | -10% | -5% |
| 0.50 | Conventional (starter) | 13 in | 29 in | Baseline | Baseline | Baseline |
| 0.75 | Forward-biased | 17 in | 33 in | -5% | +10% | 0% |
| 1.00 | Front magazine | 21 in | 37 in | -10% | +20% | +5% |

**Longest barrel that fits** (inches; the available barrels are 8, 12, 16, 20 and 26)

| Position | No muzzle | Standard suppressor (5 in) | Heavy suppressor (8 in) |
| --- | --- | --- | --- |
| 0.00 | 37 | 32 | 29 |
| 0.50 | 29 | 24 | 21 |
| 1.00 | 21 | 16 | 13 |

So at the front position a 26 in precision barrel will not fit at all, and a heavy suppressor limits you to the 12 in barrel.

**Worked example:** the same 20 in barrel with no muzzle. As a bullpup (p = 0) the OAL is 25 in, Handling +3%, with the bullpup's slower reload and steadier aim. In the conventional position the OAL is 33 in and Handling is -7.5%. The ballistics are identical; the bullpup is simply shorter and steadier but slower to reload.

The workbench shows a slider with live readouts for OAL, Handling, the longest barrel that fits, and every stat change.

## Rifle: cosmetics

Cosmetics change appearance only and never affect stats. Some are locked until the run reaches a number of days survived.

| Slot | Options | Cost |
| --- | --- | --- |
| Finish | Matte black (default), desert tan, olive drab, urban gray, arctic white | $0 to $25 |
| Finish (patterned) | Woodland camo, desert camo, urban digital camo, gloss red | $30 to $50 |
| Finish (luxury) | Gold plating, unlocked at 50 days survived | $600 |
| Furniture | Black polymer (default), walnut wood, laminate, carbon fiber | $0 to $150 |
| Sling | None, single-point, two-point, bungee | $0 to $30 |
| Charm | Dog tag, rabbit's foot, past-due notice, challenge coin, pine air freshener | $5 to $25 |
| Engraving | Name plate, custom text | $25 to $40 |
| Wraps | Grip tape, handguard wrap in any color, magazine pull-tab colors | $5 to $15 |
| Wear | Factory fresh or worn edges | $0 |

## Pistol: slots

The pistol is one fixed frame core with nine part slots and a set of cosmetic slots. It can become a handcannon, a machine pistol, a revolver, or a carbine-like pistol with a stock.

| Slot | What it is | What it controls |
| --- | --- | --- |
| Frame core | The fixed core of the pistol. 0.5 kg. Cannot be swapped. | Reference point for all parts |
| Action | The mechanism that cycles the pistol (slide or revolver frame) | Rate, fire mode, recoil pattern, and which caliber class it accepts |
| Chambering | A conversion kit that picks the caliber within the action's class | Caliber, and therefore penetration, noise, range and ammo cost |
| Barrel | The barrel's length | Range, spread, noise, handling and weight |
| Grip | The grip module | Sway, recoil, handling, reload speed, and the largest magazine it fits |
| Magazine | What feeds the pistol (a cylinder on a revolver) | Capacity and reload time |
| Muzzle | A device on the end of the barrel | Noise, flash, recoil and sway |
| Sight | The sight | Aim zoom and settle time |
| Rail accessory | A laser or light under the barrel | Hip-fire spread, aim dot, lighting |
| Stock or brace | An optional rear support | Sway, recoil, handling and ready time |
| Cosmetics | Slide finish, grip scales, lanyard, charm, engraving | Appearance only |

## Pistol parts: action, chambering, barrel, grip

Stat changes are relative to the starter pistol. Weight is the change from the starter part. Cost is the purchase price; the starter part is owned.

**Action**

| Part | Accepts | Effects | Weight | Cost |
| --- | --- | --- | --- | --- |
| Semi-auto slide (starter) | Standard | 300 RPM. The baseline. | 0 | Owned |
| Burst slide | Standard | 3-round bursts at 900 RPM with 0.3 s between bursts. Recoil per burst +20%. | +0.05 | $280 |
| Auto slide (machine pistol) | Standard | 900 RPM. Recoil builds +55% and Spread +35% while holding the trigger. Burns ammo fast. | +0.1 | $750 |
| Heavy slide (handcannon) | Standard and heavy | 140 RPM. Range +20%, Spread -10%, Recoil +60%. | +0.5 | $600 |
| Revolver frame | Standard and heavy | 150 RPM. Spread -12%, Recoil +45%. A 6-round cylinder replaces the magazine. Reload 2.8 s with a speedloader, or 0.6 s per round by hand. | +0.4 | $420 |

**Chambering kit**

| Kit | Class | Notes | Weight | Cost |
| --- | --- | --- | --- | --- |
| 9mm Luger (starter) | Standard | Cheap and balanced. | 0 | Owned |
| .45 ACP | Standard | Naturally quiet, heavier hits, slow bullet. | +0.05 | $120 |
| 5.7x28mm | Standard | Light recoil, good armor penetration, pricey ammo. | -0.05 | $260 |
| 10mm Auto | Heavy | Needs the heavy slide or revolver frame. Magazines hold two thirds as many rounds. | +0.1 | $200 |
| .44 Magnum | Heavy | Needs the heavy slide or revolver frame. Massive recoil. | +0.2 | $320 |

**Barrel** (starter is 4.5 in)

| Barrel | Effects | Weight | Cost |
| --- | --- | --- | --- |
| 2.5 in snub | Range -25%, Spread +20%, Noise +15%, Handling +8% | -0.1 | $70 |
| 3.5 in compact | Range -10%, Spread +8%, Noise +7%, Handling +4% | -0.05 | $90 |
| 4.5 in standard (starter) | The baseline. | 0 | Owned ($110 to rebuy) |
| 5.5 in long slide | Range +12%, Spread -10%, Noise -3%, Handling -3% | +0.12 | $160 |
| 7 in match | Range +24%, Spread -18%, Noise -5%, Handling -8% | +0.25 | $260 |

**Grip**

| Grip | Effects | Weight | Cost |
| --- | --- | --- | --- |
| Standard (starter) | The baseline. | 0 | Owned |
| Compact | Fits magazines up to 10 rounds. Handling +6%, Sway +6%. | -0.08 | $60 |
| Competition frame | Recoil -18%, Sway -12%, Handling -6% | +0.35 | $220 |
| Ergonomic | Sway -4%. The sway penalty from arm wounds is 25% smaller. | +0.05 | $140 |
| Two-hand frame | Sway -15%, Ready +0.1 s | +0.2 | $180 |
| Flared magwell | Reload -20% | +0.05 | $90 |

## Pistol parts: magazine, muzzle, sight, rail, brace

**Magazine** (capacity shown for the standard class; heavy class holds two thirds, rounded down; the grip may limit the maximum)

| Magazine | Capacity | Reload | Other effects | Weight | Cost |
| --- | --- | --- | --- | --- | --- |
| Flush | 10 | 1.4 s | Handling +4% | -0.1 | $15 |
| Standard 15 (starter) | 15 | 1.6 s | The baseline | 0 | Owned |
| Quick-release 15 | 15 | 1.25 s | Reload -22% | +0.03 | $70 |
| Extended 20 | 20 | 1.9 s | Handling -3% | +0.12 | $40 |
| Stick 33 | 33 | 2.3 s | Handling -8% | +0.28 | $110 |
| Drum 50 | 50 | 3.2 s | Handling -14%, Sway +8% | +0.8 | $320 |

**Muzzle**

| Muzzle | Effects | Weight | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Flash hider | Flash -75% | +0.04 | $45 |
| Compensator | Recoil -18%, Noise +8% | +0.08 | $80 |
| Weighted muzzle | Sway -8%, Recoil -5% | +0.15 | $60 |
| Compact suppressor | Noise -60%, Flash -85%, Range -5%. Lasts 300 shots. | +0.3 | $380 |
| Suppressor | Noise -75%, Flash -92%, Range -8%, Speed -4%. Lasts 500 shots. | +0.45 | $650 |

With subsonic ammo the compact suppressor cuts noise by 75% and the standard one by 90%. A worn suppressor loses 10 percentage points of noise reduction per 100 shots past its limit; repacking costs 30% of its price.

**Sight**

| Sight | Aim zoom | Settle time | Other effects | Weight | Cost |
| --- | --- | --- | --- | --- | --- |
| Iron sights (starter) | 0 | 0.15 s | The baseline | 0 | Owned |
| Night sights | 0 | -10% | Glow in the dark, so you can aim in a blackout | +0.02 | $90 |
| Red dot | 0 | -15% | None | +0.08 | $120 |
| Reflex | 0 | -20% | Spread -5% while moving | +0.1 | $180 |
| 2x pistol scope | +15% | +10% | Handling -4% | +0.25 | $260 |

**Rail accessory**

| Accessory | Effects | Weight | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Laser | Spread -10% when firing from the hip. Draws an aim dot; enemies within 6 tiles can see it. | +0.05 | $90 |
| Flashlight | Lights a cone ahead. Enemies spot you from 8 tiles in the dark. | +0.1 | $50 |
| Laser and light module | Both effects above. | +0.12 | $120 |

**Stock or brace**

| Part | Effects | Weight | Cost |
| --- | --- | --- | --- |
| None (starter) | The baseline. | 0 | Owned |
| Pistol brace | Sway -12%, Recoil -10%, Handling -6% | +0.25 | $110 |
| Folding shoulder stock | Sway -25%, Recoil -20%, Handling -12%, Ready +0.15 s | +0.5 | $240 |

## Pistol: cosmetics

Cosmetics change appearance only and never affect stats. Some are locked until the run reaches a number of days survived.

| Slot | Options | Cost |
| --- | --- | --- |
| Slide finish | Black (default), stainless, desert tan, olive drab, two-tone | $0 to $40 |
| Slide finish (patterned) | Woodland camo, desert camo, urban digital camo, gloss red | $30 to $60 |
| Slide finish (luxury) | Gold plating, unlocked at 50 days survived | $500 |
| Grip scales | Black polymer (default), rubber, wood, carbon fiber | $0 to $100 |
| Lanyard | None, paracord | $0 to $10 |
| Charm | Dog tag, rabbit's foot, past-due notice, challenge coin, pine air freshener | $5 to $25 |
| Engraving | Name plate, custom text | $25 to $40 |
| Magazine base plate | Any color | $5 |
| Wear | Factory fresh or worn edges | $0 |

## Armor rules

There is one armor piece per body zone: head, chest, arms and legs. Each piece comes in four tiers. Head and chest armor stops lethal hits (chest armor also covers the stomach); arm and leg armor stops wounds. **Higher tiers always make the player louder and slower**, in every zone.

**How a hit works**

- Each piece has a **Stops** value equal to its tier, and a **Durability** (hits before it breaks).
- If the bullet's penetration (PV) is **at or below** the piece's Stops value, the hit is absorbed, the zone is unharmed, and durability drops by 1.
- If the PV is **above** Stops, the bullet pierces: the hit applies to the zone normally, and durability still drops by 1.
- At 0 durability the piece breaks and gives no protection until repaired at the workbench for 35% of its price.

**Speed and noise**

- **Speed penalty:** the penalties of all worn pieces add up, to a maximum of -45% move speed.
- **Noise penalty:** footstep noise radius is multiplied by 1 plus the sum of all worn pieces, to a maximum of +120%. Base footstep noise is 1 tile when sneaking, 3 when walking and 8 when sprinting.
- Weapon weight slows the player separately (see the rules section).
- Tier 3 and 4 arm armor also adds aim sway, shown in the arms table.

**What each tier stops** (examples of ammo at or below the tier's Stops value)

| Tier | Stops (PV) | Stopped | Pierced |
| --- | --- | --- | --- |
| 1 | 1 | 9mm and .45 ACP (most variants), hollow point 5.7 and 10mm, all less-lethal rounds | Almost everything else |
| 2 | 2 | Tier 1, plus 10mm, 5.7mm and .300 Blackout FMJ, 9mm AP, hollow point rifle rounds | 5.56 and 7.62x39 FMJ |
| 3 | 3 | Tier 2, plus 5.56, 7.62x39 and .44 Magnum FMJ, 7.62x51 hollow point, 5.7mm, 10mm and .300 AP | 5.56 and 7.62x39 AP, 7.62x51 FMJ |
| 4 | 4 | Tier 3, plus 7.62x51 FMJ, 5.56, 7.62x39 and .44 Magnum AP | Only 7.62x51 AP |

## Armor tiers by body zone

Speed is the move speed change and Noise is the footstep noise change for wearing the piece. Weight is for reference; the penalties are what the game applies.

**Head**

| Tier | Piece | Stops | Durability | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | Free |
| 1 | Padded cap | 1 | 1 | 0.4 kg | 0% | +2% | $90 |
| 2 | Combat helmet | 2 | 2 | 1.4 kg | -1% | +5% | $320 |
| 3 | Ballistic helmet | 3 | 2 | 2.2 kg | -2% | +8% | $800 |
| 4 | Heavy helm with visor | 4 | 3 | 3.5 kg | -4% | +12% | $1,700 |

**Chest**

| Tier | Piece | Stops | Durability | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | Free |
| 1 | Soft vest | 1 | 1 | 1.5 kg | -2% | +5% | $180 |
| 2 | Steel plate carrier | 2 | 2 | 4.0 kg | -6% | +15% | $520 |
| 3 | Ceramic plate carrier | 3 | 2 | 6.5 kg | -10% | +25% | $1,300 |
| 4 | Heavy assault rig | 4 | 3 | 10.0 kg | -16% | +40% | $2,800 |

**Arms**

| Tier | Piece | Stops | Durability | Weight | Speed | Noise | Aim sway | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | 0% | Free |
| 1 | Elbow pads | 1 | 1 | 0.5 kg | 0% | +2% | 0% | $70 |
| 2 | Padded sleeves | 2 | 2 | 1.2 kg | -1% | +5% | 0% | $240 |
| 3 | Ballistic sleeves | 3 | 2 | 2.4 kg | -3% | +9% | +5% | $600 |
| 4 | Heavy arm guards | 4 | 3 | 4.0 kg | -5% | +14% | +10% | $1,300 |

**Legs**

| Tier | Piece | Stops | Durability | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | None | 0 | 0 | 0 | 0% | 0% | Free |
| 1 | Knee pads | 1 | 1 | 0.6 kg | -1% | +3% | $80 |
| 2 | Padded leg guards | 2 | 2 | 1.8 kg | -3% | +8% | $280 |
| 3 | Ballistic leg guards | 3 | 2 | 3.6 kg | -6% | +15% | $700 |
| 4 | Heavy greaves | 4 | 3 | 6.0 kg | -10% | +24% | $1,500 |

**Full sets** (the same tier on all four zones)

| Tier | Weight | Speed | Noise | Cost |
| --- | --- | --- | --- | --- |
| 1 | 3.0 kg | -3% | +12% | $420 |
| 2 | 8.4 kg | -11% | +33% | $1,360 |
| 3 | 14.7 kg | -21% | +57% | $3,400 |
| 4 | 23.5 kg | -35% | +90% | $7,300 |

A full tier 4 set costs more than two weeks of early income and leaves the player slow and loud, so it should be a late-run choice for hard contracts, not a default.

## Example builds

Costs are for parts bought on top of the owned starter weapon, not including ammo. They check that the numbers feel right and that the systems fit together.

| Build | Parts bought | Result | Cost |
| --- | --- | --- | --- |
| Sniper rifle | Bolt-action, 7.62x51mm kit, 26 in barrel, heavy precision stock, 8x scope, bipod, heavy suppressor | About 50 tiles of range and about 4 tiles of noise, one shot every 1.2 s, and Handling about half of normal. The 26 in barrel plus heavy suppressor fits only with the magazine near the rear (p up to about 0.19), where the OAL is between 39 and 42 in. | $3,600 |
| Quiet bullpup carbine | .300 Blackout kit, quick-pull magazine, holographic sight, angled grip, suppressor, magazine at p = 0 | OAL 26 in with a 16 in barrel, Handling above normal. With subsonic ammo the noise is about 1.4 tiles. Subsonic ammo costs about $2.52 per round. | $1,010 |
| Kalashnikov-style rifle | Full-auto gas action, 7.62x39mm kit, everything else starter, magazine at p = 0.5 | 600 RPM, hard-hitting intermediate rounds, loud, simple and robust. Shows that a recognizable rifle falls out of the same parts system. | $1,100 |
| Handcannon | Heavy slide, .44 Magnum kit, 7 in match barrel, competition frame, reflex sight, compensator | 140 RPM, ten rounds, about 25 tiles of range, PV 3 and wound severity 3 on every hit, ammo at $2.50 per round. | $1,660 |
| Machine pistol | Auto slide, 3.5 in barrel, stick 33 magazine, folding shoulder stock, compensator | 900 RPM, empties 33 rounds in 2.2 s, about 12 tiles of range, noise about 10 tiles. A box of 33 rounds costs about $26. | $1,270 |

The sniper build costs more than a full week of early income, the machine pistol burns ammo fast, and the quiet carbine's ammo is expensive. That is the intent: the strongest options cost real money, so the rent clock keeps pushing back.

## Balance notes and follow-ups

**Suggested data format.** Keep every part as one record so adding parts needs no new code:

```json
{
  "id": "rifle_barrel_26_precision",
  "slot": "barrel",
  "weapon": "rifle",
  "lengthIn": 26,
  "mods": { "range": 0.35, "speed": 0.13, "spread": -0.25, "noise": -0.08 },
  "weightKg": 0.8,
  "cost": 520
}
```

**Things to watch when playtesting**

- Full-auto actions may overshadow semi-auto at close range; check that ammo cost and recoil keep semi-auto competitive.
- Subsonic ammo plus a suppressor gives near-silent shots. The 10% noise floor and the high ammo price are the limits; raise either if stealth becomes too easy.
- Armor piercing ammo should feel necessary against tier 3 and 4 enemies, but not mandatory against everyone.
- A full tier 4 set should rarely be affordable before about day 20.
- Enemies should wear armor tiers that scale with contract difficulty, so ammo choice matters.

**Changes needed in the main design doc**

- The Systems line about armor plates absorbing a single hit is replaced by the tiered, durability-based armor described here.
- The M4.5 and M7 milestones should point to this document for the part lists, stats, prices and armor tiers.
- Export this document as Markdown, save it in the repo as `WEAPONS_AND_ARMOR.md`, and mention it in `CLAUDE.md`.
