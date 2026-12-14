// The campaign, "Hoshea": who speaks, what they say, and the story jobs. The outline is STORY.md;
// the rules that move through it are in logic/campaign.ts. Every job is played on a hand-built
// level (floor plans in LEVELS.md, notes in data/levels.ts), named by its seed code.
//
// Text tokens: {name} is Hoshea, or Joshua once Baal has renamed him; {hosh} is what Ru calls him
// (Hosh, or Joshua); {mr} is what Baal calls him (Mr. Nunn, or Joshua).
// A page can carry `when`: it is shown only if the moment it arrived matches (the scale's band, his
// name, how the job went). Pages without one are always shown.
import type { SeedInfo } from '../logic/seed';

export type SpeakerId = 'holdings' | 'baal' | 'moshe' | 'ru' | 'rahab' | 'jael' | 'deborah' | 'achan' | 'hoshea' | 'evictor' | 'narration' | 'card' | 'nobody';

export interface Speaker {
  name: string;
  channel: string; // how it reaches you
  color: string;
}

export const SPEAKERS: Record<SpeakerId, Speaker> = {
  holdings: { name: 'Baal Holdings', channel: 'letter under the door', color: '#c9ced6' },
  baal: { name: 'B.', channel: 'a letter on cream paper', color: '#e6d3a3' },
  moshe: { name: 'Moshe', channel: 'phone, from the shop on Nebo Street', color: '#ffd34d' },
  ru: { name: 'Ru', channel: 'phone, from across the river', color: '#8fe388' },
  rahab: { name: 'Rahab', channel: 'phone', color: '#ff7b72' },
  jael: { name: 'Jael Heber', channel: 'phone', color: '#4fc3f7' },
  deborah: { name: 'Deborah Nabors', channel: '1A, down the hall', color: '#f2c38b' },
  achan: { name: 'Mr. Carmi', channel: '4D, across the hall', color: '#b0b8c4' },
  hoshea: { name: '{name}', channel: '', color: '#ffffff' },
  evictor: { name: 'An evictor', channel: 'tied up in a wardrobe', color: '#9aa5b1' },
  narration: { name: '', channel: '', color: '#ffffff' },
  card: { name: '', channel: '', color: '#ffffff' },
  nobody: { name: 'Nobody', channel: '', color: '#9aa5b1' },
};

/** Where the Fear vs Mercy scale stood when a message arrived (CONFIG.campaign.bandAt). */
export type Band = 'fear' | 'neither' | 'mercy';
/** How the job went: nobody hurt and no alarm, an alarm, or bodies. */
export type How = 'quiet' | 'loud' | 'bodies';

export interface When {
  band?: Band[];
  joshua?: boolean; // called Joshua when it arrived
  wasJoshua?: boolean; // was renamed, then got his name back (endings)
  how?: How[];
}

export interface Page {
  who: SpeakerId;
  text: string;
  when?: When;
}

/** A message, call or chapter card, shown in the flat a page at a time. */
export interface Beat {
  id: string;
  title: string; // for the story-so-far list
  pages: Page[];
}

export interface Chapter {
  n: number;
  title: string;
  line: string;
}

export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'Notice to Tenant', line: "You came home from the war to a flat, a bad shoulder and a rent you can't pay. That's the story you tell." },
  { n: 2, title: 'Spies', line: 'Moshe wants eyes and ears. Everyone in Port Carmel talks about the Owner, and nobody has met him.' },
  {
    n: 3,
    title: 'Over the River',
    line: '"Moses my servant is dead; now therefore arise, go over this Jordan." (Joshua 1:2)\n\nMoshe\'s book is yours now. Every name in it pays Baal rent, and some of them will pay you to make it stop.',
  },
  { n: 4, title: 'Jericho', line: '"Now Jericho was straitly shut up ... none went out, and none came in." (Joshua 6:1)' },
];

const card = (n: number): Beat => {
  const c = CHAPTERS[n - 1];
  return { id: `ch${n}`, title: `Chapter ${n}: ${c.title}`, pages: [{ who: 'card', text: c.line }] };
};

export interface StoryJob {
  id: string;
  n: number; // 1..10, 11 for the epilogue
  chapter: number;
  title: string;
  client: SpeakerId; // who hires you (their name goes on the card)
  faction?: string; // the client's faction, for standing
  target?: string; // whose people you hit
  seed: SeedInfo; // the base code is the level's (data/levels.ts)
  card: string; // one line on the board card
  brief: string; // shown on the board and when the mission starts
  after: string[]; // beats queued when the job is done
  fail: string; // what the client says when it goes wrong (the job comes back tomorrow)
  unpaid?: boolean; // nobody is paying for this one
  finale?: boolean; // Jericho: reach Baal, then kill or spare him
  epilogue?: boolean; // Let None Escape: plays only if Baal dies
}

const seed = (base: string, difficulty: SeedInfo['difficulty'], mission: SeedInfo['mission']): SeedInfo => ({ base, difficulty, mission, params: [] });

export const STORY_JOBS: StoryJob[] = [
  // ---- Chapter 1: Notice to Tenant
  {
    id: 'pledge',
    n: 1,
    chapter: 1,
    title: 'First of the Month',
    client: 'moshe',
    faction: 'exchange',
    seed: seed('CARMEL', 'ESY', 'NTLB'),
    card: 'Steal the pledge book from Carmel Loans',
    brief:
      "Carmel Loans, on Shiloh Street. My client wants the pledge book: every loan, every name, every address. It's a book. Bring it out. Nobody in there needs to get hurt for a book.\n\nBack door's got a cheap lock. Front door's got a man with a shotgun. Your call.",
    after: ['pledge-done'],
    fail: "That went sideways, son. The book will keep till tomorrow.",
  },
  {
    id: 'spoilage',
    n: 2,
    chapter: 1,
    title: 'Spoilage',
    client: 'moshe',
    faction: 'exchange',
    target: 'lantern',
    seed: seed('SPLAGE', 'ESY', 'DSTYR'),
    card: "Spoil the Lantern's cold store in the rail yard",
    brief: "The Lantern Syndicate has been squeezing a grocer on my books. Their product sits in a cold store at the rail yard, and the compressor keeps it cold. Spoil it.",
    after: ['spoilage-done', 'deborah-rent', 'rent-up', 'ru-room', 'ch2'],
    fail: 'The cold store is still humming, and the Lantern is awake now. Tomorrow, quieter.',
  },
  // ---- Chapter 2: Spies
  {
    id: 'eshcol',
    n: 3,
    chapter: 2,
    title: 'Eshcol',
    client: 'moshe',
    faction: 'exchange',
    target: 'lantern',
    seed: seed('ESHCLB', 'MDM', 'PLNT'),
    card: "Plant a bug under Jael Heber's booth at Club Eshcol",
    brief:
      "A client wants ears in Club Eshcol's VIP lounge, where Jael Heber does business. The lounge door takes a keycard, and the VIP host wears it on his belt. Plant the bug under her booth.\n\nThe bouncers let customers in. Don't give them a reason not to.",
    after: ['eshcol-done'],
    fail: 'No bug, and Jael will be counting faces at the door now. Tomorrow.',
  },
  {
    id: 'scarlet',
    n: 4,
    chapter: 2,
    title: 'The Scarlet',
    client: 'moshe',
    faction: 'exchange',
    target: 'lantern',
    seed: seed('SCARLT', 'MDM', 'RSCU'),
    card: 'Get Rahab out of the Scarlet Motor Inn',
    brief:
      "The Lantern took a woman off the Scarlet Motor Inn's night desk. Rahab. They're holding her in one of the rooms until somebody pays. My client wants her back unharmed. Walk her out; she isn't quiet and she can't fight.",
    after: ['scarlet-done'],
    fail: "She's still in that room, son. Tomorrow, and carefully.",
  },
  {
    id: 'nebo',
    n: 5,
    chapter: 2,
    title: 'Nebo',
    client: 'moshe',
    faction: 'exchange',
    target: 'halberd',
    seed: seed('NEBHSE', 'HRD', 'NTLC'),
    card: "Steal the Clerk's laptop from his house in the Heights",
    brief:
      "Forty years I've run jobs, and I've never had this much work from so few people. Everything I passed you came through one broker. The Clerk. I want to know who he works for. His laptop is in his study, in a house in the Heights, with Halberd on the gate and dogs in the garden.\n\nThis one's mine. I'm paying, not a client.",
    after: ['nebo-done', 'moshe-dead', 'baal-offer', 'hoshea-pays', 'ch3'],
    fail: "The Clerk still has his laptop. And now he knows somebody wants it. Tomorrow.",
  },
  // ---- Chapter 3: Over the River
  {
    id: 'ai',
    n: 6,
    chapter: 3,
    title: 'Ai',
    client: 'jael',
    faction: 'lantern',
    target: 'halberd',
    seed: seed('PYER4A', 'HRD', 'DSTYR'),
    card: "Burn the rent books at Baal's counting house, Pier 4",
    brief:
      "Every corner the Lantern works pays the Owner rent, in cash, to a counting house at Pier 4. The rent books for the whole Lowlands are in there too. Burn the books and nobody can prove what anybody owes.\n\nThe gate's got two old men and a dog.",
    after: ['ai-done', 'achan'],
    fail: "The books are still there, and so are we. Try it again tomorrow.",
  },
  {
    id: 'vineyard',
    n: 7,
    chapter: 3,
    title: "Naboth's Vineyard",
    client: 'deborah',
    target: 'halberd',
    seed: seed('ACHRCT', 'HRD', 'WPOT'),
    card: 'Clear the evictors out of Achor Court',
    brief:
      "Halberd came while you were out, with eviction notices and rifles. They're going flat by flat. He wants the building empty for his tower. Every tenant put in, love: this month the building pays you. Get them out.\n\n{name}: \"It's just the rent, Deborah.\"\nDeborah: \"It's never just the rent, love.\"\n\nYour key opens the courtyard door to the boiler room. The fuse box is in there.",
    after: ['vineyard-done'],
    fail: "They're still in the building, love. Come back tomorrow. We'll be here. We always are.",
  },
  {
    id: 'chariots',
    n: 8,
    chapter: 3,
    title: 'Chariots',
    client: 'jael',
    faction: 'lantern',
    target: 'halberd',
    seed: seed('HAZRDP', 'HRD', 'DSTYR'),
    card: "Destroy the armory at Halberd's depot on Hazor Road",
    brief:
      "Colonel Sisera keeps Halberd's trucks and armory at the depot on Hazor Road, ten minutes from Jericho. As long as it stands, nobody gets into that tower and out again. Burn his chariots.\n\nLeave the Colonel to me. He drinks at my club on Fridays, and he thinks we're friends. It's Friday.",
    after: ['chariots-done', 'baal-trucks', 'rahab-ru', 'ch4'],
    fail: "The armory stands. The Colonel will be counting his rifles twice. Tomorrow, then.",
  },
  // ---- Chapter 4: Jericho
  {
    id: 'ruhamah',
    n: 9,
    chapter: 4,
    title: 'Ruhamah',
    client: 'rahab',
    seed: seed('GBEN9S', 'VTR', 'RSCU'),
    card: 'Get Ru out of the cells at the Gibeon Street precinct',
    brief:
      "Ru is in a cell at the Gibeon Street precinct, on a warrant nobody can explain. The sally port out back takes the desk sergeant's keycard. Most of the officers in there don't know why she's in there. Remember that.",
    after: ['ruhamah-done', 'baal-door', 'rahab-cord'],
    fail: "They haven't moved her yet. You have one more night. Please.",
  },
  {
    id: 'jericho',
    n: 10,
    chapter: 4,
    title: 'Jericho',
    client: 'nobody',
    seed: seed('JERCHT', 'VTR', 'SSNT'),
    card: 'Reach Baal at the top of Jericho Tower. Pay: nothing.',
    brief:
      "Nobody is paying for this one. The top floor of Jericho Tower, and Baal at the far end of it, behind a door his bodyguard has the card for. Rahab's red cord hangs in the laundry window on the east side.",
    after: [],
    fail: 'Jericho is still standing. So is he.',
    unpaid: true,
    finale: true,
  },
  {
    id: 'letnone',
    n: 11,
    chapter: 4,
    title: 'Let None Escape',
    client: 'nobody',
    seed: seed('LETNNE', 'VTR', 'WPOT'),
    card: 'Kill everyone on the floor',
    brief: '"Go in, and slay them; let none come forth." (2 Kings 10:25)\n\nJericho locks down. The stairwell opens when nobody else on the floor is alive. Baal\'s armory is open.',
    after: [],
    fail: 'Jericho still has people in it.',
    unpaid: true,
    epilogue: true,
  },
];

export const JOB_BY_ID: Record<string, StoryJob> = Object.fromEntries(STORY_JOBS.map((j) => [j.id, j]));

/**
 * The story in order: one job per step, and the board offers nothing else. Step i is on the board
 * from day i + 1 at the earliest (one job a day), so its difficulty must suit that day. The
 * epilogue is on the same day as the finale, and only if Baal dies.
 */
export const STORY_STEPS: string[] = ['pledge', 'spoilage', 'eshcol', 'scarlet', 'nebo', 'ai', 'vineyard', 'chariots', 'ruhamah', 'jericho', 'letnone'];

/** What waits for you on day 1. */
export const CAMPAIGN_START = ['opening', 'ch1', 'notice', 'ru-home', 'moshe-doors'];

export const BEATS: Beat[] = [
  { id: 'opening', title: 'For I desired mercy', pages: [{ who: 'card', text: '"For I desired mercy, and not sacrifice."\n\nHosea 6:6' }] },
  card(1),
  {
    id: 'notice',
    title: 'Notice to tenant',
    pages: [
      {
        who: 'holdings',
        text: 'NOTICE TO TENANT\n\nAchor Court has been acquired by Baal Holdings. The rent for Flat 4C is $800, due in three days, and will be reviewed every three days thereafter.\n\nBaal Holdings. We own the ground you stand on.',
      },
    ],
  },
  {
    id: 'ru-home',
    title: 'Ru calls',
    pages: [
      { who: 'ru', text: "You're home. You're actually home. There's a room here, across the river, for as long as you want it." },
      { who: 'hoshea', text: "I've got a flat, Ru. I just need to make rent." },
    ],
  },
  {
    id: 'moshe-doors',
    title: 'Moshe calls',
    pages: [
      {
        who: 'moshe',
        text: "You're Nunn's boy. I hear the Army taught you to open doors. I've got doors. Come and see me on Nebo Street if you're after rent money.\n\nI'll pin the work to the board on your wall. One job a day. Most of the pay will go on your rent; the rest is yours to spend at the workbench.",
      },
    ],
  },
  {
    id: 'pledge-done',
    title: 'First of the Month: the book',
    pages: [
      { who: 'moshe', text: "Clean. That's how I like it.", when: { how: ['quiet'] } },
      { who: 'moshe', text: "Noisy, but nobody hurt. I can live with noisy.", when: { how: ['loud'] } },
      { who: 'moshe', text: 'I said a book, son.', when: { how: ['bodies'] } },
      { who: 'narration', text: 'The rent is paid.' },
    ],
  },
  {
    id: 'spoilage-done',
    title: 'Spoilage: the cold store',
    pages: [
      { who: 'moshe', text: 'Smells like money burning.' },
      { who: 'moshe', text: "And the grocer sends his thanks. He says nobody's ever done him a favour without a body attached. You didn't either, mind.", when: { how: ['bodies'] } },
    ],
  },
  {
    id: 'deborah-rent',
    title: 'Deborah, in the hallway',
    pages: [{ who: 'deborah', text: "Your rent's gone up again? Ours hasn't moved in two years, love." }],
  },
  {
    id: 'rent-up',
    title: 'Notice of rent review',
    pages: [{ who: 'holdings', text: 'NOTICE OF RENT REVIEW\n\nFlat 4C, Achor Court. Following review, your rent has increased.\n\nBaal Holdings. We own the ground you stand on.' }],
  },
  {
    id: 'ru-room',
    title: 'Ru, again',
    pages: [
      { who: 'ru', text: 'Did you think about the room?' },
      { who: 'hoshea', text: "After the rent's paid." },
    ],
  },
  card(2),
  {
    id: 'eshcol-done',
    title: 'Eshcol: the bug',
    pages: [
      { who: 'moshe', text: 'Listen to this. From under her booth.' },
      { who: 'jael', text: '"...and the Owner put the rent on the corners up again. We pay that man for the ground we stand on."' },
      { who: 'moshe', text: "The Lantern pays rent. I'd like to know who to." },
      { who: 'moshe', text: 'And son: the door staff at Eshcol are telling everyone about the man who shot up the dance floor. Next time, be a customer.', when: { how: ['bodies'] } },
    ],
  },
  {
    id: 'scarlet-done',
    title: 'The Scarlet: Rahab',
    pages: [
      { who: 'rahab', text: "They wanted my keys. I clean for the Owner, up in Jericho Tower. Thirty floors, and I'm the only one with keys to all of them." },
      { who: 'rahab', text: "If you ever need a door opened, I owe you one.", when: { band: ['neither', 'mercy'] } },
      { who: 'rahab', text: "You didn't have to kill all of them. I still owe you.", when: { band: ['fear'] } },
      { who: 'holdings', text: 'NOTICE OF RENT REVIEW\n\nFlat 4C, Achor Court. Following review, your rent has increased.\n\nBaal Holdings.' },
    ],
  },
  {
    id: 'nebo-done',
    title: 'Nebo: the laptop',
    pages: [
      {
        who: 'moshe',
        text: "Every job, son. Every one. Baal Holdings paid for all of them, through the Clerk: the lender, the cold store, the bug, the woman at the motel.\n\nCarmel Loans was a rival lender; Baal bought up its debts the next week. The Lantern was late with its rent, so he burned their stock. He wanted to hear whether Jael would keep paying. And the woman holds the keys to his tower.",
      },
      {
        who: 'moshe',
        text: "And there's a note about you. \"4C: raise until he works.\"\n\nNobody else's rent in Achor Court went up. Only yours. He put your rent up so you'd work, then paid your wages. You've been paying him with his own money.",
      },
      { who: 'moshe', text: "I'm going to talk to some people." },
    ],
  },
  {
    id: 'moshe-dead',
    title: 'Nebo Street',
    pages: [{ who: 'narration', text: "Moshe is dead. They found him on the roof of the shop on Nebo Street, in his chair, looking across the river. The police say it was his heart." }],
  },
  {
    id: 'baal-offer',
    title: 'A letter from the Owner',
    pages: [{ who: 'baal', text: '{mr}.\n\nYour friend Moshe has retired. I have taken over his clients, and you are the one I value most. Work for me directly, and you will never pay rent again.\n\nB.' }],
  },
  {
    id: 'hoshea-pays',
    title: 'Rent day',
    pages: [
      { who: 'hoshea', text: "Rent's due on the first. I'll pay it." },
      { who: 'narration', text: "He pays his rent on time. It's the only thing he'll give Baal." },
    ],
  },
  card(3),
  {
    id: 'ai-done',
    title: 'Ai: somebody talked',
    pages: [
      { who: 'jael', text: "Two old men and a dog. Somebody talked. Somebody sold that plan before you ever got to the gate." },
      { who: 'deborah', text: "Mr. Carmi in 4D paid his rent this week. All of it. He's been a year behind, love." },
    ],
  },
  {
    id: 'achan',
    title: 'Mr. Carmi, 4D',
    pages: [
      { who: 'narration', text: "The rest of the Owner's money is under a loose board in 4D's floor, by the bed." },
      { who: 'achan', text: "He said a clean rent book. A clean rent book, and nobody gets hurt. I read your mail. I told him about Pier 4. I told him the tenants have been meeting. I'm sorry. I'm a year behind." },
      { who: 'narration', text: "{name} tells him to pack, and helps carry the boxes down to his daughter's car.", when: { band: ['mercy'] } },
      { who: 'narration', text: "{name} doesn't say a word to him. Achan is gone by morning.", when: { band: ['neither'] } },
      { who: 'narration', text: "Achan's door is open in the morning, and his radio is still on. Nobody saw him leave.", when: { band: ['fear'] } },
    ],
  },
  {
    id: 'vineyard-done',
    title: "Naboth's Vineyard: Achor Court",
    pages: [
      { who: 'evictor', text: "I'm in the Kidron Street building. He put my rent up too." },
      { who: 'deborah', text: "Forty years. They'll have to carry me out, and they'll need a bigger van." },
      { who: 'baal', text: 'You have cost me a building and some men. I am a patient owner, {mr}.' },
      { who: 'ru', text: 'Achor Court was on the news. {hosh}, what are you doing?' },
    ],
  },
  {
    id: 'chariots-done',
    title: 'Chariots: Hazor Road',
    pages: [
      {
        who: 'jael',
        text: "I could see it from my roof. So could the Colonel: he was standing next to me. He had no trucks to go back to, so he stayed.\n\nHe asked for water, and I gave him milk, and a quiet room in the back to lie down in. He won't be needing his trucks.",
      },
      { who: 'narration', text: "Halberd's new commander is announced the next morning." },
    ],
  },
  {
    id: 'baal-trucks',
    title: 'A letter from the Owner',
    pages: [{ who: 'baal', text: '{mr}.\n\nYou took my trucks. I have taken something to keep them company.\n\nB.' }],
  },
  {
    id: 'rahab-ru',
    title: 'Rahab, whispering',
    pages: [
      { who: 'rahab', text: "I'm in a service stairwell at Jericho. I can't talk long. They've got your sister. Police from the Gibeon Street precinct, on a warrant from a judge who rents from him.\n\nThey move her tomorrow night." },
    ],
  },
  card(4),
  {
    id: 'ruhamah-done',
    title: 'Ruhamah: in the car',
    pages: [
      { who: 'ru', text: "You didn't hurt anybody who didn't have it coming, and you didn't hurt most of them either. {hosh}, come home with me. Tonight.", when: { band: ['mercy'] } },
      { who: 'hoshea', text: 'After the rent.', when: { band: ['mercy'] } },
      { who: 'ru', text: "Who taught you to do that? The Army didn't teach you that.", when: { band: ['neither'] } },
      { who: 'hoshea', text: 'After the rent.', when: { band: ['neither'] } },
      { who: 'ru', text: 'You were smiling, {name}. In there. I saw your face.', when: { band: ['fear'] } },
      { who: 'narration', text: "He doesn't answer.", when: { band: ['fear'] } },
    ],
  },
  {
    id: 'baal-door',
    title: 'A letter from the Owner',
    pages: [{ who: 'baal', text: '{mr}.\n\nCome up and see me. The door is open. My people will try to stop you, of course. Everyone in my building earns their rent.\n\nB.' }],
  },
  {
    id: 'rahab-cord',
    title: 'Rahab: the red cord',
    pages: [{ who: 'rahab', text: "Thirtieth floor, the laundry window on the east side. I'll hang a red cord in it, and then I'm going home. Don't come looking for me." }],
  },
  {
    id: 'new-name',
    title: 'A new name',
    pages: [
      {
        who: 'baal',
        text: "Mr. Nunn.\n\nI make it my business to know my tenants. I own the bank on Shiloh Street, so I know the Army paid you fifteen thousand dollars the week before you took your first job, and I know you haven't touched a cent of it. I know your sister has a spare room.\n\nYou tell everyone you do this for the rent. You could have paid a year of it the day you moved in. You could have left.",
      },
      {
        who: 'baal',
        text: 'Hoshea is an old name. It means "he saves". I can\'t think of anyone you\'ve saved.\n\nThere was another Hoshea, a long time ago. When they sent him to spy out a land, they gave him a new name, and he went back and took it, city by city, and left nobody breathing. His name suits you better. In my buildings, from today, you are Joshua.\n\nB.',
      },
      { who: 'narration', text: "He reads it twice. He doesn't throw it away." },
    ],
  },
];

export const BEAT_BY_ID: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));

/** The Army envelope on the kitchen table: press E on it in the flat. */
export const ENVELOPE: Page[] = [
  { who: 'narration', text: 'An opened Army envelope, empty, on the kitchen table.\n\n"Department of the Army. Back pay and settlement."' },
  { who: 'narration', text: "He doesn't want to think about it." },
];

/** Jericho: what Baal says when you reach him, and what happens. Read in GameScene. */
export const FINALE = {
  /** Baal's speech, a page at a time. Joshua stops him after the first. */
  speech: [
    'Sit down, {mr}. You came a long way to see your landlord. Most tenants write.',
    "Every job you ever did, I paid for. Every dollar of rent you paid me was my own money coming home. You've worked for me since the day you came back, and you're working for me now: I asked you to come up, and here you are.",
    "Everyone in this city pays somebody. I'm the somebody. Kill me and the rent's still due, to whoever comes after me, and you'll have done one last job for nothing.",
    'Or leave me here. An old man in a tall building, with his books.',
  ],
  /** In the middle of the scale, before you choose, if he is not Joshua yet. */
  envelope: "I know what you did with the Army's money, Mr. Nunn. Shall I tell you, or will you show me?",
  /** Fear 60 or more: Joshua decides. */
  joshua: "He doesn't let Baal finish.",
  /** Mercy 60 or more: Hoshea decides. */
  hoshea: 'He lets Baal finish, then lowers the gun.',
  /** Baal's last word, if he is not Joshua yet. */
  lastWord: '"Joshua."',
  /** Sparing him: the Rent Roll burns. */
  spared: [
    'Hoshea takes the ledgers down from the shelves one at a time and puts them on the fire. Baal watches the whole of Port Carmel burn, a book at a time, and says nothing until the last one.',
    'Baal: "Let him go."',
  ],
  walkOut: 'Walk out. Nobody raises a gun.',
};

export type EndingId = 'hoshea' | 'joshua';

export interface Ending {
  title: string;
  pages: Page[];
  /** The end card: one verse, by whether he was ever Joshua. */
  verse: { text: string; ref: string };
  verseWasJoshua?: { text: string; ref: string };
}

export const ENDINGS: Record<EndingId, Ending> = {
  hoshea: {
    title: 'Hoshea',
    pages: [
      { who: 'narration', text: 'Nobody in the Lowlands paid rent the next month. Nobody could prove who owed what, or to whom. Baal\'s lawyers tried for a year. Baal still lives at the top of Jericho Tower. Nobody visits.' },
      {
        who: 'narration',
        text: "The Army paid Hoshea fifteen thousand dollars the week he came home. He sent it to three families, five thousand each: the families of the men from his section who didn't come home. He was broke on purpose. It really was the rent.",
        when: { wasJoshua: false },
      },
      {
        who: 'narration',
        text: "The Army's fifteen thousand dollars was still in the bank on Shiloh Street, where Baal said it was. The week after Jericho, he sent it to three families, five thousand each: the families of the men from his section who didn't come home.",
        when: { wasJoshua: true },
      },
      { who: 'deborah', text: 'Forty-one years, love.' },
      { who: 'ru', text: 'Hoshea. Come home.' },
      { who: 'narration', text: "It is the first time anyone has called him Hoshea since Baal's letter.", when: { wasJoshua: true } },
      { who: 'narration', text: 'The flat. Hoshea takes the last card off the contract board, and leaves the board empty on the wall.' },
    ],
    verse: {
      text: 'And ye shall hallow the fiftieth year, and proclaim liberty throughout all the land unto all the inhabitants thereof: it shall be a jubile unto you; and ye shall return every man unto his possession, and ye shall return every man unto his family.',
      ref: 'Leviticus 25:10',
    },
    verseWasJoshua: { text: 'For I will take away the names of Baalim out of her mouth, and they shall no more be remembered by their name.', ref: 'Hosea 2:17' },
  },
  joshua: {
    title: 'Joshua',
    pages: [
      { who: 'narration', text: 'Dawn over the Heights. Joshua walks out of Jericho Tower and nobody stops him. There is nobody left to.' },
      {
        who: 'narration',
        text: 'The Rent Roll is still on the shelf. Baal had heirs, and lawyers. Next month the letters still come under every door in the Lowlands, on the same cream paper, signed by somebody else. Baal was right: the rent is still due.',
      },
      { who: 'narration', text: 'The Army paid Joshua fifteen thousand dollars the week he came home. It is still in the bank on Shiloh Street. He never touched it. He never needed a single job.' },
      { who: 'narration', text: "Ru doesn't call." },
      { who: 'narration', text: 'The flat, the next morning. There is a new card on the contract board, in his own handwriting. He pinned it there himself.\n\nIt was never the rent.' },
    ],
    verse: {
      text: 'Ye have plowed wickedness, ye have reaped iniquity; ye have eaten the fruit of lies: because thou didst trust in thy way, in the multitude of thy mighty men.',
      ref: 'Hosea 10:13',
    },
  },
};

export const ENDING_IDS: readonly EndingId[] = ['hoshea', 'joshua'];
