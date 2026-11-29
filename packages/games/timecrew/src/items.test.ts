import { describe, expect, it } from 'vitest';
import { spaceAt } from './board.js';
import { ITEM_PRICES } from './rules.js';
import {
  act,
  edit,
  errorOf,
  eventsOf,
  game,
  newGame,
  pid,
  stackRoll,
  timeout,
  who,
} from './test-helpers.js';
import type { ItemId } from './ids.js';

/** The roll phase with player 0 holding `items` and rolling `value`. */
const holding = (items: ItemId[], value = 2) =>
  stackRoll(newGame(), {
    setup: (d) => {
      d.contestants[0]!.items = [...items];
      d.contestants[0]!.spaceId = 'dinosaur-1';
      d.movers[0]!.value = value;
    },
  });

const inRepair = (items: Record<number, ItemId[]>) =>
  edit(newGame(), (d) => {
    d.phase = 'repair';
    d.movers = [];
    d.anomaly = 'future-8';
    for (const c of d.contestants) c.chronons = 10;
    for (const [i, list] of Object.entries(items)) d.contestants[Number(i)]!.items = [...list];
  });

describe('prices', () => {
  it('match the design', () => {
    expect(ITEM_PRICES).toEqual({
      rewind: 5,
      fastForward: 6,
      freezeRay: 8,
      pickpocket: 8,
      butterflyNet: 12,
      doubleDown: 10,
    });
  });
});

describe('Rewind and Fast Forward', () => {
  it('opens a 10 second window only for holders', () => {
    const s = timeout(holding(['rewind']));
    expect(s.phase).toBe('boost');
    expect(s.timer.durationMs).toBe(10_000);
    expect(game.waitingOn!(s)).toEqual([pid(0)]);
    expect(timeout(holding([])).phase).toBe('resolve');
  });

  it('rerolls with Rewind', () => {
    const values = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = act(
        timeout(holding(['rewind'])),
        pid(0),
        { type: 'useBoost', item: 'rewind' },
        seed,
      );
      const [moved] = eventsOf(s, 'moved').filter((e) => e.contestantId === pid(0));
      values.add(moved!.roll);
      expect(who(s, 0).items).toEqual([]);
    }
    expect(values.size).toBe(6);
  });

  it('adds 3 with Fast Forward, and both work in one jump', () => {
    let s = timeout(holding(['fastForward']));
    s = act(s, pid(0), { type: 'useBoost', item: 'fastForward' });
    const path = eventsOf(s, 'moved').find((e) => e.contestantId === pid(0))!.path;
    expect(path).toHaveLength(5);

    s = timeout(holding(['fastForward', 'rewind']));
    s = act(s, pid(0), { type: 'useBoost', item: 'fastForward' });
    expect(s.phase).toBe('boost');
    expect(errorOf(s, pid(0), { type: 'useBoost', item: 'fastForward' })).not.toBe('ok');
    s = act(s, pid(0), { type: 'useBoost', item: 'rewind' });
    expect(who(s, 0).items).toEqual([]);
    expect(eventsOf(s, 'boosted')[0]!.items).toEqual(['fastForward', 'rewind']);
  });

  it('keeps the item when the holder passes or times out', () => {
    const open = timeout(holding(['rewind']));
    expect(who(act(open, pid(0), { type: 'pass' }), 0).items).toEqual(['rewind']);
    expect(who(timeout(open), 0).items).toEqual(['rewind']);
    expect(errorOf(open, pid(1), { type: 'useBoost', item: 'rewind' })).not.toBe('ok');
  });
});

describe('repair window items', () => {
  it('freezes a chosen opponent, once', () => {
    let s = inRepair({ 0: ['freezeRay', 'freezeRay'] });
    expect(errorOf(s, pid(0), { type: 'useItem', item: 'freezeRay' })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'useItem', item: 'freezeRay', targetId: pid(0) })).not.toBe(
      'ok',
    );
    s = act(s, pid(0), { type: 'useItem', item: 'freezeRay', targetId: pid(1) });
    expect(who(s, 1).frozen).toBe(true);
    expect(who(s, 0).stats.menace).toBe(1);
    expect(errorOf(s, pid(0), { type: 'useItem', item: 'freezeRay', targetId: pid(1) })).not.toBe(
      'ok',
    );
  });

  it('steals up to 5 with the Pickpocket', () => {
    let s = edit(inRepair({ 0: ['pickpocket', 'pickpocket'] }), (d) => {
      d.contestants[2]!.chronons = 2;
    });
    s = act(s, pid(0), { type: 'useItem', item: 'pickpocket', targetId: pid(1) });
    expect([who(s, 0).chronons, who(s, 1).chronons]).toEqual([15, 5]);
    s = act(s, pid(0), { type: 'useItem', item: 'pickpocket', targetId: pid(2) });
    // The last item was used, so the window closed and the next round began.
    expect(s.round).toBe(2);
    expect([who(s, 0).chronons, who(s, 2).chronons]).toEqual([17, 0]);
    expect(who(s, 0).stats.menace).toBe(2);
  });

  it('moves the anomaly to a chosen era with the Butterfly Net', () => {
    let s = inRepair({ 0: ['butterflyNet'], 1: ['doubleDown'] });
    expect(errorOf(s, pid(0), { type: 'useItem', item: 'butterflyNet' })).not.toBe('ok');
    s = act(s, pid(0), { type: 'useItem', item: 'butterflyNet', era: 'medieval' });
    expect(spaceAt(s.anomaly).era).toBe('medieval');
    expect(who(s, 0).items).toEqual([]);
    expect(who(s, 0).stats.menace).toBe(0);
  });

  it('arms Double Down once', () => {
    let s = inRepair({ 0: ['doubleDown', 'doubleDown'], 1: ['butterflyNet'] });
    s = act(s, pid(0), { type: 'useItem', item: 'doubleDown' });
    expect(who(s, 0).doubleDown).toBe(true);
    expect(errorOf(s, pid(0), { type: 'useItem', item: 'doubleDown' })).not.toBe('ok');
    expect(errorOf(s, pid(2), { type: 'useItem', item: 'doubleDown' })).not.toBe('ok');
  });

  it('closes once every holder is done, or after 30 seconds', () => {
    let s = inRepair({ 0: ['freezeRay'], 1: ['butterflyNet'] });
    expect(game.waitingOn!(s)).toEqual([pid(0), pid(1)]);
    s = act(s, pid(0), { type: 'pass' });
    expect(s.phase).toBe('repair');
    s = act(s, pid(1), { type: 'pass' });
    expect(s.round).toBe(2);
    expect(timeout(inRepair({ 0: ['freezeRay'] })).round).toBe(2);
    expect(who(timeout(inRepair({ 0: ['freezeRay'] })), 0).items).toEqual(['freezeRay']);
  });
});
