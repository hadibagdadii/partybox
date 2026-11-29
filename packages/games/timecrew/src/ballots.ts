/**
 * Every voter finishes a ballot, even with nothing to vote on (Engine note 30). The room finishes
 * those empty ones, but only once nobody with a real choice is left: finishing them any earlier
 * would list exactly those players as done, which says something about who wrote what.
 */
import type { PlayerAction } from '@partybox/shared';
import type { TimecrewAction } from './actions.js';
import type { EngineConfig } from './ctx.js';
import { legalActions, waitingOn } from './legal.js';
import type { TimecrewState } from './state.js';

export function emptyBallots(
  config: EngineConfig,
  s: TimecrewState,
): PlayerAction<TimecrewAction>[] {
  if (s.phase !== 'mission' && s.phase !== 'duel') return [];
  const waiting = waitingOn(config, s);
  const nothingToChoose = waiting.every((playerId) =>
    legalActions(config, s, playerId).every((a) => a.type === 'vote' && a.answerIds.length === 0),
  );
  if (!nothingToChoose) return [];
  return waiting.map((playerId) => ({
    playerId,
    action: { type: 'vote', answerIds: [], final: true },
  }));
}
