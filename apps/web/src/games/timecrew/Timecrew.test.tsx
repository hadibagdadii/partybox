import { createRng, type LobbyView } from '@partybox/shared';
import { theme, timecrewModule, type TimecrewState } from '@partybox/timecrew';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OptionsPanel } from '../../components/OptionsPanel';
import { timecrewOptionFields } from './options';
import { TimecrewDebugHost } from './TimecrewDebugHost';
import { TimecrewDebugPlayer } from './TimecrewDebugPlayer';
import { TimecrewLobbyExtras } from './TimecrewLobbyExtras';

vi.mock('../../lib/socket', () => ({ getSocket: () => ({ emit: () => undefined }) }));

afterEach(cleanup);

const seats = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `Player ${i}` }));

const room = (options: Record<string, unknown> | null = null): LobbyView => ({
  code: 'BCDF',
  gameId: 'timecrew',
  gameName: theme.title,
  minPlayers: 3,
  maxPlayers: 20,
  phase: 'lobby',
  players: seats.map((s) => ({
    ...s,
    isVip: s.id === 'p0',
    isBot: false,
    connected: true,
    awayLong: false,
  })),
  tutorial: null,
  options,
});

describe('Time Repair Crew lobby', () => {
  it('asks before turning spicy on, and sends the confirmation with it', () => {
    const onChange = vi.fn();
    render(
      <OptionsPanel
        fields={timecrewOptionFields}
        values={{ rounds: 12, mode: 'solo', tone: 'family' }}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: '8' }));
    expect(onChange).toHaveBeenLastCalledWith({ rounds: 8 });

    const spicy = screen.getByRole('radio', { name: theme.tones.spicy.name });
    fireEvent.click(spicy);
    expect(screen.getByRole('alertdialog', { name: theme.adultConfirm })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: theme.lobby.confirmNo }));
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.click(spicy);
    fireEvent.click(screen.getByRole('button', { name: theme.lobby.confirmYes }));
    expect(onChange).toHaveBeenLastCalledWith({ tone: 'spicy', adultsConfirmed: true });
  });

  it('shows the 18+ badge, the crews and a reshuffle button', () => {
    const reshuffle = vi.fn();
    const crews = [
      ['p0', 'p1'],
      ['p2', 'p3'],
      ['p4', 'p5', 'p6'],
    ];
    render(
      <TimecrewLobbyExtras
        room={room({ mode: 'crews', tone: 'spicy', crews })}
        reshuffle={reshuffle}
      />,
    );
    expect(screen.getByText(theme.adultBadge)).toBeTruthy();
    expect(screen.getByText('Player 4 · Player 5 · Player 6')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: theme.lobby.reshuffle }));
    expect(reshuffle).toHaveBeenCalled();
  });
});

/**
 * Plays a whole game with random legal moves, rendering the TV and one phone at every step, so
 * each mini game and phase goes through the plain screens.
 */
function walk(mode: 'solo' | 'crews', seed: number, see: (s: TimecrewState) => void) {
  const rng = createRng(seed);
  const module = timecrewModule;
  let s = module.createInitialState(seats, rng, { ...module.defaultOptions!, rounds: 8, mode });
  let now = 0;
  for (let step = 0; !module.isOver(s); step++) {
    expect(step).toBeLessThan(3000);
    see(s);
    const waiting = module.waitingOn!(s);
    const move =
      waiting.length > 0 && rng.int(10) > 0
        ? (() => {
            const playerId = waiting[rng.int(waiting.length)]!;
            const actions = module.legalActions!(s, playerId);
            return { playerId, action: actions[rng.int(actions.length)]! };
          })()
        : module.clock!.tick((now += 100_000));
    const result = module.reduce(s, move, rng);
    if (!result.ok) throw new Error(result.error.message);
    s = result.state;
  }
  see(s);
}

describe('Time Repair Crew debug screens', () => {
  for (const mode of ['solo', 'crews'] as const) {
    it(`renders every step of a ${mode} game`, () => {
      const phases = new Set<string>();
      let sawParadox = false;
      walk(mode, 4, (s) => {
        // One render per distinct screen is plenty, and keeps the test quick.
        const view = timecrewModule.getHostView(s);
        const key = `${view.phase}:${view.mission?.id}:${view.mission?.view.stage}:${view.duel?.view.stage}`;
        if (phases.has(key)) return;
        phases.add(key);
        const props = { room: room(), act: vi.fn(), seatKey: 'k', reset: null, playAgain: null };
        render(<TimecrewDebugHost room={room()} game={view} hideAnswer={vi.fn()} />);
        const paradox = view.log.find((e) => e.type === 'paradox');
        if (view.phase === 'paradox' && paradox?.type === 'paradox') {
          const { name } = theme.paradoxEvents[paradox.event];
          expect(screen.getByText(new RegExp(`^${name}:`))).toBeTruthy();
          sawParadox = true;
        }
        for (const p of seats) {
          render(
            <TimecrewDebugPlayer
              {...props}
              you={{ id: p.id, name: p.name, isVip: false }}
              game={timecrewModule.getPlayerView(s, p.id)}
            />,
          );
        }
        cleanup();
      });
      expect(phases.size).toBeGreaterThan(15);
      expect(sawParadox).toBe(true);
    }, 30_000);
  }

  it('sends a roll from the phone and a hide from the TV', () => {
    const rng = createRng(1);
    const s = timecrewModule.createInitialState(seats, rng);
    const act = vi.fn().mockResolvedValue({ ok: true });
    render(
      <TimecrewDebugPlayer
        room={room()}
        you={{ id: 'p0', name: 'Player 0', isVip: true }}
        game={timecrewModule.getPlayerView(s, 'p0')}
        act={act}
        seatKey="k"
        reset={null}
        playAgain={null}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: theme.screens.roll }));
    expect(act).toHaveBeenCalledWith({ type: 'roll' });
    cleanup();

    const hide = vi.fn();
    const view = {
      ...timecrewModule.getHostView(s),
      phase: 'mission',
      mission: {
        id: 'explainItTo',
        family: 'creative',
        view: {
          stage: 'ballot',
          promptText: 'Explain Wi-Fi.',
          done: [],
          groups: [{ id: 'g1', kind: 'matchup', answers: [{ id: 'a1', text: 'Air string.' }] }],
        },
      },
    };
    render(<TimecrewDebugHost room={room()} game={view} hideAnswer={hide} />);
    fireEvent.click(screen.getByRole('button', { name: theme.screens.hide('Air string.') }));
    expect(hide).toHaveBeenCalledWith('a1');
  });
});
