import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR } from './actions.js';
import { TIMES } from './rules.js';
import { bottomThird } from './standings.js';
import {
  act,
  edit,
  errorOf,
  eventsOf,
  game,
  jumpTo,
  newGame,
  pid,
  stackRoll,
  timeout,
  who,
} from './test-helpers.js';

describe('rolling', () => {
  it('takes rolls from everyone at once and moves pawns together', () => {
    let s = newGame(8);
    for (const id of [3, 1, 0, 2, 7, 6, 5]) s = act(s, pid(id), { type: 'roll' }, id);
    expect(s.phase).toBe('roll');
    expect(eventsOf(s, 'moved')).toHaveLength(0);
    expect(game.waitingOn!(s)).toEqual([pid(4)]);
    s = act(s, pid(4), { type: 'roll' });
    expect(s.phase).not.toBe('roll');
    expect(eventsOf(s, 'moved')).toHaveLength(8);
  });

  it('rolls 1 to 6', () => {
    const rolls = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = act(newGame(), pid(0), { type: 'roll' }, seed);
      rolls.add(s.movers[0]!.value!);
    }
    expect([...rolls].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('rolls for anyone who does not, after 15 seconds', () => {
    const s = newGame();
    let next = act(s, ROOM_ACTOR, { type: 'tick', now: 5000 });
    expect(next.timer.deadline).toBe(5000 + TIMES.roll);
    next = act(next, ROOM_ACTOR, { type: 'tick', now: 5000 + TIMES.roll - 1 });
    expect(next.phase).toBe('roll');
    next = act(next, ROOM_ACTOR, { type: 'tick', now: 5000 + TIMES.roll });
    expect(next.phase).not.toBe('roll');
    expect(eventsOf(next, 'moved')).toHaveLength(3);
  });

  it('skips a frozen pawn for one jump', () => {
    let s = stackRoll(newGame(), {});
    s = edit(s, (d) => {
      d.phase = 'repair';
      d.contestants[1]!.frozen = true;
    });
    s = timeout(s);
    expect(s).toMatchObject({ round: 2, phase: 'roll' });
    expect(s.movers.map((m) => m.contestantId)).toEqual([pid(0), pid(2)]);
    expect(eventsOf(s, 'frozenSkip')).toEqual([{ type: 'frozenSkip', contestantId: pid(1) }]);
    expect(who(s, 1).frozen).toBe(false);
    expect(errorOf(s, pid(1), { type: 'roll' })).not.toBe('ok');
  });
});

describe('forks', () => {
  const atForks = () =>
    jumpTo(newGame(4), {
      setup: (d) => {
        for (const i of [0, 1]) d.contestants[i]!.spaceId = 'egypt-2';
        d.movers[0]!.value = 3;
        d.movers[1]!.value = 3;
      },
    });

  it('asks every affected phone together and waits 10 seconds', () => {
    const s = atForks();
    expect(s.phase).toBe('forks');
    expect(s.timer.durationMs).toBe(10_000);
    expect(game.waitingOn!(s)).toEqual([pid(0), pid(1)]);
    expect(game.getPlayerView(s, pid(0)).forkOptions).toEqual(['egypt-4', 'egypt-s1']);
    expect(game.getPlayerView(s, pid(2)).forkOptions).toEqual([]);
  });

  it('walks the chosen paths once everyone has chosen', () => {
    let s = atForks();
    s = act(s, pid(0), { type: 'chooseFork', spaceId: 'egypt-s1' });
    expect(who(s, 0).spaceId).toBe('egypt-3');
    expect(errorOf(s, pid(0), { type: 'chooseFork', spaceId: 'egypt-4' })).not.toBe('ok');
    expect(errorOf(s, pid(1), { type: 'chooseFork', spaceId: 'egypt-7' })).not.toBe('ok');
    s = act(s, pid(1), { type: 'chooseFork', spaceId: 'egypt-4' });
    expect(who(s, 0).spaceId).not.toBe('egypt-3');
    const paths = eventsOf(s, 'moved').filter((e) => e.contestantId === pid(0));
    expect(paths.flatMap((e) => e.path)).toEqual(['egypt-3', 'egypt-s1', 'egypt-7']);
  });

  it('picks a random path for anyone who does not answer', () => {
    const ends = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = timeout(atForks(), seed);
      expect(s.phase).toBe('resolve');
      const path = eventsOf(s, 'moved')
        .filter((e) => e.contestantId === pid(0))
        .flatMap((e) => e.path);
      ends.add(path[1]!);
    }
    expect([...ends].sort()).toEqual(['egypt-4', 'egypt-s1']);
  });
});

describe('catch-up', () => {
  const purses = (values: number[]) =>
    edit(newGame(values.length), (d) => {
      values.forEach((v, i) => (d.contestants[i]!.chronons = v));
    }).contestants;

  it('is the contestants with two thirds of the field ahead', () => {
    expect(bottomThird(purses([0, 0, 0]))).toEqual([]);
    expect(bottomThird(purses([0, 5, 9]))).toEqual([pid(0)]);
    expect(bottomThird(purses([0, 0, 9]))).toEqual([]);
    expect(bottomThird(purses([1, 2, 3, 4, 5, 6, 7, 8]))).toEqual([pid(0), pid(1)]);
    for (const n of [12, 20]) {
      const field = purses(Array.from({ length: n }, (_, i) => i));
      expect(bottomThird(field)).toHaveLength(Math.floor(n / 3));
    }
  });

  it('ranks Fix Tokens above chronons', () => {
    const s = edit(newGame(), (d) => {
      d.contestants[0]!.chronons = 90;
      d.contestants[1]!.tokens = 1;
      d.contestants[2]!.tokens = 1;
    });
    expect(bottomThird(s.contestants)).toEqual([pid(0)]);
  });

  it('gives the bottom third a d8 from the next jump', () => {
    const s = timeout(
      edit(newGame(), (d) => {
        d.phase = 'repair';
        d.contestants[1]!.chronons = 10;
        d.contestants[2]!.chronons = 20;
      }),
    );
    expect(s.catchUp).toEqual([pid(0)]);
    expect(s.movers.map((m) => m.die)).toEqual([8, 6, 6]);
    expect(game.getHostView(s).contestants[0]!.catchUp).toBe(true);
    const rolls = new Set<number>();
    for (let seed = 1; seed <= 300; seed++) {
      rolls.add(act(s, pid(0), { type: 'roll' }, seed).movers[0]!.value!);
    }
    expect(Math.max(...rolls)).toBe(8);
  });
});

describe('the event log', () => {
  it("keeps last round's repair until pawns move", () => {
    const repair = edit(newGame(), (d) => {
      d.phase = 'repair';
      d.contestants[0]!.items = ['butterflyNet'];
    });
    const next = act(repair, pid(0), { type: 'useItem', item: 'butterflyNet', era: 'egypt' });
    expect(next).toMatchObject({ round: 2, phase: 'roll' });
    expect(eventsOf(next, 'itemUsed')).toHaveLength(1);
    const moved = jumpTo(next);
    expect(eventsOf(moved, 'itemUsed')).toHaveLength(0);
    expect(eventsOf(moved, 'roundStarted')).toEqual([{ type: 'roundStarted', round: 2 }]);
  });
});
