/**
 * Legal actions, by type. Board actions are sent as they are; mission actions are templates
 * (a sample answer or ballot) whose values the screen fills in, keeping everything else.
 */
import type { Answer, ClientAction } from '@partybox/timecrew/client';

export type Of<T extends ClientAction['type']> = Extract<ClientAction, { type: T }>;
export type Send = (action: ClientAction) => void;

export const legalOf = <T extends ClientAction['type']>(
  actions: readonly ClientAction[],
  type: T,
): Of<T>[] => actions.filter((a): a is Of<T> => a.type === type);

/** A submit with `answer`, if a submit of that kind is legal; it keeps the duel index. */
export function submitWith(actions: readonly ClientAction[], answer: Answer): Of<'submit'> | null {
  const template = legalOf(actions, 'submit').find((a) => a.answer.kind === answer.kind);
  return template ? { ...template, answer } : null;
}

/** A vote for `answerIds`, if voting is legal. */
export function voteWith(
  actions: readonly ClientAction[],
  answerIds: string[],
  final: boolean,
): Of<'vote'> | null {
  return legalOf(actions, 'vote').length > 0 ? { type: 'vote', answerIds, final } : null;
}
