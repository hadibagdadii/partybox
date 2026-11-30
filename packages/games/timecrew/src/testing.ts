/**
 * For tests only, in this package and in the web app: real games and the leak twins. Never import
 * it from app code; it reaches the package root, which holds prompt answers.
 */
import { createRng, type Rng } from '@partybox/shared';
import type { Mode } from './ids.js';
import { timecrewModule } from './index.js';
import type { TimecrewState } from './state.js';
import { changes, type Change } from './test-leaks.js';

export { timecrewModule };
export type { TimecrewState };
export type LeakTwin = Change;

/** Copies of `s` that each change one secret; phones outside `except` must not change. */
export const leakTwins = (s: TimecrewState, rng: Rng): LeakTwin[] => changes(s, rng);

export interface GameRun {
  players: number;
  mode: Mode;
  seed: number;
  /** Stop after this round. */
  rounds?: number;
}

export const seatIds = (n: number): string[] => Array.from({ length: n }, (_, i) => `p${i}`);

/**
 * Every state of a game played with random legal moves, in order. The clock runs out now and then,
 * so timed-out stages show up too.
 */
export function* playStates({
  players,
  mode,
  seed,
  rounds = 99,
}: GameRun): Generator<TimecrewState> {
  const rng = createRng(seed);
  const module = timecrewModule;
  let s = module.createInitialState(
    seatIds(players).map((id, i) => ({ id, name: `Player ${i}` })),
    rng,
    { ...module.defaultOptions!, rounds: 8, mode },
  );
  let now = 0;
  yield s;
  for (let step = 0; !module.isOver(s) && s.round <= rounds; step++) {
    if (step > 20_000) throw new Error('runaway game');
    const waiting = module.waitingOn!(s);
    const move =
      waiting.length > 0 && rng.int(12) > 0
        ? (() => {
            const playerId = waiting[rng.int(waiting.length)]!;
            const actions = module.legalActions!(s, playerId);
            return { playerId, action: actions[rng.int(actions.length)]! };
          })()
        : module.clock!.tick((now += 100_000));
    const result = module.reduce(s, move, rng);
    if (!result.ok) throw new Error(result.error.message);
    if (result.state !== s) {
      s = result.state;
      yield s;
    }
  }
}

export { createRng };
