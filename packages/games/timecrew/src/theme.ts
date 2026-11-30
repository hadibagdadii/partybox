import type {
  AwardId,
  Era,
  GusCard,
  ItemId,
  MissionId,
  Mode,
  ParadoxEvent,
  Phase,
  SpaceType,
  Tone,
} from './ids.js';

const eras = {
  dinosaur: {
    name: 'Dinosaur Age',
    scenery: 'Jungle and volcanoes',
    anomaly: 'A T. rex opened a bank and is denying loans.',
  },
  egypt: {
    name: 'Ancient Egypt',
    scenery: 'Desert and pyramids',
    anomaly: "The pharaoh's pyramid is now a gym.",
  },
  baghdad: {
    name: 'House of Wisdom, Baghdad',
    scenery: 'Libraries and astrolabes',
    anomaly: "A scholar invented autocorrect and it's ruining everything.",
  },
  medieval: {
    name: 'Medieval Europe',
    scenery: 'Castles and jousting',
    anomaly: 'Knights unionized and are on strike.',
  },
  wildwest: {
    name: 'Wild West',
    scenery: 'Saloons and tumbleweeds',
    anomaly: 'Every duel is now a dance battle.',
  },
  future: {
    name: 'Far Future',
    scenery: 'Neon and robots',
    anomaly: 'Robots are nostalgic for dial-up internet.',
  },
} satisfies Record<Era, { name: string; scenery: string; anomaly: string }>;

const spaces = {
  chronon: { name: 'Chronon', hint: 'Gain 3 chronons.' },
  glitch: { name: 'Glitch', hint: 'Lose 3 chronons.' },
  wormhole: { name: 'Wormhole', hint: 'Teleport to a random era.' },
  shop: { name: 'Gadget Shop', hint: 'Buy one item.' },
  paradox: { name: 'Paradox', hint: 'Swap chronons with a random player.' },
  duel: { name: 'Duel', hint: 'Challenge anyone after the mission.' },
  gus: { name: 'GUS Says', hint: 'Draw a random event card.' },
} satisfies Record<SpaceType, { name: string; hint: string }>;

const items = {
  rewind: { name: 'Rewind', hint: 'Reroll your dice.' },
  fastForward: { name: 'Fast Forward', hint: 'Add 3 to your roll.' },
  freezeRay: { name: 'Freeze Ray', hint: 'A chosen player skips their next jump.' },
  pickpocket: { name: 'Pickpocket of the Ages', hint: 'Steal 5 chronons from a chosen player.' },
  butterflyNet: { name: 'Butterfly Net', hint: 'Move the anomaly to the era of your choice.' },
  doubleDown: { name: 'Double Down', hint: 'Your next mission payout is doubled.' },
} satisfies Record<ItemId, { name: string; hint: string }>;

const gusCards = {
  payday: { name: 'Back Pay', text: 'Payroll found an old timesheet. Gain 5 chronons.' },
  fine: { name: 'Paperwork Fine', text: 'You filed in the wrong century. Lose 3 chronons.' },
  supplyDrop: { name: 'Supply Drop', text: 'Something fell out of the machine. Free item.' },
  turbo: { name: 'Turbo', text: 'The machine sneezed. Move forward 3.' },
  backslide: { name: 'Backslide', text: 'Temporal hiccup. Move back 2.' },
  anomalyPing: { name: 'Anomaly Ping', text: "Jump to the anomaly's era." },
  whipRound: { name: 'Whip-Round', text: 'Everyone else chips in 1 chronon for you.' },
  butterfingers: { name: 'Butterfingers', text: 'You dropped an item, or 2 chronons.' },
} satisfies Record<GusCard, { name: string; text: string }>;

const paradoxEvents = {
  swapEras: { name: 'Era Shuffle', text: 'Everyone swaps eras.' },
  doublePrices: { name: 'Inflation', text: 'Chronon prices double.' },
  doublePayouts: { name: 'Overtime', text: 'Mission payouts double.' },
  freeItems: { name: 'Lost and Found', text: 'Everyone gets a free item.' },
} satisfies Record<ParadoxEvent, { name: string; text: string }>;

const awards = {
  crowdFavorite: { name: 'Crowd Favorite', hint: 'Most votes received' },
  bigBrain: { name: 'Big Brain', hint: 'Best total in brain missions' },
  frequentFlyer: { name: 'Frequent Flyer', hint: 'Most Wormholes taken' },
  bigSpender: { name: 'Big Spender', hint: 'Most chronons spent' },
  menace: { name: 'Menace to History', hint: 'Most items used on other players' },
  duelist: { name: 'Duelist', hint: 'Most duels won' },
  unluckyIntern: { name: 'Unlucky Intern', hint: 'Most Glitch spaces landed on' },
  ghostWriter: { name: 'Ghost Writer', hint: 'Most players fooled in Fake History' },
} satisfies Record<AwardId, { name: string; hint: string }>;

const modes = {
  solo: { name: 'Solo', hint: 'Every intern for themselves.' },
  crews: { name: 'Crews', hint: 'Teams of 2 to 4. Needs 6 or more players.' },
} satisfies Record<Mode, { name: string; hint: string }>;

const tones = {
  family: { name: 'Family', hint: 'Silly, all ages.' },
  cheeky: { name: 'Cheeky', hint: 'Teasing between friends, nothing crude.' },
  spicy: { name: 'Spicy (18+)', hint: 'Rated-R party humor.' },
} satisfies Record<Tone, { name: string; hint: string }>;

const phases = {
  paradox: 'Paradox Event',
  roll: 'Roll!',
  boost: 'Use an item?',
  forks: 'Choose a path',
  resolve: 'Space effects',
  choices: 'Shop and challenge',
  mission: 'Mission',
  duelWrite: 'Duelists, write',
  duel: 'Showdown',
  repair: 'Repair',
  audit: 'Timeline Audit',
  over: 'Game over',
} satisfies Record<Phase, string>;

/** GUS's face for a line. The TV draws one face per mood. */
export type GusMoodId = 'bored' | 'smug' | 'panicked' | 'proud';

/**
 * What a GUS line may mention. `who` is already worded for the batch: one name, two names, or
 * "Four interns" (see `theme.tv.who`), so every line reads right for one player or many.
 */
export interface GusLineContext {
  who: string;
  n: number;
  extra: string;
}

export interface GusLine {
  mood: GusMoodId;
  say: (c: GusLineContext) => string;
}

const line = (mood: GusMoodId, say: (c: GusLineContext) => string): GusLine => ({ mood, say });
const fixed = (mood: GusMoodId, text: string): GusLine => line(mood, () => text);

const NUMBER_WORDS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
  'Twenty',
] as const;

/** "Ada", "Ada and Bo", or "Four interns" for three or more. */
function who(names: readonly string[]): string {
  if (names.length === 0) return 'Nobody';
  if (names.length === 1) return names[0]!;
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${NUMBER_WORDS[names.length] ?? names.length} interns`;
}

/**
 * GUS's spoken lines, by category. Frequent ones have at least six variants so a game rarely hears
 * the same joke twice; rare ones (Paradox Events, awards, the ending) have two or three.
 */
const gusLines = {
  rollHigh: [
    line('smug', (c) => `${c.who}: big roll. Try not to trip.`),
    line('bored', (c) => `A ${c.extra}. ${c.who} thinks this makes them special.`),
    line('smug', (c) => `${c.who} rolled high. The universe owes me money now.`),
    line('bored', (c) => `${c.extra}. Show-off.`),
    line('smug', (c) => `${c.who}, sprinting through history. Mind the pyramids.`),
    line('bored', (c) => `Big numbers from ${c.who}. Big feelings, probably.`),
  ],
  rollLow: [
    line('smug', (c) => `${c.who} rolled a ${c.extra}. Inspiring stuff.`),
    line('smug', (c) => `${c.who}: a ${c.extra}. Snails send their regards.`),
    line('bored', (c) => `${c.extra}. ${c.who} is in no hurry. Neither is history.`),
    line('smug', (c) => `A ${c.extra} for ${c.who}. Glaciers have more ambition.`),
    line('bored', (c) => `${c.who} shuffles forward. Riveting.`),
    line('smug', (c) => `${c.extra}. ${c.who} is taking the scenic route.`),
  ],
  rollMixed: [
    fixed('bored', 'Everyone moved. Some of you even on purpose.'),
    fixed('bored', 'Pawns in motion. Paperwork in triplicate.'),
    fixed('smug', 'Dice rolled. Dignity did not.'),
    fixed('bored', 'Off you go. Try not to cause another Bronze Age.'),
    fixed('bored', 'Movement logged. Complaints will be ignored in order.'),
    fixed('smug', 'Lovely spread of numbers. Shame about the people.'),
  ],
  chronon: [
    line('bored', (c) => `${c.who} found chronons on the floor. Finders keepers.`),
    line('bored', (c) => `Free chronons for ${c.who}. Don't get used to it.`),
    line('smug', (c) => `${c.who}: paid for standing still. Very on brand.`),
    line('bored', (c) => `${c.who} pockets some time. Spend it wisely. You won't.`),
    line('bored', (c) => `Payday for ${c.who}. Accounting is weeping.`),
    line('smug', (c) => `${c.who} got richer. History got no better.`),
  ],
  glitch: [
    line('smug', (c) => `${c.who} hit a Glitch. Chronons gone. Lesson not learned.`),
    line('panicked', (c) => `Glitch! ${c.who} just leaked money into the void.`),
    line('smug', (c) => `${c.who}: Glitch. The machine thanks you for your donation.`),
    line('smug', (c) => `Ouch, ${c.who}. That one's coming out of your pension.`),
    line('panicked', (c) => `${c.who} stepped on a Glitch. Please stop doing that.`),
    line('smug', (c) => `A Glitch for ${c.who}. I'd say sorry, but I'm not.`),
  ],
  wormhole: [
    line('panicked', (c) => `${c.who} hit Wormholes. Enjoy the nausea.`),
    line('panicked', (c) => `Wormhole! ${c.who} is somewhere else now. Somewhen else.`),
    line('smug', (c) => `${c.who}: wormholed. Your luggage stays here.`),
    line('panicked', (c) => `${c.who} went through a Wormhole. Count your limbs.`),
    line('smug', (c) => `Goodbye, ${c.who}. Postcards appreciated.`),
    line('panicked', (c) => `${c.who} got spaghettified. Briefly. Mostly fine.`),
  ],
  shop: [
    line('smug', (c) => `${c.who} found the Gadget Shop. Wallets, brace.`),
    line('bored', (c) => `Shopping, ${c.who}? During a temporal crisis? Sure.`),
    line('smug', (c) => `${c.who} is browsing. No refunds across centuries.`),
    line('bored', (c) => `Gadget Shop for ${c.who}. Everything is slightly cursed.`),
    line('smug', (c) => `${c.who}: retail therapy. History can wait.`),
    line('bored', (c) => `The Gadget Shop welcomes ${c.who}. Mostly their money.`),
  ],
  paradox: [
    line('panicked', (c) => `${c.who} hit a Paradox. Wallets swapped. Don't think about it.`),
    line('smug', (c) => `Paradox! ${c.who} now has someone else's money. Lovely.`),
    line('panicked', (c) => `${c.who}: Paradox space. Your purse is a stranger's now.`),
    line('smug', (c) => `${c.who} swapped chronons. One of you is about to be sad.`),
    line('panicked', (c) => `Paradox for ${c.who}. Causality filed a complaint.`),
    line('smug', (c) => `${c.who} traded fortunes. Nobody asked, as usual.`),
  ],
  duel: [
    line('smug', (c) => `${c.who} landed on a Duel. Pick a fight. Pick it well.`),
    line('smug', (c) => `Duel space, ${c.who}. Someone is about to be humbled.`),
    line('bored', (c) => `${c.who} gets to challenge someone. Pettiness: enabled.`),
    line('smug', (c) => `${c.who}: Duel. Choose your victim. I mean opponent.`),
    line('smug', (c) => `Ah, ${c.who}. A Duel. Violence, but with words.`),
    line('bored', (c) => `${c.who} may start a duel. HR will not be informed.`),
  ],
  gus: [
    line('smug', (c) => `${c.who} drew one of my cards. ${c.extra}`),
    line('smug', (c) => `GUS Says, ${c.who}: ${c.extra}`),
    line('bored', (c) => `My card, ${c.who}. ${c.extra}`),
    line('smug', (c) => `${c.who}, I made this card myself. ${c.extra}`),
    line('smug', (c) => `For ${c.who}, from me: ${c.extra}`),
    line('bored', (c) => `${c.who} drew a card. ${c.extra}`),
  ],
  revealCreative: [
    fixed('smug', "Votes are in. Let's see who you're secretly friends with."),
    fixed('bored', 'The people have spoken. The people are wrong, but here it is.'),
    fixed('smug', 'Results. Brace for opinions.'),
    fixed('bored', 'Counting votes. Counting my regrets.'),
    fixed('smug', 'Time to unmask the authors. Some of you should be nervous.'),
    fixed('proud', 'Democracy, in action. Briefly.'),
  ],
  revealFakeHistory: [
    fixed('smug', 'The truth, at last. Let us count the fooled.'),
    fixed('smug', 'Here is what really happened. Several of you were very wrong.'),
    fixed('proud', 'History, corrected. Liars, credited.'),
    fixed('smug', "Who fell for it? Everyone. It's always everyone."),
    fixed('bored', 'The real answer. Try to act surprised.'),
    fixed('smug', 'Fake news, and the names of everyone who believed it.'),
  ],
  revealBrain: [
    fixed('bored', "The answer. It was in a book. You've heard of books?"),
    fixed('smug', 'Correct answer incoming. Prepare to be humbled.'),
    fixed('proud', 'Here is the truth, peer-reviewed by me.'),
    fixed('smug', 'Let us compare your guesses to reality. Reality wins.'),
    fixed('bored', 'Grading. Mostly in red.'),
    fixed('smug', 'Some of you were close. Some of you were in another century.'),
  ],
  revealDuel: [
    fixed('smug', 'The crowd decides. Duelists, hold your dignity loosely.'),
    fixed('smug', 'One winner, one lesson in humility.'),
    fixed('bored', 'Votes counted. Wallets adjusted.'),
    fixed('smug', 'And the slightly richer intern is...'),
    fixed('proud', 'A clean fight. By your standards.'),
    fixed('smug', 'Duel settled. Grudge not settled.'),
  ],
  tokenBought: [
    line('proud', (c) => `${c.who} bought a Fix Token. Actual progress. Weird.`),
    line('proud', (c) => `Repair logged for ${c.who}. I almost felt something.`),
    line('proud', (c) => `${c.who} fixed the anomaly. The timeline sighs with relief.`),
    line('smug', (c) => `${c.who}: Fix Token. Don't let it go to your head.`),
    line('proud', (c) => `${c.who} paid up and patched history. Gold star.`),
    line('proud', (c) => `A Fix Token for ${c.who}. The anomaly flees. Cowardly.`),
  ],
  cantAfford: [
    line('smug', (c) => `${c.who} reached the anomaly. With no money. Bold.`),
    line('smug', (c) => `${c.who} can't afford a fix. Window shopping, then.`),
    line('bored', (c) => `${c.who}: anomaly found, wallet not.`),
    line('smug', (c) => `${c.who} made it to the anomaly and just stood there. Broke.`),
    line('smug', (c) => `No Fix Token for ${c.who}. Try being rich.`),
    line('bored', (c) => `${c.who} arrived, short on chronons. Tragic.`),
  ],
  missionIntro: {
    explainItTo: [
      fixed('bored', 'Explain it to someone who was not there. Use small words.'),
      fixed('smug', 'Explain history to a stranger. Nobody explained it to you.'),
      fixed('bored', 'One sentence. Explain. Try not to make it worse.'),
      fixed('smug', 'Explain It To... Go on. Patronize the past.'),
      fixed('bored', 'Explaining time. My favorite thing to watch interns fail at.'),
      fixed('smug', 'Explain it simply. You do simple so well.'),
    ],
    breakingNews: [
      fixed('smug', 'Breaking News. Write the headline history deserves.'),
      fixed('bored', 'Newsroom time. Accuracy optional, as usual.'),
      fixed('smug', 'Headlines, please. Make the past regret it.'),
      fixed('bored', 'Breaking News. Very breaking. Mostly broken.'),
      fixed('smug', 'Write the next headline. Clickbait is encouraged.'),
      fixed('bored', 'Extra, extra. Write all about it. Briefly.'),
    ],
    oneStarReview: [
      fixed('smug', 'One-Star Review. Complain like a tourist with sunburn.'),
      fixed('smug', "Review it. One star. Two if you're feeling generous. Don't."),
      fixed('bored', 'Angry reviews, please. You are all naturals.'),
      fixed('smug', 'Rate this era. Would not time travel again.'),
      fixed('bored', 'One-Star Review. Ask to speak to the manager of history.'),
      fixed('smug', 'Complaints time. Finally, your area of expertise.'),
    ],
    eraMashup: [
      fixed('smug', 'Era Mashup. Glue two centuries together. What could go wrong.'),
      fixed('bored', 'Invent something from both eras. The patent office is closed.'),
      fixed('smug', 'Mashup time. Make an invention nobody asked for.'),
      fixed('bored', 'Two eras, one terrible idea. Go.'),
      fixed('smug', 'Pitch me a product. I will pretend to be impressed.'),
      fixed('bored', 'Era Mashup. An investor pitch, but with dinosaurs.'),
    ],
    fakeHistory: [
      fixed('smug', 'Fake History. Lie convincingly. You have practice.'),
      fixed('smug', 'Write a fake fact. Fool your friends. Lose your friends.'),
      fixed('bored', 'One of these will be true. The rest will be your lies.'),
      fixed('smug', 'Fake History. Make the truth look boring.'),
      fixed('smug', 'Write a lie that sounds like a textbook. Go.'),
      fixed('bored', 'Time to rewrite history. Badly, I assume.'),
    ],
    timelineSort: [
      fixed('bored', 'Timeline Sort. Earliest first. It is in the name.'),
      fixed('smug', 'Put things in order. Like I wish you would with your lives.'),
      fixed('bored', 'Sort the past. It got shuffled. Not my fault.'),
      fixed('smug', 'Timeline Sort. Dates matter. Apparently.'),
      fixed('bored', "First to last. Don't overthink it. Or underthink it."),
      fixed('smug', 'Order, order. Earliest first, interns.'),
    ],
    estimate: [
      fixed('bored', 'Estimate the Past. Closest number wins. Wild guesses lose.'),
      fixed('smug', 'Guess a number. Embarrass yourself with precision.'),
      fixed('bored', 'Estimation time. Show me your confidence. Then lose it.'),
      fixed('smug', 'How many? Guess. Be wrong in an interesting way.'),
      fixed('bored', 'A number, please. Ballpark. Big ballpark.'),
      fixed('smug', "Estimate. I already know. You don't. Fun."),
    ],
    realOrRemix: [
      fixed('smug', 'Real or Remix. Some of these I made up. Good luck.'),
      fixed('smug', 'Truth or my fiction? I am a very good liar.'),
      fixed('bored', 'Real or Remix. Ten seconds each. Think fast. Or at all.'),
      fixed('smug', "Spot my fakes. You won't."),
      fixed('bored', 'Five statements. Some real. Some mine. Choose.'),
      fixed('smug', 'Real or Remix. History is weirder than my lies. Sometimes.'),
    ],
    anachronismHunt: [
      fixed('panicked', "Anachronism Hunt. Something doesn't belong. Find it. Fast."),
      fixed('smug', 'One thing here is from the wrong century. Like your haircut.'),
      fixed('panicked', 'Find the intruder. Quickly. The timeline is itchy.'),
      fixed('smug', 'Spot the anachronism. One guess. No pressure. Lots of pressure.'),
      fixed('bored', 'Something is out of place. Besides you.'),
      fixed('panicked', 'Hunt! The past has a stowaway.'),
    ],
    showdown: [
      fixed('smug', 'Showdown. Two interns, one prompt, zero mercy.'),
      fixed('smug', 'Duel time. Everyone else, judge harshly.'),
      fixed('bored', 'Same prompt, two writers. May the less bad one win.'),
      fixed('smug', 'Showdown. Put your chronons where your mouth is.'),
      fixed('smug', 'A duel of wits. Bring yours, if you have one.'),
      fixed('bored', 'Showdown. Winner takes the pot. Loser takes notes.'),
    ],
  },
  paradoxEvent: {
    swapEras: [
      fixed('panicked', 'Paradox Event: Era Shuffle. Everyone swaps eras. I am panicking.'),
      fixed('panicked', 'Era Shuffle! You are all somewhere else now. Find your shoes.'),
      fixed('smug', 'Era Shuffle. Everyone swaps eras. I pressed a button. Oops.'),
    ],
    doublePrices: [
      fixed('smug', 'Paradox Event: Inflation. Prices double. Blame the Romans.'),
      fixed('smug', 'Inflation! Everything costs twice as much. Economics is fun.'),
      fixed('bored', 'Inflation. Prices double. Your wallets were already sad.'),
    ],
    doublePayouts: [
      fixed('proud', 'Paradox Event: Overtime. Mission payouts double. Earn it.'),
      fixed('smug', 'Overtime! Double payouts. Management will deny this.'),
      fixed('proud', 'Overtime. Payouts double. Look busy.'),
    ],
    freeItems: [
      fixed('smug', 'Paradox Event: Lost and Found. Everyone gets a free item.'),
      fixed('bored', 'Lost and Found. Free items. Nobody ask where they came from.'),
      fixed('smug', 'Lost and Found! Free stuff. Probably not cursed.'),
    ],
  },
  award: {
    crowdFavorite: [
      line('proud', (c) => `Crowd Favorite: ${c.who}. You bought votes, didn't you.`),
      line('proud', (c) => `Most votes received: ${c.who}. Popularity, how quaint.`),
    ],
    bigBrain: [
      line('proud', (c) => `Big Brain: ${c.who}. Showing off, as predicted.`),
      line('proud', (c) => `${c.who} wins Big Brain. The rest of you, read a book.`),
    ],
    frequentFlyer: [
      line('panicked', (c) => `Frequent Flyer: ${c.who}. Most Wormholes. Get a bucket.`),
      line('smug', (c) => `${c.who}: Frequent Flyer. Most Wormholes. Seat 0A.`),
    ],
    bigSpender: [
      line('smug', (c) => `Big Spender: ${c.who}. The economy thanks you.`),
      line('smug', (c) => `${c.who} spent the most. Big Spender. Your wallet weeps.`),
    ],
    menace: [
      line('smug', (c) => `Menace to History: ${c.who}. I'm not mad. I'm impressed.`),
      line('panicked', (c) => `${c.who}: Menace to History. Please stop touching things.`),
    ],
    duelist: [
      line('proud', (c) => `Duelist: ${c.who}. Most duels won. Lock up your chronons.`),
      line('smug', (c) => `${c.who} wins Duelist. Picking fights, professionally.`),
    ],
    unluckyIntern: [
      line('smug', (c) => `Unlucky Intern: ${c.who}. Most Glitches. Truly gifted.`),
      line('smug', (c) => `${c.who}: Unlucky Intern. The Glitches miss you already.`),
    ],
    ghostWriter: [
      line('proud', (c) => `Ghost Writer: ${c.who}. Fooled the most. A natural liar.`),
      line('smug', (c) => `${c.who} wins Ghost Writer. Never trust them again.`),
    ],
  },
  auditStart: [
    fixed('bored', 'Timeline Audit. Let us see who actually did their job.'),
    fixed('smug', 'Audit time. Three awards. Most of you get nothing.'),
  ],
  drumroll: [
    fixed('smug', 'And the award goes to...'),
    fixed('bored', 'Drumroll. I made it myself.'),
    fixed('smug', 'Next award. Try to look humble.'),
  ],
  reboot: [
    fixed('panicked', 'Rebooting the machine. Do not unplug anything. Especially me.'),
    fixed('proud', 'History, restored. Mostly. One small thing. Ignore it.'),
    fixed('panicked', 'Reboot complete. Eras restored. Except that one. Never mind.'),
  ],
  director: [
    line('proud', (c) => `The new Director of the Agency: ${c.who}. I give it a week.`),
    line('proud', (c) => `${c.who}: Director of the Agency. Please fund my upgrades.`),
    line('proud', (c) => `All hail ${c.who}, Director. The bar was low. You cleared it.`),
  ],
} satisfies Record<SpaceType, GusLine[]> & {
  rollHigh: GusLine[];
  rollLow: GusLine[];
  rollMixed: GusLine[];
  revealCreative: GusLine[];
  revealFakeHistory: GusLine[];
  revealBrain: GusLine[];
  revealDuel: GusLine[];
  tokenBought: GusLine[];
  cantAfford: GusLine[];
  missionIntro: Record<MissionId, GusLine[]>;
  paradoxEvent: Record<ParadoxEvent, GusLine[]>;
  award: Record<AwardId, GusLine[]>;
  auditStart: GusLine[];
  drumroll: GusLine[];
  reboot: GusLine[];
  director: GusLine[];
};

/** Every string the real TV shows, besides GUS's lines. */
const tv = {
  who,
  number: (n: number) => NUMBER_WORDS[n] ?? String(n),
  enable: 'Tap to wake GUS',
  enableHint: 'Turns on GUS and the sounds.',
  settings: 'Settings',
  closeSettings: 'Close settings',
  muteGus: 'Mute GUS',
  muteSounds: 'Mute sounds',
  voice: 'GUS voice',
  defaultVoice: 'Default',
  skip: 'Skip stuck mission',
  skipConfirm: 'Skip this stage now? Anyone still answering gets nothing for it.',
  endGame: 'End game',
  endConfirm: 'End this game for everyone and go back to the lobby?',
  newRoom: 'New room',
  newRoomConfirm: 'Leave this room? Everyone will need the new code.',
  confirm: 'Yes',
  cancel: 'Cancel',
  hideHint: 'Tap an answer on screen to hide it.',
  hideConfirm: 'Hide this answer?',
  hide: 'Hide it',
  submitted: (n: number, of: number) => `${n} of ${of} in`,
  writing: 'Writing',
  picking: 'Crews are picking',
  voting: 'Vote on your phone',
  starsLeft: 'Give out your stars',
  pickTruth: 'Which one is true?',
  fooled: (n: number) => `Fooled ${n}`,
  truth: 'The truth',
  stamps: { real: 'Real', remix: 'Remix' },
  correctOrder: 'The real order',
  trueValue: 'The real number',
  intruder: 'The intruder',
  stars: (n: number) => `${n} ${n === 1 ? 'star' : 'stars'}`,
  votes: (n: number) => `${n} ${n === 1 ? 'vote' : 'votes'}`,
  points: (n: number) => `${n} pts`,
  noAnswer: 'No answer',
  versus: 'vs',
  duelOf: (index: number, total: number) => `Duel ${index + 1} of ${total}`,
  duelWinner: (name: string) => `${name} wins the pot`,
  duelTie: 'A draw. Nobody wins. As usual.',
  audit: 'Timeline Audit',
  awardOf: (index: number, total: number) => `Award ${index + 1} of ${total}`,
  rebooting: 'Rebooting the machine',
  restored: 'Restored',
  stillBroken: 'Still a bit broken',
  director: 'Director of the Agency',
  coDirectors: 'Co-Directors of the Agency',
  roomCode: 'Room',
  about: 'About and credits',
  error: 'GUS says no',
} as const;

/** GUS, the herald: one line per phase. */
const gus = {
  paradox: 'Something broke. Again. Not my department, but here we are.',
  roll: 'Roll, interns. I have a schedule and you are not on it.',
  boost: 'Unhappy with your roll? How unusual for you.',
  forks: 'Left or right. It is not a hard question.',
  resolve: 'Consequences. My favorite part.',
  choices: 'Spend money or pick a fight. Very mature.',
  mission: 'Mission time. Try to look employable.',
  duelWrite: 'Duelists, sharpen your keyboards. Everyone else, judge silently.',
  duel: 'Two interns enter. One leaves slightly poorer.',
  repair: 'Repairs. Please touch nothing you cannot afford.',
  audit: 'The machine is rebooting. Running the Timeline Audit.',
  over: 'A new Director. I give it a week.',
} satisfies Record<Phase, string>;

const missions = {
  explainItTo: { name: 'Explain It To...', hint: 'Explain it in one sentence.' },
  breakingNews: { name: 'Breaking News', hint: 'Write the next headline.' },
  oneStarReview: { name: 'One-Star Review', hint: 'Review it like an angry tourist.' },
  fakeHistory: {
    name: 'Fake History',
    hint: 'Fill the blank with a convincing lie, then find the truth.',
  },
  eraMashup: { name: 'Era Mashup', hint: 'Pitch an invention made from both.' },
  timelineSort: { name: 'Timeline Sort', hint: 'Put them in order, earliest first.' },
  estimate: { name: 'Estimate the Past', hint: 'Closest number wins.' },
  realOrRemix: { name: 'Real or Remix', hint: "Real, or one of GUS's fakes?" },
  anachronismHunt: { name: 'Anachronism Hunt', hint: "Find what doesn't belong. Fast." },
  showdown: { name: 'Showdown', hint: 'Same prompt, two interns, one winner.' },
} satisfies Record<MissionId, { name: string; hint: string }>;

export const theme = {
  title: 'Time Repair Crew',
  tagline: 'Fix history. Try not to make it worse.',
  agency: 'Chrono Agency',
  herald: 'GUS',
  currency: { one: 'chronon', many: 'chronons' },
  token: { one: 'Fix Token', many: 'Fix Tokens' },
  winnerTitle: 'Director of the Agency',
  adultBadge: '18+',
  adultConfirm: 'Everyone playing is 18 or older.',
  eras,
  spaces,
  items,
  gusCards,
  paradoxEvents,
  awards,
  modes,
  tones,
  phases,
  gus,
  gusLines,
  tv,
  missions,
  /** Host options on the TV lobby. */
  options: {
    rounds: { label: 'Rounds', hint: 'About 40, 60 or 75 minutes.' },
    mode: { label: 'Mode' },
    tone: { label: 'Tone' },
  },
  lobby: {
    crews: 'Crews',
    reshuffle: 'Reshuffle crews',
    playsSolo: 'Crews need 6 players. With fewer, everyone plays solo.',
    confirmYes: 'Everyone is 18+',
    confirmNo: 'Cancel',
  },
  /** The plain screens used until the real TV and phone screens exist. */
  screens: {
    round: (round: number, rounds: number) => `Round ${round} of ${rounds}`,
    secondsLeft: (seconds: number) => `${seconds}s`,
    anomaly: 'Anomaly',
    price: 'Fix Token price',
    you: 'You',
    items: 'Your items',
    none: 'none',
    tokens: (n: number) => `${n} ${n === 1 ? 'Fix Token' : 'Fix Tokens'}`,
    chronons: (n: number) => `${n} ${n === 1 ? 'chronon' : 'chronons'}`,
    itemCount: (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`,
    frozen: 'frozen',
    doubleDown: 'double down',
    rolled: 'rolled',
    rolling: 'rolling',
    roll: 'Roll',
    pass: 'Pass',
    buy: 'Buy',
    challenge: 'Challenge',
    use: 'Use',
    path: 'Go to',
    send: 'Send',
    yourAnswer: 'Your answer',
    yourGuess: 'Your number',
    sent: (text: string) => `Sent: ${text || '(blank)'}`,
    tapInOrder: 'Tap earliest first',
    startOver: 'Start over',
    pickYours: "Pick your crew's answer",
    vote: 'Vote',
    pickTruth: 'Which one is true?',
    finishVoting: 'Finish voting',
    nothingToVote: 'Nothing for you to vote on. Sit tight.',
    waiting: 'Nothing to do right now.',
    notSeated: 'You are not in this game.',
    crewmateCalls: (name: string) => `${name} makes your crew's calls this round.`,
    written: (n: number) => `${n} in`,
    voted: (n: number) => `${n} done`,
    tapToHide: 'Tap an answer to hide it.',
    hide: (text: string) => `Hide answer: ${text}`,
    truth: 'True',
    votes: (n: number) => `${n} ${n === 1 ? 'vote' : 'votes'}`,
    payouts: 'Payouts',
    standings: 'Standings',
    endGame: 'End game',
    winners: (names: string) => `${names}: Director of the Agency`,
    paidPlace: (rank: number | null) => (rank ? `#${rank}` : '-'),
  },
  /** The phone UI. */
  phone: {
    you: 'You',
    round: (round: number, rounds: number) => `Round ${round}/${rounds}`,
    rank: (rank: number, of: number) => `#${rank} of ${of}`,
    chronons: 'Chronons',
    tokens: 'Fix Tokens',
    items: 'Items',
    noItems: 'No items',
    frozen: 'Frozen next jump',
    doubleDown: 'Next payout doubled',
    catchUp: 'Catch-up die',
    crew: 'Your crew',
    rollsThisRound: (name: string) => `${name} rolls this round`,
    youRollThisRound: 'You roll for your crew this round',
    crewmateCalls: (name: string) => `${name} is making this call for your crew.`,
    // Waiting
    waitingOn: (names: string) => `Waiting on ${names}`,
    waitingOnYou: 'Waiting on you',
    waitingOnMany: (n: number) => `Waiting on ${n} players`,
    waitingOnClock: 'Watch the TV',
    youreDone: 'Locked in. Waiting for the others.',
    votesInProgress: 'Votes are in progress',
    votesInProgressHint: 'Hang tight while the crew judges. Watch the TV.',
    notSeated: 'You are not in this game.',
    // Roll and board
    tapToRoll: 'Tap to roll',
    rolling: 'Rolling...',
    youRolled: (n: number) => `You rolled ${n}`,
    die: (sides: number) => `d${sides}`,
    boostTitle: 'Change your roll?',
    keepRoll: 'Keep it',
    forkTitle: 'Pick a path',
    forkTo: (era: string, spot: string) => `${era} ${spot}`,
    shopTitle: 'Gadget Shop',
    shopHint: (chronons: number) => `You have ${chronons} chronons. Buy one item.`,
    price: (n: number) => `${n}`,
    buy: 'Buy',
    noThanks: 'No thanks',
    challengeTitle: 'Challenge someone',
    challengeHint: 'Pick who you duel after the mission.',
    // Repair
    repairTitle: 'Repair window',
    boughtToken: (price: number) => `You fixed the anomaly! +1 Fix Token for ${price} chronons.`,
    tokenPrice: (n: number) => `A Fix Token costs ${n} chronons`,
    anomalyIn: (era: string) => `Anomaly: ${era}`,
    useItemTitle: 'Play an item?',
    pickTarget: (item: string) => `${item}: pick a target`,
    pickEra: 'Move the anomaly to:',
    cancel: 'Back',
    done: "I'm done",
    use: 'Use',
    // Writing
    write: 'Your answer',
    writePlaceholder: 'Type something funny...',
    charsLeft: (n: number) => `${n} left`,
    send: 'Send',
    sending: 'Sending...',
    sent: 'Sent!',
    yourAnswerWas: (text: string) => `You wrote: ${text || '(blank)'}`,
    writeLie: 'Write a believable lie',
    // Crew pick
    crewPickTitle: "Pick your crew's answer",
    crewPickHint: 'Only your crew sees these.',
    // Voting
    voteTitle: 'Which one is better?',
    vs: 'vs',
    galleryTitle: 'Hand out your stars',
    starsLeft: (n: number) => `${n} ${n === 1 ? 'star' : 'stars'} left`,
    yours: 'Yours',
    yourCrews: "Your crew's",
    finishVoting: 'Done voting',
    skipVote: 'Skip',
    starOn: (text: string) => `Give a star to: ${text}`,
    starOff: (text: string) => `Take the star back from: ${text}`,
    voteFor: (text: string) => `Vote for: ${text}`,
    // Fake History
    pickTruthTitle: 'Which one is the real history?',
    // Brain games
    sortTitle: 'Drag into order, earliest at top',
    earliest: 'Earliest',
    latest: 'Latest',
    dragHandle: (label: string) => `Drag ${label}`,
    moveUp: (label: string) => `Move ${label} up`,
    moveDown: (label: string) => `Move ${label} down`,
    estimateTitle: 'Your best guess',
    clear: 'Clear',
    backspace: 'Delete digit',
    statement: (n: number, of: number) => `Statement ${n} of ${of}`,
    huntTitle: "Tap the thing that doesn't belong",
    oneGuess: 'One guess. Make it count.',
    // Duels
    duelVs: (name: string) => `You vs ${name}`,
    duelWatch: (a: string, b: string) => `${a} vs ${b}`,
    duelWatchHint: 'Duelists are writing. Your vote is coming.',
    // Results
    payoutsTitle: 'Mission results',
    watchTv: 'The answers are on the TV.',
    duelWon: (n: number) => `You won the duel! +${n} chronons`,
    duelLost: (n: number) => `You lost the duel. -${n} chronons`,
    duelTied: 'The duel was a tie. Nobody pays.',
    duelResult: (winner: string) => `${winner} won the duel`,
    doubled: 'doubled',
    yourPayout: (n: number) => `+${n} chronons`,
    noPayout: 'No payout this time',
    place: (rank: number | null) => (rank ? `#${rank}` : '-'),
    auditTitle: 'Timeline Audit',
    awardsLeft: (n: number) => `${n} more ${n === 1 ? 'award' : 'awards'} to reveal`,
    youWon: 'You are the new Director!',
    winners: (names: string) => `${names}: Director of the Agency`,
    standings: 'Final standings',
    playAgain: 'Play again',
    backToLobby: 'Back to lobby',
    // GUS hints on the writing screen, by mission
    hints: {
      explainItTo: 'One sentence. I have a short attention span.',
      breakingNews: 'Headlines only. Nobody reads past them anyway.',
      oneStarReview: 'Be furious. Tourists always are.',
      fakeHistory: 'Lie like a textbook. Boring lies win.',
      eraMashup: 'Pitch it like the investors are asleep.',
      timelineSort: 'Earliest first. Time only goes one way. Mostly.',
      estimate: 'Close counts. Unlike your last job.',
      realOrRemix: 'Trust your gut. Your gut has been wrong before.',
      anachronismHunt: 'Something here is from the wrong century. Not you, for once.',
      showdown: 'Two interns, one prompt. Make it hurt.',
    } satisfies Record<MissionId, string>,
  },
  /** Real or Remix choices, by pick index. */
  realOrRemix: ['Real', 'Remix'],
  crewNames: [
    'The Paradoxes',
    'Second Hands',
    'Loose Threads',
    'Night Shift',
    'The Interns',
    'Jet Lag',
    'Butterfly Effect',
  ],
  /** What a dev bot types when a mission asks for words. */
  botAnswer: 'GUS did it.',
  /** The silly answers the room's dev bots choose from. */
  botAnswers: [
    'GUS did it.',
    'A very small goat with a clipboard.',
    'Have you tried turning history off and on?',
    'Five stars, would get chased by a raptor again.',
    'It runs on soup and confidence.',
    'Local pharaoh denies everything.',
    'Like a pigeon, but for spreadsheets.',
    'The moat was mid.',
    'Robot cowboy demands dental.',
    'Absolutely not, said the astrolabe.',
    'It is basically a sundial with notifications.',
    'Knights reply all, kingdom in ruins.',
  ],
  errors: {
    gameOver: 'The game is over.',
    notSeated: 'You are not in this game.',
    roomOnly: 'Only the room can do that.',
    wrongPhase: 'That is not possible right now.',
    notRoller: "It is your crewmate's call this round.",
    alreadyDone: 'You have already done that.',
    noItem: 'You do not have that item.',
    boostUsed: 'You already used that item this jump.',
    badPath: 'That path is not one of your choices.',
    cannotAfford: 'You cannot afford that.',
    inventoryFull: 'You are holding as many items as you can.',
    badTarget: 'That is not a valid target.',
    alreadyFrozen: 'They are already frozen.',
    alreadyDoubled: 'Your next payout is already doubled.',
    needTarget: 'Choose who to use it on.',
    needEra: 'Choose an era.',
    badAnswer: 'That kind of answer does not fit this mission.',
    tooLong: 'Answers are at most 100 characters.',
    notWriting: 'Answers are closed.',
    notYourTurnToWrite: 'You are not writing for this one.',
    notVoting: 'Voting is closed.',
    notVoter: 'You are not voting on this one.',
    noSuchAnswer: 'That answer is not available.',
    ownAnswer: 'You cannot vote for your own answer.',
    tooManyVotes: 'That is too many votes.',
    ballotDone: 'You have already finished voting.',
    adultsOnly: 'Spicy needs everyone to be 18 or older.',
  },
} as const;
