/** Estimate the Past: the closest number wins, with partial points by distance. */
import { estimateAnswer } from '../prompts/schemas.js';
import { TIMES } from '../rules.js';
import { createBrainMission } from './brain.js';

export interface EstimatePuzzle {
  unit: string;
}

export interface EstimateSolution {
  value: number;
  scale: number;
}

export const estimateMission = createBrainMission<EstimatePuzzle, EstimateSolution, number>({
  id: 'estimate',
  stepMs: TIMES.estimate,
  steps: 1,
  speedBreaksTies: false,

  build(prompt) {
    const { value, scale, unit } = estimateAnswer.parse(prompt.answer);
    return { puzzle: { unit }, solution: { value, scale } };
  },

  accept: (_, answer) => (answer.kind === 'number' ? answer.value : null),

  mark({ value, scale }, [guess]) {
    if (guess === undefined) return { points: 0, key: 0 };
    // Rounded, so 12 and 12.6 are equally far from 12.3 despite the arithmetic.
    const off = Math.round((Math.abs(guess - value) / scale) * 1e9) / 1e9;
    // Every guess ranks, closest first; points run out at `scale` away.
    return { points: Math.round(100 * Math.max(0, 1 - off)), key: 1 / (1 + off) };
  },

  shownPuzzle: (puzzle) => ({ ...puzzle }),
  shownSolution: (_, { value }) => ({ value }),

  samples: () => [1, 100, 2000].map((value) => ({ kind: 'number', value })),
});
