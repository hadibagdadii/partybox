import { describe, expect, it } from 'vitest';
import { makeGroups } from './missions/creative.js';
import { chooseMission, eligibleMissions } from './missions/schedule.js';
import type { AnyMission } from './missions/types.js';
import { TIMES } from './rules.js';
import { createRng } from '@partybox/shared';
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
  mixedGame,
  newGame,
  pid,
  timeout,
  until,
  vote,
  write,
  writeAll,
} from './test-helpers.js';
import type { TimecrewState } from './state.js';

interface Group {
  id: string;
  kind: string;
  answers: { id: string; text: string; entrantId?: string; votes?: number }[];
}
const tv = (s: TimecrewState) => game.getHostView(s).mission!.view;
const groups = (s: TimecrewState) => tv(s).groups as Group[];

/** Every voter finishes the ballot, preferring answers by the earliest-seated author. */
function voteAll(s: TimecrewState, favorite: string[] = []): TimecrewState {
  let next = s;
  const rank = (answerId: string) => {
    const author = creative(s).answers.find((a) => a.id === answerId)!.playerId;
    const at = favorite.indexOf(author);
    return at === -1 ? 100 : at;
  };
  const stage = creative(s).stage;
  for (const id of game.waitingOn!(s)) {
    const { choices } = game.getPlayerView(next, id).missionPrivate as {
      choices: { answerIds: string[]; max: number }[];
    };
    const picks = choices.flatMap((c) =>
      [...c.answerIds].sort((a, b) => rank(a) - rank(b)).slice(0, c.max),
    );
    if (next.mission && creative(next).stage === stage) next = vote(next, id, picks);
  }
  return next;
}

const paid = (s: TimecrewState) =>
  Object.fromEntries(eventsOf(s, 'missionPaid')[0]!.payouts.map((p) => [p.contestantId, p.amount]));

describe('writing', () => {
  it('asks everyone at once for 75 seconds, within the 60 to 90 the design allows', () => {
    const s = atMission(4);
    expect(s.timer.durationMs).toBe(75_000);
    expect(TIMES.write).toBeGreaterThanOrEqual(60_000);
    expect(TIMES.write).toBeLessThanOrEqual(90_000);
    expect(TIMES.ballot).toBe(30_000);
    expect(game.waitingOn!(s)).toHaveLength(4);
  });

  it('takes one answer each, then closes', () => {
    let s = atMission(3);
    s = write(s, pid(0), 'first');
    expect(
      errorOf(s, pid(0), { type: 'submit', answer: { kind: 'text', text: 'again' } }),
    ).not.toBe('ok');
    expect(errorOf(s, pid(1), { type: 'submit', answer: { kind: 'number', value: 1 } })).not.toBe(
      'ok',
    );
    expect(
      errorOf(s, pid(1), { type: 'submit', answer: { kind: 'text', text: 'x'.repeat(101) } }),
    ).not.toBe('ok');
    s = writeAll(s);
    expect(creative(s).stage).toBe('ballot');
    expect(errorOf(s, pid(1), { type: 'submit', answer: { kind: 'text', text: 'late' } })).not.toBe(
      'ok',
    );
  });

  it('gives each answer an id unrelated to its author or order', () => {
    const s = writeAll(atMission(5));
    const ids = creative(s).answers.map((a) => a.id);
    expect(new Set(ids).size).toBe(5);
    for (const id of ids) expect(id).toMatch(/^a[0-9a-z]+$/);
  });
});

describe('payouts', () => {
  /** Four players guessing in the stand-in brain mission, so ranks are exact. */
  function guess(values: number[]): TimecrewState {
    let s = until(
      edit(newGame(4, {}, 1, mixedGame), (d) => (d.missionHistory = ['placeholder'])),
      'mission',
      mixedGame,
    );
    expect(s.mission!.moduleId).toBe('estimateFixture');
    s = edit(s, (d) => {
      for (const c of d.contestants) c.chronons = 0;
      d.duels = [];
      d.reached = [];
    });
    values.forEach((value, i) => {
      s = act(s, pid(i), { type: 'submit', answer: { kind: 'number', value } }, 99, mixedGame);
    });
    return timeout(s, 99, mixedGame);
  }

  it('pays 10, 7, 5 and 2', () => {
    const s = guess([1000, 990, 980, 970]);
    expect(chronons(s)).toEqual([10, 7, 5, 2]);
    expect(s.contestants.map((c) => c.stats.brain)).toEqual([100, 90, 80, 70]);
  });

  it('gives tied places the higher payout and skips the next', () => {
    expect(chronons(guess([1000, 1000, 980, 970]))).toEqual([10, 10, 5, 2]);
    expect(chronons(guess([1000, 990, 990, 990]))).toEqual([10, 7, 7, 7]);
  });

  it('does not place a score of zero', () => {
    expect(chronons(guess([1000, 0, 0, 0]))).toEqual([10, 2, 2, 2]);
  });

  it('pays 2 for a blank answer and 0 for nothing at all', () => {
    let s = atMission(4);
    s = write(s, pid(0), 'a real one');
    s = write(s, pid(1), 'another');
    s = write(s, pid(2), '   ');
    s = timeout(s);
    expect(groups(s).flatMap((g) => g.answers)).toHaveLength(2);
    s = voteAll(s, [pid(0)]);
    s = timeout(s);
    expect(paid(s)).toEqual({ [pid(0)]: 10, [pid(1)]: 2, [pid(2)]: 2, [pid(3)]: 0 });
  });

  it('finishes with nothing paid when nobody writes', () => {
    const s = timeout(timeout(atMission(3)));
    expect(chronons(s)).toEqual([0, 0, 0]);
    expect(s.phase).toBe('repair');
  });

  it('doubles a payout with Double Down, and keeps it until something is paid', () => {
    const armed = edit(atMission(3), (d) => {
      for (const c of d.contestants) c.doubleDown = true;
    });
    let s = write(armed, pid(0), 'only me');
    s = timeout(timeout(s));
    expect(chronons(s)).toEqual([20, 0, 0]);
    expect(s.contestants.map((c) => c.doubleDown)).toEqual([false, true, true]);
  });

  it('stacks with the doubled-payouts Paradox Event', () => {
    let s = edit(atMission(3), (d) => {
      d.payoutMultiplier = 2;
      d.contestants[0]!.doubleDown = true;
    });
    s = timeout(timeout(write(s, pid(0), 'only me')));
    expect(chronons(s)[0]).toBe(40);
  });
});

describe('head-to-head (3 to 8)', () => {
  it.each([
    [3, [3]],
    [4, [2, 2]],
    [5, [2, 3]],
    [8, [2, 2, 2, 2]],
  ])('pairs %i answers', (n, sizes) => {
    const s = writeAll(atMission(n));
    expect(groups(s).map((g) => g.answers.length)).toEqual(sizes);
    expect(groups(s).every((g) => g.kind === 'matchup')).toBe(true);
    // Everyone gets one ballot, so the waiting list says nothing about the pairs.
    expect(game.waitingOn!(s)).toHaveLength(n);
  });

  it('lets only those outside a matchup vote on it', () => {
    const s = writeAll(atMission(4));
    const [first, second] = groups(s);
    const author = creative(s).answers.find((a) => a.id === first!.answers[0]!.id)!.playerId;
    expect(
      errorOf(s, author, { type: 'vote', answerIds: [first!.answers[0]!.id], final: true }),
    ).toBe('You cannot vote for your own answer.');
    expect(
      errorOf(s, author, { type: 'vote', answerIds: [first!.answers[1]!.id], final: true }),
    ).not.toBe('ok');
    expect(
      errorOf(s, author, { type: 'vote', answerIds: [second!.answers[0]!.id], final: true }),
    ).toBe('ok');
    expect(
      errorOf(s, author, {
        type: 'vote',
        answerIds: second!.answers.map((a) => a.id),
        final: true,
      }),
    ).not.toBe('ok');
  });

  it('lets the three of a 3 player game vote among the others', () => {
    const s = writeAll(atMission(3));
    for (const id of [pid(0), pid(1), pid(2)]) {
      const { choices } = game.getPlayerView(s, id).missionPrivate as {
        choices: { answerIds: string[] }[];
      };
      expect(choices[0]!.answerIds).toHaveLength(2);
      expect(choices[0]!.answerIds).not.toContain(answerBy(s, id).id);
    }
  });

  it('saves a ballot as it goes and counts it at the deadline', () => {
    let s = writeAll(atMission(3));
    const mine = answerBy(s, pid(0)).id;
    s = vote(s, pid(1), [mine], false);
    expect(game.waitingOn!(s)).toContain(pid(1));
    s = timeout(timeout(s));
    expect(paid(s)[pid(0)]).toBe(10);
    expect(s.contestants[0]!.stats.votes).toBe(1);
  });

  it('closes a finished ballot', () => {
    let s = writeAll(atMission(3));
    s = vote(s, pid(0), []);
    expect(errorOf(s, pid(0), { type: 'vote', answerIds: [], final: true })).not.toBe('ok');
  });

  it('reveals authors and votes only after the ballot', () => {
    let s = writeAll(atMission(4));
    expect(JSON.stringify(tv(s))).not.toContain('entrantId');
    s = voteAll(s, [pid(0)]);
    expect(creative(s).stage).toBe('reveal');
    expect(
      groups(s)
        .flatMap((g) => g.answers)
        .every((a) => a.entrantId !== undefined),
    ).toBe(true);
  });
});

describe('gallery (9 to 20)', () => {
  it.each([
    [9, [2, 2, 2, 3], 0],
    [12, [2, 2, 2, 2, 2, 2], 0],
    [13, [2, 2, 2, 2, 2, 3], 0],
    [20, [2, 2, 2, 2, 2, 2], 8],
  ])('lays out %i answers', (n, sizes, grid) => {
    const all = makeGroups(
      Array.from({ length: n }, (_, i) => `a${i}`),
      true,
    );
    expect(all.filter((g) => g.kind === 'matchup').map((g) => g.answerIds.length)).toEqual(sizes);
    expect(all.find((g) => g.kind === 'grid')?.answerIds.length ?? 0).toBe(grid);
    expect(all.flatMap((g) => g.answerIds)).toHaveLength(n);
  });

  it('votes on 6 matchups, then hands out 3 stars across the grid', () => {
    let s = writeAll(atMission(20));
    expect(groups(s)).toHaveLength(6);
    s = voteAll(s, [pid(0)]);
    expect(creative(s).stage).toBe('stars');
    expect(s.timer.durationMs).toBe(30_000);
    const [grid] = groups(s);
    expect(grid).toMatchObject({ kind: 'grid' });
    expect(grid!.answers).toHaveLength(8);

    const voter = s.players.find((p) => !grid!.answers.some((a) => a.id === answerBy(s, p.id).id))!;
    const ids = grid!.answers.map((a) => a.id);
    const stars = (answerIds: string[]) =>
      errorOf(s, voter.id, { type: 'vote', answerIds, final: true });
    expect(stars(ids.slice(0, 4))).toBe('That is too many votes.');
    expect(stars([ids[0]!, ids[0]!])).toBe('That is too many votes.');
    expect(stars(ids.slice(0, 3))).toBe('ok');

    const author = creative(s).answers.find((a) => a.id === ids[0])!.playerId;
    expect(errorOf(s, author, { type: 'vote', answerIds: [ids[0]!], final: true })).toBe(
      'You cannot vote for your own answer.',
    );
    s = voteAll(s);
    expect(creative(s).stage).toBe('reveal');
    s = timeout(s);
    expect(eventsOf(s, 'missionPaid')[0]!.payouts).toHaveLength(20);
  });

  it('keeps matchup votes when the stars stage opens', () => {
    let s = writeAll(atMission(20));
    s = voteAll(s);
    const before = Object.values(creative(s).votes).flat().length;
    s = voteAll(s);
    expect(Object.values(creative(s).votes).flat().length).toBeGreaterThan(before);
  });
});

describe('crews in missions', () => {
  const crewGame = (n = 6) => atMission(n, { mode: 'crews' });

  it('has every member write, then picks one entry per crew', () => {
    let s = crewGame();
    expect(game.waitingOn!(s)).toHaveLength(6);
    s = writeAll(s);
    expect(creative(s).stage).toBe('crewPick');
    expect(s.timer.durationMs).toBe(20_000);
    expect(game.waitingOn!(s)).toHaveLength(6);
  });

  it('takes the most picks, own answers allowed', () => {
    let s = writeAll(atMission(9, { mode: 'crews' }));
    const [a, b, c] = s.contestants[0]!.memberIds;
    const chosen = answerBy(s, b!).id;
    for (const [who, answer] of [
      [a!, chosen],
      [b!, chosen],
      [c!, answerBy(s, c!).id],
    ] as const) {
      s = act(s, who, { type: 'crewPick', answerId: answer });
    }
    s = timeout(s);
    expect(creative(s).entries[s.contestants[0]!.id]).toBe(chosen);
    expect(groups(s).flatMap((g) => g.answers)).toHaveLength(3);
  });

  it('breaks a tie, or silence, by the answer submitted first', () => {
    let s = writeAll(crewGame());
    const [a, b] = s.contestants[0]!.memberIds;
    const first = creative(s).answers.find((x) => x.entrantId === s.contestants[0]!.id)!;
    s = act(s, a!, { type: 'crewPick', answerId: answerBy(s, b!).id });
    s = act(s, b!, { type: 'crewPick', answerId: answerBy(s, a!).id });
    s = timeout(s);
    for (const c of s.contestants) {
      const earliest = creative(s).answers.find((x) => x.entrantId === c.id)!;
      expect(creative(s).entries[c.id]).toBe(earliest.id);
    }
    expect(creative(s).entries[s.contestants[0]!.id]).toBe(first.id);
  });

  it('skips the pick for a crew with one answer, and refuses other crews', () => {
    let s = crewGame();
    const [mine, theirs] = s.contestants;
    s = write(s, mine!.memberIds[0]!, 'solo effort');
    for (const id of theirs!.memberIds) s = write(s, id, `answer ${id}`);
    s = timeout(s);
    expect(game.waitingOn!(s)).toEqual(theirs!.memberIds);
    expect(
      errorOf(s, theirs!.memberIds[0]!, {
        type: 'crewPick',
        answerId: answerBy(s, mine!.memberIds[0]!).id,
      }),
    ).not.toBe('ok');
  });

  it('never lets a crew vote for itself, and pays it as one', () => {
    let s = timeout(writeAll(crewGame()));
    const crew = s.contestants[0]!;
    const entry = creative(s).entries[crew.id]!;
    for (const member of crew.memberIds) {
      expect(errorOf(s, member, { type: 'vote', answerIds: [entry], final: true })).not.toBe('ok');
    }
    s = timeout(timeout(s));
    expect(eventsOf(s, 'missionPaid')[0]!.payouts).toHaveLength(s.contestants.length);
  });

  it("scores a brain mission by the crew's best member", () => {
    let s = until(
      edit(newGame(6, { mode: 'crews' }, 1, mixedGame), (d) => {
        d.missionHistory = ['placeholder'];
      }),
      'mission',
      mixedGame,
    );
    const crew = s.contestants[0]!;
    [500, 999].forEach((value, i) => {
      s = act(
        s,
        crew.memberIds[i]!,
        { type: 'submit', answer: { kind: 'number', value } },
        99,
        mixedGame,
      );
    });
    s = timeout(timeout(s, 99, mixedGame), 99, mixedGame);
    expect(s.contestants[0]!.stats.brain).toBe(99);
  });
});

describe('hiding an answer', () => {
  it('drops it from the ballot, refunds its votes, and pays participation only', () => {
    let s = writeAll(atMission(5));
    const three = groups(s).find((g) => g.answers.length === 3)!;
    const target = three.answers[0]!.id;
    const author = creative(s).answers.find((a) => a.id === target)!.playerId;
    const voter = s.players.find(
      (p) => !three.answers.some((a) => a.id === answerBy(s, p.id).id),
    )!.id;
    s = vote(s, voter, [target]);
    expect(game.waitingOn!(s)).not.toContain(voter);

    s = hide(s, target);
    expect(JSON.stringify(game.getHostView(s))).not.toContain(target);
    expect(game.waitingOn!(s)).toHaveLength(5);
    expect(creative(s).votes[voter]).toEqual([]);
    expect(errorOf(s, voter, { type: 'vote', answerIds: [target], final: true })).not.toBe('ok');
    s = vote(s, voter, [three.answers[1]!.id]);
    s = timeout(timeout(s));
    expect(paid(s)[author]).toBe(2);
    expect(
      eventsOf(s, 'missionPaid')[0]!.payouts.find((p) => p.contestantId === author)!.rank,
    ).toBeNull();
  });

  it('gives an answer left alone its fair share without a vote', () => {
    let s = writeAll(atMission(4));
    const [pair] = groups(s);
    const survivor = creative(s).answers.find((a) => a.id === pair!.answers[1]!.id)!.playerId;
    s = hide(s, pair!.answers[0]!.id);
    expect(groups(s)).toHaveLength(1);
    s = timeout(timeout(s));
    // Nobody voted, so the walkover is the only answer with a score.
    expect(paid(s)[survivor]).toBe(10);
    expect(s.contestants.find((c) => c.id === survivor)!.stats.votes).toBe(0);
  });

  it('can still be done during the reveal, before the payout', () => {
    let s = voteAll(writeAll(atMission(3)), [pid(0)]);
    s = hide(s, answerBy(s, pid(0)).id);
    s = timeout(s);
    expect(paid(s)[pid(0)]).toBe(2);
    expect(s.contestants[0]!.stats.votes).toBe(0);
  });

  it('restarts a crew pick, and blanks a crew whose entry is hidden later', () => {
    let s = writeAll(atMission(9, { mode: 'crews' }));
    const crew = s.contestants[0]!;
    const [a, b, c] = crew.memberIds;
    s = act(s, a!, { type: 'crewPick', answerId: answerBy(s, b!).id });
    s = hide(s, answerBy(s, b!).id);
    expect(game.waitingOn!(s)).toContain(a);
    s = act(s, a!, { type: 'crewPick', answerId: answerBy(s, c!).id });
    s = timeout(s);
    expect(creative(s).entries[crew.id]).toBe(answerBy(s, c!).id);
    s = hide(s, creative(s).entries[crew.id]!);
    s = timeout(timeout(s));
    expect(paid(s)[crew.id]).toBe(2);
  });

  it('rejects an unknown or already hidden answer', () => {
    let s = writeAll(atMission(4));
    const id = creative(s).answers[0]!.id;
    expect(errorOf(s, '@room', { type: 'hideAnswer', answerId: 'nope' })).not.toBe('ok');
    s = hide(s, id);
    expect(errorOf(s, '@room', { type: 'hideAnswer', answerId: id })).not.toBe('ok');
  });
});

describe('profanity', () => {
  const shownText = (tone: 'family' | 'cheeky') => {
    let s = atMission(3, { tone });
    s = write(s, pid(0), 'What the SHIT, assassin class');
    return groups(timeout(write(s, pid(1), 'fine'))).flatMap((g) => g.answers.map((a) => a.text));
  };

  it('is masked in Family games only, whole words only', () => {
    expect(shownText('family')).toContain('What the S***, assassin class');
    expect(shownText('cheeky')).toContain('What the SHIT, assassin class');
  });
});

describe('mission order', () => {
  const fake = (id: string, family: 'creative' | 'brain') => ({ id, family }) as AnyMission;
  const all = [
    ...[1, 2, 3, 4, 5].map((n) => fake(`c${n}`, 'creative')),
    ...[1, 2, 3, 4].map((n) => fake(`b${n}`, 'brain')),
  ];

  it('alternates families and holds a mission until most others have played', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createRng(seed);
      const history: string[] = [];
      for (let i = 0; i < 15; i++) {
        const next = chooseMission(all, history, rng);
        if (i > 0) expect(next.id[0]).not.toBe(history[i - 1]![0]);
        const family = history.filter((id) => id[0] === next.id[0]);
        const at = family.lastIndexOf(next.id);
        if (at !== -1) {
          const since = new Set(family.slice(at + 1)).size;
          expect(since).toBeGreaterThanOrEqual(next.family === 'creative' ? 3 : 2);
        }
        history.push(next.id);
      }
    }
  });

  it('falls back when only one family or mission exists', () => {
    expect(eligibleMissions([all[0]!], ['c1'])).toEqual([all[0]]);
    expect(eligibleMissions(all.slice(0, 2), ['c1'])).toEqual([all[1]]);
  });

  it('alternates in a real game', () => {
    let s = newGame(3, {}, 1, mixedGame);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      s = until(s, 'mission', mixedGame);
      seen.push(s.mission!.moduleId);
      s = until(s, 'repair', mixedGame);
    }
    expect(seen[0]).not.toBe(seen[1]);
    expect(seen[2]).toBe(seen[0]);
  });
});
