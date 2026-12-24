// What each floor plan in SANTA_LEVELS.md cannot show: the light, who stands where, the steps of the
// job, how its machines protect each other, its boss, and what people say while it happens.
import type { LevelSpec } from '../logic/plan';
import { script, type SantaLine } from './santaCampaign';
import type { MachineKind } from './santaMachines';

export type SantaGoal =
  /** Every machine of these kinds is wrecked. */
  | { kind: 'break'; machines: MachineKind[] }
  /** This many sacks or folders in hand. */
  | { kind: 'take'; what: 'sack' | 'evidence'; n: number }
  /** The boss is out of places to go. */
  | { kind: 'boss' }
  /** The truck is at the extraction. */
  | { kind: 'convoy' }
  /** The premier's choice has been made. */
  | { kind: 'choice' };

export interface SantaWave {
  /** Seconds between waves while the step lasts, how many come, and never more alive than this. */
  every: number;
  count: number;
  max: number;
  tiers: string[];
  first?: number;
}

export interface SantaStep {
  hint: string;
  goal: SantaGoal;
  say?: SantaLine[];
  wave?: SantaWave;
}

export interface SantaBoss {
  /** A look from data/looks.ts and the name over his bar. */
  look: string;
  name: string;
  /** Times he has to be put down. */
  lives: number;
  tier: string;
  weapon: string;
  /** Will not fight (and cannot be hurt) until something changes. */
  waits?: 'projector' | 'podium' | 'betrayal';
  /** What he throws, every few seconds, once he fights. */
  throws?: { every: number; count: number; label: string };
  /** Said each time he goes down, in order. */
  falls: SantaLine[];
}

/** Codes have a 0 or a 1 in them, which generated seed codes never do. */
export interface SantaLevel extends LevelSpec {
  steps: SantaStep[];
  /** Which working machines shield which. */
  shields?: Partial<Record<MachineKind, readonly MachineKind[]>>;
  names?: Partial<Record<MachineKind, string>>;
  boss?: SantaBoss;
  /** Folders needed before the podium's talking points stop working. */
  podiumNeeds?: number;
  rules?: {
    emp?: true; // pylons pulse
    silence?: true; // towers swallow every sound
    paint?: true; // rigs repaint your suit
    confiscate?: true; // a working scanner eats presents
    repair?: { every: number; share: number }; // the booth mends launchers
    orbital?: { while: MachineKind[]; every: number };
    gear?: true; // nodes dress the reinforcements
    restock?: { perSecond: number }; // each belt mends the vending machine
    claims?: true;
    hesitate?: true;
  };
  /** Said when the first (second, third...) machine of a kind goes. */
  onBreak?: Partial<Record<MachineKind, SantaLine[]>>;
  /** Said when a take-goal item is picked up, in order. */
  onTake?: SantaLine[];
  /** What the soldiers mutter, now and then. */
  chatter: SantaLine[];
  extract?: SantaLine[];
}

export const SANTA_LEVELS: SantaLevel[] = [
  {
    plan: 'santa1',
    code: 'XMAS01',
    name: 'The crash site',
    tiers: ['wage', 'tweaker'],
    lit: '13',
    lamps: [[19, 21], [31, 21], [43, 21], [22, 8], [9, 27], [37, 11]],
    guards: {
      '16,21': { route: [[28, 21], [19, 21]] },
      '30,22': { route: [[43, 22], [26, 22]] },
      '22,13': { route: [[22, 3], [22, 18]] },
      '10,9': { facing: 0 },
    },
    steps: [
      {
        hint: 'Find the three sacks of presents',
        goal: { kind: 'take', what: 'sack', n: 3 },
        say: script(`yusuf: The first one is close to you, by the road. One is in the garage. One came down in the south-east lots.
          santa: Any of them ticking?
          yusuf: They are your presents. You tell me.`),
      },
    ],
    onTake: script(`santa: One. Bit scorched. Nobody will mind.
      santa: Two. This one has the List in it.
      santa: Three. Every child in this street, accounted for.`),
    chatter: script(`soldier: Command says it's an unidentified reindeer.
      soldier: My shift ended four hours ago. My shift ended in October.
      soldier: He's on the list? What list? There's a LIST?
      soldier: I asked for a bicycle once. When I was seven.
      soldier: Sergeant says if it says "ho", shoot it.`),
    extract: script(`salma: Bakery door's open. Wipe your boots.`),
  },
  {
    plan: 'santa2',
    code: 'XMAS02',
    name: 'The switchyard',
    tiers: ['wage', 'grunt', 'wage'],
    lit: '1',
    lamps: [[16, 32], [29, 31], [22, 22], [10, 15], [34, 15], [45, 21]],
    guards: {
      '24,27': { facing: 235 },
      '28,26': { facing: 0 },
      '22,20': { facing: 270 },
      '13,16': { route: [[2, 15], [18, 15]] },
      '33,16': { route: [[45, 15], [26, 15]] },
      '22,10': { route: [[22, 4], [22, 13]] },
      '41,21': { facing: 180 },
    },
    names: { podium: "[CHECKPOINT_CZAR]'s desk" },
    rules: { emp: true, confiscate: true },
    steps: [
      {
        hint: 'Shoot out the present scanner at the checkpoint',
        goal: { kind: 'break', machines: ['scanner'] },
        say: script(`czar: Next! Purpose of visit? Form 7? This is form 7-B. Back of the line.
          santa: There's nobody in the line.
          czar: Then it will be quick.`),
      },
      {
        hint: 'Break the three EMP pylons',
        goal: { kind: 'break', machines: ['pylon'] },
        say: script(`yusuf: Three pylons. One in the transformer hall, two out in the yard. They hum before they pulse. When they hum, know where you are standing.`),
        wave: { every: 40, count: 2, max: 9, tiers: ['wage', 'grunt'] },
      },
    ],
    onBreak: {
      scanner: script(`czar: That was government property! I had stamps in there! I had the BIG stamp in there!`),
      podium: script(`czar: My desk! Where will I put my OTHER stamps?`),
      pylon: script(`hana: The ventilators stayed on that time. Keep going.
        yusuf: One left. My soldering iron and I salute you.
        hana: Lights. We have lights. Somebody downstairs is crying, the good kind.`),
    },
    chatter: script(`soldier: Did the lights just... Is that us? Do WE do that?
      soldier: My phone's dead. How do I know what I think?
      soldier: Confiscated: one doll, one coat, one orange. Reason: "vibes".
      soldier: The stamp says APPROVED but he's holding it upside down.`),
    extract: script(`yusuf: North road, before they find a fuse.`),
  },
  {
    plan: 'santa3',
    code: 'XMAS03',
    name: 'The battery',
    tiers: ['grunt', 'wage'],
    lit: '1',
    lamps: [[26, 32], [16, 11], [36, 11], [16, 28], [36, 28], [7, 9], [45, 9], [7, 31], [45, 31]],
    shields: { launcher: ['radar'], core: ['radar', 'launcher'] },
    rules: { repair: { every: 16, share: 0.3 } },
    names: { booth: "[PROCUREMENT_NAME]'s booth" },
    steps: [
      {
        hint: 'Break the radar: it guides everything else',
        goal: { kind: 'break', machines: ['radar'] },
        say: script(`santa: That's it, then. That's what he went left for.
          yusuf: Radar first. It feeds the drones and it shields the launchers.`),
      },
      {
        hint: 'Break the four launchers',
        goal: { kind: 'break', machines: ['launcher'] },
        say: script(`procurement: Combat-proven! Ask about our multi-buy! Every launcher you break today is a case study tomorrow!
          yusuf: That booth on the east side is repairing them. Shut the shop.`),
        wave: { every: 30, count: 2, max: 8, tiers: ['grunt'] },
      },
      {
        hint: 'Overload the core: presents, right up against it',
        goal: { kind: 'break', machines: ['core'] },
        say: script(`yusuf: Shield's open. Put them in close and it eats its own field.
          lina: Told you.`),
        wave: { every: 26, count: 2, max: 7, tiers: ['grunt', 'merc'] },
      },
    ],
    onBreak: {
      booth: script(`procurement: You can't cancel, there's a FRAMEWORK AGREEMENT...`),
      launcher: script(`santa: One.
        santa: Two.
        santa: Three.
        santa: And that's the one that fired. I remember where it stood.`),
      core: script(`The hum stops. It is the first time you have heard the sea from here.
        santa: That was for him. It doesn't help as much as I'd hoped.`),
    },
    chatter: script(`soldier: It's intercepting a snowball. That's forty thousand dollars. That's another forty.
      soldier: Why does the egg get air conditioning?
      soldier: I aimed for "warning". It doesn't have a "warning".`),
    extract: script(`yusuf: Sky's clear. North gate, go.`),
  },
  {
    plan: 'santa4',
    code: 'XMAS04',
    name: 'The quiet quarter',
    tiers: ['grunt', 'wage'],
    lit: '1234',
    lamps: [[22, 6], [22, 32], [8, 18], [46, 18], [29, 23], [19, 22]],
    guards: {
      '14,20': { route: [[2, 20], [22, 20]] },
      '36,20': { route: [[29, 20], [49, 20]] },
      '26,8': { route: [[26, 3], [26, 16]] },
      '26,30': { route: [[26, 18], [26, 24]] },
    },
    shields: { podium: ['emitter'] },
    podiumNeeds: 3,
    names: { podium: 'The talking points' },
    rules: { silence: true },
    boss: { look: 'suit', name: '[SPOKESPERSON_NAME]', lives: 0, tier: 'wage', weapon: 'sidearm', waits: 'podium', falls: [] },
    steps: [
      {
        hint: 'Break the three silence towers',
        goal: { kind: 'break', machines: ['emitter'] },
        say: script(`The sound goes out of the world like water out of a sink.
          hana: (a note, held up in a window) THREE TOWERS. LOOK BOTH WAYS.`),
      },
      {
        hint: 'Collect evidence: three folders',
        goal: { kind: 'take', what: 'evidence', n: 3 },
        say: script(`spokesperson: We have looked into the incident and found that it did not occur, and that it was regrettable, and that they did it.
          yusuf: There are folders with the actual dates on them. The school, the radio shop, the alley west of the clinic, and one that he is standing on.`),
        wave: { every: 45, count: 2, max: 9, tiers: ['grunt'] },
      },
      {
        hint: 'Fact-check [SPOKESPERSON_NAME]: break the podium',
        goal: { kind: 'break', machines: ['podium'] },
        say: script(`santa: Page four. Read page four out loud.
          spokesperson: I'd refer you to... I'd refer you to page...`),
      },
    ],
    onTake: script(`santa: Dates. Times. Somebody was careful.
      santa: Photographs. Signed on the back.
      santa: That's a chain of command. With a coffee ring on it.
      santa: And the draft of the denial, from the day before.`),
    onBreak: {
      emitter: script(`A dog barks. Somebody laughs, two streets over. You had forgotten that they do that.
        A tap is running. A radio is playing something terrible. It is wonderful.
        hana: Can you hear me?
        santa: Every word.`),
      podium: script(`spokesperson: No further questions! There are no further questions! I'm out of... I'm out of answers.`),
    },
    chatter: script(`soldier: (mouths something)
      soldier: (waves both arms, points at own ears)
      soldier: (writes "WHAT" on a crate)
      soldier: (shrugs with his entire body)`),
    extract: script(`hana: North road. Walk where I can hear you.`),
  },
  {
    plan: 'santa5',
    code: 'XMAS05',
    name: 'The workshop',
    tiers: ['grunt', 'wage', 'grunt'],
    lit: '1256',
    lamps: [[14, 33], [38, 33], [53, 14]],
    guards: {
      '42,9': { route: [[42, 13], [48, 13]] },
      '12,27': { route: [[10, 27], [10, 21]] },
      '48,23': { route: [[42, 25]] },
    },
    rules: { paint: true },
    boss: {
      look: 'suit',
      name: '[GENERAL_NAME]',
      lives: 2,
      tier: 'merc',
      weapon: 'operator',
      waits: 'projector',
      throws: { every: 5, count: 2, label: 'SLIDE' },
      falls: script(`general: Next slide. NEXT SLIDE!`),
    },
    steps: [
      {
        hint: 'Break the three rebranding rigs',
        goal: { kind: 'break', machines: ['sprayer'] },
        say: script(`general: Slide one. "Santa: One Of Our Own." Slide two is a picture of slide one.
          lina: If you get painted, the dye works on the right has a red vat. Or stick your head in the sack that's in there.`),
      },
      {
        hint: 'Interrupt the briefing: break the three projectors in the auditorium',
        goal: { kind: 'break', machines: ['projector'] },
        say: script(`general: Slide nineteen. Here we see a precise strike. The precision is the green circle. The strike is the rest of the slide.`),
      },
      {
        hint: 'Put [GENERAL_NAME] down',
        goal: { kind: 'boss' },
        say: script(`general: You cannot stop a presentation in the middle! There are forty-one slides!`),
        wave: { every: 30, count: 2, max: 7, tiers: ['grunt'] },
      },
    ],
    onBreak: {
      sprayer: script(`santa: It's red so that he can find me in the snow.
        lina: The poster's peeling. There's another poster under it. It's the same poster.
        santa: That's the last of the paint.`),
      projector: script(`general: Technical difficulties. Nobody look away.
        general: Slide twenty-three is... imagine slide twenty-three.
        general: The LAMP! Do you know what the lamp COSTS?`),
    },
    chatter: script(`soldier: Is that our Santa or their Santa?
      soldier: New suit looks good on him. Slimming.
      soldier: Slide thirty-one. I've seen slide thirty-one. I dream about slide thirty-one.
      soldier: They painted my lunch.`),
    extract: script(`salma: There. Red again. Come home, east door.`),
  },
  {
    plan: 'santa6',
    code: 'XMAS06',
    name: 'The ridge',
    tiers: ['grunt', 'merc', 'grunt'],
    lamps: [[10, 13], [46, 13], [28, 30], [21, 13], [35, 25]],
    lit: '1',
    guards: {
      '12,12': { route: [[6, 12], [12, 16]] },
      '44,12': { route: [[50, 12], [44, 16]] },
    },
    shields: { uplink: ['spotter'] },
    rules: { orbital: { while: ['spotter', 'uplink'], every: 8.5 } },
    steps: [
      {
        hint: 'Break the three ground spotters',
        goal: { kind: 'break', machines: ['spotter'] },
        say: script(`yusuf: Dust is thick. It only knows where you are because three idiots with tripods are telling it.
          hardliner: Why has it not fired? Why is it WARMING UP? In my day the sky was simply on fire.`),
        wave: { every: 40, count: 2, max: 9, tiers: ['grunt'] },
      },
      {
        hint: 'Overload the uplink with presents',
        goal: { kind: 'break', machines: ['uplink'] },
        say: script(`yusuf: It's blind. Now the dish: every present is a signature to it. Give it more signatures than it can count.
          santa: Two billion's my usual.`),
        wave: { every: 24, count: 2, max: 8, tiers: ['grunt', 'merc'] },
      },
    ],
    onBreak: {
      spotter: script(`yusuf: One down. It just carved its own name into an empty hill.
        yusuf: Two. It is squinting.
        yusuf: And it's guessing.`),
      uplink: script(`Something very far up blinks twice and goes out. A new star, for about a second.
        santa: Make a wish.`),
    },
    chatter: script(`soldier: We have a laser in SPACE and I share a helmet.
      soldier: Don't look at the dot. Don't BE the dot.
      soldier: It wrote "test" on my car.`),
    extract: script(`yusuf: North track. You should see the sky from there. Properly.`),
  },
  {
    plan: 'santa7',
    code: 'XMAS07',
    name: 'The corridor',
    tiers: ['wage', 'grunt'],
    lit: '123',
    lamps: [[8, 11], [26, 16], [40, 11], [50, 16], [64, 11], [72, 16]],
    publicRooms: 'out',
    guards: {
      '22,11': { passive: true, facing: 90 },
      '27,17': { passive: true, facing: 270 },
      '38,11': { passive: true, facing: 90 },
      '44,17': { passive: true, facing: 270 },
      '56,17': { passive: true, facing: 270 },
      '62,11': { passive: true, facing: 90 },
    },
    names: { scanner: 'Humanitarian scanner' },
    rules: { confiscate: true },
    boss: {
      look: 'suit',
      name: '[OPPOSITION_NAME]',
      lives: 2,
      tier: 'merc',
      weapon: 'sbr',
      waits: 'betrayal',
      throws: { every: 6.5, count: 1, label: 'AMENDMENT' },
      falls: script(`opposition: I want it on record that I shot at you with GREAT reluctance.`),
    },
    steps: [
      {
        hint: 'Walk the truck east: stay close to it',
        goal: { kind: 'convoy' },
        say: script(`opposition: The road is open! I made some calls. I said, "within reason". They love it when I say that.
          yusuf: There's a scanner on the north side of the road. If it is running when the truck goes by, there will be no truck.
          opposition: I'd break it. I mean, I would never break it. I would express concern near it.`),
        wave: { every: 34, count: 2, max: 9, tiers: ['wage', 'grunt'], first: 40 },
      },
      {
        hint: 'Put [OPPOSITION_NAME] down',
        goal: { kind: 'boss' },
        wave: { every: 40, count: 2, max: 6, tiers: ['grunt'] },
      },
    ],
    onBreak: {
      scanner: script(`opposition: Shocking. I am shocked. Drive faster.`),
    },
    chatter: script(`soldier: Corridor's open. Corridor's closed. Corridor's a state of mind.
      soldier: He signed it. Then he signed the thing that cancels it.
      soldier: Is there a present in there for me? Asking for a friend. I'm the friend.`),
    extract: script(`lina: IT'S HERE! IT'S HERE! Everyone stay in LINE!`),
  },
  {
    plan: 'santa8',
    code: 'XMAS08',
    name: 'The other town',
    tiers: ['tweaker'],
    lamps: [[24, 30], [24, 8], [10, 19], [38, 19]],
    lit: '',
    boss: {
      look: 'atnas',
      name: 'ATNAS',
      lives: 5,
      tier: 'merc',
      weapon: 'sbr',
      throws: { every: 4.2, count: 2, label: 'COAL' },
      falls: script(`atnas: You heard him say left. You had time. You had time to say no.
        atnas: You brought him. Every year you put him at the front, where they could see him.
        atnas: You could stop. Put it down and sit with him. I would let you.
        atnas: He was afraid. Did you know that? You never asked.`),
    },
    steps: [
      {
        hint: 'Put ATNAS down, wherever he comes up',
        goal: { kind: 'boss' },
        say: script(`It is your street, with the houses the wrong way round. There is snow on it, the real kind. There is a set of small hoofprints in the snow.
          atnas: .etal er'uoY
          atnas: You're late.`),
        wave: { every: 30, count: 1, max: 3, tiers: ['tweaker', 'wage'] },
      },
    ],
    chatter: script(`soldier: .oh oh oH
      soldier: Which one do I shoot? Which one do I SHOOT?`),
    extract: script(`rudolph: He's wrong, you know. I wasn't afraid. I was busy.
      rudolph: Go on, boss. It's foggy. I'll be at the front.`),
  },
  {
    plan: 'santa9',
    code: 'XMAS09',
    name: 'The port',
    tiers: ['grunt', 'merc'],
    roleTier: 'merc',
    lit: '123',
    lamps: [[24, 32], [36, 32], [12, 17], [28, 20], [44, 16], [28, 4]],
    guards: {
      '18,21': { route: [[4, 21], [24, 21]] },
      '12,31': { route: [[2, 31], [24, 31]] },
      '46,31': { route: [[54, 31], [32, 31]] },
      '28,10': { route: [[28, 3], [28, 15]] },
    },
    rules: { gear: true },
    steps: [
      {
        hint: 'Cut the four supply nodes',
        goal: { kind: 'break', machines: ['node'] },
        say: script(`yusuf: Four nodes. One in each warehouse, one behind customs, one by the west stacks.
          patron: (on the tannoy) YOUR ORDER HAS SHIPPED. YOUR ORDER HAS SHIPPED. YOUR ORDER HAS SHIPPED.`),
        wave: { every: 24, count: 2, max: 11, tiers: ['merc'], first: 15 },
      },
    ],
    onBreak: {
      node: script(`patron: WE NOTICED A PROBLEM WITH YOUR DELIVERY.
        soldier: Why is my vest made of cardboard?
        patron: WE ARE DEEPLY CONCERNED. A REPLACEMENT HAS BEEN APPROVED.
        patron: THIS ITEM IS NO LONGER AVAILABLE IN YOUR REGION.`),
    },
    chatter: script(`soldier: New rifle. Still has the price on it. That's more than my house.
      soldier: It says "for defensive use only" in very small letters.
      soldier: The crate says "with our thoughts and prayers".`),
    extract: script(`yusuf: Nothing is coming in. Nothing! North gate!`),
  },
  {
    plan: 'santa10',
    code: 'XMAS10',
    name: 'The expo hall',
    tiers: ['grunt', 'merc'],
    roleTier: 'merc',
    lit: '1',
    lamps: [[24, 32], [46, 28]],
    rules: { restock: { perSecond: 110 } },
    names: { booth: "[PROCUREMENT_NAME]'s other booth" },
    steps: [
      {
        hint: 'Cut the three supply lines',
        goal: { kind: 'break', machines: ['belt'] },
        say: script(`patron: WELCOME. PLEASE SELECT AN ALLY.
          santa: Three belts feeding it. Belts first.
          patron: YOU HAVE SELECTED: ALL OF THEM, UNCONDITIONALLY.`),
      },
      {
        hint: 'Break [FOREIGN_PATRON]',
        goal: { kind: 'break', machines: ['vending'] },
        say: script(`patron: LOW STOCK. LOW STOCK. PLEASE CONTACT YOUR REPRESENTATIVE.
          santa: I think they did.`),
      },
    ],
    onBreak: {
      belt: script(`patron: A SPIRITED DEBATE HAS BEEN HELD. DELIVERIES WILL CONTINUE.
        patron: WE CALL ON BOTH SIDES TO STOP SHOOTING THE VENDING MACHINE.
        patron: OUT OF ORDER. OUT OF ORDER. OUT OF...`),
      booth: script(`procurement: This is a TRADE SHOW! There are CANAPES!`),
      vending: script(`It goes over slowly, the way big things do. A single coin rolls out of the tray and stops against your boot.
        santa: Change.`),
    },
    chatter: script(`soldier: I came out of slot B4. I don't remember anything before slot B4.
      soldier: It takes exact change. It's never exact.
      soldier: Free lanyard with every battalion.`),
    extract: script(`yusuf: South-east lot. I have the engine running. I have an ENGINE.`),
  },
  {
    plan: 'santa11',
    code: 'XMAS11',
    name: 'The square',
    tiers: ['merc', 'grunt'],
    lit: '12',
    lamps: [[14, 8], [42, 8], [14, 30], [42, 30], [28, 34], [28, 19]],
    rules: { claims: true, hesitate: true },
    names: { podium: 'The lectern' },
    steps: [
      {
        hint: 'Bring down [MECHA_PREMIER]',
        goal: { kind: 'break', machines: ['mecha'] },
        say: script(`premier: My fellow citizens! There is no one else who can do this! I have made sure of it!
          settler: This square is ours. That bench is ours. Where you're standing is about to be ours.
          hardliner: Why are you TALKING? Hit him! If he waits, hit him twice!`),
        wave: { every: 30, count: 2, max: 7, tiers: ['grunt'], first: 20 },
      },
      { hint: 'Decide', goal: { kind: 'choice' } },
    ],
    onBreak: {
      claim: script(`settler: That stick was HISTORIC! I put it there on Tuesday!
        settler: I'll put in three more! I have a CATALOGUE of sticks!
        settler: This is an outrage against the stick!
        settler: ...
        settler: I have no more sticks.`),
      podium: script(`premier: I can shout! I don't NEED the lectern!`),
    },
    chatter: script(`soldier: He's got cup holders in there. I've seen them.
      soldier: Is he allowed to be a robot? Is there a law?
      soldier: Four more years, he says. Of what? OF WHAT?`),
    extract: script(`lina: The bell! Can you hear the bell? This way!`),
  },
];

export const SANTA_LEVEL_BY_PLAN: Record<string, SantaLevel> = Object.fromEntries(SANTA_LEVELS.map((l) => [l.plan, l]));
export const SANTA_LEVEL_BY_CODE: Record<string, SantaLevel> = Object.fromEntries(SANTA_LEVELS.map((l) => [l.code, l]));
