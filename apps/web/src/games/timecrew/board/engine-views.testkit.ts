/**
 * Real engine games for the board tests: every host view a TV would receive, in order. Imports the
 * engine package root, so only tests may use it (never the app: the root holds prompt answers).
 */
import { createRng } from '@partybox/shared';
import { timecrewModule, type TimecrewHostView, type TimecrewState } from '@partybox/timecrew';

const seats = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player ${i}` }));

/** Host views of a game with `n` players and random legal moves, up to `rounds` jumps. */
export function engineViews(n: number, seed: number, rounds = 3): TimecrewHostView[] {
  const rng = createRng(seed);
  const module = timecrewModule;
  let s: TimecrewState = module.createInitialState(seats(n), rng, {
    ...module.defaultOptions!,
    rounds: 8,
    mode: 'solo',
  });
  let now = 0;
  const views: TimecrewHostView[] = [module.getHostView(s)];
  for (let step = 0; !module.isOver(s) && s.round <= rounds; step++) {
    if (step > 5000) throw new Error('runaway game');
    const waiting = module.waitingOn!(s);
    const move =
      waiting.length > 0 && rng.int(10) > 0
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
      views.push(module.getHostView(s));
    }
  }
  return views;
}
