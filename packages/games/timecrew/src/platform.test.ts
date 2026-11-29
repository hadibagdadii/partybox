/** The hooks the room drives: timers, empty ballots, hiding, carried options and lobby crews. */
import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR } from './actions.js';
import { validCrews } from './crews.js';
import { createTimecrewModule } from './index.js';
import { defaultOptions } from './options.js';
import { newGame, pid, seats } from './test-helpers.js';
import { fixtureConfig } from './test-fixtures.js';

const module = createTimecrewModule(fixtureConfig);

describe('room hooks', () => {
  it('reports the running timer and ticks as the room, never as a seat', () => {
    const s = newGame(4, {}, 1, module);
    expect(module.clock!.timer(s)).toEqual({ seq: s.timer.seq, deadline: null });
    expect(module.clock!.tick(5)).toEqual({
      playerId: ROOM_ACTOR,
      action: { type: 'tick', now: 5 },
    });
    expect(module.clock!.timer({ ...s, phase: 'over' })).toBeNull();
  });

  it('has nothing to finish for anyone outside a ballot', () => {
    expect(module.autoActions!(newGame(4, {}, 1, module))).toEqual([]);
  });

  it('hides an answer as the room and carries the used prompts', () => {
    expect(module.hideAnswer!('a1')).toEqual({
      playerId: ROOM_ACTOR,
      action: { type: 'hideAnswer', answerId: 'a1' },
    });
    const s = { ...newGame(4, {}, 1, module), usedPromptIds: ['x', 'y'] };
    expect(module.carryOptions!(s)).toEqual({ usedPromptIds: ['x', 'y'] });
  });

  it('deals lobby crews only for crew mode with six or more, and keeps a fitting deal', () => {
    const rng = createRng(3);
    const crews = { ...defaultOptions, mode: 'crews' as const };
    const ids = Array.from({ length: 7 }, (_, i) => pid(i));
    const dealt = module.lobbyOptions!(crews, seats(7), rng, false);
    expect(validCrews(dealt.crews!, ids)).toBe(true);
    expect(module.lobbyOptions!(dealt, seats(7), rng, false)).toBe(dealt);
    const reshuffled = Array.from({ length: 5 }, () =>
      JSON.stringify(module.lobbyOptions!(dealt, seats(7), rng, true).crews),
    );
    expect(new Set([JSON.stringify(dealt.crews), ...reshuffled]).size).toBeGreaterThan(1);
    expect(module.lobbyOptions!(dealt, seats(5), rng, false).crews).toBeUndefined();
    expect(module.lobbyOptions!(defaultOptions, seats(7), rng, true).crews).toBeUndefined();
  });
});
