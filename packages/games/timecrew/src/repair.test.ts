import { describe, expect, it } from 'vitest';
import { spaceAt } from './board.js';
import type { ParadoxEvent } from './ids.js';
import { PARADOX_EVENTS } from './ids.js';
import {
  act,
  chronons,
  edit,
  eventsOf,
  game,
  jumpTo,
  newGame,
  pid,
  timeout,
  until,
  who,
} from './test-helpers.js';
import type { TimecrewState } from './state.js';

/** Plays the mission and duels out with nobody answering, which pays nothing. */
const toRepair = (s: TimecrewState) => until(s, 'repair');

const setPurses = (d: TimecrewState, values: number[]) =>
  values.forEach((v, i) => (d.contestants[i]!.chronons = v));

describe('reaching the anomaly', () => {
  const jump = (value: number, purse = 40) =>
    jumpTo(newGame(), {
      setup: (d) => {
        d.anomaly = 'dinosaur-3';
        setPurses(d, [purse, 0, 0]);
        d.contestants[0]!.spaceId = 'dinosaur-1';
        d.movers[0]!.value = value;
      },
    });

  it('counts landing on it and passing it, not stopping short', () => {
    expect(jump(1).reached).toEqual([]);
    expect(jump(2).reached).toEqual([pid(0)]);
    expect(jump(5).reached).toEqual([pid(0)]);
  });

  it('counts a Wormhole that lands on it', () => {
    let hits = 0;
    for (let seed = 1; seed <= 300 && hits === 0; seed++) {
      const s = jumpTo(
        newGame(),
        { land: { 0: 'dinosaur-8' }, setup: (d) => (d.anomaly = 'future-2') },
        seed,
      );
      if (who(s, 0).spaceId === 'future-2') {
        expect(s.reached).toContain(pid(0));
        hits += 1;
      }
    }
    expect(hits).toBe(1);
  });

  it('buys a token at repair time with 20 chronons, after the mission pays', () => {
    const s = toRepair(jump(5));
    expect(who(s, 0)).toMatchObject({ tokens: 1 });
    expect(who(s, 0).stats.spent).toBe(20);
    expect(eventsOf(s, 'tokenBought')).toEqual([
      { type: 'tokenBought', contestantId: pid(0), price: 20 },
    ]);
    // Mission money counts: 19 at the jump is enough once paid.
    const poor = edit(jump(5, 0), (d) => setPurses(d, [19, 0, 0]));
    expect(who(toRepair(poor), 0).tokens).toBe(0);
    const paid = edit(until(poor, 'mission'), (d) => (d.contestants[0]!.chronons = 20));
    expect(who(toRepair(paid), 0).tokens).toBe(1);
  });

  it('then moves the anomaly to a different era', () => {
    const s = toRepair(jump(5));
    expect(spaceAt(s.anomaly).era).not.toBe('dinosaur');
    expect(spaceAt(s.anomaly).shortcut).toBe(false);
    expect(eventsOf(s, 'anomalyMoved')).toHaveLength(1);
  });

  it('stays put when nobody can pay', () => {
    const s = toRepair(jump(5, 0));
    expect(s.anomaly).toBe('dinosaur-3');
    expect(eventsOf(s, 'anomalyMoved')).toHaveLength(0);
  });

  it('lets several contestants buy in one round', () => {
    const s = toRepair(
      jumpTo(newGame(), {
        setup: (d) => {
          d.anomaly = 'dinosaur-2';
          setPurses(d, [50, 50, 0]);
        },
      }),
    );
    expect(s.contestants.map((c) => c.tokens)).toEqual([1, 1, 0]);
    expect(eventsOf(s, 'anomalyMoved')).toHaveLength(1);
  });

  it('is forgotten after the round', () => {
    const s = until(toRepair(jump(5, 0)), 'roll');
    expect(s.reached).toEqual([]);
  });
});

describe('Paradox Events', () => {
  const opening = (round: number, seed = 1, setup: (d: TimecrewState) => void = () => {}) =>
    timeout(
      edit(newGame(6), (d) => {
        d.phase = 'repair';
        d.round = round - 1;
        d.movers = [];
        setup(d);
      }),
      seed,
    );

  it('open rounds 4 and 8 only', () => {
    for (let round = 2; round <= 12; round++) {
      const s = opening(round);
      expect(s.round).toBe(round);
      expect(s.phase === 'paradox').toBe(round === 4 || round === 8);
    }
  });

  it('are shown before the jump, and never repeat', () => {
    const first = opening(4);
    expect(game.waitingOn!(first)).toEqual([]);
    expect(timeout(first).phase).toBe('roll');
    for (let seed = 1; seed <= 40; seed++) {
      const second = opening(8, seed, (d) => (d.paradoxHistory = ['swapEras', 'freeItems']));
      expect(['doublePrices', 'doublePayouts']).toContain(second.paradoxHistory[2]);
    }
  });

  const forced = (event: ParadoxEvent, setup: (d: TimecrewState) => void = () => {}) =>
    opening(4, 3, (d) => {
      d.paradoxHistory = PARADOX_EVENTS.filter((e) => e !== event);
      setup(d);
    });

  it('moves everyone to another era when eras swap', () => {
    const s = forced('swapEras', (d) => {
      d.contestants[0]!.spaceId = 'egypt-2';
      d.contestants[1]!.spaceId = 'future-5';
    });
    const eras = s.contestants.map((c) => spaceAt(c.spaceId).era);
    expect(eras[0]).not.toBe('egypt');
    expect(eras[1]).not.toBe('future');
    expect(spaceAt(s.contestants[2]!.spaceId).era).not.toBe('dinosaur');
  });

  it('doubles token and shop prices for that round only', () => {
    const s = forced('doublePrices');
    expect(game.getHostView(s).tokenPrice).toBe(40);
    const shop = timeout(
      jumpTo(timeout(s), {
        land: { 0: 'egypt-2' },
        setup: (d) => setPurses(d, [12, 0, 0, 0, 0, 0]),
      }),
    );
    expect(game.getPlayerView(shop, pid(0)).choice!.offers).toEqual(['rewind', 'fastForward']);
    expect(game.getPlayerView(shop, pid(0)).choice!.prices).toEqual({
      rewind: 10,
      fastForward: 12,
    });
    expect(chronons(act(shop, pid(0), { type: 'buy', item: 'fastForward' }))[0]).toBe(0);
    const next = until(until(s, 'repair'), 'roll');
    expect(game.getHostView(next).tokenPrice).toBe(20);
  });

  it('doubles mission payouts', () => {
    expect(forced('doublePayouts').payoutMultiplier).toBe(2);
  });

  it('hands everyone a free item', () => {
    const s = forced('freeItems', (d) => {
      d.contestants[0]!.items = ['rewind', 'rewind', 'rewind'];
    });
    expect(s.contestants.map((c) => c.items.length)).toEqual([3, 1, 1, 1, 1, 1]);
  });
});
