// The campaign, "Final Notice": who speaks, what they say, and the story jobs. The outline is in
// STORY.md; the rules that move through it are in logic/campaign.ts. Seeds are fixed, so every
// player gets the same buildings. Each base code was picked for its building type (the layout
// depends only on the base code).
import type { SeedInfo } from '../logic/seed';

export type PathId = 'halberd' | 'lantern' | 'exchange';
export const PATHS: readonly PathId[] = ['halberd', 'lantern', 'exchange'];

export type SpeakerId = 'letter' | 'ruth' | 'marlow' | 'voss' | 'dentist' | 'ivy' | 'teo' | 'felix' | 'unknown' | 'chapter';

export interface Speaker {
  name: string;
  channel: string; // how it reaches you
  color: string;
}

export const SPEAKERS: Record<SpeakerId, Speaker> = {
  letter: { name: 'Meridian Holdings', channel: 'letter under the door', color: '#c9ced6' },
  ruth: { name: 'Ruth Okafor', channel: 'note from 1A', color: '#f2c38b' },
  marlow: { name: 'Marlow', channel: 'phone', color: '#ffd34d' },
  voss: { name: 'Mara Voss', channel: 'phone', color: '#4fc3f7' },
  dentist: { name: 'The Dentist', channel: 'phone', color: '#ff7b72' },
  ivy: { name: 'Ivy Tran', channel: 'phone', color: '#ffe08a' },
  teo: { name: 'Teo Alvarez', channel: 'phone', color: '#8fe388' },
  felix: { name: 'Felix Hart', channel: 'in the back of the car', color: '#b0b8c4' },
  unknown: { name: 'Unknown number', channel: 'phone', color: '#9aa5b1' },
  chapter: { name: '', channel: '', color: '#ffffff' },
};

export interface Page {
  who: SpeakerId;
  text: string;
}

/** A message, call or chapter card, shown in the flat a page at a time. */
export interface Beat {
  id: string;
  title: string; // for the story-so-far list
  pages: Page[];
  /** The three calls: the last page asks you to call one back (logic/campaign.ts choosePath). */
  choice?: boolean;
}

export interface Chapter {
  n: number;
  title: string;
  line: string;
}

export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'Final Notice', line: 'You came home from a war nobody talks about to a city that has no use for you. Now the rent is due.' },
  { n: 2, title: 'Old Debts', line: "Captain Mara Voss led your unit until the convoy at Harrow Pass. Four of you didn't come home. She came home to a job." },
  { n: 3, title: "St. Brigid's", line: 'Somebody in Saint Agnes is fighting back. She wants your help, and she knows who you used to be.' },
  { n: 4, title: 'Sides', line: 'Everybody wants the ledger. You picked who gets it. Now earn it.' },
  { n: 5, title: 'Collection', line: 'The rent is due. Time to collect.' },
];

const card = (n: number): Beat => {
  const c = CHAPTERS[n - 1];
  return { id: `ch${n}`, title: `Chapter ${n}: ${c.title}`, pages: [{ who: 'chapter', text: c.line }] };
};

export interface StoryJob {
  id: string;
  chapter: number;
  title: string;
  client: SpeakerId; // who hires you (their name goes on the card)
  faction?: string; // the client's faction, for standing
  target?: string; // whose people you hit
  seed: SeedInfo;
  /** Not on the board before this day, so the story keeps pace with the board's difficulty. */
  fromDay: number;
  card: string; // one line on the board card
  brief: string; // shown when the mission starts
  after: string[]; // beats queued when the job is done
  fail: string; // what the client says when it goes wrong (the job comes back tomorrow)
  path?: PathId;
  finale?: boolean;
}

const seed = (base: string, difficulty: SeedInfo['difficulty'], mission: SeedInfo['mission']): SeedInfo => ({ base, difficulty, mission, params: [] });

export const STORY_JOBS: StoryJob[] = [
  // ---- Chapter 1: Final Notice
  {
    id: 'drive',
    chapter: 1,
    title: 'Due Diligence',
    client: 'marlow',
    faction: 'exchange',
    seed: seed('VYSPSF', 'ESY', 'NTLA'), // office, small
    fromDay: 1,
    card: "Steal a hard drive from Meridian's lettings office",
    brief: "Meridian's lettings office on Pike Street. My client wants to know who is buying up Saint Agnes. The answer is on a hard drive in there. Bring it out.",
    after: ['drive-done'],
    fail: "That went sideways, soldier. The job will keep till tomorrow. The rent won't.",
  },
  {
    id: 'smoke',
    chapter: 1,
    title: 'Smoke',
    client: 'marlow',
    faction: 'exchange',
    target: 'lantern',
    seed: seed('HEJW4S', 'ESY', 'DSTYR'), // warehouse, small
    fromDay: 2,
    card: 'Destroy the Syndicate stockpile by the rail yard',
    brief: 'Buildings on that list keep catching fire. The Lantern Syndicate does the lighting and Meridian pays. Their supply sits in a warehouse by the rail yard. Make it go away.',
    after: ['smoke-done', 'voss-call', 'ch2'],
    fail: "The warehouse is still standing and the Syndicate is awake now. Try again tomorrow, quieter.",
  },
  // ---- Chapter 2: Old Debts
  {
    id: 'felix',
    chapter: 2,
    title: 'Recovery',
    client: 'voss',
    faction: 'halberd',
    target: 'lantern',
    seed: seed('C82L4A', 'MDM', 'RSCU'), // motel, medium
    fromDay: 4,
    card: "Rescue Meridian's accountant from the Bayview Motor Inn",
    brief: "Felix Hart, Meridian's accountant. The Ninth Street Crew grabbed him off the street and they're holding him at the Bayview Motor Inn. Halberd protects Meridian's people, and I'd rather not send a team. Get him to the car. Alive.",
    after: ['felix-done', 'dentist-call'],
    fail: "Sloppy, Sergeant. You didn't used to be sloppy. Hart is still in there. Tomorrow.",
  },
  {
    id: 'rook',
    chapter: 2,
    title: 'Root Canal',
    client: 'dentist',
    faction: 'lantern',
    seed: seed('JYNVTR', 'MDM', 'SSNT'), // nightclub, medium
    fromDay: 5,
    card: 'Kill Rook, who runs the Ninth Street door at Club Halcyon',
    brief: "Rook runs the Ninth Street Crew's door at Club Halcyon. He took Meridian's accountant without my blessing, and now Halberd is angry with all of us. Make an example of him.",
    after: ['rook-done', 'ch3', 'ivy-call'],
    fail: 'Disappointing. Rook will still be there tomorrow. I am patient, Sergeant, until I am not.',
  },
  // ---- Chapter 3: St. Brigid's
  {
    id: 'teo',
    chapter: 3,
    title: 'Triage',
    client: 'ivy',
    faction: 'exchange',
    target: 'halberd',
    seed: seed('9M8HCM', 'HRD', 'RSCU'), // hospital, medium
    fromDay: 7,
    card: "Get Teo Alvarez out of St. Brigid's east wing",
    brief: "Halberd closed the east wing of St. Brigid's \"for renovation\". Teo is in there, guarded like a prisoner because he is one. Get him to the extraction alive.",
    after: ['teo-done'],
    fail: "We can't afford that again. Teo is still in there. Tomorrow, please.",
  },
  {
    id: 'ledger',
    chapter: 3,
    title: 'House Edge',
    client: 'ivy',
    faction: 'exchange',
    target: 'halberd',
    seed: seed('4HDCJS', 'HRD', 'NTLB'), // casino, medium
    fromDay: 8,
    card: "Steal Felix Hart's ledger from the Gilded Anchor",
    brief: "The Gilded Anchor. Felix Hart's second set of books is in the back. Every payment Meridian ever made. With it, nobody can pretend they didn't know. Bring me those documents.",
    after: ['ledger-done', 'three-calls'],
    fail: "The casino will double the guard now. It's still there tomorrow. So are we.",
  },
  // ---- Chapter 4: Sides (the one you called back)
  {
    id: 'pier',
    chapter: 4,
    title: 'Clean Sweep',
    client: 'voss',
    faction: 'halberd',
    target: 'lantern',
    seed: seed('MYLFG7', 'HRD', 'WPOT'), // docks, medium
    fromDay: 10,
    card: 'Wipe out the Syndicate crew dug in at Pier 9',
    brief: "Pier 9. The Syndicate's enforcers are holed up with their stash. Nobody leaves. Halberd will tidy up after.",
    after: ['pier-done', 'ch5'],
    fail: 'They are still on the pier, and now they know we are coming. Again tomorrow.',
    path: 'halberd',
  },
  {
    id: 'armory',
    chapter: 4,
    title: 'Disarmament',
    client: 'dentist',
    faction: 'lantern',
    target: 'halberd',
    seed: seed('3S5CRK', 'HRD', 'DSTYR'), // compound, large
    fromDay: 10,
    card: "Destroy Halberd's armory at the Fairmont compound",
    brief: "Halberd's armory, the compound in Fairmont. Every rifle they own sleeps there. Without it they are men in nice jackets. Wake the rifles up with fire.",
    after: ['armory-done', 'ch5'],
    fail: 'The armory stands. Halberd will be counting its rifles twice tonight. Tomorrow, then.',
    path: 'lantern',
  },
  {
    id: 'laptop',
    chapter: 4,
    title: 'Keys',
    client: 'ivy',
    faction: 'exchange',
    target: 'halberd',
    seed: seed('NY6KS2', 'HRD', 'NTLC'), // office, large
    fromDay: 10,
    card: 'Steal the finance director\'s laptop from Meridian Tower',
    brief: "Meridian Tower. The finance director's laptop has the transfer keys. Bring it out and the ledger stops being a story and becomes proof.",
    after: ['laptop-done', 'ch5'],
    fail: "No laptop, no proof. The tower's still there tomorrow.",
    path: 'exchange',
  },
  // ---- Chapter 5: Collection
  {
    id: 'kiln',
    chapter: 5,
    title: 'Root and Branch',
    client: 'voss',
    faction: 'halberd',
    target: 'lantern',
    seed: seed('5JZDF2', 'VTR', 'SSNT'), // cartel HQ, large (the smallest found: 24 guards)
    fromDay: 12,
    card: 'Kill the Dentist in the Kiln',
    brief: 'The Kiln. The Dentist never leaves it. Go in and make sure he never does.',
    after: [],
    fail: 'He is still breathing. So, for now, are you. Tomorrow.',
    path: 'halberd',
    finale: true,
  },
  {
    id: 'lodge',
    chapter: 5,
    title: 'Old Wounds',
    client: 'dentist',
    faction: 'lantern',
    target: 'halberd',
    seed: seed('NX8NZ4', 'VTR', 'SSNT'), // ski lodge, large
    fromDay: 12,
    card: 'Kill Mara Voss at Whitecap Lodge',
    brief: 'Whitecap Lodge. Mara Voss and her officers. Only she matters. Go and settle Harrow Pass.',
    after: [],
    fail: 'Voss walks away again. She is good at that. Tomorrow.',
    path: 'lantern',
    finale: true,
  },
  {
    id: 'rally',
    chapter: 5,
    title: 'Last Call',
    client: 'teo',
    faction: 'exchange',
    target: 'halberd',
    seed: seed('WM3TWF', 'VTR', 'RSCU'), // political rally, large
    fromDay: 12,
    card: "Get Ivy out from backstage at Crane's rally",
    brief: "Ivy is backstage at Crane's rally, under Halberd guard. She still has the ledger. Get her to the extraction, Sarge.",
    after: [],
    fail: "She's still in there, Sarge. They'll move her after tonight. Tomorrow is all we have.",
    path: 'exchange',
    finale: true,
  },
];

export const JOB_BY_ID: Record<string, StoryJob> = Object.fromEntries(STORY_JOBS.map((j) => [j.id, j]));

/** The story in order: one job per step; a step with a job per side waits for your call. */
export const STORY_STEPS: (string | Record<PathId, string>)[] = [
  'drive',
  'smoke',
  'felix',
  'rook',
  'teo',
  'ledger',
  { halberd: 'pier', lantern: 'armory', exchange: 'laptop' },
  { halberd: 'kiln', lantern: 'lodge', exchange: 'rally' },
];

/** What waits for you on day 1. */
export const CAMPAIGN_START = ['intro', 'ch1'];

export const BEATS: Beat[] = [
  {
    id: 'intro',
    title: 'Notice to tenant',
    pages: [
      {
        who: 'letter',
        text: 'NOTICE TO TENANT\n\nThe Calloway Building, Saint Agnes, has been acquired by Meridian Holdings.\n\nUnder new management, the rent for Flat 4B is $800, due in three days. It will be reviewed every three days thereafter.\n\nMeridian Holdings. Building Tomorrow\'s Bay.',
      },
      {
        who: 'ruth',
        text: "They made me sign. I'm sorry, love. Thirty years I ran this building, and now I hand out their letters.\n\nPay them on time. They're looking for reasons.\n\nRuth, 1A",
      },
      {
        who: 'marlow',
        text: "Heard you're back in the Bay, soldier. Heard you need work.\n\nI always need people who can walk into a building and walk out again. The board's on your wall. Mine's the job marked STORY.",
      },
    ],
  },
  card(1),
  {
    id: 'drive-done',
    title: 'Due Diligence: the list',
    pages: [
      { who: 'marlow', text: "Drive's clean. Meridian Holdings is three shell companies wearing a suit. The money behind it runs to Councilman Elias Crane's campaign." },
      {
        who: 'marlow',
        text: "And there's a list. Every building in Saint Agnes, with a date next to it. Yours says \"cleared by end of quarter\".\n\nThey don't want your rent, soldier. They want you gone, and the rent is how.",
      },
    ],
  },
  {
    id: 'smoke-done',
    title: 'Smoke: the rail yard',
    pages: [{ who: 'marlow', text: "Rail yard's still burning. Nice work. The Syndicate is asking around about who did it. I'm not telling." }],
  },
  {
    id: 'voss-call',
    title: 'A call from Voss',
    pages: [
      { who: 'unknown', text: "Sergeant. It's been a long time." },
      {
        who: 'voss',
        text: "It's Voss. Mara Voss. I heard you were back in the Bay and doing interesting work.\n\nI run operations for Halberd now. I have a job that pays better than Marlow's. Call it an apology.",
      },
    ],
  },
  card(2),
  {
    id: 'felix-done',
    title: 'Recovery: the second set of books',
    pages: [
      { who: 'felix', text: "Thank you. Thank you. They wanted the books. I told them I don't have the books." },
      { who: 'felix', text: 'I have the books. A second set. Every payment Meridian ever made: to Crane, to the Syndicate, to Halberd. Insurance.\n\nPlease don\'t tell Voss.' },
      { who: 'voss', text: "Clean work, Sergeant. Like old times.\n\nAbout Harrow Pass. It was business. You'd have done the same.\n\n(She hangs up before you can answer.)" },
    ],
  },
  {
    id: 'dentist-call',
    title: 'A call from the Dentist',
    pages: [
      { who: 'dentist', text: 'You burned my warehouse. Most people who do that, I take their teeth first. But you did it so neatly.' },
      {
        who: 'dentist',
        text: "A man called Rook runs the Ninth Street Crew's door at Club Halcyon. He took the accountant without asking me, and now Halberd is angry with all of us.\n\nRemove him, and we will call the warehouse even.",
      },
    ],
  },
  {
    id: 'rook-done',
    title: 'Root Canal: the payroll',
    pages: [
      { who: 'dentist', text: "Rook's chair is empty. Our debt is settled." },
      {
        who: 'dentist',
        text: 'A piece of advice, Sergeant. Meridian pays us to empty buildings and Halberd to guard the full ones. Councilman Crane signs for both.\n\nEveryone in this city is on the same payroll. Now so are you.',
      },
    ],
  },
  card(3),
  {
    id: 'ivy-call',
    title: 'A call from Ivy Tran',
    pages: [
      { who: 'ivy', text: "My name's Ivy Tran. I fix for the Exchange, like Marlow. I grew up in Saint Agnes. My mother is on Meridian's list." },
      { who: 'ivy', text: "I'm building a case against them. My source was a nurse at St. Brigid's, Teo Alvarez. He says he was your medic." },
      {
        who: 'ivy',
        text: 'Teo found Meridian\'s people faking safety reports to close the hospital. It sits on the harbour land Crane wants.\n\nYesterday Teo talked to a reporter. Last night Halberd took him.',
      },
    ],
  },
  {
    id: 'teo-done',
    title: 'Triage: Teo',
    pages: [
      { who: 'teo', text: 'Sarge. Of course it\'s you. You always did come back for people.' },
      { who: 'teo', text: 'Voss was there. She asked about you. She asked if you would talk.' },
      {
        who: 'teo',
        text: 'Listen. That accountant, Hart. He came into the ER last month with a broken hand, raving about a ledger. He keeps it at the Gilded Anchor. Crane launders his campaign money through the counting room.',
      },
    ],
  },
  {
    id: 'ledger-done',
    title: 'House Edge: the ledger',
    pages: [
      { who: 'ivy', text: "It's all here. Meridian, Crane, the Syndicate's fire money, Halberd's contracts. Names, dates, amounts." },
      { who: 'ivy', text: 'And now everybody knows we have it.' },
    ],
  },
  {
    id: 'three-calls',
    title: 'Three calls',
    choice: true,
    pages: [
      {
        who: 'voss',
        text: "You have something of Meridian's. Bring it to me.\n\nHalberd cleans house. The Syndicate goes away, Crane keeps his seat and stays grateful, and you get a contract and a flat that's paid for.\n\nYou were always a professional. Be one now.",
      },
      {
        who: 'dentist',
        text: "I hear you've been reading. Bring the book to me, and Councilman Crane belongs to the Syndicate.\n\nHalberd's guns go up in smoke and the Bay is ours. You will never pay rent again, Sergeant. You will collect it.",
      },
      {
        who: 'ivy',
        text: "They'll both offer you more than I can. The ledger alone won't sink Crane: I need the transfer keys on Meridian's laptop to prove the money moved.\n\nHelp me finish this and Saint Agnes keeps its homes. Yours too.",
      },
      { who: 'chapter', text: 'Three missed calls.\n\nWho do you call back?' },
    ],
  },
  card(4),
  {
    id: 'side-halberd',
    title: 'Voss: Pier 9',
    pages: [{ who: 'voss', text: "Good choice. Before Halberd moves, the Syndicate's muscle has to be off the board. They're dug in at Pier 9. Clear them out. All of them." }],
  },
  {
    id: 'side-lantern',
    title: 'The Dentist: Fairmont',
    pages: [{ who: 'dentist', text: 'Wise. Halberd keeps its weapons at a compound in Fairmont. Burn it, and the city has one less army.' }],
  },
  {
    id: 'side-exchange',
    title: 'Ivy: Meridian Tower',
    pages: [{ who: 'ivy', text: "Thank you. Meridian Tower, top floors. The laptop belongs to their finance director. Bring it to me and I can put the whole thing in front of the papers." }],
  },
  {
    id: 'pier-done',
    title: 'Clean Sweep: the Kiln',
    pages: [{ who: 'voss', text: 'The Syndicate is bleeding. Only the head is left. The Dentist runs things from a place they call the Kiln. End it, and the Bay goes quiet.' }],
  },
  {
    id: 'armory-done',
    title: 'Disarmament: Whitecap',
    pages: [
      {
        who: 'dentist',
        text: 'Halberd is disarmed, and furious. Voss has gone up to their lodge at Whitecap to plan her answer. She is the only one left who could stop us.\n\nYou knew her once. Finish it.',
      },
    ],
  },
  {
    id: 'laptop-done',
    title: 'Keys: Ivy',
    pages: [
      { who: 'teo', text: 'Sarge, it\'s Teo. They took Ivy. Halberd men, outside the newspaper. She had the ledger on her.' },
      { who: 'teo', text: "Crane is holding his big rally at the Civic Hall tonight. Word is she's backstage. He wants her where he can see her when he wins." },
    ],
  },
  card(5),
];

export const BEAT_BY_ID: Record<string, Beat> = Object.fromEntries(BEATS.map((b) => [b.id, b]));

/** Calling one of them back after "Three calls". */
export const CHOICES: { path: PathId; who: SpeakerId; label: string; detail: string; after: string[] }[] = [
  { path: 'halberd', who: 'voss', label: 'Call Voss back', detail: 'Halberd: order, a contract, a paid-for flat', after: ['ch4', 'side-halberd'] },
  { path: 'lantern', who: 'dentist', label: 'Call the Dentist back', detail: 'The Syndicate: never pay rent again', after: ['ch4', 'side-lantern'] },
  { path: 'exchange', who: 'ivy', label: 'Call Ivy back', detail: 'The Exchange: Saint Agnes keeps its homes', after: ['ch4', 'side-exchange'] },
];

export interface Ending {
  title: string;
  pages: Page[];
}

export const ENDINGS: Record<PathId, Ending> = {
  halberd: {
    title: 'Company Man',
    pages: [
      { who: 'chapter', text: 'With the Dentist gone, the Lantern Syndicate falls apart within a week. Halberd takes its streets, its clubs and its debts.' },
      { who: 'chapter', text: 'Councilman Crane wins by a landslide on a promise of safer streets. The ledger goes into a Halberd safe and is never seen again.' },
      { who: 'chapter', text: 'Meridian finishes buying Saint Agnes. The Calloway Building comes down in the spring. Ruth Okafor moves in with her sister across the river.' },
      { who: 'chapter', text: 'You get a Halberd badge, a salary, and a staff flat on the twentieth floor of the tower built where the Calloway stood. The rent comes out of your pay. You never see it.' },
      { who: 'voss', text: 'Welcome back to the unit, Sergeant.' },
    ],
  },
  lantern: {
    title: 'Landlord',
    pages: [
      { who: 'chapter', text: 'With Voss gone, Halberd sells its contracts and leaves the Bay. Nobody guards anything any more, except the Syndicate.' },
      { who: 'chapter', text: 'Councilman Crane becomes Mayor Crane. The Dentist keeps the ledger in a drawer, and the Mayor does as he is told.' },
      { who: 'chapter', text: "Meridian's buildings change hands for a dollar each. The Calloway Building's deed arrives at your door in an envelope with a bow on it." },
      { who: 'chapter', text: "You collect the rent now. On the first of the month you climb the stairs and knock on doors. Ruth pays in cash and doesn't look at you." },
      { who: 'dentist', text: 'Never pay rent again, Sergeant. I keep my promises.' },
    ],
  },
  exchange: {
    title: 'Tenant',
    pages: [
      { who: 'chapter', text: "Ivy publishes the ledger and the laptop's transfer records the next morning. Every paper in the Bay runs it." },
      { who: 'chapter', text: "Crane withdraws from the race to spend time with his family. Meridian's accounts are frozen, and the courts reverse its purchases in Saint Agnes." },
      { who: 'chapter', text: "The Calloway Building's tenants form a housing co-op and buy the building at its old price. Ruth Okafor is elected chair, unanimously." },
      { who: 'chapter', text: 'Your rent goes down. It is the first thing in this city that ever has.' },
      { who: 'ruth', text: "Pay on time, love. We're not looking for reasons." },
    ],
  },
};

/** The last line, by reputation (Fear .. Professionalism). */
export const EPILOGUE = {
  at: 40, // |reputation| at or past this counts as a reputation
  fear: 'In Saint Agnes, people cross the street when they see you coming.',
  professional: 'In the trade, your name gets said like a reference.',
  neither: 'Nobody in the Bay quite knows what to make of you. That suits you fine.',
};
