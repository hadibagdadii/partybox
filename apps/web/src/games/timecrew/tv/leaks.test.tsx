/**
 * The TV never shows what it must not: no answer text while players write, no author before the
 * tally, and no correct answer before the reveal. Plays real engine games at 4, 11 and 19 players,
 * solo and in crews, with a unique secret in every answer, and renders the TV for every state of
 * every mission and duel.
 */
import type { LobbyView } from '@partybox/shared';
import { createRng, timecrewModule, type TimecrewState } from '@partybox/timecrew/testing';
import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import { cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TimecrewTv } from '../TimecrewTv';

vi.mock('../../../lib/socket', () => ({ getSocket: () => ({ emit: () => undefined }) }));

const sizes = {
  clientWidth: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth'),
  clientHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight'),
};
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 1920,
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 1080,
  });
});
afterAll(() => {
  if (sizes.clientWidth)
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', sizes.clientWidth);
  if (sizes.clientHeight)
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', sizes.clientHeight);
});
afterEach(cleanup);

const NAME = (i: number) => `Agent${String.fromCharCode(65 + i)}x`;

const room = (n: number): LobbyView => ({
  code: 'LEAK',
  gameId: 'timecrew',
  gameName: theme.title,
  minPlayers: 3,
  maxPlayers: 20,
  phase: 'playing',
  players: Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: NAME(i),
    isVip: i === 0,
    isBot: false,
    connected: true,
    awayLong: false,
  })),
  tutorial: null,
  options: null,
});

/** Every state of a game, with each typed answer replaced by a secret nobody else could write. */
function* secretGame(n: number, mode: 'solo' | 'crews', seed: number, rounds: number) {
  const rng = createRng(seed);
  const m = timecrewModule;
  let s: TimecrewState = m.createInitialState(
    Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: NAME(i) })),
    rng,
    { ...m.defaultOptions!, rounds: 8, mode },
  );
  let now = 0;
  let secret = 0;
  const secrets: string[] = [];
  yield { s, secrets };
  for (let step = 0; !m.isOver(s) && s.round <= rounds; step++) {
    if (step > 20_000) throw new Error('runaway game');
    const waiting = m.waitingOn!(s);
    let move;
    if (waiting.length > 0 && rng.int(12) > 0) {
      const playerId = waiting[rng.int(waiting.length)]!;
      const actions = m.legalActions!(s, playerId);
      let action = actions[rng.int(actions.length)]!;
      if (action.type === 'submit' && action.answer.kind === 'text') {
        const text = `zq secret ${(secret += 1)}`;
        secrets.push(text);
        action = { ...action, answer: { kind: 'text', text } };
      }
      move = { playerId, action };
    } else {
      move = m.clock!.tick((now += 100_000));
    }
    const result = m.reduce(s, move, rng);
    if (!result.ok) throw new Error(result.error.message);
    if (result.state !== s) {
      s = result.state;
      yield { s, secrets };
    }
  }
}

const stageOf = (v: TimecrewHostView) => (v.mission?.view ?? v.duel?.view)?.stage ?? null;

function check(
  container: HTMLElement,
  view: TimecrewHostView,
  s: TimecrewState,
  secrets: string[],
) {
  const stage = stageOf(view);
  const text = container.textContent ?? '';
  const writing = view.phase === 'duelWrite' || stage === 'write' || stage === 'crewPick';
  if (writing) {
    // Nothing anyone wrote is on screen while they write or crews pick.
    for (const secret of secrets) expect(text, `${view.phase}/${stage}`).not.toContain(secret);
  }
  const revealed = stage === 'reveal' || stage === 'done';
  if (!revealed) {
    expect(container.querySelector('[data-author]'), `author at ${stage}`).toBeNull();
    expect(container.querySelector('[data-truth]'), `truth at ${stage}`).toBeNull();
    expect(container.querySelector('[data-stamp]'), `stamp at ${stage}`).toBeNull();
    expect(container.querySelector('[data-fooled]'), `fooled at ${stage}`).toBeNull();
    // No author's name on any answer on screen.
    for (const slip of container.querySelectorAll('[data-slip]')) {
      for (let i = 0; i < view.players.length; i++) expect(slip.textContent).not.toContain(NAME(i));
      for (const c of view.contestants) expect(slip.textContent).not.toContain(c.name);
    }
    // Brain solutions live only in the state until the reveal.
    const data = s.mission?.data as { solution?: { when?: Record<string, string> } } | undefined;
    for (const when of Object.values(data?.solution?.when ?? {})) {
      expect(text).not.toContain(when);
    }
  }
}

describe('the TV keeps every secret', () => {
  const cases: [number, 'solo' | 'crews'][] = [
    [4, 'solo'],
    [11, 'solo'],
    [19, 'solo'],
    [11, 'crews'],
    [19, 'crews'],
  ];
  it.each(cases)(
    '%i players, %s',
    (n, mode) => {
      const r = room(n);
      let rendered: ReturnType<typeof render> | null = null;
      let missions = 0;
      let slipsSeen = 0;
      let secretsWritten = 0;
      for (const { s, secrets } of secretGame(n, mode, 7 + n, 4)) {
        if (!['mission', 'duelWrite', 'duel'].includes(s.phase)) continue;
        const view = timecrewModule.getHostView(s);
        if (rendered) rendered.rerender(<TimecrewTv room={r} game={view} hideAnswer={vi.fn()} />);
        else rendered = render(<TimecrewTv room={r} game={view} hideAnswer={vi.fn()} />);
        check(rendered.container, view, s, secrets);
        missions += 1;
        if (rendered.container.querySelector('[data-slip]')) slipsSeen += 1;
        secretsWritten = secrets.length;
      }
      expect(missions).toBeGreaterThan(5);
      // The checks above had something to check: answers did reach the screen, and secrets were written.
      expect(slipsSeen).toBeGreaterThan(0);
      expect(secretsWritten).toBeGreaterThan(0);
    },
    120_000,
  );
});
