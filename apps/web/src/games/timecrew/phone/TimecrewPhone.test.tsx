import type { LobbyView } from '@partybox/shared';
import { theme, type ClientAction, type TimecrewPlayerView } from '@partybox/timecrew/client';
import { playStates, timecrewModule } from '@partybox/timecrew/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drafts } from '../../../lib/storage';
import { memoryStorage } from '../../../test/memory-storage';
import type { ActResult } from '../../registry';
import { drag } from './drag-sort.testkit';
import { fixture, fixtures, type Variant } from './fixtures.testkit';
import { pickScreen, SCREEN_IDS, type ScreenId } from './screen';
import { Boost, Challenge, Fork, Repair, Roll, Shop } from './screens/Board';
import { Estimate, Hunt, Remix, Sort } from './screens/Brain';
import { FakePick, Vote } from './screens/Voting';
import { CrewPick, Write } from './screens/Writing';
import { TimecrewPhone } from './TimecrewPhone';
import type { ScreenProps } from './types';

vi.mock('../../../lib/socket', () => ({ getSocket: () => ({ emit: () => undefined }) }));

const room: LobbyView = {
  code: 'BCDF',
  gameId: 'timecrew',
  gameName: theme.title,
  minPlayers: 3,
  maxPlayers: 20,
  phase: 'playing',
  players: [],
  tutorial: null,
  options: null,
};

let seatN = 0;
function renderPhone(view: TimecrewPlayerView, seatKey = `test:${++seatN}`) {
  const act = vi.fn<(action: unknown) => Promise<ActResult>>(async () => ({ ok: true }));
  const ui = (v: TimecrewPlayerView) => (
    <TimecrewPhone
      room={room}
      you={{ id: v.you?.playerId ?? 'x', name: 'x', isVip: false }}
      game={v}
      act={act}
      seatKey={seatKey}
      reset={null}
      playAgain={null}
    />
  );
  const result = render(ui(view));
  return { ...result, act, seatKey, rerender: (v: TimecrewPlayerView) => result.rerender(ui(v)) };
}

const shownScreen = (container: HTMLElement) =>
  container.querySelector('[data-screen]')?.getAttribute('data-screen');

let store = memoryStorage();
beforeEach(() => {
  store = memoryStorage();
  vi.stubGlobal('localStorage', store);
});
afterEach(() => vi.unstubAllGlobals());
afterEach(cleanup);

describe('Time Repair Crew phone screens', () => {
  const ids = SCREEN_IDS.filter((id) => id !== 'notSeated');

  it.each(ids)('renders %s from a real game', (id) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = renderPhone(fixture(id));
    expect(shownScreen(container)).toBe(id);
    expect(screen.getByTestId('your-pawn')).toBeTruthy();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('tells a phone that is not in the game so', () => {
    const { container } = renderPhone({ ...fixture('waiting'), you: null, legalActions: [] });
    expect(shownScreen(container)).toBe('notSeated');
    expect(screen.getByText(theme.phone.notSeated)).toBeTruthy();
  });
});

/**
 * Clicks every enabled button once, looking again after each click so pickers that open get
 * clicked too. Clear and Back are skipped: they only undo what came before.
 */
function pressEverything(container: HTMLElement) {
  const skip: string[] = [theme.phone.clear, theme.phone.cancel];
  const clicked = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const next = within(container)
      .queryAllByRole('button')
      .find((b) => {
        const key = `${b.getAttribute('aria-label') ?? ''}|${b.textContent ?? ''}`;
        return (
          !(b instanceof HTMLButtonElement && b.disabled) &&
          !skip.includes(b.textContent ?? '') &&
          !clicked.has(key)
        );
      });
    if (!next) return;
    clicked.add(`${next.getAttribute('aria-label') ?? ''}|${next.textContent ?? ''}`);
    fireEvent.click(next);
  }
}

const BOARD: [ScreenId, ComponentType<ScreenProps>][] = [
  ['roll', Roll],
  ['boost', Boost],
  ['fork', Fork],
  ['shop', Shop],
  ['challenge', Challenge],
  ['repair', Repair],
];
const MISSION: [ScreenId, ComponentType<ScreenProps>][] = [
  ['write', Write],
  ['crewPick', CrewPick],
  ['vote', Vote],
  ['fakePick', FakePick],
  ['sort', Sort],
  ['estimate', Estimate],
  ['remix', Remix],
  ['hunt', Hunt],
];

function renderScreen(Screen: ComponentType<ScreenProps>, view: TimecrewPlayerView) {
  const send = vi.fn<ScreenProps['send']>(async () => ({ ok: true }));
  const result = render(
    <Screen view={view} send={send} busy={false} draftKey={(k) => `test:draft:1:${k}`} />,
  );
  return { ...result, send };
}

const sent = (send: ReturnType<typeof vi.fn>) => send.mock.calls.map((c) => c[0] as ClientAction);

describe('only legal actions render', () => {
  it.each(BOARD)('%s sends nothing but its legal actions', (id, Screen) => {
    const view = fixture(id);
    const { container, send } = renderScreen(Screen, view);
    pressEverything(container);
    const actions = sent(send);
    expect(actions.length).toBeGreaterThan(0);
    for (const a of actions) expect(view.legalActions).toContainEqual(a);
  });

  it.each(MISSION)('%s sends only the kinds of action that are legal', (id, Screen) => {
    const view = fixture(id);
    const { container, send } = renderScreen(Screen, view);
    pressEverything(container);
    const actions = sent(send);
    expect(actions.length).toBeGreaterThan(0);
    for (const a of actions) {
      const same = view.legalActions.filter((l) => l.type === a.type);
      expect(same.length).toBeGreaterThan(0);
      if (a.type === 'submit') {
        const template = same.find((l) => l.type === 'submit' && l.answer.kind === a.answer.kind);
        expect(template?.type === 'submit' && template.duel).toBe(a.duel);
      }
      if (a.type === 'crewPick') expect(view.legalActions).toContainEqual(a);
    }
  });

  it.each([...BOARD, ...MISSION])('%s offers nothing when nothing is legal', (id, Screen) => {
    const { container, send } = renderScreen(Screen, { ...fixture(id), legalActions: [] });
    pressEverything(container);
    expect(send).not.toHaveBeenCalled();
  });

  it('routes to a screen by legal actions alone', () => {
    const view = fixture('roll');
    expect(pickScreen(view)).toBe('roll');
    expect(pickScreen({ ...view, legalActions: [] })).toBe('waiting');
  });
});

describe('voting', () => {
  it.each<Variant>(['voteOwn', 'fakeOwn'])(
    'marks your own answer and never votes for it (%s)',
    (v) => {
      const view = fixture(v);
      const Screen = v === 'voteOwn' ? Vote : FakePick;
      const { container, send } = renderScreen(Screen, view);
      const label = view.mode === 'crews' ? theme.phone.yourCrews : theme.phone.yours;
      const tags = screen.getAllByText(label);
      expect(tags.length).toBeGreaterThan(0);
      for (const tag of tags) {
        const row = tag.closest('[aria-disabled="true"]');
        expect(row).toBeTruthy();
        expect(row!.closest('button')).toBeNull();
        fireEvent.click(row!);
      }
      expect(send).not.toHaveBeenCalled();
      pressEverything(container);
      const own = (view.missionPrivate?.ownIds ?? []) as string[];
      for (const a of sent(send)) {
        if (a.type === 'vote') for (const id of a.answerIds) expect(own).not.toContain(id);
      }
    },
  );

  it('hands out at most 3 stars in the gallery', () => {
    const view = fixture('voteGallery');
    const { send } = renderScreen(Vote, view);
    const stars = screen.queryAllByRole('button', { pressed: false });
    for (const b of stars) fireEvent.click(b);
    const last = sent(send)
      .filter((a) => a.type === 'vote')
      .at(-1);
    expect(last?.type === 'vote' && last.answerIds.length).toBeLessThanOrEqual(3);
    expect(screen.getByText(theme.phone.starsLeft(0))).toBeTruthy();
  });

  it('shows head-to-head matchups as a pick of one', () => {
    const view = fixture('voteMatchup');
    renderScreen(Vote, view);
    expect(screen.getByText(theme.phone.voteTitle)).toBeTruthy();
  });

  it('shows the same calm screen to everyone with nothing to vote on', () => {
    let checked = 0;
    for (const s of playStates({ players: 7, mode: 'solo', seed: 3 })) {
      if (checked >= 3) break;
      const views = s.players.map(
        (p) => timecrewModule.getPlayerView(s, p.id) as TimecrewPlayerView,
      );
      const idle = views.filter((v) => pickScreen(v) === 'votesInProgress');
      if (idle.length < 2) continue;
      const html = idle.map((v) => {
        const { container, unmount } = renderPhone(v);
        const out = container.querySelector('[data-testid="votes-in-progress"]')!.outerHTML;
        unmount();
        return out;
      });
      expect(new Set(html).size).toBe(1);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('Timeline Sort', () => {
  it('reorders by dragging a handle with touch events, and sends that order', () => {
    const view = fixture('sort');
    const { send } = renderScreen(Sort, view);
    const before = screen.getAllByTestId('sort-row').map((r) => r.textContent);
    drag(0, 2);
    const after = screen.getAllByTestId('sort-row').map((r) => r.textContent);
    expect(after).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
    fireEvent.click(screen.getByRole('button', { name: theme.phone.send }));
    const submit = sent(send)[0];
    const tiles = (view.mission!.view.puzzle as { tiles: { id: string; label: string }[] }).tiles;
    const ids = after.map((text) => tiles.find((t) => text?.includes(t.label))!.id);
    expect(submit).toEqual(
      expect.objectContaining({ type: 'submit', answer: { kind: 'order', ids } }),
    );
  });
});

describe('drafts', () => {
  it('keep a half-typed answer through a refresh, and drop it once sent', async () => {
    const view = fixture('write');
    const first = renderPhone(view);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'half a thought' } });
    first.unmount();
    const again = renderPhone(view, first.seatKey);
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('half a thought');
    fireEvent.click(screen.getByRole('button', { name: theme.phone.send }));
    await vi.waitFor(() => expect(again.act).toHaveBeenCalled());
    await vi.waitFor(() => expect(store.keys().filter((k) => k.includes(':draft:'))).toEqual([]));
  });

  it('are all cleared when the game ends', () => {
    const view = fixture('write');
    const phone = renderPhone(view);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'unsent' } });
    localStorage.setItem('other-seat:draft:1:x', 'keep me');
    expect(store.keys().some((k) => k.startsWith(`${phone.seatKey}:draft:`))).toBe(true);
    phone.rerender({ ...fixture('over') });
    expect(store.keys().some((k) => k.startsWith(`${phone.seatKey}:draft:`))).toBe(false);
    expect(localStorage.getItem('other-seat:draft:1:x')).toBe('keep me');
  });

  it('from earlier rounds are deleted on mount', () => {
    const seatKey = 'seat:prune';
    for (const round of [1, 2, 3, 4, 5]) drafts.set(drafts.key(seatKey, round, 's:text'), 'x');
    renderPhone({ ...fixture('waiting'), round: 5 }, seatKey);
    const left = store.keys().filter((k) => k.startsWith(`${seatKey}:draft:`));
    expect(left).toEqual([drafts.key(seatKey, 5, 's:text')]);
  });
});

describe('status strip and waiting', () => {
  it('shows your crew, its members, and who rolls', () => {
    const view = fixture('crewStrip');
    renderPhone(view);
    const me = view.contestants.find((c) => c.id === view.you!.contestantId)!;
    expect(screen.getByText(me.name)).toBeTruthy();
    const strip = screen.getByLabelText(theme.phone.you);
    for (const id of me.memberIds.filter((m) => m !== view.you!.playerId)) {
      const name = view.players.find((p) => p.id === id)!.name;
      expect(strip.textContent).toContain(name);
    }
    const roller = view.players.find((p) => p.id === me.rollerId)!.name;
    expect(strip.textContent).toContain(
      view.you!.isRoller ? theme.phone.youRollThisRound : theme.phone.rollsThisRound(roller),
    );
  });

  it("gives a crew's roller the roll", () => {
    const view = fixture('crewRollerRoll');
    expect(view.you!.isRoller).toBe(true);
    const { container } = renderPhone(view);
    expect(shownScreen(container)).toBe('roll');
    expect(screen.getByText(theme.phone.youRollThisRound)).toBeTruthy();
  });

  it('names who the game is waiting on, or counts them when there are many', () => {
    const view = fixture('waiting');
    const others = view.players.filter((p) => p.id !== view.you!.playerId);
    renderPhone({ ...view, waitingOn: others.slice(0, 2).map((p) => p.id) });
    expect(screen.getByTestId('waiting-on').textContent).toBe(
      theme.phone.waitingOn(
        others
          .slice(0, 2)
          .map((p) => p.name)
          .join(', '),
      ),
    );
    cleanup();
    renderPhone({ ...view, waitingOn: others.slice(0, 4).map((p) => p.id) });
    expect(screen.getByTestId('waiting-on').textContent).toBe(theme.phone.waitingOnMany(4));
    cleanup();
    renderPhone({ ...view, waitingOn: [] });
    expect(screen.getByTestId('waiting-on').textContent).toBe(theme.phone.waitingOnClock);
  });

  it('has a fixture for every screen', () => {
    const found = fixtures();
    for (const id of SCREEN_IDS) if (id !== 'notSeated') expect(found.has(id)).toBe(true);
  });
});
