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
