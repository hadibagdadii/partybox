/** Anachronism Hunt: find the one thing in the scene that does not belong. One guess, fastest wins. */
import { anachronismAnswer } from '../prompts/schemas.js';
import { shuffle } from '../random.js';
import { TIMES } from '../rules.js';
import { createBrainMission } from './brain.js';

export interface HuntPuzzle {
  /** Shuffled; an answer is an index into this list. */
  things: string[];
}

export interface HuntSolution {
  intruder: number;
}

export const anachronismHuntMission = createBrainMission<HuntPuzzle, HuntSolution, number>({
  id: 'anachronismHunt',
  stepMs: TIMES.hunt,
  steps: 1,
  speedBreaksTies: true,

  build(prompt, ctx) {
    const { things, intruder } = anachronismAnswer.parse(prompt.answer);
    const shown = shuffle(
      things.map((_, i) => i),
      ctx.rng,
    );
    return {
      puzzle: { things: shown.map((i) => things[i]!) },
      solution: { intruder: shown.indexOf(intruder) },
    };
  },

  accept(puzzle, answer) {
    if (answer.kind !== 'choices' || answer.picks.length !== 1) return null;
    const [pick] = answer.picks;
    return pick !== undefined && pick < puzzle.things.length ? pick : null;
  },

  mark({ intruder }, [pick]) {
    const found = pick === intruder;
    return { points: found ? 100 : 0, key: found ? 1 : 0 };
  },

  shownPuzzle: (puzzle) => ({ things: [...puzzle.things] }),
  shownSolution: (_, solution) => ({ ...solution }),

  samples: (puzzle) => puzzle.things.map((_, i) => ({ kind: 'choices', picks: [i] })),
});
