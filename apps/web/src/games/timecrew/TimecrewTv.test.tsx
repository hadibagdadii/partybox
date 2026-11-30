import type { LobbyView } from '@partybox/shared';
import { ITEM_IDS, theme } from '@partybox/timecrew';
import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { engineViews } from './board/engine-views.testkit';
import { GUS_MOODS } from './Gus';
import { moodFor, TimecrewTv } from './TimecrewTv';

const onBoard = (phase: string) =>
  ['paradox', 'roll', 'boost', 'forks', 'resolve', 'choices', 'repair'].includes(phase);

vi.mock('../../lib/socket', () => ({ getSocket: () => ({ emit: () => undefined }) }));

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

const room = (n: number): LobbyView => ({
  code: 'TIME',
  gameId: 'timecrew',
  gameName: theme.title,
  minPlayers: 3,
  maxPlayers: 20,
  phase: 'playing',
  players: Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    isVip: i === 0,
    isBot: false,
    connected: true,
    awayLong: false,
  })),
  tutorial: null,
  options: null,
});

describe('Time Repair Crew TV', () => {
  it.each([4, 20])('draws the board, GUS and the standings for %i players through a game', (n) => {
    const views = engineViews(n, 2, 2);
    const { rerender } = render(<TimecrewTv room={room(n)} game={views[0]} hideAnswer={vi.fn()} />);
    const seen = new Set<string>();
    for (const view of views) {
      rerender(<TimecrewTv room={room(n)} game={view} hideAnswer={vi.fn()} />);
      expect(screen.getByTestId('timecrew-board')).toBeTruthy();
      expect(screen.getAllByRole('img', { name: /^GUS/ }).length).toBeGreaterThan(0);
      if (onBoard(view.phase)) {
        const standings = screen.getByRole('list', { name: theme.screens.standings });
        expect(standings.querySelectorAll('li')).toHaveLength(n);
      } else if (view.phase !== 'audit' && view.phase !== 'over') {
        expect(screen.getByTestId('mission-stage')).toBeTruthy();
      }
      // The board side never names an item: who holds what is private.
      const board = screen.getByTestId('timecrew-board').textContent ?? '';
      for (const item of ITEM_IDS) expect(board).not.toContain(theme.items[item].name);
      seen.add(view.phase);
    }
    expect(seen.has('roll')).toBe(true);
    expect(seen.has('mission')).toBe(true);
  });

  it('hands the stage to the mission, named, with no debug panel', () => {
    const views = engineViews(4, 2, 1);
    const mission = views.find((v) => v.phase === 'mission')!;
    render(<TimecrewTv room={room(4)} game={mission} hideAnswer={vi.fn()} />);
    const stage = screen.getByTestId('mission-stage');
    const id = stage.getAttribute('data-mission') as keyof typeof theme.missions;
    expect(stage.textContent).toContain(theme.missions[id].name);
    expect(screen.queryByText(theme.screens.endGame)).toBeNull();
  });

  it('gives GUS a mood for every kind of moment', () => {
    expect(GUS_MOODS).toContain(moodFor(null, 'roll'));
    expect(moodFor(null, 'over')).toBe('proud');
  });
});
