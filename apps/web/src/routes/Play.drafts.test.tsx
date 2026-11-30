import type { LobbyView, PlayerViewMessage } from '@partybox/shared';
import { theme } from '@partybox/timecrew/client';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drafts, playerToken, playerTokenKey } from '../lib/storage';
import { memoryStorage } from '../test/memory-storage';
import { Play } from './Play';

type Handler = (...args: unknown[]) => void;
const handlers = new Map<string, Set<Handler>>();
const fakeSocket = {
  connected: true,
  on: (event: string, fn: Handler) => {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event)!.add(fn);
  },
  off: (event: string, fn: Handler) => handlers.get(event)?.delete(fn),
  emit: () => undefined,
  connect: () => undefined,
};
const fire = (event: string, ...args: unknown[]) =>
  act(() => {
    for (const fn of handlers.get(event) ?? []) fn(...args);
  });

vi.mock('../lib/socket', () => ({
  getSocket: () => fakeSocket,
  useConnected: () => true,
  useOnConnect: () => undefined,
}));

const room = (phase: LobbyView['phase']): LobbyView => ({
  code: 'BCDF',
  gameId: 'timecrew',
  gameName: theme.title,
  minPlayers: 3,
  maxPlayers: 20,
  phase,
  players: [],
  tutorial: null,
  options: null,
});
const message = (phase: LobbyView['phase']): PlayerViewMessage => ({
  room: room(phase),
  you: { id: 'p1', name: 'Ada', isVip: false },
  canStart: false,
  // The game screen is never reached in these tests: lobby, or removed.
  game: null,
});

let store = memoryStorage();
const seat = playerTokenKey('BCDF', null);

beforeEach(() => {
  store = memoryStorage();
  vi.stubGlobal('localStorage', store);
  handlers.clear();
  playerToken.set('BCDF', null, 'token');
  drafts.set(drafts.key(seat, 3, '7:-:text'), 'half typed');
  store.setItem('partybox:WXYZ:draft:3:7:-:text', 'another seat');
  render(
    <MemoryRouter initialEntries={['/play?code=BCDF']}>
      <Play />
    </MemoryRouter>,
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const seatDrafts = () => store.keys().filter((k) => k.startsWith(`${seat}:draft:`));

describe('Play clears a seat’s saved answers when its game ends', () => {
  it('keeps them while playing and drops them back in the lobby', () => {
    expect(seatDrafts()).toHaveLength(1);
    fire('player:view', message('lobby'));
    expect(seatDrafts()).toEqual([]);
    expect(store.getItem('partybox:WXYZ:draft:3:7:-:text')).toBe('another seat');
  });

  it('drops them when the player is removed', () => {
    fire('player:removed');
    expect(seatDrafts()).toEqual([]);
    expect(store.getItem('partybox:WXYZ:draft:3:7:-:text')).toBe('another seat');
  });
});
