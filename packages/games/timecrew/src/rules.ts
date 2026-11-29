/** Numbers from DESIGN.md. Times are milliseconds. */
import type { GusCard, ItemId, Tone } from './ids.js';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const CREW_MIN_PLAYERS = 6;
export const CREW_MIN_SIZE = 2;
export const CREW_MAX_SIZE = 4;
export const MIN_CREWS = 3;

export const PARADOX_ROUNDS: readonly number[] = [4, 8];

export const CHRONON_GAIN = 3;
export const GLITCH_LOSS = 3;
export const TOKEN_PRICE = 20;
export const PICKPOCKET_AMOUNT = 5;
export const FAST_FORWARD_STEPS = 3;
export const DIE = 6;
export const CATCH_UP_DIE = 8;
export const MAX_ITEMS = 3;

export const ITEM_PRICES: Record<ItemId, number> = {
  rewind: 5,
  fastForward: 6,
  freezeRay: 8,
  pickpocket: 8,
  butterflyNet: 12,
  doubleDown: 10,
};

/** Free item drops favor cheap items; catch-up drops are even, so pricier items come up more. */
export const DROP_WEIGHTS: Record<ItemId, number> = {
  rewind: 8,
  fastForward: 7,
  freezeRay: 5,
  pickpocket: 5,
  butterflyNet: 1,
  doubleDown: 3,
};

export const GOOD_CARDS: readonly GusCard[] = [
  'payday',
  'supplyDrop',
  'turbo',
  'anomalyPing',
  'whipRound',
];
export const CATCH_UP_CARD_WEIGHT = 2;
export const PAYDAY = 5;
export const FINE = 3;
export const TURBO_STEPS = 3;
export const BACKSLIDE_STEPS = 2;
export const WHIP_ROUND = 1;
export const BUTTERFINGERS_FEE = 2;

export const PAYOUTS: readonly number[] = [10, 7, 5];
export const PARTICIPATION = 2;
export const DUEL_STAKE = 6;
/** Duels per round; further Duel landings get the consolation instead. */
export const MAX_DUELS = 3;
export const DUEL_CONSOLATION = 3;

/** Fake History: finding the truth is worth fooling this many players. */
export const TRUTH_POINTS = 2;
export const QUICK_QUESTIONS = 5;

export const ANSWER_MAX = 100;
export const GALLERY_MIN_ENTRANTS = 9;
export const FEATURED_MATCHUPS = 6;
export const STARS = 3;

export const AUDIT_AWARDS = 3;

export const TIMES = {
  paradox: 8_000,
  roll: 15_000,
  boost: 10_000,
  forks: 10_000,
  resolve: 8_000,
  choices: 15_000,
  write: 75_000,
  crewPick: 20_000,
  ballot: 30_000,
  reveal: 8_000,
  longReveal: 10_000,
  sort: 45_000,
  estimate: 30_000,
  quick: 10_000,
  hunt: 40_000,
  duelWrite: 25_000,
  duelBallot: 12_000,
  duelReveal: 6_000,
  repair: 30_000,
  repairIdle: 8_000,
  audit: 6_000,
} as const;

/** How often each tier is drawn, out of 100, by the game's tone. */
export const TIER_SHARES: Record<Tone, Partial<Record<Tone, number>>> = {
  family: { family: 100 },
  cheeky: { cheeky: 65, family: 35 },
  spicy: { spicy: 50, cheeky: 30, family: 20 },
};
