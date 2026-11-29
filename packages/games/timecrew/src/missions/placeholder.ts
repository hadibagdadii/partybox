/** Stand-ins until the ten real missions arrive in T2. */
import { TIMES } from '../rules.js';
import { createCreativeMission } from './creative.js';

export const placeholderMission = createCreativeMission({
  id: 'placeholder',
  times: {
    write: TIMES.write,
    crewPick: TIMES.crewPick,
    ballot: TIMES.ballot,
    reveal: TIMES.reveal,
  },
});

export const placeholderDuel = createCreativeMission({
  id: 'placeholderDuel',
  duel: true,
  times: {
    write: TIMES.duelWrite,
    crewPick: TIMES.crewPick,
    ballot: TIMES.duelBallot,
    reveal: TIMES.duelReveal,
  },
});
