/**
 * Writing and the crew pick, shared by every mission that takes typed answers, so anonymity,
 * crews and hiding work the same in all of them.
 */
import type { GameError, Rng } from '@partybox/shared';
import type { Answer } from '../actions.js';
import { err } from '../ctx.js';
import { shown } from '../filter.js';
import type { Tone } from '../ids.js';
import { ANSWER_MAX } from '../rules.js';
import { theme } from '../theme.js';
import type { CrewPickPublicView, WritePublicView } from './public-views.js';
import type { MissionAction, MissionEntrant } from './types.js';

export interface WrittenAnswer {
  /** Random, so it says nothing about who wrote it or when. */
  id: string;
  entrantId: string;
  playerId: string;
  text: string;
  /** Submission order, which breaks crew pick ties. */
  order: number;
  hidden: boolean;
}

export interface WritingState {
  stage: string;
  tone: Tone;
  entrants: MissionEntrant[];
  answers: WrittenAnswer[];
  /** Crew picks: player id to answer id. */
  picks: Record<string, string>;
}

export const isBlank = (a: WrittenAnswer): boolean => a.text.trim() === '';
/** In play: not blank and not hidden. */
export const isLive = (a: WrittenAnswer): boolean => !a.hidden && !isBlank(a);

export const answerById = (s: WritingState, id: string): WrittenAnswer | undefined =>
  s.answers.find((a) => a.id === id);

/** A crew's answers that can still be picked. */
export const candidates = (s: WritingState, entrantId: string): WrittenAnswer[] =>
  s.answers.filter((a) => a.entrantId === entrantId && isLive(a));

export const pickingEntrants = (s: WritingState): MissionEntrant[] =>
  s.entrants.filter((e) => candidates(s, e.id).length >= 2);

export const unwritten = (s: WritingState): string[] =>
  s.entrants.flatMap((e) => e.memberIds).filter((id) => !s.answers.some((a) => a.playerId === id));

export const unpicked = (s: WritingState): string[] =>
  pickingEntrants(s)
    .flatMap((e) => e.memberIds)
    .filter((id) => !(id in s.picks));

export function newId(rng: Rng, taken: (id: string) => boolean): string {
  let id: string;
  do id = `a${rng.int(0x7fffffff).toString(36)}`;
  while (taken(id));
  return id;
}

/** Records one answer during the `write` stage. `taken` reserves ids used elsewhere. */
export function addAnswer(
  s: WritingState,
  playerId: string,
  answer: Answer,
  rng: Rng,
  taken: (id: string) => boolean = () => false,
): GameError | null {
  const entrant = s.entrants.find((e) => e.memberIds.includes(playerId));
  if (!entrant) return err('not_your_turn', theme.errors.notYourTurnToWrite);
  if (s.stage !== 'write') return err('wrong_phase', theme.errors.notWriting);
  if (s.answers.some((a) => a.playerId === playerId)) {
    return err('invalid_action', theme.errors.alreadyDone);
  }
  if (answer.kind !== 'text') return err('invalid_action', theme.errors.badAnswer);
  if (answer.text.length > ANSWER_MAX) return err('invalid_action', theme.errors.tooLong);
  s.answers.push({
    id: newId(rng, (id) => taken(id) || answerById(s, id) !== undefined),
    entrantId: entrant.id,
    playerId,
    text: answer.text.trim(),
    order: s.answers.length,
    hidden: false,
  });
  return null;
}

/** Records one crew member's pick during the `crewPick` stage. */
export function addPick(s: WritingState, playerId: string, answerId: string): GameError | null {
  if (s.stage !== 'crewPick') return err('wrong_phase', theme.errors.notVoting);
  const entrant = pickingEntrants(s).find((e) => e.memberIds.includes(playerId));
  if (!entrant) return err('not_your_turn', theme.errors.notVoter);
  if (playerId in s.picks) return err('invalid_action', theme.errors.alreadyDone);
  if (!candidates(s, entrant.id).some((a) => a.id === answerId)) {
    return err('invalid_action', theme.errors.noSuchAnswer);
  }
  s.picks[playerId] = answerId;
  return null;
}

/** Most crew picks; a tie goes to the answer submitted first. */
export function chooseEntry(s: WritingState, entrant: MissionEntrant): WrittenAnswer | undefined {
  const count = (a: WrittenAnswer) => entrant.memberIds.filter((id) => s.picks[id] === a.id).length;
  return candidates(s, entrant.id).sort((a, b) => count(b) - count(a) || a.order - b.order)[0];
}

/** Hiding a candidate during the crew pick makes that crew pick again from what is left. */
export function restartPick(s: WritingState, entrantId: string): void {
  const crew = s.entrants.find((e) => e.id === entrantId)!;
  for (const member of crew.memberIds) delete s.picks[member];
}

/** The moves open to a waited-on player while writing or picking. */
export function writingActions(s: WritingState, playerId: string): MissionAction[] {
  if (s.stage === 'write') {
    return [{ type: 'submit', answer: { kind: 'text', text: theme.botAnswer } }];
  }
  const entrant = s.entrants.find((e) => e.memberIds.includes(playerId))!;
  return candidates(s, entrant.id).map((a) => ({ type: 'crewPick', answerId: a.id }));
}

/** What the TV may show while writing or picking: who has acted, nothing else. */
/** The TV's view while answers are written or crews pick: who has acted, never what. */
export const writingPublic = (
  s: WritingState & { promptText: string },
): WritePublicView | CrewPickPublicView =>
  s.stage === 'write'
    ? {
        stage: 'write',
        promptText: s.promptText,
        submitted: s.answers.map((a) => a.playerId).sort(),
      }
    : { stage: 'crewPick', promptText: s.promptText, picked: Object.keys(s.picks).sort() };

export function writingPrivate(s: WritingState, playerId: string) {
  const entrant = s.entrants.find((e) => e.memberIds.includes(playerId));
  const mine = s.answers.find((a) => a.playerId === playerId);
  return {
    writes: entrant !== undefined,
    answer: mine ? shown(mine.text, s.tone) : null,
    /** Answers by your own entrant (you, and crewmates in crew mode): marked, never votable. */
    ownIds: entrant ? s.answers.filter((a) => a.entrantId === entrant.id).map((a) => a.id) : [],
    candidates:
      s.stage === 'crewPick' && entrant
        ? candidates(s, entrant.id).map((a) => ({
            id: a.id,
            text: shown(a.text, s.tone),
            mine: a.playerId === playerId,
          }))
        : [],
    pick: s.picks[playerId] ?? null,
  };
}
