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
  jumpTo,
  newGame,
  pid,
  timeout,
  vote,
  write,
} from './test-helpers.js';
import type { CreativeState } from './missions/creative.js';
import { starterPrompts } from './prompts/index.js';
import { atRealMission, padded } from './test-kit.js';
import { explainItToMission } from './missions/index.js';
import type { TimecrewState } from './state.js';
import { ROOM_ACTOR } from './actions.js';
import { theme } from './theme.js';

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
const THREE: [string, string][] = [
  [pid(0), pid(1)],
  [pid(2), pid(3)],
  [pid(4), pid(5)],
];

describe('one duel', () => {
  it('writes for 25 seconds and votes for 12', () => {
    let s = atDuel([[pid(0), pid(1)]], [0, 10, 0, 0]);
    expect(s.phase).toBe('duelWrite');
    expect(s.timer.durationMs).toBe(25_000);
    expect(game.waitingOn!(s)).toEqual([pid(0), pid(1)]);
    expect(errorOf(s, pid(2), { type: 'submit', answer: { kind: 'text', text: 'hi' } })).not.toBe(
      'ok',
    );
    s = both(s);
    expect(s.phase).toBe('duel');
    expect(s.timer.durationMs).toBe(12_000);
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

describe('several duels', () => {
  it('all write at the same time, then vote back to back', () => {
    let s = atDuel(THREE, [], 8);
    expect(s.phase).toBe('duelWrite');
    expect(game.waitingOn!(s)).toEqual([0, 1, 2, 3, 4, 5].map(pid));
    for (let i = 0; i < 6; i++) {
      expect(s.phase).toBe('duelWrite');
      s = write(s, pid(i), `secret ${i}`);
    }
    for (let index = 0; index < 3; index++) {
      expect(s.phase).toBe('duel');
      expect(game.getHostView(s).duel).toMatchObject({ index, challengerId: pid(index * 2) });
      expect(s.timer.durationMs).toBe(12_000);
      // Only the duel on screen shows its answers.
      const screen = JSON.stringify(game.getHostView(s));
      expect(screen).toContain(`secret ${index * 2}`);
      if (index < 2) expect(screen).not.toContain(`secret ${index * 2 + 2}`);
      s = timeout(s);
      expect(s.timer.durationMs).toBe(6_000);
      s = timeout(s);
    }
    expect(s.phase).toBe('repair');
    expect(eventsOf(s, 'duelResolved')).toHaveLength(3);
  });

  it('show prompts and who has written while writing, and no answer', () => {
    let s = atDuel(THREE, [], 8);
    // Both sides of the first duel are in: its mission has moved on, its answers must not show.
    s = write(write(s, pid(0), 'secret zero'), pid(1), 'secret one');
    const view = game.getHostView(s);
    expect(view.duel).toBeNull();
    expect(view.duelWriting!.map((d) => d.written)).toEqual([[pid(0), pid(1)], [], []]);
    expect(view.duelWriting!.every((d) => d.promptText.length > 0)).toBe(true);
    for (const id of [pid(2), pid(6)]) {
      expect(JSON.stringify(game.getPlayerView(s, id))).not.toContain('secret');
    }
    expect(JSON.stringify(view)).not.toContain('secret');
    expect(errorOf(s, '@room', { type: 'hideAnswer', answerId: 'any' })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'vote', answerIds: [], final: true })).not.toBe('ok');
  });

  it('have one prompt each', () => {
    const t = atRealMission(explainItToMission, 8);
    t.s = edit(t.s, (d) => {
      d.duels = THREE.map(([challengerId, targetId]) => ({ challengerId, targetId }));
    });
    t.finish();
    const prompts = t.module.getHostView(t.s).duelWriting!.map((d) => d.promptText);
    expect(new Set(prompts).size).toBe(3);
    for (const text of prompts) {
      expect(starterPrompts.find((p) => p.text === text)!.game).toBe('showdown');
    }
  });

  it('let a player in two duels answer both, one after the other', () => {
    let s = atDuel(
      [
        [pid(0), pid(1)],
        [pid(2), pid(0)],
      ],
      [],
    );
    expect(game.waitingOn!(s)).toEqual([pid(0), pid(1), pid(2)]);
    expect(game.getPlayerView(s, pid(0)).duelTurn).toBe(0);
    expect(game.legalActions!(s, pid(0))[0]).toMatchObject({ type: 'submit', duel: 0 });
    s = write(s, pid(0), 'first answer');
    expect(game.getPlayerView(s, pid(0)).duelTurn).toBe(1);
    expect(game.getPlayerView(s, pid(0)).missionPrivate!.answer).toBeNull();
    // A late double tap on the first duel does not spill into the second.
    expect(
      errorOf(s, pid(0), { type: 'submit', answer: { kind: 'text', text: 'again' }, duel: 0 }),
    ).not.toBe('ok');
    expect(
      errorOf(s, pid(1), { type: 'submit', answer: { kind: 'text', text: 'not mine' }, duel: 1 }),
    ).toBe('You are not writing for this one.');
    s = write(s, pid(0), 'second answer');
    expect(game.getPlayerView(s, pid(0)).duelTurn).toBeNull();
    s = write(write(s, pid(1), 'b'), pid(2), 'c');
    expect(s.phase).toBe('duel');
    expect(creative(s).answers.map((a) => a.text)).toContain('first answer');
    s = timeout(timeout(s));
    expect(creative(s).answers.map((a) => a.text)).toContain('second answer');
  });

  it('never stall when nobody writes', () => {
    let s = atDuel(THREE, [9, 9, 9, 9, 9, 9], 8);
    s = timeout(s);
    for (let i = 0; i < 3; i++) {
      expect(s.phase).toBe('duel');
      expect(s.timer.durationMs).toBe(6_000);
      s = timeout(s);
    }
    expect(s.phase).toBe('repair');
    expect(chronons(s).slice(0, 6)).toEqual([9, 9, 9, 9, 9, 9]);
  });
});

describe('Showdown', () => {
  it.each([3, 8, 20])('pits two of %i players and lets the rest vote', (n) => {
    const t = atRealMission(explainItToMission, n);
    t.s = edit(t.s, (d) => {
      d.duels = [{ challengerId: pid(0), targetId: pid(1) }];
      d.contestants[1]!.chronons = 10;
    });
    t.finish();
    t.write(pid(0), 'better');
    t.write(pid(1), 'worse');
    expect(t.waiting()).toHaveLength(n - 2);
    const winner = (t.s.mission!.data as CreativeState).answers[0]!.id;
    for (const id of t.waiting()) t.vote(id, [winner]);
    t.expire();
    // The empty mission paid nothing, so only the stake moved.
    expect(chronons(t.s)).toEqual(padded([6, 4], n, 0));
    expect(t.s.contestants[0]!.stats.votes).toBe(n - 2);
  });
});

describe('the duel cap', () => {
  const DUEL_SPACES = ['dinosaur-7', 'baghdad-2', 'medieval-4', 'wildwest-2', 'egypt-6'];

  function land(count: number, landers: number, seed = 99): TimecrewState {
    const plan = Object.fromEntries(
      Array.from({ length: landers }, (_, i) => [i, DUEL_SPACES[i % DUEL_SPACES.length]!]),
    );
    return jumpTo(newGame(count, {}, 1, game), { land: plan }, seed);
  }

  it.each([
    [3, 3],
    [8, 5],
    [8, 8],
    [20, 14],
  ])('asks at most 3 of %i players with %i on Duel spaces', (count, landers) => {
    const s = land(count, landers);
    const asked = s.choices.map((c) => c.contestantId);
    expect(asked).toHaveLength(Math.min(3, landers));
    const { results } = eventsOf(s, 'batch').find((b) => b.space === 'duel')!;
    expect(results).toHaveLength(landers);
    for (const r of results) {
      const consoled = !asked.includes(r.contestantId);
      expect(r.delta).toBe(consoled ? 3 : undefined);
      expect(s.contestants.find((c) => c.id === r.contestantId)!.chronons).toBe(consoled ? 3 : 0);
    }
    // Silent challengers still get opponents, and only three duels run.
    const next = timeout(timeout(s));
    expect(next.duels).toHaveLength(Math.min(3, landers));
  });

  it('picks which three at random', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      for (const choice of land(8, 6, seed).choices) seen.add(choice.contestantId);
    }
    expect(seen.size).toBe(6);
  });

  it('still lets the consoled play the mission', () => {
    const s = timeout(timeout(land(8, 6)));
    expect(s.phase).toBe('mission');
    expect(game.waitingOn!(s)).toHaveLength(8);
  });
});

describe('host skip', () => {
  const skip = (s: TimecrewState) => act(s, ROOM_ACTOR, { type: 'skip' });
  const same = (a: TimecrewState, b: TimecrewState) => {
    expect(a.phase).toBe(b.phase);
    expect(a.mission).toEqual(b.mission);
    expect(a.duelMissions).toEqual(b.duelMissions);
    expect(a.contestants).toEqual(b.contestants);
  };

  it('ends each duel stage exactly as its timer would', () => {
    let s = write(atDuel([[pid(0), pid(1)]], [0, 10, 0, 0]), pid(0), 'mine');
    expect(s.phase).toBe('duelWrite');
    same(skip(s), timeout(s));
    s = timeout(s);
    expect(s.phase).toBe('duel');
    same(skip(s), timeout(s));
  });

  it('comes from the room only, and only in a mission or duel', () => {
    const s = atMission(4);
    expect(errorOf(s, pid(0), { type: 'skip' })).toBe(theme.errors.roomOnly);
    expect(errorOf(newGame(4), ROOM_ACTOR, { type: 'skip' })).toBe(theme.errors.wrongPhase);
  });

  it('moves a mission from writing to voting, and a ballot to its reveal', () => {
    let s = atMission(4);
    const stage = creative(s).stage;
    expect(stage).toBe('write');
    s = write(write(write(s, pid(0), 'a'), pid(1), 'b'), pid(2), 'c');
    same(skip(s), timeout(s));
    s = skip(s);
    expect(creative(s).stage).not.toBe('write');
    const after = skip(s);
    same(after, timeout(s));
  });
});
