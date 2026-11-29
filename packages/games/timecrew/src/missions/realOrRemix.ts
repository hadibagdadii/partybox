/** Real or Remix: five quick statements, each real or one of GUS's fakes. */
import { realOrRemixAnswer } from '../prompts/schemas.js';
import { shuffle } from '../random.js';
import { QUICK_QUESTIONS, TIMES } from '../rules.js';
import { theme } from '../theme.js';
import { createBrainMission } from './brain.js';

/** A pick is an index into the options: 0 real, 1 remix. */
const REAL = 0;
const REMIX = 1;

export interface RemixPuzzle {
  statements: string[];
}

export interface RemixSolution {
  picks: number[];
}

export const realOrRemixMission = createBrainMission<RemixPuzzle, RemixSolution, number>({
  id: 'realOrRemix',
  stepMs: TIMES.quick,
  steps: QUICK_QUESTIONS,
  speedBreaksTies: false,

  build(prompt, ctx) {
    const statements = shuffle([...realOrRemixAnswer.parse(prompt.answer).statements], ctx.rng);
    return {
      puzzle: { statements: statements.map((s) => s.text) },
      solution: { picks: statements.map((s) => (s.real ? REAL : REMIX)) },
    };
  },

  accept(_, answer) {
    if (answer.kind !== 'choices' || answer.picks.length !== 1) return null;
    const [pick] = answer.picks;
    return pick === REAL || pick === REMIX ? pick : null;
  },

  mark({ picks }, values) {
    const right = values.filter((v, i) => v === picks[i]).length;
    return { points: Math.round((right / picks.length) * 100), key: right };
  },

  // One statement at a time, so nobody gets a head start on the next.
  shownPuzzle: (puzzle, step) => ({
    statements: step === null ? [...puzzle.statements] : [puzzle.statements[step]!],
    options: [...theme.realOrRemix],
  }),
  shownSolution: (_, solution) => ({ picks: [...solution.picks] }),

  samples: () => [REAL, REMIX].map((pick) => ({ kind: 'choices', picks: [pick] })),
});
