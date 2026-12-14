// Verses from the Old Testament, in the King James Version (public domain). When you die, in
// survival or in the campaign, the game-over screen shows one: mostly mercy, revenge, sacrifice or
// destruction, with a few on death itself. Where only part of a verse is used, it starts and ends
// at a clause, and the wording is otherwise the KJV's own.

export type VerseTheme = 'mercy' | 'revenge' | 'sacrifice' | 'destruction' | 'death';

export interface Verse {
  id: string;
  text: string;
  ref: string; // book chapter:verse
  theme: VerseTheme;
}

const v = (ref: string, theme: VerseTheme, text: string): Verse => ({
  id: ref.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  text,
  ref,
  theme,
});

export const DEATH_VERSES: readonly Verse[] = [
  // ---- destruction
  v('Joshua 6:21', 'destruction', 'And they utterly destroyed all that was in the city, both man and woman, young and old, and ox, and sheep, and ass, with the edge of the sword.'),
  v('Joshua 6:24', 'destruction', 'And they burnt the city with fire, and all that was therein.'),
  v('Joshua 8:28', 'destruction', 'And Joshua burnt Ai, and made it an heap for ever, even a desolation unto this day.'),
  v('Joshua 11:14', 'destruction', 'Every man they smote with the edge of the sword, until they had destroyed them, neither left they any to breathe.'),
  v('Genesis 6:13', 'destruction', 'And God said unto Noah, The end of all flesh is come before me; for the earth is filled with violence through them; and, behold, I will destroy them with the earth.'),
  v('Genesis 19:24', 'destruction', 'Then the LORD rained upon Sodom and upon Gomorrah brimstone and fire from the LORD out of heaven.'),
  v('Proverbs 16:18', 'destruction', 'Pride goeth before destruction, and an haughty spirit before a fall.'),
  v('Hosea 8:7', 'destruction', 'For they have sown the wind, and they shall reap the whirlwind.'),
  v('Jeremiah 4:23', 'destruction', 'I beheld the earth, and, lo, it was without form, and void; and the heavens, and they had no light.'),
  v('Isaiah 24:1', 'destruction', 'Behold, the LORD maketh the earth empty, and maketh it waste, and turneth it upside down, and scattereth abroad the inhabitants thereof.'),
  v('Ecclesiastes 3:3', 'destruction', 'A time to kill, and a time to heal; a time to break down, and a time to build up.'),
  v('2 Kings 10:25', 'destruction', 'Go in, and slay them; let none come forth.'),
  v('Judges 4:21', 'destruction', "Then Jael Heber's wife took a nail of the tent, and took an hammer in her hand, and went softly unto him, and smote the nail into his temples, and fastened it into the ground: for he was fast asleep and weary. So he died."),

  // ---- revenge
  v('Genesis 4:10', 'revenge', "And he said, What hast thou done? the voice of thy brother's blood crieth unto me from the ground."),
  v('Genesis 9:6', 'revenge', "Whoso sheddeth man's blood, by man shall his blood be shed: for in the image of God made he man."),
  v('Exodus 21:24–25', 'revenge', 'Eye for eye, tooth for tooth, hand for hand, foot for foot, burning for burning, wound for wound, stripe for stripe.'),
  v('Deuteronomy 32:35', 'revenge', 'To me belongeth vengeance, and recompence; their foot shall slide in due time: for the day of their calamity is at hand, and the things that shall come upon them make haste.'),
  v('Genesis 4:24', 'revenge', 'If Cain shall be avenged sevenfold, truly Lamech seventy and sevenfold.'),
  v('Judges 16:28', 'revenge', 'O Lord GOD, remember me, I pray thee, and strengthen me, I pray thee, only this once, O God, that I may be at once avenged of the Philistines for my two eyes.'),
  v('Proverbs 26:27', 'revenge', 'Whoso diggeth a pit shall fall therein: and he that rolleth a stone, it will return upon him.'),
  v('Obadiah 1:15', 'revenge', 'As thou hast done, it shall be done unto thee: thy reward shall return upon thine own head.'),
  v('Nahum 1:2', 'revenge', 'God is jealous, and the LORD revengeth; the LORD revengeth, and is furious; the LORD will take vengeance on his adversaries, and he reserveth wrath for his enemies.'),
  v('1 Kings 21:19', 'revenge', 'In the place where dogs licked the blood of Naboth shall dogs lick thy blood, even thine.'),
  v('Psalm 94:1', 'revenge', 'O LORD God, to whom vengeance belongeth; O God, to whom vengeance belongeth, shew thyself.'),
  v('Proverbs 20:22', 'revenge', 'Say not thou, I will recompense evil; but wait on the LORD, and he shall save thee.'),

  // ---- mercy
  v('Hosea 6:6', 'mercy', 'For I desired mercy, and not sacrifice; and the knowledge of God more than burnt offerings.'),
  v('Micah 6:8', 'mercy', 'He hath shewed thee, O man, what is good; and what doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?'),
  v('Ezekiel 18:32', 'mercy', 'For I have no pleasure in the death of him that dieth, saith the Lord GOD: wherefore turn yourselves, and live ye.'),
  v('Ezekiel 33:11', 'mercy', 'Turn ye, turn ye from your evil ways; for why will ye die, O house of Israel?'),
  v('Leviticus 19:18', 'mercy', 'Thou shalt not avenge, nor bear any grudge against the children of thy people, but thou shalt love thy neighbour as thyself: I am the LORD.'),
  v('Proverbs 25:21', 'mercy', 'If thine enemy be hungry, give him bread to eat; and if he be thirsty, give him water to drink.'),
  v('Proverbs 24:17', 'mercy', 'Rejoice not when thine enemy falleth, and let not thine heart be glad when he stumbleth.'),
  v('Lamentations 3:22–23', 'mercy', "It is of the LORD's mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness."),
  v('2 Samuel 24:14', 'mercy', 'Let us fall now into the hand of the LORD; for his mercies are great: and let me not fall into the hand of man.'),
  v('Hosea 1:6', 'mercy', 'Call her name Lo-ruhamah: for I will no more have mercy upon the house of Israel; but I will utterly take them away.'),
  v('1 Samuel 24:12', 'mercy', 'The LORD judge between me and thee, and the LORD avenge me of thee: but mine hand shall not be upon thee.'),
  v('Jonah 4:11', 'mercy', 'And should not I spare Nineveh, that great city, wherein are more than sixscore thousand persons that cannot discern between their right hand and their left hand; and also much cattle?'),
  v('Isaiah 2:4', 'mercy', 'They shall beat their swords into plowshares, and their spears into pruninghooks: nation shall not lift up sword against nation, neither shall they learn war any more.'),

  // ---- sacrifice
  v('Genesis 22:2', 'sacrifice', 'Take now thy son, thine only son Isaac, whom thou lovest, and get thee into the land of Moriah; and offer him there for a burnt offering upon one of the mountains which I will tell thee of.'),
  v('Genesis 22:8', 'sacrifice', 'And Abraham said, My son, God will provide himself a lamb for a burnt offering: so they went both of them together.'),
  v('1 Samuel 15:22', 'sacrifice', 'Behold, to obey is better than sacrifice, and to hearken than the fat of rams.'),
  v('Psalm 51:17', 'sacrifice', 'The sacrifices of God are a broken spirit: a broken and a contrite heart, O God, thou wilt not despise.'),
  v('Isaiah 53:7', 'sacrifice', 'He was oppressed, and he was afflicted, yet he opened not his mouth: he is brought as a lamb to the slaughter, and as a sheep before her shearers is dumb, so he openeth not his mouth.'),
  v('Leviticus 17:11', 'sacrifice', 'For the life of the flesh is in the blood.'),
  v('Judges 11:35', 'sacrifice', 'Alas, my daughter! thou hast brought me very low, and thou art one of them that trouble me: for I have opened my mouth unto the LORD, and I cannot go back.'),
  v('Judges 16:30', 'sacrifice', 'And Samson said, Let me die with the Philistines. And he bowed himself with all his might; and the house fell upon the lords, and upon all the people that were therein. So the dead which he slew at his death were more than they which he slew in his life.'),
  v('2 Samuel 18:33', 'sacrifice', 'O my son Absalom, my son, my son Absalom! would God I had died for thee, O Absalom, my son, my son!'),
  v('2 Samuel 23:17', 'sacrifice', 'Is not this the blood of the men that went in jeopardy of their lives? therefore he would not drink it.'),
  v('Micah 6:7', 'sacrifice', 'Shall I give my firstborn for my transgression, the fruit of my body for the sin of my soul?'),

  // ---- death
  v('2 Samuel 1:19', 'death', 'The beauty of Israel is slain upon thy high places: how are the mighty fallen!'),
  v('2 Samuel 1:27', 'death', 'How are the mighty fallen, and the weapons of war perished!'),
  v('Genesis 3:19', 'death', 'For dust thou art, and unto dust shalt thou return.'),
  v('Ecclesiastes 9:12', 'death', 'For man also knoweth not his time: as the fishes that are taken in an evil net, and as the birds that are caught in the snare; so are the sons of men snared in an evil time, when it falleth suddenly upon them.'),
  v('Psalm 103:15–16', 'death', 'As for man, his days are as grass: as a flower of the field, so he flourisheth. For the wind passeth over it, and it is gone; and the place thereof shall know it no more.'),
  v('Job 1:21', 'death', "Naked came I out of my mother's womb, and naked shall I return thither: the LORD gave, and the LORD hath taken away; blessed be the name of the LORD."),
  v('Psalm 23:4', 'death', 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.'),
];

export const VERSE_BY_ID: Readonly<Record<string, Verse>> = Object.fromEntries(DEATH_VERSES.map((x) => [x.id, x]));
