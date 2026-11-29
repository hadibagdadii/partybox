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
  missions,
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
