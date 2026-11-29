import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR, actionSchema } from './actions.js';
import { spaceAt } from './board.js';
import { dealCrews, validCrews } from './crews.js';
import { optionsSchema } from './options.js';
import { act, errorOf, game, newGame, pid, seats, timeout, until } from './test-helpers.js';

describe('options', () => {
  it('defaults to a 12 round solo family game', () => {
    expect(optionsSchema.parse({})).toEqual({
      rounds: 12,
      mode: 'solo',
      tone: 'family',
      adultsConfirmed: false,
      usedPromptIds: [],
    });
  });

  it('allows only 8, 12 or 15 rounds', () => {
    for (const rounds of [8, 12, 15])
      expect(optionsSchema.safeParse({ rounds }).success).toBe(true);
    for (const rounds of [1, 10, 16, '12']) {
      expect(optionsSchema.safeParse({ rounds }).success).toBe(false);
    }
  });

  it('needs the 18+ confirmation for spicy, and forgets it when spicy is turned off', () => {
    expect(optionsSchema.safeParse({ tone: 'spicy' }).success).toBe(false);
    const spicy = optionsSchema.parse({ tone: 'spicy', adultsConfirmed: true });
    expect(spicy.adultsConfirmed).toBe(true);
    const calmed = optionsSchema.parse({ ...spicy, tone: 'family' });
    expect(calmed.adultsConfirmed).toBe(false);
    expect(optionsSchema.safeParse({ ...calmed, tone: 'spicy' }).success).toBe(false);
  });

  it('shows the 18+ badge only for spicy', () => {
    expect(game.getHostView(newGame()).adultsOnly).toBe(false);
    const spicy = newGame(3, { tone: 'spicy', adultsConfirmed: true });
    expect(game.getHostView(spicy).adultsOnly).toBe(true);
  });
});

describe('setup', () => {
  it('seats 3 to 20 and refuses other table sizes', () => {
    expect(game.minPlayers).toBe(3);
    expect(game.maxPlayers).toBe(20);
    for (const n of [3, 20]) expect(newGame(n).contestants).toHaveLength(n);
    for (const n of [2, 21]) {
      expect(() => game.createInitialState(seats(n), createRng(1))).toThrow();
    }
  });

  it('starts everyone on the first space with nothing, rolling in round 1', () => {
    const s = newGame(5);
    expect(s).toMatchObject({ round: 1, phase: 'roll', mode: 'solo' });
    for (const c of s.contestants) {
      expect(c).toMatchObject({ spaceId: 'dinosaur-1', chronons: 0, tokens: 0, items: [] });
      expect(c.memberIds).toEqual([c.id]);
    }
    expect(game.waitingOn!(s).sort()).toEqual(s.players.map((p) => p.id).sort());
  });

  it('puts the anomaly outside the starting era', () => {
    for (let seed = 1; seed <= 40; seed++) {
      expect(spaceAt(newGame(3, {}, seed).anomaly).era).not.toBe('dinosaur');
    }
  });

  it('is the same game for the same seed', () => {
    expect(newGame(9, { mode: 'crews' }, 5)).toEqual(newGame(9, { mode: 'crews' }, 5));
  });
});

describe('crews', () => {
  it('deals at least 3 crews of 2 to 4 for every table of 6 to 20', () => {
    for (let n = 6; n <= 20; n++) {
      const ids = seats(n).map((x) => x.id);
      const crews = dealCrews(ids, createRng(n));
      expect(crews.length).toBeGreaterThanOrEqual(3);
      expect(validCrews(crews, ids)).toBe(true);
    }
  });

  it.each([6, 8, 12, 20])('shares one pawn, purse and token count at %i players', (n) => {
    const s = newGame(n, { mode: 'crews' });
    expect(s.mode).toBe('crews');
    expect(s.contestants.length).toBeLessThan(n);
    expect(s.contestants.flatMap((c) => c.memberIds).sort()).toEqual(
      seats(n)
        .map((x) => x.id)
        .sort(),
    );
    // One roll per crew.
    expect(game.waitingOn!(s)).toHaveLength(s.contestants.length);
    for (const p of s.players) {
      const crew = s.contestants.find((c) => c.id === p.contestantId)!;
      expect(crew.memberIds).toContain(p.id);
    }
  });

  it('uses the host crews when they fit the table, else deals again', () => {
    const crews = [
      [pid(0), pid(5)],
      [pid(1), pid(4)],
      [pid(2), pid(3)],
    ];
    expect(newGame(6, { mode: 'crews', crews }).contestants.map((c) => c.memberIds)).toEqual(crews);
    const stale = newGame(7, { mode: 'crews', crews });
    expect(stale.contestants.flatMap((c) => c.memberIds)).toHaveLength(7);
    expect(validCrews([[pid(0), pid(1), pid(2)]], [pid(0), pid(1), pid(2)])).toBe(false);
  });

  it('plays solo when there are fewer than 6 players', () => {
    expect(newGame(5, { mode: 'crews' }).mode).toBe('solo');
  });

  it('rotates who rolls each round', () => {
    let s = newGame(6, { mode: 'crews' });
    const crew = s.contestants[0]!;
    const seen: string[] = [];
    for (let round = 1; round <= 3; round++) {
      seen.push(game.getHostView(s).contestants[0]!.rollerId);
      const other = crew.memberIds.find((id) => id !== seen[round - 1])!;
      expect(errorOf(s, other, { type: 'roll' })).not.toBe('ok');
      s = until(timeout(s), 'repair');
      while (s.round === round) s = timeout(s);
      s = until(s, 'roll');
    }
    expect(seen).toEqual([crew.memberIds[0], crew.memberIds[1], crew.memberIds[0]]);
  });
});

describe('rejecting actions', () => {
  it('returns typed errors instead of throwing', () => {
    const s = newGame();
    expect(errorOf(s, 'stranger', { type: 'roll' })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'buy', item: 'rewind' })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'chooseFork', spaceId: 'egypt-4' })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'vote', answerIds: [], final: true })).not.toBe('ok');
    const rolled = act(s, pid(0), { type: 'roll' });
    expect(errorOf(rolled, pid(0), { type: 'roll' })).not.toBe('ok');
  });

  it('keeps tick and hide for the room', () => {
    const s = newGame();
    expect(errorOf(s, pid(0), { type: 'tick', now: 1 })).not.toBe('ok');
    expect(errorOf(s, pid(0), { type: 'hideAnswer', answerId: 'a' })).not.toBe('ok');
    expect(actionSchema.safeParse({ type: 'tick', now: 1 }).success).toBe(false);
    expect(actionSchema.safeParse({ type: 'hideAnswer', answerId: 'a' }).success).toBe(false);
    expect(errorOf(s, ROOM_ACTOR, { type: 'tick', now: -1 })).not.toBe('ok');
    expect(errorOf(s, ROOM_ACTOR, { type: 'roll' })).not.toBe('ok');
  });

  it('caps answers at 100 characters', () => {
    const answer = (n: number) => ({
      type: 'submit',
      answer: { kind: 'text', text: 'x'.repeat(n) },
    });
    expect(actionSchema.safeParse(answer(100)).success).toBe(true);
    expect(actionSchema.safeParse(answer(101)).success).toBe(false);
  });

  it('does not change the state it was given', () => {
    const s = newGame();
    const before = JSON.stringify(s);
    act(s, pid(0), { type: 'roll' });
    expect(JSON.stringify(s)).toBe(before);
  });
});
