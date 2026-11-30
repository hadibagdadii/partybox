/**
 * The brain mini game kit: answer in one or more timed steps, then reveal. Scoring is automatic.
 * The solution stays in the state until the reveal, and nothing a player is offered depends on it.
 */
import type { GameError } from '@partybox/shared';
import type { Answer } from '../actions.js';
import { err } from '../ctx.js';
import { TIMES } from '../rules.js';
import { theme } from '../theme.js';
import type { Prompt } from '../prompts/types.js';
import { rankByScore } from './creative.js';
import type {
  MissionAction,
  MissionContext,
  MissionEntrant,
  MissionEntry,
  MissionModule,
} from './types.js';
import type {
  BrainAnswerPublicView,
  BrainPuzzleView,
  BrainRevealPublicView,
  BrainSolutionView,
  BrainValue,
} from './public-views.js';

export interface BrainResponse<V = unknown> {
  playerId: string;
  step: number;
  value: V;
  /** Order of arrival, which is what "faster" means: the engine has no clock. */
  order: number;
}

export interface BrainState<P = unknown, X = unknown, V = unknown> {
  stage: 'answer' | 'reveal' | 'done';
  promptText: string;
  step: number;
  entrants: MissionEntrant[];
  /** What players may see while answering. */
  puzzle: P;
  /** Secret until the reveal. */
  solution: X;
  responses: BrainResponse<V>[];
}

/** How well one player did. */
export interface Mark {
  /** 0 to 100 by accuracy alone; counts toward the Big Brain award. */
  points: number;
  /** Ranks the answers: higher is better, 0 cannot place. A whole number when speed breaks ties. */
  key: number;
}

export interface BrainSpec<P, X, V extends Exclude<BrainValue, null>> {
  id: string;
  stepMs: number;
  /** Timed steps, one answer each. */
  steps: number;
  /** Whether the earlier of two equally good answers ranks higher. */
  speedBreaksTies: boolean;
  build(prompt: Prompt, ctx: MissionContext): { puzzle: P; solution: X };
  /** The value to keep, or null when the answer does not fit this mission. */
  accept(puzzle: P, answer: Answer): V | null;
  /** `values` has one slot per step; unanswered steps are undefined. */
  mark(solution: X, values: (V | undefined)[]): Mark;
  /** The part of the puzzle on screen at this step; `null` step means all of it. */
  shownPuzzle(puzzle: P, step: number | null): BrainPuzzleView;
  /** The solution as shown at the reveal. */
  shownSolution(puzzle: P, solution: X): BrainSolutionView;
  /** Answers a dev bot might give. Must never depend on the solution. */
  samples(puzzle: P): Answer[];
}

/** Room for this many answers before arrival order could outweigh accuracy. */
const SPEED_SCALE = 10_000;

export function createBrainMission<P, X, V extends Exclude<BrainValue, null>>(
  spec: BrainSpec<P, X, V>,
): MissionModule<BrainState<P, X, V>> {
  type S = BrainState<P, X, V>;

  const members = (s: S): string[] => s.entrants.flatMap((e) => e.memberIds);

  const answered = (s: S, playerId: string, step: number): boolean =>
    s.responses.some((r) => r.playerId === playerId && r.step === step);

  const waitingOn = (s: S): string[] =>
    s.stage === 'answer' ? members(s).filter((id) => !answered(s, id, s.step)) : [];

  function advance(s: S): void {
    if (s.stage === 'answer') {
      if (s.step + 1 < spec.steps) s.step += 1;
      else s.stage = 'reveal';
    } else {
      s.stage = 'done';
    }
  }

  /** One player's result, or undefined when they never answered. */
  function playerResult(s: S, playerId: string) {
    const mine = s.responses.filter((r) => r.playerId === playerId);
    if (mine.length === 0) return undefined;
    const values: (V | undefined)[] = Array.from({ length: spec.steps }, () => undefined);
    for (const r of mine) values[r.step] = r.value;
    const { points, key } = spec.mark(s.solution, values);
    const last = Math.max(...mine.map((r) => r.order));
    let score = key;
    if (spec.speedBreaksTies) score = key > 0 ? key * SPEED_SCALE - last : 0;
    return { playerId, values, points, score };
  }

  /** A crew scores its best member. */
  function best(s: S, entrant: MissionEntrant) {
    return entrant.memberIds
      .map((id) => playerResult(s, id))
      .filter((r) => r !== undefined)
      .sort((a, b) => b.score - a.score || b.points - a.points)[0];
  }

  const entries = (s: S): MissionEntry[] =>
    s.entrants.map((entrant) => {
      const result = best(s, entrant);
      return {
        entrantId: entrant.id,
        submitted: result !== undefined,
        score: result?.score ?? 0,
        votes: 0,
        brain: result?.points ?? 0,
        fooled: 0,
      };
    });

  const stageId = (s: S): string => {
    if (s.stage !== 'answer') return s.stage;
    return spec.steps === 1 ? 'answer' : `q${s.step + 1}`;
  };

  const closed = (): GameError => err('wrong_phase', theme.errors.notVoting);

  return {
    id: spec.id,
    family: 'brain',

    setup(prompt, entrants, ctx) {
      const { puzzle, solution } = spec.build(prompt, ctx);
      return {
        stage: 'answer',
        promptText: prompt.text,
        step: 0,
        entrants: entrants.map((e) => ({ id: e.id, memberIds: [...e.memberIds] })),
        puzzle,
        solution,
        responses: [],
      };
    },

    submit(s, playerId, answer) {
      if (!members(s).includes(playerId)) {
        return err('not_your_turn', theme.errors.notYourTurnToWrite);
      }
      if (s.stage !== 'answer') return err('wrong_phase', theme.errors.notWriting);
      if (answered(s, playerId, s.step)) return err('invalid_action', theme.errors.alreadyDone);
      const value = spec.accept(s.puzzle, answer);
      if (value === null) return err('invalid_action', theme.errors.badAnswer);
      s.responses.push({ playerId, step: s.step, value, order: s.responses.length });
      if (waitingOn(s).length === 0) advance(s);
      return null;
    },

    crewPick: closed,
    vote: closed,
    expire: (s) => advance(s),
    hide: () => err('invalid_action', theme.errors.noSuchAnswer),

    timer(s) {
      if (s.stage === 'done') return null;
      return {
        id: stageId(s),
        durationMs: s.stage === 'answer' ? spec.stepMs : TIMES.longReveal,
      };
    },

    waitingOn,

    legalActions(s, playerId): MissionAction[] {
      if (!waitingOn(s).includes(playerId)) return [];
      return spec.samples(s.puzzle).map((answer) => ({ type: 'submit', answer }));
    },

    publicView(s) {
      const base = { stage: stageId(s), promptText: s.promptText };
      if (s.stage === 'answer') {
        return {
          ...base,
          step: s.step,
          steps: spec.steps,
          puzzle: spec.shownPuzzle(s.puzzle, s.step),
          answered: members(s)
            .filter((id) => answered(s, id, s.step))
            .sort(),
        } satisfies BrainAnswerPublicView;
      }
      return {
        stage: s.stage,
        promptText: s.promptText,
        steps: spec.steps,
        puzzle: spec.shownPuzzle(s.puzzle, null),
        solution: spec.shownSolution(s.puzzle, s.solution),
        results: s.entrants.map((e) => {
          const result = best(s, e);
          return {
            entrantId: e.id,
            playerId: result?.playerId ?? null,
            values: result?.values.map((v) => v ?? null) ?? [],
            points: result?.points ?? 0,
          };
        }),
        placement: rankByScore(entries(s)),
      } satisfies BrainRevealPublicView;
    },

    privateView: (s, playerId) => ({
      answers: s.responses
        .filter((r) => r.playerId === playerId)
        .map((r) => ({ step: r.step, value: r.value })),
      done: s.stage !== 'answer' || answered(s, playerId, s.step),
    }),

    tally: (s) => ({ entries: entries(s) }),
    placement: (s) => rankByScore(entries(s)),
  };
}
