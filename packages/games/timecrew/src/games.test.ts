import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import type { TimecrewState } from './state.js';
import { act, game, newGame, timeout } from './test-helpers.js';

const TABLES = [
  [3, 'solo'],
  [8, 'solo'],
  [12, 'solo'],
  [20, 'solo'],
  [8, 'crews'],
  [12, 'crews'],
  [20, 'crews'],
] as const;

/** Plays a whole game; `active` players take a random legal action, else every stage times out. */
function play(start: TimecrewState, active: boolean, seed: number): TimecrewState {
  const rng = createRng(seed);
  let s = start;
  for (let step = 0; step < 20_000 && !game.isOver(s); step++) {
    const waiting = active ? game.waitingOn!(s) : [];
    if (waiting.length === 0) s = timeout(s, step);
    else {
      const id = waiting[rng.int(waiting.length)]!;
      const legal = game.legalActions!(s, id);
      s = act(s, id, legal[rng.int(legal.length)]!, step);
    }
  }
  return s;
}

describe('whole games', () => {
  it.each(TABLES)('finishes with %i players, %s, everyone playing', (count, mode) => {
    const s = play(newGame(count, { mode }, count), true, count);
    expect(s.mode).toBe(mode);
    expect(s).toMatchObject({ phase: 'over', round: 12 });
    expect(s.winners!.length).toBeGreaterThan(0);
  });

  it.each(TABLES)('never stalls with %i players, %s, nobody touching a phone', (count, mode) => {
    const s = play(newGame(count, { mode, rounds: 15 }, count), false, count);
    expect(s).toMatchObject({ phase: 'over', round: 15 });
    expect(s.winners!.length).toBeGreaterThan(0);
    expect(s.paradoxHistory).toHaveLength(2);
  });

  it('keeps a round inside about five minutes at worst, for 5 players or 20', () => {
    // Every stage running its full time, without duels: nothing is asked one player at a time.
    for (const count of [5, 20]) {
      let s = newGame(count);
      let spent = 0;
      while (s.round === 1) {
        if (s.phase !== 'duel') spent += s.timer.durationMs;
        s = timeout(s);
      }
      expect(spent).toBeLessThanOrEqual(5 * 60_000);
    }
  });
});
