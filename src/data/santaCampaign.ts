// Santa Vs the IDF: the Christmas special's story (SANTAVIDF/Design_Doc.md). Who speaks, the eleven
// jobs, what is said between them, Rudolph's memories and the two endings. Names in square brackets
// are placeholders from the design doc and stay exactly as they are.
//
// The satire is aimed at people in power, their policies and their excuses. Soldiers are tired
// conscripts, the people of the town are funny, able and doing most of the work, and nobody is a
// joke because of what they are. Rudolph's death is never the punchline.
import type { MusicId } from './music';

export type SantaSpeaker =
  | 'santa' | 'yusuf' | 'salma' | 'hana' | 'lina' | 'rudolph' | 'soldier' | 'narration' | 'atnas'
  | 'premier' | 'general' | 'spokesperson' | 'procurement' | 'czar' | 'hardliner' | 'opposition' | 'patron' | 'settler';

export const SANTA_SPEAKERS: Record<SantaSpeaker, { name: string; color: string }> = {
  santa: { name: 'Santa', color: '#ff8f85' },
  yusuf: { name: 'Yusuf', color: '#ffd98a' },
  salma: { name: 'Salma', color: '#ffc29e' },
  hana: { name: 'Dr. Hana', color: '#a8e6cf' },
  lina: { name: 'Lina', color: '#ffb3e0' },
  rudolph: { name: 'Rudolph', color: '#ff5a4a' },
  soldier: { name: 'Soldier', color: '#b9c79a' },
  narration: { name: '', color: '#c9ced8' },
  atnas: { name: 'ATNAS', color: '#ff7a4a' },
  premier: { name: '[PREMIER_NAME]', color: '#9fd0ff' },
  general: { name: '[GENERAL_NAME]', color: '#9fd0ff' },
  spokesperson: { name: '[SPOKESPERSON_NAME]', color: '#9fd0ff' },
  procurement: { name: '[PROCUREMENT_NAME]', color: '#9fd0ff' },
  czar: { name: '[CHECKPOINT_CZAR]', color: '#9fd0ff' },
  hardliner: { name: '[HARDLINER_NAME]', color: '#9fd0ff' },
  opposition: { name: '[OPPOSITION_NAME]', color: '#9fd0ff' },
  patron: { name: '[FOREIGN_PATRON]', color: '#8ee0a0' },
  settler: { name: '[SETTLER_MINISTER]', color: '#9fd0ff' },
};

export interface SantaLine {
  who: SantaSpeaker;
  text: string;
}
/** "yusuf: Hello." per line. A line with nobody's name before it is narration. */
export const script = (text: string): SantaLine[] =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^([a-z]+): (.*)$/.exec(l);
      return m && m[1] in SANTA_SPEAKERS ? { who: m[1] as SantaSpeaker, text: m[2] } : { who: 'narration', text: l };
    });

export interface SantaJob {
  id: string; // plan id in SANTA_LEVELS.md
  title: string;
  act: 1 | 2 | 3;
  /** Said at the crash site before you go, and the first time you come back to it. */
  talk: SantaLine[];
  /** One line on the radio in the hub and in the box at the start of the mission. */
  brief: string;
  /** What is new on this one, in the same box. */
  tip: string;
  music: { calm: MusicId; fight: MusicId };
  memory: { title: string; lines: SantaLine[] };
}

/** Act 0: before the first job, one page at a time. */
export const SANTA_INTRO: SantaLine[][] = [
  script(`Christmas Eve, 23:41. Eight thousand feet over the eastern Mediterranean.
    rudolph: Coastline ahead. That one's Gaza. Lights are out down there.
    santa: They were out last year.
    rudolph: Then they'll need mine.`),
  script(`Something on the ground sees a fast object with a bright red light on the front of it. It does what it was built to do.
    rudolph: Boss. Nose is hot. Something's looking at us.
    santa: Climb.
    rudolph: If I climb, it follows the sleigh. If I go left, it follows me.
    santa: Rudolph. Don't you dare.`),
  script(`He goes left.
    The sky turns white, then orange, then dark. The sleigh comes down on its side in somebody's street.
    There is no red light anywhere.`),
  script(`You sit with him until the snow that is not snow stops falling.
    An old woman puts a blanket on your shoulders. A man with a radio under his arm says that he is sorry, and that you should both be indoors.
    santa: I've got a list. I check it twice.
    santa: Bad kids get coal. But bad adults get lead.`),
];

export const SANTA_JOBS: SantaJob[] = [
  {
    id: 'santa1',
    title: 'The List',
    act: 1,
    talk: script(`yusuf: Your sleigh is in four pieces. Good news: I fixed a dialysis machine with a hairdryer last month. I can fix a sleigh.
      santa: How long?
      yusuf: With parts? Days. Without? Then you live here now, and you help my mother carry water.
      salma: He eats first.
      yusuf: Three of your sacks came down in the neighbourhood. A patrol is picking them up. Your list is in one of them.`),
    brief: 'Three sacks of presents came down with the sleigh, and a patrol is collecting them. Get them back, and get them to the bakery.',
    tip: 'One bullet in the chest will not stop you. The next one will: a dressing (H, once a job) buys you another. Presents go off on contact: mind the glass.',
    music: { calm: 'santa-idf-instrumental', fight: 'santa-idf-theme' },
    memory: {
      title: 'The first night',
      lines: script(`He was the smallest thing in the barn, and he glowed. The others had made up a song about it, and it was not a kind one.
        rudolph: You don't have to put me at the front out of pity.
        santa: It's fog, son. It's not pity. I can't see.
        rudolph: ...Oh.
        He never once let you fly blind again.`),
    },
  },
  {
    id: 'santa2',
    title: 'EMP',
    act: 1,
    talk: script(`yusuf: Every time I get the sleigh's navigation to boot, the whole district goes dark. They have pylons at the switchyard. They pulse.
      hana: It takes my ventilators with it. I have two nurses squeezing bags by hand and one of them is fifteen.
      santa: Where?
      yusuf: Behind the checkpoint. It has a scanner that confiscates presents. I am not joking. There is a form.`),
    brief: 'Three EMP pylons at the switchyard keep blacking out the district. The checkpoint scanner eats presents: shoot it first.',
    tip: 'You hear the pylons hum before each pulse. In the dark that follows nobody sees far, drones fall out of the sky, and your own HUD goes with it.',
    music: { calm: 'santa-emp', fight: 'santa-emp' },
    memory: {
      title: 'Batteries not included',
      lines: script(`A power cut over Reykjavik, 1998. He lit a children's ward for four hours by standing in the car park and looking up.
        santa: We're behind schedule.
        rudolph: We're exactly where we're supposed to be. Sit down, boss. Have a cookie.`),
    },
  },
  {
    id: 'santa3',
    title: 'THE IRON DOME',
    act: 1,
    talk: script(`santa: This is the thing that shot him down.
      yusuf: It is a radar, four launchers and a very expensive egg in the middle. The egg has a shield as long as anything else is standing.
      lina: Can you put a present in it?
      yusuf: ...She is asking the right question. The shield stops what comes from outside. If the presents go off right up against the core, it chokes on its own field.
      lina: I'm eleven. I have a lot of time to think.`),
    brief: 'The battery that shot down the sleigh. Radar first, then the launchers, then the core.',
    tip: 'Rings on the ground are where a rocket will land. A drone hangs still with a red line on you before it dives: shoot it, or step sideways when the line stops moving. The expo booth keeps repairing launchers.',
    music: { calm: 'santa-iron-dome', fight: 'santa-iron-dome' },
    memory: {
      title: 'Left',
      lines: script(`You keep hearing it. If I go left, it follows me.
        He worked that out in the time it takes to blink. He had a carrot in his mouth.
        santa: You could have asked me.
        You know what he would have said. He would have said: you'd have told me no.`),
    },
  },
  {
    id: 'santa4',
    title: 'The IDF made Santa deaf',
    act: 2,
    talk: script(`hana: You took a rocket's worth of noise at three metres. Your hearing will come back. Mostly.
      santa: What?
      yusuf: He is doing a joke.
      hana: He is not doing a joke.
      yusuf: Then this will be hard. They have put up towers that cancel sound over the whole quarter. No sirens. No shouting. They hold their press briefings in the middle of it, because nobody can hear the questions.`),
    brief: 'Three silence towers cover the quarter. Take them down, then ask [SPOKESPERSON_NAME] some questions. Bring evidence.',
    tip: 'Near a tower nothing makes a sound: not the soldiers, not the drones, not your boots. Use your eyes. The podium has a talking-point shield until you have three folders of evidence.',
    music: { calm: 'santa-deaf', fight: 'santa-deaf' },
    memory: {
      title: 'Bells',
      lines: script(`He hated the harness bells. Said they gave away our position.
        santa: To whom? Children?
        rudolph: Especially children.
        You found out years later that he polished them himself, every November, when he thought you were asleep.`),
    },
  },
  {
    id: 'santa5',
    title: 'The Rebranding',
    act: 2,
    talk: script(`lina: You're on the news.
      The picture is you, in a black tactical suit with a logo on the shoulder, shaking hands with [PREMIER_NAME]. SANTA: ONE OF OUR OWN.
      santa: I have never met that man.
      yusuf: It is a workshop. They take things people love, paint them black, and put a flag-coloured ribbon on. They have your spare suit. They have the rigs to do the rest.
      salma: Then go and get it back. And do not wear black, it does not suit you.`),
    brief: 'A propaganda workshop is dressing up a Santa of its own. Break the rigs and the projectors, and interrupt the briefing.',
    tip: 'A rig paints your suit black. While you wear it the soldiers take you for theirs, as long as nobody sees you fight; but it eats your Spirit. A dye works or a red present sack washes it out. [GENERAL_NAME] cannot be hurt while a slide is up.',
    music: { calm: 'santa-idf-instrumental', fight: 'santa-idf-theme' },
    memory: {
      title: 'The red suit',
      lines: script(`Somebody once offered a great deal of money for the suit to be a different colour. A drinks company, or a bank.
        rudolph: What did you tell them?
        santa: That I'd think about it.
        rudolph: Boss.
        santa: I told them it's red so that you can find me in the snow.`),
    },
  },
  {
    id: 'santa6',
    title: 'IDF Space Laser',
    act: 2,
    talk: script(`yusuf: So. You remember I said the sky was clear now.
      santa: I remember.
      yusuf: There is a laser. In space.
      santa: Of course there is.
      yusuf: It cannot see the ground through the dust. It has three spotters on the ridge to point for it. No spotters, no aim. Then there is the dish it talks to, and I would like you to say something to the dish.`),
    brief: 'Blind the space laser: three ground spotters, then feed the uplink more presents than it can count.',
    tip: 'The orbital spot walks after you, stops, then fires: keep moving and turn when it stops. The spotters draw a thin line before their beam.',
    music: { calm: 'santa-space-laser', fight: 'santa-space-laser' },
    memory: {
      title: 'The long way round',
      lines: script(`He liked it best up there, past the weather, where the curve shows.
        rudolph: You can't see a single border from here.
        santa: You can see lights.
        rudolph: You can see who has them.`),
    },
  },
  {
    id: 'santa7',
    title: 'Third Party',
    act: 2,
    talk: script(`salma: We have flour for two days. Your presents are in the depot at the west end. The children are at the east end.
      yusuf: There is a humanitarian corridor. It is one road, it opens when it likes, and everybody on it wants a signature.
      opposition: Hello! I'm on your side. I have always been on your side. I am the leader of the opposition.
      santa: What do you oppose?
      opposition: ...The tone.`),
    brief: 'Walk a truck of presents down the humanitarian corridor. [OPPOSITION_NAME] says the way is clear.',
    tip: 'The truck rolls while you are near it and nobody close is fighting. Soldiers on the road let you be until you start something. A working scanner strips the truck as it passes.',
    music: { calm: 'santa-third-party', fight: 'santa-third-party' },
    memory: {
      title: 'Payload',
      lines: script(`Nobody ever asked him what was in the sacks. He asked you once, on a long leg over the Pacific.
        santa: Toys. Coats. A telescope.
        rudolph: And the houses that didn't write in?
        santa: Same as the rest.
        rudolph: Good. That's the job, then.`),
    },
  },
  {
    id: 'santa8',
    title: 'NEGA-Santa (ATNAS)',
    act: 2,
    talk: script(`hana: You're not sleeping.
      santa: There's someone on the roofs. In a black suit.
      yusuf: From the workshop? You broke the workshop.
      santa: He looks like me.
      salma: Everyone who has buried somebody meets him sooner or later. He will tell you that you should have done it differently. Take your scarf.`),
    brief: 'Somebody in a coal-black suit is walking the other town, the one that looks like this one backwards. Go and meet him.',
    tip: 'He goes up a chimney every time you put him down, and comes back out of another. Four chimneys, then he runs out of places to go.',
    music: { calm: 'santa-atnas', fight: 'santa-atnas' },
    memory: {
      title: 'What he asked for',
      lines: script(`Every one of them gets a present, the reindeer too. You had his wrapped already. It is still in the sleigh.
        It is a pair of sunglasses. For the nose.
        It was going to be the best joke either of you had ever made.`),
    },
  },
  {
    id: 'santa9',
    title: 'The Great Ally',
    act: 3,
    talk: script(`yusuf: The sleigh flies. I flew it across the yard. I hit a goat. The goat is fine.
      santa: Then we go.
      yusuf: We go when they stop having new things to shoot at us with. Every time we break something, there's a crate of two more at the port by morning. Same label on all of them.
      lina: "A gift from your friends." That's not what a gift is.`),
    brief: 'Four supply nodes at the port keep replacing whatever you break. Cut them.',
    tip: 'While the nodes stand, the soldiers coming in wear the good armour. Each one you cut takes some of it off them.',
    music: { calm: 'santa-great-ally', fight: 'santa-great-ally' },
    memory: {
      title: 'Return to sender',
      lines: script(`He read the labels. Nobody reads the labels.
        rudolph: This one's from a father to a daughter. This one's from a company to itself.
        santa: You can tell?
        rudolph: The second one has a receipt in it.`),
    },
  },
  {
    id: 'santa10',
    title: '[FOREIGN_PATRON]',
    act: 3,
    talk: script(`yusuf: I found out who fills the crates. It is not a person. It is a vending machine.
      santa: Figure of speech?
      yusuf: It takes coins, Santa.
      patron: THANK YOU FOR YOUR INTEREST. YOUR CONCERN HAS BEEN DISPENSED.`),
    brief: 'The machine behind the machines, in the expo hall. It restocks itself until its three supply lines are cut.',
    tip: 'Cut the lines or it mends faster than you can break it. It dispenses soldiers. It does not give change.',
    music: { calm: 'santa-great-ally', fight: 'santa-great-ally' },
    memory: {
      title: 'Sleigh bells',
      lines: script(`Lina found one of the harness bells in the road and has been carrying it in her pocket. She gave it back to you today, polished.
        lina: He'd want it on the sleigh.
        santa: He hated them.
        lina: No he didn't.`),
    },
  },
  {
    id: 'santa11',
    title: '[MECHA_PREMIER]',
    act: 3,
    talk: script(`yusuf: It is done. It flies straight, it lands on three out of four runners, and I have put the bell on.
      hana: He's in the square. In that... thing. He says he will not leave office while it still has batteries.
      salma: You do not have to go. You could take off tonight. Nobody here would say a word.
      santa: He's between me and the sky.
      lina: Come back and have breakfast.`),
    brief: '[PREMIER_NAME] has climbed into a machine and will not come out. He is standing between you and the sky.',
    tip: 'Keep hurting it: when you hesitate, [HARDLINER_NAME] winds it up. Claimed ground spreads from the posts; stand on it too long and it is enforced. Shoot the posts out.',
    music: { calm: 'santa-idf-instrumental', fight: 'santa-idf-theme' },
    memory: {
      title: 'Front of the line',
      lines: script(`The harness is on the sleigh. Eight places filled, one empty at the front. You have left it that way.
        In the workshop somebody has tied a red bicycle lamp to the empty collar. Nobody will say who.
        It works. It is not the same. It is enough to see by.`),
    },
  },
];

export const SANTA_JOB_BY_ID: Record<string, SantaJob> = Object.fromEntries(SANTA_JOBS.map((j) => [j.id, j]));

/** What the people at the crash site say when you stop to talk, by act: a line each time, in turn. */
export const SANTA_VILLAGE: Record<'yusuf' | 'salma' | 'hana' | 'lina', Record<1 | 2 | 3, SantaLine[]>> = {
  yusuf: {
    1: script(`yusuf: That launcher was the chute off the back of your sleigh. I only gave it a trigger. Load it at the bench: presents, coal, or the jingle ones.
      yusuf: Before you ask: no, I cannot make it reindeer-powered. I asked. They were offended.
      yusuf: I had a repair shop. Now I have a repair street.`),
    2: script(`yusuf: Left runner is straight. The right one is philosophically straight.
      yusuf: Every part they lose out there, I can use in here. It is the only supply line I have.
      yusuf: I found the bell harness. It still works. I turned it off. It was three in the morning.`),
    3: script(`yusuf: She will fly. I do not say how well. I say fly.
      yusuf: I put a bicycle lamp on the front. Red. It is not the same. I know it is not the same.
      yusuf: When you are up there, look down once. I want somebody to have seen how good this repair is.`),
  },
  salma: {
    1: script(`salma: Sit. Eat. Then you can be angry, on a full stomach, like a civilised person.
      salma: I have baked for forty-one years. The flour comes when it comes. So does the bread.
      salma: The blanket was my husband's. No, keep it. It likes to be used.`),
    2: script(`salma: You are thinner. It does not suit you. It would not suit anybody.
      salma: They ask me why I stay. It is my kitchen. Why would I be the one to leave?
      salma: I put something for him on the grave. Carrots. I did not know what else.`),
    3: script(`salma: Whatever you do up there, you come down here for breakfast.
      salma: My mother used to say: anger is a coal you carry in your own hand. You, at least, have gloves.
      salma: Go. Come back. In that order.`),
  },
  hana: {
    1: script(`hana: Arms out. Hold still. You heal quickly for a man of... how old are you? Never mind, I need the form to fit on one page.
      hana: I have a list too. It has beds on it.
      hana: You want to help me? Keep the power on.`),
    2: script(`hana: Whoever you leave alive out there, I have to say it: thank you. I took an oath. It does not have a map on it.
      hana: The incubators ran all night. All night! I just sat there and listened to them hum.
      hana: Stop bleeding on my good floor. It is the only one.`),
    3: script(`hana: There is a girl on ward two who asked for a telescope. I told her I knew somebody.
      hana: I have stopped being tired. That is not a good sign. Do not tell the nurses.
      hana: Everything I can patch, I have patched. The rest of it you carry.`),
  },
  lina: {
    1: script(`lina: Are you really him? You have to say something only he would know.
      santa: Last year. A bicycle bell. No bicycle.
      lina: ...The bicycle was going to be this year.`),
    2: script(`lina: I wrote to you about my cousin in Ashkelon as well. She is scared of the noise too. You can do both of us, right?
      santa: I can do both of you.
      lina: I told the others you are not fat, you are armoured.`),
    3: script(`lina: I ring it every evening so he knows where we are. Rudolph. In case he is lost.
      santa: He'd like that.
      lina: Is it nearly Christmas? It has felt like nearly Christmas for a really long time.`),
  },
};

export const SANTA_ACTS: Record<1 | 2 | 3, string> = { 1: 'Grounded', 2: 'Escalation', 3: 'Liftoff' };

/** The last scene of the last job. Neither answer is marked as the right one. */
export const SANTA_CHOICE = {
  lines: script(`The cockpit comes open. He is smaller than on the posters.
    premier: You can't. I have a hearing on Tuesday. As long as this goes on I don't have to... You understand. It has to go on.
    santa: That's it? That's what it was for?
    premier: Everyone's on somebody's list. I just had to stay off mine.`),
  spare: { key: '1', label: 'Leave him. There are presents to deliver.' },
  kill: { key: '2', label: 'Bad adults get lead.' },
};

export interface SantaEndPage {
  title?: string;
  lines: SantaLine[];
}

export const SANTA_ENDINGS: Record<'spare' | 'kill', { name: string; music: MusicId; loops?: boolean; pages: SantaEndPage[] }> = {
  spare: {
    name: 'Holly and Jolly',
    music: 'santa-claus',
    pages: [
      {
        lines: script(`You lower the rifle.
          santa: You'll have your Tuesday.
          Behind him, a clerk with a folder has already started to climb the leg of the machine. She has been waiting a long time and she has brought a pen.`),
      },
      {
        lines: script(`05:12. The sleigh goes up off the bakery roof with nobody shooting at it.
          Eight in harness. One bicycle lamp, red, at the front.
          yusuf: Left a bit! LEFT! The goat!`),
      },
      {
        lines: script(`You do this street first. Then the next one, and the camp, and the hospital, where a girl on a ventilator gets a telescope.
          You do Ashkelon and Sderot too. They wrote in as well. Children are children; it's a short list of rules.
          Then the rest of the world, late, for the first time in your life. Nobody complains.`),
      },
      {
        lines: script(`It does not bring anyone back. You are not that kind of magic.
          But it gets light, and Lina is on the roof with a bell in her hand, ringing it so that you can find your way back to breakfast.
          santa: On, then. All of you.
          santa: Merry Christmas, Rudolph.`),
      },
    ],
  },
  kill: {
    name: 'Reality',
    music: 'santa-idf-instrumental',
    loops: true,
    pages: [
      {
        lines: script(`It is one shot. It is very easy. You have had a lot of practice this week.
          Nobody cheers. The square is just a square with one more person dead in it.`),
      },
      {
        lines: script(`By noon there is another man at the podium. By evening he has a bigger machine, and your picture behind him, and a reason.
          The sky closes. The presents stay in the depot. It is the first year anyone can remember with no Christmas in it, anywhere.`),
      },
      {
        title: 'SESSION 1 OF 1',
        lines: script(`They do not put you in a cell. They put you in a chair, and a visor comes down.
          Christmas Eve, 23:41. Eight thousand feet over the eastern Mediterranean.
          rudolph: Coastline ahead. That one's Gaza. Lights are out down there.
          You know what comes next. You shout it. The recording of you says something else.`),
      },
      {
        title: 'SESSION 2,190 OF 1',
        lines: script(`rudolph: If I climb, it follows the sleigh. If I go left, it follows me.
          santa: Rudolph. Don't you dare.
          He goes left. He always goes left.
          You had one night to be the other thing. You remember what you did with it.`),
      },
    ],
  },
};
