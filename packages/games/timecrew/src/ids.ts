/** Neutral engine ids. Player-facing names live in theme.ts. */
export const ERAS = ['dinosaur', 'egypt', 'baghdad', 'medieval', 'wildwest', 'future'] as const;
export type Era = (typeof ERAS)[number];

export const SPACE_TYPES = [
  'chronon',
  'glitch',
  'wormhole',
  'shop',
  'paradox',
  'duel',
  'gus',
] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];

export const ITEM_IDS = [
  'rewind',
  'fastForward',
  'freezeRay',
  'pickpocket',
  'butterflyNet',
  'doubleDown',
] as const;
export type ItemId = (typeof ITEM_IDS)[number];

/** Items used on your own roll, right after rolling. */
export const BOOST_ITEMS = ['rewind', 'fastForward'] as const;
export type BoostItem = (typeof BOOST_ITEMS)[number];

/** Items played in the repair window. */
export const REPAIR_ITEMS = ['freezeRay', 'pickpocket', 'butterflyNet', 'doubleDown'] as const;
export type RepairItem = (typeof REPAIR_ITEMS)[number];

export const GUS_CARDS = [
  'payday',
  'fine',
  'supplyDrop',
  'turbo',
  'backslide',
  'anomalyPing',
  'whipRound',
  'butterfingers',
] as const;
export type GusCard = (typeof GUS_CARDS)[number];

export const PARADOX_EVENTS = ['swapEras', 'doublePrices', 'doublePayouts', 'freeItems'] as const;
export type ParadoxEvent = (typeof PARADOX_EVENTS)[number];

export const AWARD_IDS = [
  'crowdFavorite',
  'bigBrain',
  'frequentFlyer',
  'bigSpender',
  'menace',
  'duelist',
  'unluckyIntern',
  'ghostWriter',
] as const;
export type AwardId = (typeof AWARD_IDS)[number];

export const MODES = ['solo', 'crews'] as const;
export type Mode = (typeof MODES)[number];

/** Tiers stack: each tone also draws from the ones before it. */
export const TONES = ['family', 'cheeky', 'spicy'] as const;
export type Tone = (typeof TONES)[number];

export const ROUND_CHOICES = [8, 12, 15] as const;
export type Rounds = (typeof ROUND_CHOICES)[number];

export const PHASES = [
  'paradox',
  'roll',
  'boost',
  'forks',
  'resolve',
  'choices',
  'mission',
  'duelWrite',
  'duel',
  'repair',
  'audit',
  'over',
] as const;
export type Phase = (typeof PHASES)[number];

export type MissionFamily = 'creative' | 'brain';

/** The ten mini games. Showdown is the duel; the rest take turns as the round's mission. */
export const MISSION_IDS = [
  'explainItTo',
  'breakingNews',
  'oneStarReview',
  'fakeHistory',
  'eraMashup',
  'timelineSort',
  'estimate',
  'realOrRemix',
  'anachronismHunt',
  'showdown',
] as const;
export type MissionId = (typeof MISSION_IDS)[number];
