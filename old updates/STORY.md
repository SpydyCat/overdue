# Overdue: Hoshea

This is the story for the campaign mode. It replaces "Final Notice". The old outline is in git history. **Built:** the words are in `src/data/campaign.ts`, the rules in `src/logic/campaign.ts`, and the levels in `src/data/levels.ts` (from the plans in `LEVELS.md`).

Every name, place and line here is a draft. Each level design lists what its map needs. The art for those maps is under "Story: Hoshea" in `ART_NEEDED.md`.

## In one paragraph

Sergeant Hoshea Nunn comes home from a war to a flat in Achor Court, a tenement in the Lowlands of Port Carmel. The building has a new owner, Baal Holdings, and the rent goes up. Hoshea takes work from Moshe, an old fixer: break into places, take what the client wants, walk out again. He tells everyone the same thing: it's just the rent. Ten jobs later he stands in Baal's office at the top of Jericho Tower with a gun in his hand, and the story wants to know whether that was ever true.

## The twist

The game's premise is a veteran doing jobs to make rent. The story turns that premise twice.

1. **The rent is a leash.** This happens in every playthrough. Baal raised the rent on one flat in Achor Court, Hoshea's, and on no other. Every job Moshe passed on was paid for by Baal, through a broker. Hoshea has been paying his rent with Baal's own money, and the rent goes up whenever Baal wants something done. Moshe finds this out at the end of chapter 2 and dies for it.
2. **The rent was never the reason.** This one depends on how you play. Hoshea came home with an Army settlement of $15,000, and his sister has a spare room across the river. He could have left Port Carmel the day he got back. The empty Army envelope sits on his kitchen table from day 1. Nobody says what happened to the money until the game knows who Hoshea is:
   - **Fear:** he banked it and never touched it. He never needed a single job. He stayed because he likes the work. Baal tells him so, and gives him a new name: Joshua.
   - **Mercy:** the week he got back, he sent it to the families of the three men from his section who didn't come home. He was broke on purpose. It really was the rent, and later it was the tenants.

   Both versions are written. The game plays the one your conduct earns.

## Theme

> For I desired mercy, and not sacrifice. (Hosea 6:6, the campaign's opening card)

Two men in the Hebrew Bible are called Hoshea. One is the prophet Hosea, who preached mercy and spoke against the worship of Baal. The other is Hoshea son of Nun. Moses renamed him Joshua before sending him to spy out Canaan. Joshua went on to take Jericho, and his men "utterly destroyed all that was in the city" (Joshua 6:21). The campaign asks which of the two you are: the man who saves, or the man who takes. Every allusion is listed at the end.

The scale that measures it runs from **Fear** to **Mercy**. It used to run from Fear to Professionalism; it is the same scale, renamed across the game.

## The name

- He starts as **Hoshea**, and everyone uses that name: Moshe calls him "son", Ru calls him "Hosh", and Baal calls him "Mr. Nunn".
- The first time the scale reaches **Fear 60** after a story job, the first message that evening is Baal's letter, "A new name" (below). The hub labels that point of the scale Feared. From then on every character calls him **Joshua**: clients, Ru, Baal, the narration, and the guards who spot him ("It's Joshua!"). The campaign's title on the save slot changes from *Hoshea* to *Joshua*.
- The name sticks for the rest of the story, even if the scale drifts back, because names stick. There is one way back: sparing Baal at the end, which gives him his name back. Hosea 2:23 has the same reversal: "I will say to them which were not my people, Thou art my people."
- Every line that names him uses a `{name}` token. Some lines have a separate Joshua version that is more than a name swap. Baal calls him "Mr. Nunn" until he is Joshua, and after that only "Joshua". Baal names what he owns.

**A new name.** A letter on cream paper:

> Mr. Nunn.
>
> I make it my business to know my tenants. I own the bank on Shiloh Street, so I know the Army paid you fifteen thousand dollars the week before you took your first job, and I know you haven't touched a cent of it. I know your sister has a spare room.
>
> You tell everyone you do this for the rent. You could have paid a year of it the day you moved in. You could have left.
>
> Hoshea is an old name. It means "he saves". I can't think of anyone you've saved.
>
> There was another Hoshea, a long time ago. When they sent him to spy out a land, they gave him a new name, and he went back and took it, city by city, and left nobody breathing. His name suits you better. In my buildings, from today, you are Joshua.
>
> B.

Then one line of narration: *He reads it twice. He doesn't throw it away.*

### The refrain

Hoshea has one answer for anyone who asks him why. It frames the lie, and the endings break it.

| When | To | He says |
| --- | --- | --- |
| Day 1 | Ru, offering the room | "I've got a flat, Ru. I just need to make rent." |
| After job 2 | Ru, again | "After the rent's paid." |
| After job 5 | Baal, offering to waive his rent for good | "Rent's due on the first. I'll pay it." |
| Job 7 | Deborah, handing him the tenants' money | "It's just the rent, Deborah." She says: "It's never just the rent, love." |
| After job 9 | Ru, in the car | "After the rent." |
| Hoshea ending | (narration) | "It really was the rent." |
| Joshua ending | (narration) | "It was never the rent." |

## Cast

| Character | Who they are |
| --- | --- |
| **Hoshea Nunn** | The player. A sergeant and a combat engineer: he opened doors for a living in the war, and still does. He came home with a bad shoulder, a duffel bag and an Army envelope. He becomes **Joshua** at Fear 60. |
| **Baal** | The Owner. Baal Holdings owns Achor Court, the bank on Shiloh Street, the lease on the police precinct, the Lantern's clubs and most of Port Carmel. Everyone pays him rent, and few have ever seen him. He writes letters on cream paper and signs them "B." At the end, in person, he is a small, tidy old man in a cardigan, unarmed, at a desk covered in ledgers. He believes everyone has an owner, and that Hoshea is like him. |
| **Moshe** | An old fixer who runs jobs out of the back of a shoe-repair shop on Nebo Street. He knew Hoshea's father. Dry and careful, he keeps a list of rules on the wall above his bench, and the first is that nobody gets hurt for paper. Forty years in the trade, and he has never once crossed the river. He finds out who his clients really are at the end of chapter 2. The next morning he is found dead on his roof, looking across the river. |
| **Ruhamah "Ru" Nunn** | Hoshea's younger sister, a nurse who lives across the river, outside Baal's reach (she thinks). She calls after most jobs and offers him the spare room every chapter. Her name means mercy. |
| **Rahab** | Works the night desk at the Scarlet Motor Inn, and cleans for Baal at Jericho Tower by day, so she holds keys nobody else has. Hoshea gets her out in chapter 2. In chapter 4 she hangs a red cord in a window at the top of Jericho. |
| **Jael Heber** | Runs the Lantern Syndicate. The Lantern pays Baal rent on every corner it works and has never once been late. Halberd's officers drink free in her clubs, and Colonel Sisera thinks she is his friend. She isn't. After Moshe dies, she pays Hoshea to hurt Baal. She likes it loud, and she finishes what he starts: on the night of job 8 she kills Sisera herself. |
| **Deborah Nabors** | Has lived in 1A, Achor Court, for forty years. The tenants bring her their quarrels, and she settles them at her kitchen table. Baal wants the building empty, and she will not leave. When Halberd comes, she collects the tenants' money to hire Hoshea. |
| **Achan Carmi** | Lives in 4D, across the hall from Hoshea, and is a year behind on his rent. The neighbours call him Mr. Carmi. He reads Hoshea's mail and sells what he learns to Baal for a clean rent book, and hides the rest of the money under his floor. |
| **Colonel Sisera** | Commands Halberd Group, Baal's security, from a depot on Hazor Road full of armored trucks. He spends the night of job 8 at Jael's club, and never leaves it. |
| **The Clerk** | Baal's broker. Every job Moshe passed on came through him. |

Every name in the story except the Clerk's comes from the Hebrew Bible. The Clerk has no name: he is the one man in Port Carmel nobody remembers. The allusions are listed at the end.

The game's three factions keep their roles in the story. **Halberd Group** is Baal's security: it guards his buildings and evicts his tenants. The **Lantern Syndicate** is Jael's gang, which pays Baal rent and resents it. **The Exchange** is the independent fixers, Moshe among them.

## Port Carmel

A harbour city split by the Kishon river. Ordinary people rent in the **Lowlands**, and Baal lives in the **Heights**. **Across the river** is where Ru lives, and where Baal supposedly owns nothing.

## The jobs

| # | Chapter | Job | Client | Objective | Place (building type) | Difficulty |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | First of the Month | Moshe | Steal the pledge book (documents) | Carmel Loans (office, small) | Easy |
| 2 | 1 | Spoilage | Moshe | Destroy the Lantern's stock | Cold store in the rail yard (warehouse, small) | Easy |
| 3 | 2 | Eshcol | Moshe | Plant a bug | Club Eshcol (nightclub, medium) | Medium |
| 4 | 2 | The Scarlet | Moshe | Rescue Rahab | Scarlet Motor Inn (motel, medium) | Medium |
| 5 | 2 | Nebo | Moshe, with his own money | Steal the Clerk's laptop | The Clerk's house (mansion, medium) | Hard |
| 6 | 3 | Ai | Jael | Destroy the rent books | Baal's counting house, Pier 4 (docks, medium) | Hard |
| 7 | 3 | Naboth's Vineyard | Deborah and the tenants | Clear out the evictors (wipe out) | Achor Court (apartment block, medium) | Hard |
| 8 | 3 | Chariots | Jael | Destroy the armory | Halberd's depot, Hazor Road (compound, large) | Hard |
| 9 | 4 | Ruhamah | Rahab | Rescue Ru | Gibeon Street precinct (sheriff's station, medium) | Veteran |
| 10 | 4 | Jericho | Nobody | Reach Baal | Jericho Tower, top floor (hand-built) | Veteran |
| E | | Let None Escape | | Kill everyone | Jericho Tower, the same floor | Veteran |

The epilogue only plays if Baal dies.

**What the jobs were really for.** This comes out on the Clerk's laptop at the end of chapter 2.

| Job | What Moshe was told | What Baal wanted |
| --- | --- | --- |
| 1 | A client wants to know who owes the lender | Carmel Loans was a rival lender. Baal bought up its debts the next week. |
| 2 | The Lantern is squeezing a grocer | The Lantern was late with its rent. The fire was the late fee. |
| 3 | A client wants ears in the VIP lounge | Baal wanted to hear whether Jael would keep paying. |
| 4 | A client wants the woman back unharmed | Rahab holds the keys to Jericho. The Lantern took her to get at Baal, and Baal wanted his housekeeper back. |
| The rent | Rising, like everyone's | Only 4C's rent rose. A note on the laptop reads: "4C: raise until he works." |

## Chapter 1: Notice to Tenant

*You came home from the war to a flat, a bad shoulder and a rent you can't pay. That's the story you tell.*

Waiting on day 1:

- **Card:** "For I desired mercy, and not sacrifice." (Hosea 6:6)
- **Baal Holdings** (letter under the door): "NOTICE TO TENANT. Achor Court has been acquired by Baal Holdings. The rent for Flat 4C is $800, due in three days, and will be reviewed every three days thereafter. Baal Holdings. We own the ground you stand on."
- **Ru** (phone): "You're home. You're actually home. There's a room here, across the river, for as long as you want it." **Hoshea:** "I've got a flat, Ru. I just need to make rent."
- **Moshe** (phone): "You're Nunn's boy. I hear the Army taught you to open doors. I've got doors. Come and see me on Nebo Street if you're after rent money."
- **The envelope:** an opened, empty Army envelope on the kitchen table in the flat. Press E on it to read: "Department of the Army. Back pay and settlement." He doesn't want to think about it.

### 1. First of the Month

*Moshe · steal documents (the pledge book) · Carmel Loans, a payday lender on Shiloh Street · office, small · Easy*

**Story.** Moshe's client wants the pledge book from Carmel Loans: every loan, every name, every address. "It's a book. Bring it out. Nobody in there needs to get hurt for a book."

**Map.** A shopfront at night. The front is lit: a glass counter, a guard with a shotgun behind it and a camera over the till. Behind the shop is an unlit alley with bins, and a cheap padlock on the storeroom door. Inside are the storeroom, a small office, and a back office at the far end with the safe and the book. Four or five of the lender's muscle (tweakers and wage guards). The storeroom has one closet.

**Quiet.** Take the alley and pick the storeroom lock. A man steps out back to smoke: wait him out, or knock him down and hide him in the storeroom closet. The office doorway is the only lit gap between you and the book.

**Loud.** Go in the front. The counter glass stops nothing, the shelves are the only cover, and everyone comes at you through one door.

**Teaching.** This job is the tutorial. Moshe's brief names both ways in: "Back door's got a cheap lock. Front door's got a man with a shotgun. Your call."

**After.** Moshe: "Clean. That's how I like it." (If there were bodies: "I said a book, son.") The rent is paid.

### 2. Spoilage

*Moshe · destroy · the Lantern's cold store in the rail yard · warehouse, small · Easy*

**Story.** The Lantern Syndicate has been squeezing a grocer on Moshe's books. The Lantern's product sits in a cold store at the rail yard. Moshe: "Spoil it."

**Map.** A yard of parked boxcars and stacked pallets, dark between the cars, with floodlights over the loading dock. The warehouse has a big roller door on the lit dock (open, with two guards), a locked side door from the yard into the yard office, and the cold room at the far end, where the compressor is the target. Five or six tweakers.

**Quiet.** Move from boxcar to boxcar in the dark, around the floodlights, and pick the office door. Plant the charge on the compressor and leave the way you came. The fuse gives you time to get back among the boxcars before everyone runs to the noise.

**Loud.** Take the dock. Forklifts and pallet stacks give cover, and the blast brings whoever is left.

**After.** Moshe: "Smells like money burning." Deborah, in the hallway: "Your rent's gone up again? Ours hasn't moved in two years, love." This is the first clue. A letter from Baal Holdings puts 4C's rent up again. Ru: "Did you think about the room?" **Hoshea:** "After the rent's paid."

## Chapter 2: Spies

*Moshe wants eyes and ears. Everyone in Port Carmel talks about the Owner, and nobody has met him.*

### 3. Eshcol

*Moshe · plant a bug · Club Eshcol, the Lantern's nightclub · nightclub, medium · Medium*

**Story.** A client wants ears in Club Eshcol's VIP lounge, where Jael does business.

**Map.** A queue and bouncers at the lit front. A packed, dark dance floor (14 to 22 people) and the bar. The VIP lounge is at the far end, lit, behind a security door; the keycard is on the VIP host's belt. A staff corridor with a kitchen and an office runs along one side, with a delivery door by the bins out back. Jael is in the lounge, unarmed, with two bodyguards.

**Quiet.** Pick the delivery door into the kitchen. Take the host down where nobody sees, in the staff toilets or the stockroom, and take his card. In the dark crowd on the dance floor the bouncers can't pick you out. Plant the bug under Jael's booth. Leave her alone and the lounge never knows you were there.

**Loud.** One shot and the dance floor stampedes, as in any nightclub. Guards come through the crowd, and anyone caught in the crossfire weighs on the scale. Loud works here; it just never comes out clean.

**After.** Moshe plays you a clip from the bug. Jael: "...and the Owner put the rent on the corners up again. We pay that man for the ground we stand on." Moshe: "The Lantern pays rent. I'd like to know who to."

### 4. The Scarlet

*Moshe · rescue · the Scarlet Motor Inn · motel, medium · Medium*

**Story.** The Lantern took a woman from the Scarlet Motor Inn's night desk: Rahab. They are holding her in one of the rooms until somebody pays. Moshe's client wants her back unharmed.

**Map.** A long row of rooms behind a car park, under a red neon sign that lights the front. The office is at one end, and a laundry and ice machines at the other. Behind the rooms, a dark service walk with bins links the back doors. Rahab is tied up in room 5, near the middle. Lantern collectors wait in rooms 4 and 6 on either side, and in the car park. Parked cars give cover.

**Quiet.** Take the service walk, in through the laundry door and along the back doors. Deal with the men in the bathrooms of rooms 4 and 6, who would hear the lock, then pick room 5's back door. She follows you back along the walk, and once she sees the van she runs for it. Getting her out quietly is the hard part.

**Loud.** Go through the car park. Collectors pour out of the doors, and she has to come out alive.

**After.** Rahab: "They wanted my keys. I clean for the Owner, up in Jericho Tower. Thirty floors, and I'm the only one with keys to all of them." She gives Hoshea her number: "If you ever need a door opened, I owe you one." (Fear: "You didn't have to kill all of them. I still owe you.")

### 5. Nebo

*Moshe, with his own money · steal a laptop · the Clerk's house in the Heights · mansion, medium · Hard*

**Story.** Moshe has run jobs for forty years and never had this much work from so few people. Everything he passed on came through one broker, the Clerk. Moshe wants to know who the Clerk works for. "This one's mine. I'm paying, not a client."

**Map.** A walled house in the Heights. At the front, a gatehouse with Halberd guards and a lit terrace. These are the first Halberd men in the story: grunts with radios who use cover. At the back, a dark garden with hedges and a pool, two dogs loose, and a gap in the hedge at the garden wall. Inside are the servants' entrance by the kitchen, a camera room with the console, and the Clerk's study with the laptop at the far end. The Clerk is home and unarmed.

**Quiet.** Use the hedge gap and stay clear of the dogs. They go by nose, not by light, so keep moving and keep out of their runs. Go in by the servants' entrance, loop the cameras at the console, then take the study.

**Loud.** Go in through the gate. Halberd fights properly: they radio, flank and hold corners.

**After: the twist.**

- **Moshe:** "Every job, son. Every one. Baal Holdings paid for all of them, through the Clerk: the lender, the cold store, the bug, the woman at the motel. And there's a note about you: '4C: raise until he works.' He put your rent up so you'd work, then paid your wages. You've been paying him with his own money." Then: "I'm going to talk to some people."
- **Narration, the next morning:** "Moshe is dead. They found him on the roof of the shop on Nebo Street, in his chair, looking across the river. The police say it was his heart."
- **Baal** (his first letter that isn't a rent notice): "Mr. Nunn. Your friend Moshe has retired. I have taken over his clients, and you are the one I value most. Work for me directly, and you will never pay rent again. B."
- **Hoshea:** "Rent's due on the first. I'll pay it." **Narration:** *He pays his rent on time. It's the only thing he'll give Baal.*

## Chapter 3: Over the River

*"Moses my servant is dead; now therefore arise, go over this Jordan." (Joshua 1:2) Moshe's book is yours now. Every name in it pays Baal rent, and some of them will pay you to make it stop.*

From here the clients are the people Baal squeezes: Jael for the Lantern, and the tenants of Achor Court.

### 6. Ai

*Jael · destroy · Baal's counting house, Pier 4 · docks, medium · Hard*

**Story.** The rent from every corner the Lantern works goes in cash to a counting house at Pier 4, along with the rent books for the whole Lowlands. Jael: "Burn the books and nobody can prove what anybody owes. The gate's got two old men and a dog."

**The trap.** Somebody sold the plan. Baal knows, and Halberd is waiting at the gate: a marksman on the container stack, a heavy behind sandbags, and grunts in the containers either side. The brief doesn't warn you, but the map does: from the road, a careful player sees the marksman's laser and far too many men. When you first see them, a line comes up: "That's not two old men."

**Map.** The road gate on the land side is the kill box. Past it are the container yard (a maze of stacks, with dogs loose), a boat shed and a customs cage. The counting house stands at the water's end, with cash tables and the ledger cabinets, which are the target. A dark quay runs from a slipway at the edge of the map, around behind the boat shed, to the counting house's back door.

**Quiet.** Don't use the gate. Go along the quay, behind the boat shed and in at the back door. The kill box waits all night for someone who never comes. Plant the charge on the cabinets and leave along the quay.

**Loud.** Going through the gate is the hardest fight in the game so far, on purpose. The better loud way is also the quay: blow the cabinets, then fight back out through the containers.

**After.** Jael: "Somebody talked." Deborah, in a note: "Mr. Carmi in 4D paid his rent this week. All of it. He's been a year behind." The rest of Baal's money is under a loose board in 4D's floor, by the bed. Achan admits he read Hoshea's mail and sold the plan for Pier 4 to Baal for a clean rent book, and that he told Baal the tenants have been meeting. What happens to him depends on the scale:

- **Mercy:** *Hoshea tells him to pack, and helps carry the boxes down to his daughter's car.*
- **Neither:** *Hoshea doesn't say a word to him. Achan is gone by morning.*
- **Fear:** *Achan's door is open in the morning, and his radio is still on. Nobody saw him leave.*

### 7. Naboth's Vineyard

*Deborah Nabors for the tenants · clear out the evictors (wipe out) · Achor Court, your own building · apartment block, medium · Hard*

**Story.** Baal wants Achor Court empty: it is the last plot he needs for his Jericho development. While Hoshea is out, Halberd arrives with eviction notices and rifles and starts clearing the building flat by flat. Deborah collects every tenant's rent money and puts it in his hand: "This month the building pays you. Get them out." **Hoshea:** "It's just the rent, Deborah." **Deborah:** "It's never just the rent, love."

**Map.** Your own building, including the hub's flat: walking into 4C in the middle of a mission is the point. Long hallways with flats off them, the stairwell, and a basement boiler room with the building's fuse box. Out back, a courtyard with bins and washing lines; out front, the steps, with Halberd's van under the streetlight. Tenants are in their flats, and some are lined up in the hallway. The evictors (wage guards and grunts) work door to door.

**Quiet.** Your key opens the courtyard door into the boiler room. Pull the fuse and the whole building goes dark: Halberd has to work by flashlight, and you know where every door is. Every flat has a wardrobe to hide a body or a tied-up evictor in. The gun locker in 4C works as it does at home, so you can refill there.

**Loud.** Go up the front steps. The long hallways are shooting galleries, and your neighbours are behind every door. Killing a civilian moves the scale far more than anything else does.

**Mercy.** Wipe out is done when every evictor is dead, tied up or has surrendered, so this job can be done without a kill. An evictor who surrenders says: "I'm in the Kidron Street building. He put my rent up too."

**After.** Deborah: "Forty years. They'll have to carry me out, and they'll need a bigger van." Baal: "You have cost me a building and some men. I am a patient owner, Mr. Nunn." Ru: "Achor Court was on the news. Hosh, what are you doing?"

### 8. Chariots

*Jael · destroy · Halberd's depot on Hazor Road · compound, large · Hard*

**Story.** Colonel Sisera keeps Halberd's armored trucks and armory at the depot on Hazor Road, ten minutes from Jericho. As long as it stands, nobody gets into the tower and out again. Jael: "Burn his chariots. Leave the Colonel to me. He drinks at my club on Fridays, and he thinks we're friends." The job is on a Friday, and Sisera is not at the depot.

**Map.** A fenced compound with a floodlit parade ground in the middle, open and lit. The motor pool runs along one side: armored trucks in bays and a fuel bowser. There are barracks full of sleeping guards, and the armory, the target, stands beside the fuel store. There are also Sisera's office, a radio room, kennels, and a watchtower with a marksman over the gate. On the river side, a storm drain runs under the fence. A generator behind the barracks powers the floodlights.

**Quiet.** Come in through the storm drain. Cut the generator and the parade ground goes dark. Get past the sleeping barracks without a sound. Plant on the armory: the fuel store goes up with it and takes the motor pool too. After that everyone is awake, and the way out after the blast is the real test.

**Loud.** Take the front gate under the marksman, with heavies and riot shields coming out of the barracks. It is a war against Halberd's best.

**After.** Jael: "I could see it from my roof. So could the Colonel: he was standing next to me. He had no trucks to go back to, so he stayed. He asked for water, and I gave him milk, and a quiet room in the back to lie down in. He won't be needing his trucks." Halberd's new commander is announced the next morning. Baal: "You took my trucks. I have taken something to keep them company." Then Rahab, whispering from a service stairwell at Jericho: "They've got your sister. Police from the Gibeon Street precinct, on a warrant from a judge who rents from him. They move her tomorrow night."

## Chapter 4: Jericho

*"Now Jericho was straitly shut up … none went out, and none came in." (Joshua 6:1)*

### 9. Ruhamah

*Rahab · rescue · the Gibeon Street precinct · sheriff's station, medium · Veteran*

**Story.** Ru is in a cell at the Gibeon Street precinct on a warrant nobody can explain. Rahab: "Most of the officers in there don't know why she's in there. Remember that."

**Map.** Police cars out front under the lights. Inside are the front desk, the bullpen, a locker room, the armory, the evidence room and the cells at the back. Behind the station, a dark impound lot sits behind chain-link, with the sally port (the door for prisoner vans). The sally port is a security door, and its keycard is on the desk sergeant. Cameras cover the cell block, with their console in the watch commander's office. The officers are ordinary cops (wage guards and grunts in blue), not Halberd.

**Quiet.** Go in through the impound lot and open the sally port with the desk sergeant's card. Loop the cell cameras and open Ru's cell. She follows you back out through the lot.

**Loud.** A gunfight in a police station is possible, and terrible. Every officer you kill rents from Baal, the same as you.

**After.** Ru, in the car. What she says depends on the scale:

- **Mercy:** "You didn't hurt anybody who didn't have it coming, and you didn't hurt most of them either. Hosh, come home with me. Tonight." **Hoshea:** "After the rent."
- **Neither:** "Who taught you to do that? The Army didn't teach you that." **Hoshea:** "After the rent."
- **Fear:** "You were smiling, {name}. In there. I saw your face." He doesn't answer.

Then Baal: "Come up and see me. The door is open. My people will try to stop you, of course. Everyone in my building earns their rent." And Rahab: "Thirtieth floor, the laundry window on the east side. I'll hang a red cord in it, and then I'm going home. Don't come looking for me."

### 10. Jericho

*Nobody · reach Baal · Jericho Tower, the top floor · a hand-built map (office rooms, large) · Veteran*

**Story.** Nobody is paying for this one. It is the first job Hoshea has ever done for nothing, and the board card says so: "Pay: nothing."

**Map.** The top floor of Jericho Tower. A roof terrace runs around it (planters, air-conditioning units, a window-cleaning cradle) and plays the part of the yard. The player picks how Hoshea goes up when the job starts: the cradle lands on the terrace's north-east corner, and the elevator opens in the lobby.

- **Front:** the private elevator opens into a lobby behind security doors, covered by cameras and Halberd's best (mercenaries who clear rooms in a stack).
- **East side:** Rahab's laundry window, with the red cord in it, opens into the staff wing (laundry, kitchen, servants' rooms).
- **Middle:** a glass-walled gallery, lit; the camera room; a plant room with the floor's fuse box; Halberd's ready room; and Baal's private armory.
- **Far end:** Baal's office, behind a security door. The keycard is on his bodyguard.

**Quiet.** Ride the cradle up, go down the east terrace to the red cord, and climb in through the laundry. Take the staff corridors to the plant room and cut the power, which puts the gallery in the dark. Loop the cameras, and take the bodyguard's card without a sound.

**Loud.** Take the elevator: mercenaries in a stack, heavies, riot shields, and a marksman across the gallery glass.

**Baal.** Nobody can hurt Baal, and his office stays locked, until you get there. Inside he is alone and unarmed at a long desk, with a fire in the grate. Behind him on the shelves is the **Rent Roll**: every lease and every debt in Port Carmel, in leather ledgers. He trusts paper and nobody else, so there are no copies. Walk up to him and the scene plays.

## The choice

Baal speaks first:

> Sit down, Mr. Nunn. You came a long way to see your landlord. Most tenants write.
>
> Every job you ever did, I paid for. Every dollar of rent you paid me was my own money coming home. You've worked for me since the day you came back, and you're working for me now: I asked you to come up, and here you are.
>
> Everyone in this city pays somebody. I'm the somebody. Kill me and the rent's still due, to whoever comes after me, and you'll have done one last job for nothing.
>
> Or leave me here. An old man in a tall building, with his books.

Who decides depends on the scale, read live, so it counts the floor you just crossed:

| Scale | Who decides | What happens |
| --- | --- | --- |
| Fear 60 or more | Joshua | He doesn't let Baal finish. The speech stops after "Most tenants write," and he fires. |
| Mercy 60 or more | Hoshea | He lets Baal finish, then lowers the gun. |
| In between | You | When the speech ends, you choose: **Kill Baal** or **Spare Baal**. |

In the middle band, if he is not Joshua yet, Baal adds a line before you choose: "I know what you did with the Army's money, Mr. Nunn. Shall I tell you, or will you show me?" What you choose decides which version of the envelope is true.

**Kill.** If he is not Joshua yet, Baal's last word is the name: "Joshua." The epilogue starts with no cut away.

**Spare.** The Hoshea ending.

## Epilogue: Let None Escape

*"Go in, and slay them; let none come forth." (2 Kings 10:25)*

This plays only if Baal is killed. After the shot, Jericho locks down. An alarm horn sounds through the floor, steel shutters drop over the windows and the elevator locks. Rahab's window is shut, and the red cord lies on the laundry floor: she is gone, the one promise Joshua keeps.

- Everyone on the floor is armed and hostile, and knows roughly where you are. Baal's household staff take guns from the ready room. Halberd's reserve comes up the stairs, frees everyone you tied up and wakes everyone you put to sleep. **Everyone you spared on the way up is waiting on the way down.**
- Nobody surrenders to Joshua. Guards who break run and hide, and they have to be found.
- Only death counts. The stairwell door opens when nobody else on the floor is alive, and a counter on the HUD shows how many are left: "11 left".
- Baal's armory, beside his office, is open: refill your ammo, take armor, take any gun on the rack.
- The scale doesn't move during the epilogue, because the story has already decided.

When the last one falls, the stairwell door opens on a grey morning.

## Endings

### Hoshea (Baal spared)

1. Hoshea takes the ledgers down from the shelves one at a time and puts them on the fire. Baal watches the whole of Port Carmel burn, a book at a time, and says nothing until the last one. Then: "Let him go."
2. **The walk out** (short and playable): the same floor and the same guards, and nobody raises a gun. They step aside.
3. *Nobody in the Lowlands paid rent the next month. Nobody could prove who owed what, or to whom. Baal's lawyers tried for a year. Baal still lives at the top of Jericho Tower. Nobody visits.*
4. *The Army paid Hoshea fifteen thousand dollars the week he came home. He sent it to three families, five thousand each: the families of the men from his section who didn't come home. He was broke on purpose. It really was the rent.*

   If he had become Joshua, Baal's letter already said where the money was, so this card changes: *The Army's fifteen thousand dollars was still in the bank on Shiloh Street, where Baal said it was. The week after Jericho, he sent it to three families, five thousand each: the families of the men from his section who didn't come home.*
5. Deborah: "Forty-one years, love."
6. Ru: "Hoshea. Come home." If he had become Joshua, this is the first time anyone has called him Hoshea since Baal's letter, and the save slot's title goes back to *Hoshea*.
7. **Last image:** the flat. Hoshea takes the last card off the contract board and leaves the board empty on the wall.
8. **End card** (below).

### Joshua (Baal killed)

1. *Dawn over the Heights. Joshua walks out of Jericho Tower and nobody stops him. There is nobody left to.*
2. *The Rent Roll is still on the shelf. Baal had heirs, and lawyers. Next month the letters still come under every door in the Lowlands, on the same cream paper, signed by somebody else. Baal was right: the rent is still due.*
3. *The Army paid Joshua fifteen thousand dollars the week he came home. It is still in the bank on Shiloh Street. He never touched it. He never needed a single job.*
4. Ru doesn't call.
5. **Last image:** the flat, the next morning. There is a new card on the contract board, in his own handwriting: he pinned it there himself. *It was never the rent.*
6. **End card** (below).

### End cards

Each ending closes on a black card with one verse from the Old Testament, after the last image and before the run summary. It is the story's last word on who he was. The opening card is Hosea 6:6, so the story starts and ends in Hosea, unless he ends as Joshua.

| Ending | Card | Why |
| --- | --- | --- |
| Hoshea | "And ye shall hallow the fiftieth year, and proclaim liberty throughout all the land unto all the inhabitants thereof: it shall be a jubile unto you; and ye shall return every man unto his possession, and ye shall return every man unto his family." (Leviticus 25:10) | The jubilee, when debts were cancelled: the Rent Roll burns, and he goes home to Ru |
| Hoshea, after being Joshua | "For I will take away the names of Baalim out of her mouth, and they shall no more be remembered by their name." (Hosea 2:17) | Baal gave him the name Joshua, and sparing Baal takes it away |
| Joshua | "Ye have plowed wickedness, ye have reaped iniquity; ye have eaten the fruit of lies: because thou didst trust in thy way, in the multitude of thy mighty men." (Hosea 10:13) | The lie, "it's just the rent", and the violence he trusted instead |

Kill or spare decides the card, whoever made the choice. Hosea 10:13 is from Hosea, not Joshua, on purpose: the prophet he was named for gets the last word on the man he became.

## How it plays

The campaign keeps its current rules (see "How it plays" in the Final Notice outline, in git history): one story job a day, ammo supplied, 70% of every job's pay goes to the rent, a failed job can be restarted on the spot from the result screen, and the messages and calls arrive in the flat. These are the changes:

- **One line, no sides.** The three calls and the three paths are gone. The story branches in what people say, by name and by scale, and at the end.
- **Reactive text.** A message can have up to three versions by the scale (Fear 20 or more, in between, Mercy 20 or more), the same bands the hub uses for how guards behave. It can also have a separate version for Joshua. Clients also react to how a job went: quiet, loud, or with bodies.
- **The rent** keeps coming, and keeps rising, for 4C only. After the twist the rent letters are part of the story: Baal keeps raising the rent, and Hoshea keeps paying it.
- **Pay.** Moshe's clients and Jael pay as story jobs do now. The tenants pay in job 7, and Rahab in job 9. The finale and the epilogue pay nothing. Factions: Moshe is the Exchange and Jael is the Lantern. Deborah, Rahab and the finale belong to no faction.
- **Death shows a verse.** When Hoshea dies, the game-over screen shows one verse from the Old Testament, mostly on mercy, revenge, sacrifice or destruction. It comes from the same pool as survival (`src/data/verses.ts`, already built), and the run's seed picks it.
- **The name is part of the save.** Retrying a chapter after a death goes back to the name he had when the chapter started.
- **Difficulty** follows the days, as now: Easy on days 1 and 2, Medium on days 3 and 4, Hard on days 5 to 8, Veteran on days 9 and 10. The epilogue is part of day 10.

## Level design rules

Every level is hand-built so it can be done quietly or loudly. The floor plans, with guards, routes and room names, are in `LEVELS.md`.

The rules:

- **Two ways in, at least.** The quiet way has darkness, a lock to pick, a camera to loop and somewhere to hide a body. The loud way has a front door, cover and room to fight.
- **The quiet way is longer, and the loud way is more dangerous.** Neither is a trap, except where the story says so (job 6), and even there the map shows it.
- **Being seen never fails a job.** It turns the job loud.
- **No objective needs a kill.** Wipe out can be done by tying everyone up. The only killing the story requires is Baal's death, which the scale or the player chooses, and the epilogue that follows it.
- **The objective room can be reached both ways,** and so can the exit.
- **Each level teaches or tests one thing:** both routes (1), the fuse and the boxcars (2), crowds (3), escort (4), dogs and Halberd (5), reading a trap (6), fighting at home (7), darkness and sleepers (8), mercy under pressure (9), everything (10).

## What has to be built

None of this exists yet. This is the list to work through once the story is agreed. `LEVELS.md` shows where each one is used.

1. **Hand-built mission maps** from ASCII layouts, like the flat's `FLAT_LAYOUT`, instead of seeds. Achor Court's map includes the flat itself.
2. **Fuse boxes.** Hold E to cut the power to a building or an area: the blackout rules switch on in the middle of a mission (jobs 7, 8 and 10).
3. **Sleeping guards** in bunks, who wake to noise (job 8).
4. **New tiles:**
   - **See-through tiles** that block movement but not sight: glass (Jericho's gallery, job 10), fences and bars (most jobs), and water (jobs 5, 6 and 8).
   - **Crawl gaps:** the hedge gap (job 5) and the storm drain under the depot fence (job 8).
   - **A window you climb through:** Rahab's laundry window (job 10).
5. **A reach objective and a scene:** Baal can't be hurt and his office stays locked until you arrive, then the speech and the choice play (job 10).
6. **Lockdown rules** for the epilogue: only death counts, nobody surrenders, captives are freed and sleepers woken, the exits stay locked until nobody is left, and Baal's armory restocks you.
7. **The name:** the `{name}` token, the Fear 60 rename, the save slot title, and guard barks ("It's Joshua!").
8. **Text variants** by scale band and by name, and the client's reaction to quiet, loud or bodies.
9. **One-off moments:** the first-sight line at the kill box (job 6), the envelope in the flat, the board's two last images, and the short walk out.
10. **A choice of start:** the cradle or the elevator, picked when job 10 starts.
11. **Guards who let you in:** bouncers who don't treat you as hostile until you draw a gun or go where customers don't (job 3).
12. **End cards:** a black card with the ending's verse, after the last image (see "End cards").
13. **Numbers in `CONFIG.campaign`:** the rename at Fear 60, the finale thresholds at Fear 60 and Mercy 60, and the text bands at 20.

## Allusions

| In the story | From | Why |
| --- | --- | --- |
| Hoshea | The prophet Hosea (Hebrew *Hoshea*); Hoshea son of Nun (Numbers 13:16) | The prophet of mercy, who spoke against Baal; and Joshua's name before Moses renamed him |
| Joshua | Joshua son of Nun | Took Canaan city by city; at Jericho "utterly destroyed all that was in the city" (Joshua 6:21) |
| Nunn | "Son of Nun" | His surname |
| Baal | The Canaanite god. *Ba'al* means owner, lord or master, and *ba'al bayit* is the master of a house | The antagonist is the city's landlord |
| Moshe | Moses (Hebrew *Moshe*), who gave the law, renamed Hoshea son of Nun and sent him to spy out Canaan (Numbers 13:16), wandered forty years, and died on Mount Nebo in sight of a land he never entered (Deuteronomy 34). At the burning bush: "put off thy shoes from off thy feet" (Exodus 3:5) | Keeps his rules, sends Hoshea in, never crosses the river, and dies on Nebo Street looking across it. The shoe-repair shop |
| Ruhamah "Ru" | Hosea's daughter Lo-Ruhamah, "not pitied", later renamed Ruhamah, "pitied" (Hosea 1:6, 2:1) | The sister, and the mercy end of the scale |
| Rahab | Rahab of Jericho, who hid Joshua's spies and hung a scarlet cord from her window (Joshua 2) | Baal's housekeeper, and the window |
| Achan Carmi | Achan son of Carmi, who took silver and gold from Jericho that was forbidden, and hid it "in the earth in the midst of my tent" (Joshua 7:21). Israel lost at Ai because of it, and he was stoned in the Valley of Achor | The neighbour in Achor Court who sold the plan for Pier 4, and hid the money under his floor |
| Achor Court | The Valley of Achor (Joshua 7:26), "for a door of hope" (Hosea 2:15) | Home |
| Deborah Nabors | Deborah, the judge who sat under her palm tree while "the children of Israel came up to her for judgment", who sent Barak against Sisera and "arose a mother in Israel"; after her, "the land had rest forty years" (Judges 4:5, 5:7, 5:31). And Naboth, who would not sell his vineyard to King Ahab (1 Kings 21) | The building's judge, forty years in 1A ("Forty-one years, love"), who hires Hoshea against Sisera's men. She won't sell, and job 7 is named for Naboth's story |
| Jael Heber | Jael, wife of Heber the Kenite, whose clan was at peace with Sisera's king. Sisera fled the battle on foot to her tent: "He asked water, and she gave him milk" (Judges 5:25), and as he slept she drove a tent peg through his temple (Judges 4:21) | The Lantern's boss, who pays Baal on time and keeps Sisera's friendship, then kills him the night his chariots burn |
| Colonel Sisera, Hazor Road | Sisera, general of the king of Hazor, with 900 iron chariots: "the LORD shall sell Sisera into the hand of a woman" (Judges 4:9); Joshua burned the chariots at Hazor (Joshua 11) | Halberd's commander and depot; job 8, "Chariots" |
| Ai | Joshua's first defeat, then an ambush (Joshua 7 and 8) | Job 6, the trap |
| Eshcol | The valley where the spies cut a cluster of grapes (Numbers 13:23) | The nightclub |
| Nebo Street | Mount Nebo | Moshe's shop |
| Shiloh, Gibeon, Kidron | Places in Joshua and Kings | Street names |
| The Kishon river | The brook Kishon, where Elijah killed the prophets of Baal (1 Kings 18:40) | The river |
| Port Carmel | Mount Carmel, where Elijah faced the prophets of Baal (1 Kings 18) | The city |
| Jericho Tower | Jericho, "straitly shut up" (Joshua 6:1) | The finale |
| $15,000 | Hosea bought his wife back for fifteen pieces of silver (Hosea 3:2) | The envelope |
| Let None Escape | Jehu's massacre of Baal's worshippers in his temple: "let none come forth" (2 Kings 10:25) | The epilogue |
| The Rent Roll burning | The jubilee year, when debts were cancelled and land returned (Leviticus 25) | The Hoshea ending |

Quotations are from the King James Version, which is in the public domain.
