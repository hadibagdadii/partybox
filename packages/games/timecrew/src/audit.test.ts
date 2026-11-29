import { describe, expect, it } from 'vitest';
import { AWARD_STAT, leaders } from './audit.js';
import { AWARD_IDS } from './ids.js';
import { winnersOf } from './standings.js';
import type { TimecrewState } from './state.js';
import { attempt, edit, eventsOf, game, newGame, pid, seats, timeout } from './test-helpers.js';
import { createRng } from '@partybox/shared';

/** The last repair window of an 8 round game. */
const finale = (setup: (d: TimecrewState) => void = () => {}, count = 4): TimecrewState =>
  edit(newGame(count, { rounds: 8 }), (d) => {
    d.round = 8;
    d.phase = 'repair';
    d.movers = [];
    setup(d);
  });

/** Every contestant has a different value of every stat, the last one leading. */
const allStats = (d: TimecrewState) =>
  d.contestants.forEach((c, i) => {
    for (const stat of Object.values(AWARD_STAT)) c.stats[stat] = i + 1;
  });

function playOut(s: TimecrewState, seed = 99): TimecrewState {
  let next = s;
  while (next.phase !== 'over') next = timeout(next, seed);
  return next;
}

describe('Timeline Audit', () => {
  it('follows the final round, whatever its number', () => {
    for (const rounds of [8, 12, 15] as const) {
      const s = timeout(
        edit(newGame(3, { rounds }), (d) => {
          d.round = rounds;
          d.phase = 'repair';
          d.movers = [];
        }),
      );
      expect(s.phase).toBe('audit');
      const earlier = timeout(
        edit(newGame(3, { rounds }), (d) => {
          d.round = rounds - 1;
          d.phase = 'repair';
          d.movers = [];
        }),
      );
      expect(earlier.round).toBe(rounds);
    }
  });

  it('has a pool of 8 awards, each tied to its own stat', () => {
    expect(AWARD_IDS).toHaveLength(8);
    expect(new Set(Object.values(AWARD_STAT)).size).toBe(8);
  });

  it('draws 3 awards at random from the whole pool', () => {
    const drawn = new Set<string>();
    const orders = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = timeout(finale(allStats), seed);
      const ids = s.audit!.awards.map((a) => a.id);
      expect(new Set(ids).size).toBe(3);
      ids.forEach((id) => drawn.add(id));
      orders.add(ids.join());
    }
    expect([...drawn].sort()).toEqual([...AWARD_IDS].sort());
    expect(orders.size).toBeGreaterThan(50);
  });

  it('draws the same awards from the same seed', () => {
    expect(timeout(finale(allStats), 5).audit).toEqual(timeout(finale(allStats), 5).audit);
  });

  it('reveals them one at a time, a token each', () => {
    let s = timeout(finale(allStats));
    expect(game.getHostView(s).audit).toEqual({ total: 3, awards: [] });
    for (let shown = 1; shown <= 3; shown++) {
      expect(s.timer.durationMs).toBe(6_000);
      s = timeout(s);
      expect(game.getHostView(s).audit!.awards).toHaveLength(shown);
      expect(s.contestants[3]!.tokens).toBe(shown);
      expect(eventsOf(s, 'award')).toHaveLength(shown);
    }
    expect(game.isOver(s)).toBe(false);
    s = timeout(s);
    expect(game.isOver(s)).toBe(true);
    expect(s.winners).toEqual([pid(3)]);
  });

  it('gives everyone tied for an award a token', () => {
    const s = playOut(
      finale((d) => {
        d.contestants[1]!.stats.wormholes = 2;
        d.contestants[2]!.stats.wormholes = 2;
      }),
    );
    expect(s.audit!.awards).toEqual([{ id: 'frequentFlyer', winnerIds: [pid(1), pid(2)] }]);
    expect(s.contestants.map((c) => c.tokens)).toEqual([0, 1, 1, 0]);
  });

  it('leaves out awards nobody qualifies for', () => {
    expect(leaders(newGame().contestants, 'ghostWriter')).toEqual([]);
    const s = playOut(finale());
    expect(s.audit!.awards).toEqual([]);
    expect(s.winners).toHaveLength(4);
  });

  it('can award Ghost Writer once something counts fooled players', () => {
    const s = playOut(finale((d) => (d.contestants[0]!.stats.fooled = 3)));
    expect(s.audit!.awards[0]!.id).toBe('ghostWriter');
  });
});

describe('winner', () => {
  const standing = (rows: [number, number][]) =>
    winnersOf(
      edit(newGame(rows.length), (d) => {
        rows.forEach(([tokens, chronons], i) => {
          d.contestants[i]!.tokens = tokens;
          d.contestants[i]!.chronons = chronons;
        });
      }).contestants,
    );

  it('has the most Fix Tokens, chronons breaking ties', () => {
    expect(
      standing([
        [1, 90],
        [2, 0],
        [0, 99],
      ]),
    ).toEqual([pid(1)]);
    expect(
      standing([
        [2, 5],
        [2, 6],
        [1, 50],
      ]),
    ).toEqual([pid(1)]);
    expect(
      standing([
        [2, 6],
        [2, 6],
        [1, 50],
      ]),
    ).toEqual([pid(0), pid(1)]);
  });

  it('ends the game for good', () => {
    const s = playOut(finale(allStats));
    expect(attempt(s, pid(0), { type: 'roll' }).ok).toBe(false);
    expect(attempt(s, '@room', { type: 'tick', now: 9e12 }).ok).toBe(false);
    expect(game.waitingOn!(s)).toEqual([]);
    expect(game.legalActions!(s, pid(0))).toEqual([]);
  });

  it('starts a fresh timeline on Play again, with the same players and options', () => {
    const options = game.optionsSchema!.parse({ rounds: 8, mode: 'crews' });
    const s = game.createInitialState(seats(8), createRng(2), options);
    expect(s).toMatchObject({ round: 1, winners: null, audit: null, missionHistory: [] });
    expect(s.options).toEqual(options);
    expect(s.contestants.every((c) => c.tokens === 0 && c.chronons === 0)).toBe(true);
  });
});
