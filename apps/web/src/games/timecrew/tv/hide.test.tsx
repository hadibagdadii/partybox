/**
 * Host controls from the TV: tap an answer during a ballot, the pick list or a reveal, confirm,
 * and it is hidden; cancel leaves it. Skip, end game and new room each ask first.
 */
import type { LobbyView } from '@partybox/shared';
import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import { playStates, timecrewModule } from '@partybox/timecrew/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TimecrewTv } from '../TimecrewTv';

vi.mock('../../../lib/socket', () => ({ getSocket: () => ({ emit: () => undefined }) }));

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
afterEach(cleanup);

const room = (n: number): LobbyView => ({
  code: 'HIDE',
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

/** The first host view of a game at a mission stage matching `want`. */
function viewAt(want: (stage: string, missionId: string) => boolean, n = 6): TimecrewHostView {
  for (let seed = 1; seed < 40; seed++) {
    for (const s of playStates({ players: n, mode: 'solo', seed, rounds: 8 })) {
      const v = timecrewModule.getHostView(s);
      const m = v.mission ?? (v.duel ? { id: 'showdown', view: v.duel.view } : null);
      if (m && want(m.view.stage, m.id)) return v;
    }
  }
  throw new Error('no such stage');
}

const tv = (view: TimecrewHostView, props: Record<string, unknown> = {}) =>
  render(
    <MemoryRouter>
      <TimecrewTv room={room(view.players.length)} game={view} {...props} />
    </MemoryRouter>,
  );

describe('hiding an answer from the TV', () => {
  const stages: [string, (stage: string, id: string) => boolean][] = [
    ['a ballot', (stage) => stage === 'ballot'],
    ["Fake History's pick list", (stage) => stage === 'pick'],
    [
      'a reveal',
      (stage, id) =>
        stage === 'reveal' &&
        id !== 'fakeHistory' &&
        !['timelineSort', 'estimate', 'realOrRemix', 'anachronismHunt'].includes(id),
    ],
  ];
  it.each(stages)(
    'hides a tapped answer in %s after confirming, and not after cancel',
    (_, want) => {
      const view = viewAt(want);
      const hideAnswer = vi.fn();
      const { container } = tv(view, { hideAnswer });
      const first = () => container.querySelector<HTMLButtonElement>('[data-answer-id]');
      expect(first()).not.toBeNull();
      const id = first()!.dataset.answerId;

      fireEvent.click(first()!);
      fireEvent.click(
        within(screen.getByRole('alertdialog', { name: theme.tv.hideConfirm })).getByText(
          theme.tv.cancel,
        ),
      );
      expect(hideAnswer).not.toHaveBeenCalled();

      fireEvent.click(first()!);
      fireEvent.click(
        within(screen.getByRole('alertdialog', { name: theme.tv.hideConfirm })).getByText(
          theme.tv.hide,
        ),
      );
      expect(hideAnswer).toHaveBeenCalledWith(id);
    },
  );

  it('offers nothing to hide while players write', () => {
    const view = viewAt((stage) => stage === 'write');
    const { container } = tv(view, { hideAnswer: vi.fn() });
    expect(container.querySelector('[data-answer-id]')).toBeNull();
  });
});

describe('the gear menu', () => {
  it.each([
    ['skip', theme.tv.skip, theme.tv.skipConfirm, 'skipStage'],
    ['end', theme.tv.endGame, theme.tv.endConfirm, 'endGame'],
    ['new room', theme.tv.newRoom, theme.tv.newRoomConfirm, 'newRoom'],
  ])('asks before %s', (_, label, question, prop) => {
    const view = viewAt((stage) => stage === 'write');
    const action = vi.fn();
    tv(view, { [prop]: action });
    fireEvent.click(screen.getByRole('button', { name: theme.tv.settings }));
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(action).not.toHaveBeenCalled();
    const dialog = screen.getByRole('alertdialog', { name: question });
    fireEvent.click(within(dialog).getByRole('button', { name: label }));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('offers skip only while a mission or duel runs', () => {
    const view = viewAt((stage) => stage === 'write');
    const onBoard = { ...view, phase: 'roll' as const, mission: null };
    tv(onBoard, { skipStage: vi.fn() });
    fireEvent.click(screen.getByRole('button', { name: theme.tv.settings }));
    expect(screen.queryByRole('button', { name: theme.tv.skip })).toBeNull();
  });

  it('keeps New room off the standings: only in the menu', () => {
    const view = { ...viewAt((stage) => stage === 'write'), phase: 'roll' as const, mission: null };
    tv(view, { newRoom: vi.fn() });
    const standings = screen.getByRole('list', { name: theme.screens.standings });
    expect(within(standings).queryByText(theme.tv.newRoom)).toBeNull();
    expect(screen.queryByRole('button', { name: theme.tv.newRoom })).toBeNull();
  });
});
