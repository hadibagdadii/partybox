import { describe, expect, it } from 'vitest';
import {
  act,
  answerBy,
  atMission,
  chronons,
  creative,
  edit,
  errorOf,
  eventsOf,
  game,
  hide,
  pid,
  timeout,
  vote,
  write,
} from './test-helpers.js';
import type { TimecrewState } from './state.js';

/** Plays an empty mission, leaving the queued duels to run with these purses. */
function atDuel(
  duels: [string, string][],
  purses: number[],
  count = 4,
  mode: 'solo' | 'crews' = 'solo',
): TimecrewState {
  const s = edit(atMission(count, { mode }), (d) => {
    d.duels = duels.map(([challengerId, targetId]) => ({ challengerId, targetId }));
    purses.forEach((v, i) => (d.contestants[i]!.chronons = v));
  });
  return timeout(timeout(s));
}

const both = (s: TimecrewState, a = pid(0), b = pid(1)) => write(write(s, a, 'mine'), b, 'yours');

describe('duels', () => {
  it('run after the mission, 25 seconds to write and 15 to vote', () => {
    let s = atDuel([[pid(0), pid(1)]], [0, 10, 0, 0]);
    expect(s.phase).toBe('duel');
    expect(s.timer.durationMs).toBe(25_000);
    expect(game.waitingOn!(s)).toEqual([pid(0), pid(1)]);
    expect(errorOf(s, pid(2), { type: 'submit', answer: { kind: 'text', text: 'hi' } })).not.toBe(
      'ok',
    );
    s = both(s);
    expect(s.timer.durationMs).toBe(15_000);
    expect(game.waitingOn!(s)).toEqual([pid(2), pid(3)]);
    expect(
      errorOf(s, pid(0), { type: 'vote', answerIds: [answerBy(s, pid(1)).id], final: true }),
    ).not.toBe('ok');
  });

  it('gives the winner 6 chronons from the loser', () => {
    let s = both(atDuel([[pid(0), pid(1)]], [1, 10, 0, 0]));
    const winner = answerBy(s, pid(0)).id;
    s = vote(vote(s, pid(2), [winner]), pid(3), [winner]);
    s = timeout(s);
    expect(chronons(s).slice(0, 2)).toEqual([7, 4]);
    expect(s.contestants[0]!.stats).toMatchObject({ duelsWon: 1, votes: 2 });
    expect(s.phase).toBe('repair');
  });

  it('takes only what the loser has', () => {
    let s = both(atDuel([[pid(1), pid(0)]], [0, 4, 0, 0]));
    const winner = answerBy(s, pid(0)).id;
    s = timeout(vote(vote(s, pid(2), [winner]), pid(3), []));
    expect(chronons(s).slice(0, 2)).toEqual([4, 0]);
  });

  it('moves nothing on a tie or with no votes', () => {
    let s = both(atDuel([[pid(0), pid(1)]], [8, 8, 0, 0]));
    s = vote(vote(s, pid(2), [answerBy(s, pid(0)).id]), pid(3), [answerBy(s, pid(1)).id]);
    s = timeout(s);
    expect(chronons(s).slice(0, 2)).toEqual([8, 8]);
    const silent = timeout(timeout(both(atDuel([[pid(0), pid(1)]], [8, 8, 0, 0]))));
    expect(chronons(silent).slice(0, 2)).toEqual([8, 8]);
    expect(eventsOf(silent, 'duelResolved')[0]).toMatchObject({ winnerId: null, amount: 0 });
  });

  it('lets a real answer beat a blank, missing or hidden one', () => {
    const blank = timeout(timeout(write(atDuel([[pid(0), pid(1)]], [0, 10, 0, 0]), pid(0), 'x')));
    expect(chronons(blank).slice(0, 2)).toEqual([6, 4]);
    let s = both(atDuel([[pid(0), pid(1)]], [0, 10, 0, 0]));
    s = timeout(hide(s, answerBy(s, pid(1)).id));
    expect(chronons(s).slice(0, 2)).toEqual([6, 4]);
  });

  it('run back to back when there are several', () => {
    let s = atDuel(
      [
        [pid(0), pid(1)],
        [pid(2), pid(3)],
      ],
      [0, 0, 0, 0],
    );
    expect(game.getHostView(s).duel).toMatchObject({ index: 0, challengerId: pid(0) });
    s = timeout(timeout(s));
    expect(game.getHostView(s).duel).toMatchObject({ index: 1, challengerId: pid(2) });
    expect(s.timer.durationMs).toBe(25_000);
    s = timeout(timeout(s));
    expect(s.phase).toBe('repair');
  });

  it('works with three players, one of them voting', () => {
    const s = both(atDuel([[pid(0), pid(1)]], [0, 10, 0], 3));
    expect(game.waitingOn!(s)).toEqual([pid(2)]);
  });

  it("has each duelling crew's roller write, and neither crew vote", () => {
    let s = atMission(9, { mode: 'crews' });
    const [a, b, c] = s.contestants;
    s = edit(s, (d) => {
      d.duels = [{ challengerId: a!.id, targetId: b!.id }];
    });
    s = timeout(timeout(s));
    const writers = game.waitingOn!(s);
    expect(writers).toHaveLength(2);
    s = both(s, writers[0], writers[1]);
    expect(creative(s).stage).toBe('ballot');
    expect(game.waitingOn!(s).sort()).toEqual([...c!.memberIds].sort());
    s = act(s, c!.memberIds[0]!, { type: 'vote', answerIds: [], final: true });
    expect(s.phase).toBe('duel');
  });
});
