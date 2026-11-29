import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { spaceAt } from './board.js';
import type { Ctx } from './ctx.js';
import { GUS_CARDS, ITEM_IDS, type GusCard, type ItemId } from './ids.js';
import { defaultConfig } from './index.js';
import { dropItem } from './items.js';
import { applyCard, drawCard } from './spaces.js';
import {
  act,
  chronons,
  edit,
  errorOf,
  eventsOf,
  game,
  jumpTo,
  newGame,
  pid,
  roller,
  timeout,
  who,
} from './test-helpers.js';

const purse = (values: number[]) => (d: ReturnType<typeof newGame>) =>
  values.forEach((v, i) => (d.contestants[i]!.chronons = v));

describe('space effects', () => {
  it('gives 3 on Chronon and takes 3 on Glitch, never below zero', () => {
    const s = jumpTo(newGame(), {
      land: { 0: 'dinosaur-2', 1: 'dinosaur-3', 2: 'dinosaur-3' },
      setup: purse([0, 10, 1]),
    });
    expect(chronons(s)).toEqual([3, 7, 0]);
    expect(who(s, 1).stats.glitches).toBe(1);
  });

  it('resolves each space type in one batch', () => {
    const s = jumpTo(newGame(8), {
      land: Object.fromEntries([0, 1, 2, 3].map((i) => [i, 'dinosaur-8'])),
    });
    const batches = eventsOf(s, 'batch');
    expect(batches.map((b) => b.space)).toEqual(['chronon', 'wormhole']);
    expect(batches[1]!.results).toHaveLength(4);
  });

  it('sends Wormhole pawns to another era without triggering where they land', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = jumpTo(newGame(), { land: { 0: 'dinosaur-8' } }, seed);
      expect(spaceAt(who(s, 0).spaceId).era).not.toBe('dinosaur');
      expect(spaceAt(who(s, 0).spaceId).shortcut).toBe(false);
      expect(who(s, 0).chronons).toBe(0);
      expect(who(s, 0).stats.wormholes).toBe(1);
    }
  });

  it('swaps chronons with a random other contestant on Paradox', () => {
    const partners = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const s = jumpTo(newGame(), { land: { 0: 'medieval-5' }, setup: purse([1, 20, 40]) }, seed);
      const [result] = eventsOf(s, 'batch').find((b) => b.space === 'paradox')!.results;
      partners.add(result!.withId!);
      // The others gained 3 on their Chronon spaces before the swap.
      expect(who(s, 0).chronons).toBe(result!.withId === pid(1) ? 23 : 43);
      expect(chronons(s).reduce((a, b) => a + b)).toBe(67);
    }
    expect([...partners].sort()).toEqual([pid(1), pid(2)]);
  });

  it('shows the results for a moment before asking anything', () => {
    const s = jumpTo(newGame());
    expect(s.phase).toBe('resolve');
    expect(game.waitingOn!(s)).toEqual([]);
    expect(timeout(s).phase).toBe('mission');
  });
});

describe('Gadget Shop', () => {
  const shop = (purses = [10, 0, 0]) =>
    timeout(jumpTo(newGame(), { land: { 0: 'egypt-2' }, setup: purse(purses) }));

  it('sells one item the visitor can afford', () => {
    let s = shop();
    expect(s.phase).toBe('choices');
    expect(game.getPlayerView(s, pid(0)).choice!.offers).toEqual([
      'rewind',
      'fastForward',
      'freezeRay',
      'pickpocket',
      'doubleDown',
    ]);
    expect(errorOf(s, pid(0), { type: 'buy', item: 'butterflyNet' })).not.toBe('ok');
    expect(errorOf(s, pid(1), { type: 'buy', item: 'rewind' })).not.toBe('ok');
    s = act(s, pid(0), { type: 'buy', item: 'freezeRay' });
    expect(who(s, 0)).toMatchObject({ chronons: 2, items: ['freezeRay'] });
    expect(who(s, 0).stats.spent).toBe(8);
    expect(s.phase).toBe('mission');
  });

  it('can be passed, and times out buying nothing', () => {
    expect(who(act(shop(), pid(0), { type: 'pass' }), 0).items).toEqual([]);
    const s = timeout(shop());
    expect(who(s, 0)).toMatchObject({ chronons: 10, items: [] });
    expect(s.phase).toBe('mission');
  });

  it('is skipped for anyone broke or holding 3 items', () => {
    expect(shop([4, 0, 0]).phase).toBe('mission');
    const full = timeout(
      jumpTo(newGame(), {
        land: { 0: 'egypt-2' },
        setup: (d) => {
          d.contestants[0]!.chronons = 50;
          d.contestants[0]!.items = ['butterflyNet', 'butterflyNet', 'butterflyNet'];
        },
      }),
    );
    expect(full.phase).toBe('mission');
  });
});

describe('Duel spaces', () => {
  const challenged = () => timeout(jumpTo(newGame(4), { land: { 0: 'dinosaur-7' } }));

  it('lets the visitor challenge anyone else', () => {
    let s = challenged();
    expect(s.phase).toBe('choices');
    expect(errorOf(s, pid(0), { type: 'challenge', targetId: pid(0) })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'challenge', targetId: 'nobody' })).not.toBe('ok');
    s = act(s, pid(0), { type: 'challenge', targetId: pid(3) });
    expect(s.duels).toEqual([{ challengerId: pid(0), targetId: pid(3) }]);
    expect(s.phase).toBe('mission');
  });

  it('picks a random opponent when the challenger is silent', () => {
    const targets = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      targets.add(timeout(challenged(), seed).duels[0]!.targetId);
    }
    expect([...targets].sort()).toEqual([pid(1), pid(2), pid(3)]);
  });
});

describe('GUS Says', () => {
  const ctxFor = (setup: (d: ReturnType<typeof newGame>) => void = () => {}): Ctx => ({
    s: edit(newGame(4), (d) => {
      d.anomaly = 'future-1';
      d.catchUp = [];
      for (const c of d.contestants) c.chronons = 10;
      d.contestants[0]!.spaceId = 'dinosaur-4';
      setup(d);
    }),
    events: [],
    rng: createRng(7),
    config: defaultConfig,
  });
  const play = (card: GusCard, setup?: (d: ReturnType<typeof newGame>) => void) => {
    const ctx = ctxFor(setup);
    applyCard(ctx, ctx.s.contestants[0]!, card);
    return ctx.s;
  };

  it('applies every card', () => {
    expect(play('payday').contestants[0]!.chronons).toBe(15);
    expect(play('fine').contestants[0]!.chronons).toBe(7);
    expect(play('supplyDrop').contestants[0]!.items).toHaveLength(1);
    expect(play('turbo').contestants[0]!.spaceId).toBe('dinosaur-7');
    expect(play('backslide').contestants[0]!.spaceId).toBe('dinosaur-2');
    expect(spaceAt(play('anomalyPing').contestants[0]!.spaceId).era).toBe('future');
    expect(chronons(play('whipRound'))).toEqual([13, 9, 9, 9]);
    expect(play('butterfingers').contestants[0]!.chronons).toBe(8);
    const dropped = play('butterfingers', (d) => (d.contestants[0]!.items = ['rewind']));
    expect(dropped.contestants[0]!).toMatchObject({ items: [], chronons: 10 });
  });

  it('takes only what is there, and drops nothing on full hands', () => {
    expect(play('fine', (d) => (d.contestants[0]!.chronons = 1)).contestants[0]!.chronons).toBe(0);
    const full: ItemId[] = ['rewind', 'rewind', 'rewind'];
    expect(
      play('supplyDrop', (d) => (d.contestants[0]!.items = [...full])).contestants[0]!.items,
    ).toEqual(full);
  });

  it('draws every card, with the good ones likelier for the bottom third', () => {
    const count = (catchUp: boolean) => {
      const ctx = ctxFor((d) => (d.catchUp = catchUp ? [pid(0)] : []));
      const seen: Record<string, number> = {};
      for (let i = 0; i < 4000; i++) {
        const card = drawCard(ctx, ctx.s.contestants[0]!);
        seen[card] = (seen[card] ?? 0) + 1;
      }
      return seen;
    };
    const normal = count(false);
    const behind = count(true);
    expect(Object.keys(normal).sort()).toEqual([...GUS_CARDS].sort());
    const good = (c: Record<string, number>) =>
      ['payday', 'supplyDrop', 'turbo', 'anomalyPing', 'whipRound'].reduce(
        (n, k) => n + (c[k] ?? 0),
        0,
      );
    // 5 of 8 normally, 10 of 13 when behind.
    expect(good(normal) / 4000).toBeCloseTo(5 / 8, 1);
    expect(good(behind) / 4000).toBeCloseTo(10 / 13, 1);
  });

  it('drops pricier items more often for the bottom third', () => {
    const nets = (catchUp: boolean) => {
      const ctx = ctxFor((d) => (d.catchUp = catchUp ? [pid(0)] : []));
      const c = ctx.s.contestants[0]!;
      const seen = new Set<ItemId>();
      let net = 0;
      for (let i = 0; i < 3000; i++) {
        c.items = [];
        const item = dropItem(ctx, c)!;
        seen.add(item);
        if (item === 'butterflyNet') net += 1;
      }
      expect(seen.size).toBe(ITEM_IDS.length);
      return net / 3000;
    };
    expect(nets(true)).toBeGreaterThan(nets(false) * 3);
  });

  it('is drawn when a pawn lands on a GUS space', () => {
    const s = jumpTo(newGame(), { land: { 0: 'dinosaur-4' } });
    const batch = eventsOf(s, 'batch').find((b) => b.space === 'gus')!;
    expect(batch.results).toEqual([expect.objectContaining({ contestantId: roller(s, 0) })]);
    expect(GUS_CARDS).toContain(batch.results[0]!.card);
  });
});
