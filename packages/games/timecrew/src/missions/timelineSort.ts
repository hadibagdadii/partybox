/** Timeline Sort: put four things in order. Accuracy first, speed breaks ties. */
import { timelineAnswer } from '../prompts/schemas.js';
import { shuffle } from '../random.js';
import { TIMES } from '../rules.js';
import { createBrainMission } from './brain.js';

export interface Tile {
  /** Says only where the tile is shown, never where it belongs. */
  id: string;
  label: string;
}

export interface TimelinePuzzle {
  tiles: Tile[];
}

/** Tile ids earliest first, and when each happened. */
export interface TimelineSolution {
  order: string[];
  when: Record<string, string>;
}

/** Pairs placed the right way round: 0 to 6 for four tiles. */
const rightPairs = (order: readonly string[], guess: readonly string[]): number => {
  let n = 0;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      if (guess.indexOf(order[i]!) < guess.indexOf(order[j]!)) n += 1;
    }
  }
  return n;
};

export const timelineSortMission = createBrainMission<TimelinePuzzle, TimelineSolution, string[]>({
  id: 'timelineSort',
  stepMs: TIMES.sort,
  steps: 1,
  speedBreaksTies: true,

  build(prompt, ctx) {
    const { items } = timelineAnswer.parse(prompt.answer);
    const shownAt = shuffle(
      items.map((_, rank) => rank),
      ctx.rng,
    );
    const tiles = shownAt.map((rank, i) => ({ id: `t${i + 1}`, label: items[rank]!.label }));
    const idOf = (rank: number) => `t${shownAt.indexOf(rank) + 1}`;
    return {
      puzzle: { tiles },
      solution: {
        order: items.map((_, rank) => idOf(rank)),
        when: Object.fromEntries(items.map((item, rank) => [idOf(rank), item.when])),
      },
    };
  },

  accept(puzzle, answer) {
    if (answer.kind !== 'order') return null;
    const ids = new Set(puzzle.tiles.map((t) => t.id));
    const complete =
      answer.ids.length === ids.size &&
      new Set(answer.ids).size === ids.size &&
      answer.ids.every((id) => ids.has(id));
    return complete ? [...answer.ids] : null;
  },

  mark({ order }, [guess]) {
    const pairs = guess ? rightPairs(order, guess) : 0;
    const possible = (order.length * (order.length - 1)) / 2;
    return { points: Math.round((pairs / possible) * 100), key: pairs };
  },

  shownPuzzle: (puzzle) => ({ tiles: puzzle.tiles.map((t) => ({ ...t })) }),
  shownSolution: (_, solution) => ({ order: [...solution.order], when: { ...solution.when } }),

  samples(puzzle) {
    const ids = puzzle.tiles.map((t) => t.id);
    return [ids, [...ids].reverse(), [...ids.slice(1), ids[0]!]].map((order) => ({
      kind: 'order',
      ids: order,
    }));
  },
});
