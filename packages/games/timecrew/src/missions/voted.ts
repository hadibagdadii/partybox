/** The creative mini games where the table votes, and Showdown, the duel. */
import { TIMES } from '../rules.js';
import { createCreativeMission, type CreativeTimes } from './creative.js';

const tableTimes: CreativeTimes = {
  write: TIMES.write,
  crewPick: TIMES.crewPick,
  ballot: TIMES.ballot,
  reveal: TIMES.reveal,
};

const voted = (id: string) => createCreativeMission({ id, times: tableTimes });

export const explainItToMission = voted('explainItTo');
export const breakingNewsMission = voted('breakingNews');
export const oneStarReviewMission = voted('oneStarReview');
export const eraMashupMission = voted('eraMashup');

export const showdownDuel = createCreativeMission({
  id: 'showdown',
  duel: true,
  times: {
    write: TIMES.duelWrite,
    crewPick: TIMES.crewPick,
    ballot: TIMES.duelBallot,
    reveal: TIMES.duelReveal,
  },
});
