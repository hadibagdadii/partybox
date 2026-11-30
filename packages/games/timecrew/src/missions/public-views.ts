/**
 * What the TV may see of a running mission, stage by stage. Types only: the web app reads them
 * through `client.ts`, and every module's `publicView` is checked against them with `satisfies`.
 */
import type { MissionPlacement } from './types.js';

type Base<Stage extends string> = {
  stage: Stage;
  promptText: string;
};

/** While answers are written: who has sent one, never what. */
export type WritePublicView = Base<'write'> & {
  submitted: string[];
};

/** While each crew picks its entry: which members have picked, never which answer. */
export type CrewPickPublicView = Base<'crewPick'> & {
  picked: string[];
};

export type GroupKind = 'matchup' | 'grid';

/** An answer on the ballot: text only, so nobody can tell whose it is. */
export type BallotAnswer = {
  id: string;
  text: string;
};

export type RevealedAnswer = BallotAnswer & {
  entrantId: string;
  votes: number;
};

export type BallotPublicView = Base<'ballot' | 'stars'> & {
  groups: { id: string; kind: GroupKind; answers: BallotAnswer[] }[];
  done: string[];
};

export type CreativeRevealPublicView = Base<'reveal' | 'done'> & {
  groups: { id: string; kind: GroupKind; answers: RevealedAnswer[] }[];
  placement: MissionPlacement[];
};

export type CreativePublicView =
  WritePublicView | CrewPickPublicView | BallotPublicView | CreativeRevealPublicView;

/** Fake History's list: one shuffled list for everyone, with no truth flag and no authors. */
export type FakePickPublicView = Base<'pick'> & {
  options: BallotAnswer[];
  done: string[];
};

export type FakeRevealOption = BallotAnswer & {
  truth: boolean;
  entrantIds: string[];
  pickedBy: string[];
};

export type FakeRevealPublicView = Base<'reveal' | 'done'> & {
  truth: string;
  options: FakeRevealOption[];
  placement: MissionPlacement[];
};

export type FakeHistoryPublicView =
  WritePublicView | CrewPickPublicView | FakePickPublicView | FakeRevealPublicView;

export type TimelineTile = {
  id: string;
  label: string;
};

/** The puzzle as each brain mission shows it. Real or Remix shows one statement at a time. */
export type BrainPuzzleView =
  | { tiles: TimelineTile[] }
  | { unit: string }
  | { statements: string[]; options: string[] }
  | { things: string[] };

/** The solution, shown only at the reveal. */
export type BrainSolutionView =
  | { order: string[]; when: Record<string, string> }
  | { value: number }
  | { picks: number[] }
  | { intruder: number };

/** An answer value: a tile order, a number, or an index into the options or things. */
export type BrainValue = string[] | number | null;

/** The stage id is `answer`, or `q1` to `q5` for a mission with several steps. */
export type BrainAnswerPublicView = Base<string> & {
  step: number;
  steps: number;
  puzzle: BrainPuzzleView;
  answered: string[];
};

export type BrainResultView = {
  entrantId: string;
  playerId: string | null;
  values: BrainValue[];
  points: number;
};

export type BrainRevealPublicView = Base<'reveal' | 'done'> & {
  steps: number;
  puzzle: BrainPuzzleView;
  solution: BrainSolutionView;
  results: BrainResultView[];
  placement: MissionPlacement[];
};

export type BrainPublicView = BrainAnswerPublicView | BrainRevealPublicView;

export type AnyMissionPublicView = CreativePublicView | FakeHistoryPublicView | BrainPublicView;
