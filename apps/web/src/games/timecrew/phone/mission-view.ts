/**
 * The mission parts of a player view, narrowed. Views arrive as loose records (each mini game has
 * its own shape), so every field is checked here once instead of cast in each screen.
 */
import { MISSION_IDS, type MissionId, type TimecrewPlayerView } from '@partybox/timecrew/client';

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null;
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const objects = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObject) : []);

export interface Candidate {
  id: string;
  text: string;
  mine: boolean;
}

export interface BallotGroup {
  id: string;
  kind: 'matchup' | 'grid';
  answers: { id: string; text: string }[];
  /** Answers you may vote for here. */
  choices: string[];
  /** Votes you may give here. */
  max: number;
}

/** What you know privately about the running mission. */
export interface MissionMine {
  /** Your own answer's text, once sent. */
  answer: string | null;
  /** Answers by your own entrant: marked, never votable. */
  ownIds: string[];
  candidates: Candidate[];
  /** Your current ballot. */
  votes: string[];
  /** Fake History: the option you picked. */
  guess: string | null;
  /** Fake History: options you may pick. */
  pickChoices: string[];
  /** Creative: per-group choices. */
  groupChoices: { groupId: string; answerIds: string[]; max: number }[];
  done: boolean;
  /** Brain: your answers so far, by step. */
  brainAnswers: { step: number; value: unknown }[];
}

export function missionMine(view: TimecrewPlayerView): MissionMine {
  const p: Json = view.missionPrivate ?? {};
  const choices = Array.isArray(p.choices) ? p.choices : [];
  return {
    answer: text(p.answer),
    ownIds: strings(p.ownIds),
    candidates: objects(p.candidates).map((c) => ({
      id: String(c.id),
      text: String(c.text ?? ''),
      mine: c.mine === true,
    })),
    votes: strings(p.votes),
    guess: text(p.guess),
    pickChoices: strings(choices),
    groupChoices: choices.filter(isObject).map((c) => ({
      groupId: String(c.groupId),
      answerIds: strings(c.answerIds),
      max: typeof c.max === 'number' ? c.max : 1,
    })),
    done: p.done === true,
    brainAnswers: objects(p.answers).map((a) => ({ step: Number(a.step), value: a.value })),
  };
}

/** The mission on screen, as everyone sees it. */
export interface MissionShown {
  /** Mini game id; duels are always the showdown. */
  id: MissionId;
  stage: string;
  promptText: string;
  groups: { id: string; kind: 'matchup' | 'grid'; answers: { id: string; text: string }[] }[];
  options: { id: string; text: string }[];
  step: number;
  steps: number;
  tiles: { id: string; label: string }[];
  unit: string;
  statements: string[];
  remixOptions: string[];
  things: string[];
}

export function missionShown(view: TimecrewPlayerView): MissionShown | null {
  const id: MissionId | null =
    view.phase === 'duel' || view.phase === 'duelWrite'
      ? 'showdown'
      : (MISSION_IDS.find((m) => m === view.mission?.id) ?? null);
  if (!id) return null;
  if (view.phase === 'duelWrite') {
    const duel = view.duelTurn === null ? null : view.duelWriting?.[view.duelTurn];
    return { ...empty(id), stage: 'write', promptText: duel?.promptText ?? '' };
  }
  const v: Json = view.mission?.view ?? view.duel?.view ?? {};
  const puzzle: Json = isObject(v.puzzle) ? v.puzzle : {};
  return {
    ...empty(id),
    stage: String(v.stage ?? ''),
    promptText: String(v.promptText ?? ''),
    groups: objects(v.groups).map((g) => ({
      id: String(g.id),
      kind: g.kind === 'grid' ? 'grid' : 'matchup',
      answers: objects(g.answers).map((a) => ({ id: String(a.id), text: String(a.text ?? '') })),
    })),
    options: objects(v.options).map((o) => ({ id: String(o.id), text: String(o.text ?? '') })),
    step: typeof v.step === 'number' ? v.step : 0,
    steps: typeof v.steps === 'number' ? v.steps : 1,
    tiles: objects(puzzle.tiles).map((t) => ({ id: String(t.id), label: String(t.label ?? '') })),
    unit: String(puzzle.unit ?? ''),
    statements: strings(puzzle.statements),
    remixOptions: strings(puzzle.options),
    things: strings(puzzle.things),
  };
}

const empty = (id: MissionId): MissionShown => ({
  id,
  stage: '',
  promptText: '',
  groups: [],
  options: [],
  step: 0,
  steps: 1,
  tiles: [],
  unit: '',
  statements: [],
  remixOptions: [],
  things: [],
});

/** Ballot groups with your own choices folded in; groups you have no say in are left out. */
export function ballotGroups(shown: MissionShown, mine: MissionMine): BallotGroup[] {
  return shown.groups.flatMap((g) => {
    const c = mine.groupChoices.find((x) => x.groupId === g.id);
    if (!c || c.answerIds.length === 0) return [];
    return [{ ...g, choices: c.answerIds, max: c.max }];
  });
}

export const VOTING_STAGES: readonly string[] = ['ballot', 'stars', 'pick'];
export const REVEAL_STAGES: readonly string[] = ['reveal', 'done'];
