/**
 * Fake History: write a fake answer to a real fact, then pick the true one from everyone's. One
 * list for the whole table. The truth stays in the state until the reveal and no view marks it.
 */
import type { GameError, Rng } from '@partybox/shared';
import type { Answer } from '../actions.js';
import { err } from '../ctx.js';
import { shown } from '../filter.js';
import type { Tone } from '../ids.js';
import { fakeHistoryAnswer } from '../prompts/schemas.js';
import { shuffle } from '../random.js';
import { TIMES, TRUTH_POINTS } from '../rules.js';
import { theme } from '../theme.js';
import { fair, rankByScore } from './creative.js';
import type { MissionAction, MissionEntrant, MissionEntry, MissionModule } from './types.js';
import type { FakeHistoryPublicView } from './public-views.js';
import {
  addAnswer,
  addPick,
  answerById,
  chooseEntry,
  newId,
  pickingEntrants,
  restartPick,
  unpicked,
  unwritten,
  writingActions,
  writingPrivate,
  writingPublic,
  type WrittenAnswer,
} from './writing.js';

export type FakeStage = 'write' | 'crewPick' | 'pick' | 'reveal' | 'done';

export interface FakeOption {
  id: string;
  text: string;
  /** Whose entry this is. On the true option: entrants who wrote the truth themselves. */
  entrantIds: string[];
  /** The answers merged into this option. */
  answerIds: string[];
  truth: boolean;
  hidden: boolean;
}

export interface FakeState {
  stage: FakeStage;
  promptText: string;
  tone: Tone;
  entrants: MissionEntrant[];
  voters: { playerId: string; entrantId: string | null }[];
  answers: WrittenAnswer[];
  picks: Record<string, string>;
  truth: string;
  truthId: string;
  /** Each entrant's answer at the table; set once writing and crew picks are over. */
  entries: Record<string, string>;
  /** Set once writing and crew picks are over. */
  options: FakeOption[];
  /** Voter to option id. */
  guesses: Record<string, string>;
  done: string[];
}

/**
 * How every option is written, so style cannot give the truth away: sentence case, single spaces,
 * no punctuation at the end.
 */
export function optionText(text: string, tone: Tone): string {
  const clean = shown(text, tone)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.!?,;:…-]+$/u, '')
    .toLowerCase();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/** What makes two answers the same: case, punctuation and articles aside. */
export function matchKey(text: string): string {
  const lower = text.toLowerCase().trim();
  const words = lower
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter((w) => w !== '' && w !== 'a' && w !== 'an' && w !== 'the');
  return words.length > 0 ? words.join(' ') : lower;
}

const visible = (s: FakeState): FakeOption[] => s.options.filter((o) => !o.hidden);

const voterOf = (s: FakeState, playerId: string) => s.voters.find((v) => v.playerId === playerId);

/** Every option except your own entry, which includes the truth if you wrote it. */
/** The visible options holding your own entrant's entry. */
function ownOptions(s: FakeState, playerId: string): string[] {
  const entrant = s.entrants.find((e) => e.memberIds.includes(playerId));
  if (!entrant) return [];
  return visible(s)
    .filter((o) => o.entrantIds.includes(entrant.id))
    .map((o) => o.id);
}

function choicesFor(s: FakeState, playerId: string): FakeOption[] {
  const voter = voterOf(s, playerId);
  if (!voter) return [];
  return visible(s).filter(
    (o) => voter.entrantId === null || !o.entrantIds.includes(voter.entrantId),
  );
}

function waitingOn(s: FakeState): string[] {
  switch (s.stage) {
    case 'write':
      return unwritten(s);
    case 'crewPick':
      return unpicked(s);
    case 'pick':
      return s.voters.map((v) => v.playerId).filter((id) => !s.done.includes(id));
    case 'reveal':
    case 'done':
      return [];
  }
}

function setTable(s: FakeState): FakeOption[] {
  const truth: FakeOption = {
    id: s.truthId,
    text: optionText(s.truth, s.tone),
    entrantIds: [],
    answerIds: [],
    truth: true,
    hidden: false,
  };
  const fakes = new Map<string, FakeOption>();
  for (const entrant of s.entrants) {
    const entry = chooseEntry(s, entrant);
    if (!entry) continue;
    s.entries[entrant.id] = entry.id;
    const text = optionText(entry.text, s.tone);
    if (!text) continue;
    const key = matchKey(entry.text);
    let option = key === matchKey(s.truth) ? truth : fakes.get(key);
    if (!option) {
      option = {
        id: entry.id,
        text,
        entrantIds: [],
        answerIds: [],
        truth: false,
        hidden: false,
      };
      fakes.set(key, option);
    }
    option.entrantIds.push(entrant.id);
    option.answerIds.push(entry.id);
  }
  return [truth, ...fakes.values()];
}

function moveTo(s: FakeState, stage: FakeStage): void {
  s.stage = stage;
  s.done = [];
}

function advance(s: FakeState, rng: Rng): void {
  switch (s.stage) {
    case 'write':
      if (pickingEntrants(s).length > 0) return moveTo(s, 'crewPick');
      break;
    case 'crewPick':
      break;
    case 'pick':
      return moveTo(s, 'reveal');
    case 'reveal':
      return moveTo(s, 'done');
    case 'done':
      return;
  }
  s.options = shuffle(setTable(s), rng);
  // A list of one is no choice at all.
  moveTo(s, visible(s).length >= 2 ? 'pick' : 'reveal');
}

/** Ends a stage early once nobody is left to act, or a hide left nothing to choose between. */
function settle(s: FakeState, rng: Rng): void {
  if (s.stage === 'pick' && visible(s).length < 2) return advance(s, rng);
  if (s.stage === 'write' || s.stage === 'crewPick' || s.stage === 'pick') {
    if (waitingOn(s).length === 0) advance(s, rng);
  }
}

const wroteTruth = (s: FakeState, entrantId: string | null): boolean =>
  entrantId !== null && s.options.some((o) => o.truth && o.entrantIds.includes(entrantId));

/** Players whose pick of this option counts. Those who wrote the truth cannot be fooled. */
function pickersOf(s: FakeState, option: FakeOption): string[] {
  return s.voters
    .filter((v) => s.guesses[v.playerId] === option.id)
    .filter((v) => option.truth || !wroteTruth(s, v.entrantId))
    .map((v) => v.playerId);
}

/** The share of an entrant that found the truth: all of it if they wrote it. */
function truthShare(s: FakeState, entrant: MissionEntrant): number {
  const truth = visible(s).find((o) => o.truth);
  if (!truth) return 0;
  if (truth.entrantIds.includes(entrant.id)) return 1;
  const found = entrant.memberIds.filter((id) => s.guesses[id] === truth.id);
  return found.length / entrant.memberIds.length;
}

function entries(s: FakeState): MissionEntry[] {
  return s.entrants.map((entrant) => {
    const own = s.answers.filter((a) => a.entrantId === entrant.id);
    const submitted = own.length > 0 || entrant.memberIds.some((id) => id in s.guesses);
    const option = s.options.find((o) => o.entrantIds.includes(entrant.id));
    // A hidden entry counts as blank: participation only.
    const entry = answerById(s, s.entries[entrant.id] ?? '');
    const blanked = entry ? entry.hidden : own.some((a) => a.hidden);
    const fooled = !blanked && option && !option.truth ? pickersOf(s, option).length : 0;
    const score = blanked ? 0 : fair(fooled + TRUTH_POINTS * truthShare(s, entrant));
    return { entrantId: entrant.id, submitted, score, votes: fooled, brain: 0, fooled };
  });
}

function hide(s: FakeState, id: string, rng: Rng): GameError | null {
  if (s.stage === 'done') return err('invalid_action', theme.errors.noSuchAnswer);
  if (s.stage === 'write' || s.stage === 'crewPick') {
    const answer = answerById(s, id);
    if (!answer || answer.hidden) return err('invalid_action', theme.errors.noSuchAnswer);
    answer.hidden = true;
    if (s.stage === 'crewPick') {
      restartPick(s, answer.entrantId);
      settle(s, rng);
    }
    return null;
  }
  // Any option on the list can go, the true one included: refusing would point at it.
  const option = s.options.find((o) => o.id === id || o.answerIds.includes(id));
  if (!option || option.hidden) return err('invalid_action', theme.errors.noSuchAnswer);
  option.hidden = true;
  for (const answer of s.answers) {
    if (option.answerIds.includes(answer.id)) answer.hidden = true;
  }
  if (s.stage === 'pick') {
    for (const [voter, guess] of Object.entries(s.guesses)) {
      if (guess === option.id) delete s.guesses[voter];
    }
    s.done = [];
    settle(s, rng);
  }
  return null;
}

const durations: Record<Exclude<FakeStage, 'done'>, number> = {
  write: TIMES.write,
  crewPick: TIMES.crewPick,
  pick: TIMES.ballot,
  reveal: TIMES.longReveal,
};

export const fakeHistoryMission: MissionModule<FakeState> = {
  id: 'fakeHistory',
  family: 'creative',

  setup: (prompt, entrants, ctx) => ({
    stage: 'write',
    promptText: prompt.text,
    tone: ctx.tone,
    entrants: entrants.map((e) => ({ id: e.id, memberIds: [...e.memberIds] })),
    voters: ctx.voters.map((v) => ({ ...v })),
    answers: [],
    picks: {},
    truth: fakeHistoryAnswer.parse(prompt.answer),
    truthId: newId(ctx.rng, () => false),
    entries: {},
    options: [],
    guesses: {},
    done: [],
  }),

  submit(s, playerId, answer: Answer, rng): GameError | null {
    // Writing the truth is accepted like anything else: refusing it would reveal it.
    const error = addAnswer(s, playerId, answer, rng, (id) => id === s.truthId);
    if (!error) settle(s, rng);
    return error;
  },

  crewPick(s, playerId, answerId, rng): GameError | null {
    const error = addPick(s, playerId, answerId);
    if (!error) settle(s, rng);
    return error;
  },

  vote(s, playerId, answerIds, final, rng): GameError | null {
    if (s.stage !== 'pick') return err('wrong_phase', theme.errors.notVoting);
    const voter = voterOf(s, playerId);
    if (!voter) return err('not_your_turn', theme.errors.notVoter);
    if (s.done.includes(playerId)) return err('invalid_action', theme.errors.ballotDone);
    if (answerIds.length > 1) return err('invalid_action', theme.errors.tooManyVotes);
    const [id] = answerIds;
    if (id !== undefined) {
      if (!visible(s).some((o) => o.id === id)) {
        return err('invalid_action', theme.errors.noSuchAnswer);
      }
      if (!choicesFor(s, playerId).some((o) => o.id === id)) {
        return err('invalid_action', theme.errors.ownAnswer);
      }
      s.guesses[playerId] = id;
    } else {
      delete s.guesses[playerId];
    }
    if (final) {
      s.done.push(playerId);
      settle(s, rng);
    }
    return null;
  },

  expire: (s, rng) => advance(s, rng),
  hide,
  timer: (s) => (s.stage === 'done' ? null : { id: s.stage, durationMs: durations[s.stage] }),
  waitingOn,

  legalActions(s, playerId): MissionAction[] {
    if (!waitingOn(s).includes(playerId)) return [];
    if (s.stage !== 'pick') return writingActions(s, playerId);
    return [
      ...choicesFor(s, playerId).map((o): MissionAction => ({
        type: 'vote',
        answerIds: [o.id],
        final: true,
      })),
      { type: 'vote', answerIds: [], final: true },
    ];
  },

  publicView(s) {
    switch (s.stage) {
      case 'write':
      case 'crewPick':
        return writingPublic(s) satisfies FakeHistoryPublicView;
      case 'pick':
        return {
          stage: s.stage,
          promptText: s.promptText,
          options: visible(s).map((o) => ({ id: o.id, text: o.text })),
          done: [...s.done].sort(),
        } satisfies FakeHistoryPublicView;
      case 'reveal':
      case 'done':
        return {
          stage: s.stage,
          promptText: s.promptText,
          truth: optionText(s.truth, s.tone),
          options: visible(s).map((o) => ({
            id: o.id,
            text: o.text,
            truth: o.truth,
            entrantIds: [...o.entrantIds],
            pickedBy: pickersOf(s, o),
          })),
          placement: rankByScore(entries(s)),
        } satisfies FakeHistoryPublicView;
    }
  },

  privateView: (s, playerId) => ({
    ...writingPrivate(s, playerId),
    // Once options are out, your own entry is the option it was merged into.
    ...(s.stage === 'pick' ? { ownIds: ownOptions(s, playerId) } : {}),
    choices: s.stage === 'pick' ? choicesFor(s, playerId).map((o) => o.id) : [],
    guess: s.guesses[playerId] ?? null,
    done: s.done.includes(playerId),
  }),

  tally: (s) => ({ entries: entries(s) }),
  placement: (s) => rankByScore(entries(s)),
};
