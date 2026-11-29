import { anachronismHuntMission } from './anachronismHunt.js';
import { estimateMission } from './estimate.js';
import { fakeHistoryMission } from './fakeHistory.js';
import { realOrRemixMission } from './realOrRemix.js';
import { timelineSortMission } from './timelineSort.js';
import type { AnyMission } from './types.js';
import {
  breakingNewsMission,
  eraMashupMission,
  explainItToMission,
  oneStarReviewMission,
} from './voted.js';

export { showdownDuel } from './voted.js';
export {
  anachronismHuntMission,
  breakingNewsMission,
  eraMashupMission,
  estimateMission,
  explainItToMission,
  fakeHistoryMission,
  oneStarReviewMission,
  realOrRemixMission,
  timelineSortMission,
};

/** The nine mini games that rotate: five creative, four brain. Showdown is the duel. */
export const rotationMissions: readonly AnyMission[] = [
  explainItToMission,
  breakingNewsMission,
  oneStarReviewMission,
  fakeHistoryMission,
  eraMashupMission,
  timelineSortMission,
  estimateMission,
  realOrRemixMission,
  anachronismHuntMission,
];
