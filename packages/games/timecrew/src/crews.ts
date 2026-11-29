import type { Rng } from '@partybox/shared';
import { CREW_MAX_SIZE, CREW_MIN_SIZE, MIN_CREWS } from './rules.js';
import { shuffle } from './random.js';

export const crewCount = (players: number): number => Math.max(MIN_CREWS, Math.round(players / 3));

/** Random crews of 2 to 4. The lobby uses this for the host's reshuffle. Needs 6 or more ids. */
export function dealCrews(playerIds: readonly string[], rng: Rng): string[][] {
  const crews: string[][] = Array.from({ length: crewCount(playerIds.length) }, () => []);
  shuffle([...playerIds], rng).forEach((id, i) => crews[i % crews.length]!.push(id));
  return crews;
}

/** Whether `crews` seats every player exactly once, in enough crews of a legal size. */
export function validCrews(crews: readonly string[][], playerIds: readonly string[]): boolean {
  const seated = crews.flat();
  return (
    crews.length >= MIN_CREWS &&
    crews.every((c) => c.length >= CREW_MIN_SIZE && c.length <= CREW_MAX_SIZE) &&
    seated.length === playerIds.length &&
    new Set(seated).size === seated.length &&
    playerIds.every((id) => seated.includes(id))
  );
}
