/**
 * A phone never shows another player's authorship before the tally, or a correct answer before the
 * reveal. For real game states, the engine's leak twins change one secret each; every phone not
 * entitled to that secret must render exactly the same HTML for the state and its twin.
 */
import type { LobbyView } from '@partybox/shared';
import { theme, type TimecrewPlayerView } from '@partybox/timecrew/client';
import {
  createRng,
  leakTwins,
  playStates,
  timecrewModule,
  type GameRun,
  type LeakTwin,
  type TimecrewState,
} from '@partybox/timecrew/testing';
import { cleanup, render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from '../../../test/memory-storage';
import { TimecrewPhone } from './TimecrewPhone';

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

/** The secrets this test is about; the rest (votes, rolls, items) are the engine suite's. */
const CHECKED = [
  'correct answer',
  "Fake History's truth",
  'which option is true',
  'authorship',
  'unshown text',
  'private answers',
  'duel answers',
];
const REVEALED = ['reveal', 'done'];

interface Written {
  id: string;
  entrantId: string;
  playerId: string;
  text: string;
}
interface MissionData {
  stage?: string;
  groups?: { id: string; answerIds: string[] }[];
  entries?: Record<string, string>;
  picks?: Record<string, string>;
  entrants?: { id: string; memberIds: string[] }[];
  answers?: Written[];
  options?: { id: string; entrantIds: string[] }[];
  responses?: { playerId: string; value: unknown }[];
}
const data = (s: TimecrewState): MissionData => (s.mission?.data ?? {}) as MissionData;

const crewOf = (d: MissionData, playerId: string): string[] =>
  d.entrants?.find((e) => e.memberIds.includes(playerId))?.memberIds ?? [playerId];

/**
 * Who wrote what, swapped between two answers a voter cannot tell apart: two answers by different
 * entrants in the same ballot group, or any two while writing. (The engine's own authorship twin
 * may move answers between matchups, which changes what a voter may vote for, so it only checks
 * the TV.)
 */
function creativeAuthorTwins(s: TimecrewState): LeakTwin[] {
  const d = data(s);
  if (!d.answers || d.options || !['write', 'ballot', 'stars'].includes(d.stage ?? '')) return [];
  const live = d.answers.filter((x) => x.text !== '');
  const together = (x: Written, y: Written) =>
    d.stage === 'write' ||
    (d.groups ?? []).some((g) => g.answerIds.includes(x.id) && g.answerIds.includes(y.id));
  const pairs: [Written, Written][] = [];
  for (const x of live) {
    for (const y of live) {
      if (x.id < y.id && x.entrantId !== y.entrantId && together(x, y)) pairs.push([x, y]);
    }
  }
  return pairs.slice(0, 2).map(([x, y]) => {
    const state = structuredClone(s);
    const m = data(state);
    const a = m.answers!.find((v) => v.id === x.id)!;
    const b = m.answers!.find((v) => v.id === y.id)!;
    [a.entrantId, b.entrantId] = [b.entrantId, a.entrantId];
    [a.playerId, b.playerId] = [b.playerId, a.playerId];
    const swap = (id: string) => (id === a.id ? b.id : id === b.id ? a.id : id);
    for (const k of Object.keys(m.entries ?? {})) m.entries![k] = swap(m.entries![k]!);
    for (const k of Object.keys(m.picks ?? {})) m.picks![k] = swap(m.picks![k]!);
    return { label: 'authorship', except: null, state };
  });
}

/** Players whose own phone may show this twin's change: it is their own secret. */
function entitled(s: TimecrewState, twin: LeakTwin): string[] | null {
  if (twin.except) return twin.except;
  const a = data(s);
  const b = data(twin.state);
  if (twin.label === 'authorship') {
    // Members of every entrant whose own entries changed.
    const owned = (d: MissionData, entrantId: string) =>
      JSON.stringify([
        ...(d.answers ?? [])
          .filter((x) => x.entrantId === entrantId)
          .map((x) => x.id)
          .sort(),
        ...(d.options ?? [])
          .filter((o) => o.entrantIds.includes(entrantId))
          .map((o) => o.id)
          .sort(),
      ]);
    return (a.entrants ?? [])
      .filter((e) => owned(a, e.id) !== owned(b, e.id))
      .flatMap((e) => e.memberIds);
  }
  if (twin.label === 'unshown text') {
    return (a.answers ?? [])
      .filter((x) => b.answers?.find((y) => y.id === x.id)?.text !== x.text)
      .flatMap((x) => crewOf(a, x.playerId));
  }
  if (twin.label === 'private answers') {
    return (a.responses ?? []).map((r) => r.playerId);
  }
  return null;
}

const secretTime = (s: TimecrewState): boolean => {
  if (s.phase === 'duelWrite') return true;
  if (s.phase !== 'mission' && s.phase !== 'duel') return false;
  return !REVEALED.includes(data(s).stage ?? '');
};

function phoneHtml(s: TimecrewState, playerId: string): string {
  const view = timecrewModule.getPlayerView(s, playerId) as TimecrewPlayerView;
  const { container, unmount } = render(
    <TimecrewPhone
      room={room}
      you={{ id: playerId, name: playerId, isVip: false }}
      game={view}
      act={async () => ({ ok: true })}
      seatKey="leak"
      reset={null}
      playAgain={null}
    />,
  );
  // React's generated ids count up across renders; they say nothing about the game.
  const html = container.innerHTML.replace(/:r[0-9a-z]+:/g, ':id:');
  unmount();
  return html;
}

beforeAll(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  // Countdowns read the clock; keep it still so two renders match.
  vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
});
afterAll(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const games: GameRun[] = [
  { players: 5, mode: 'solo', seed: 21 },
  { players: 9, mode: 'crews', seed: 22 },
  { players: 20, mode: 'solo', seed: 23 },
  { players: 12, mode: 'crews', seed: 24 },
];

describe('phone leak check', () => {
  it.each(games)(
    '$players players, $mode: no phone shows a secret early',
    (run) => {
      const rng = createRng(run.seed * 7);
      const checked = new Set<string>();
      let renders = 0;
      let i = 0;
      for (const s of playStates(run)) {
        if (!secretTime(s) || i++ % 3 !== 0) continue;
        // Creative authorship uses the stricter twin above; Fake History's comes from the engine.
        const engineTwins = leakTwins(s, rng).filter(
          (x) => !(x.label === 'authorship' && !data(s).options),
        );
        for (const twin of [...engineTwins, ...creativeAuthorTwins(s)]) {
          if (!CHECKED.includes(twin.label)) continue;
          const allowed = entitled(s, twin);
          if (!allowed) continue;
          const phones = s.players.map((p) => p.id).filter((id) => !allowed.includes(id));
          // Up to four phones per twin keeps 20-player games quick.
          for (const id of phones.slice(0, 4)) {
            const before = phoneHtml(s, id);
            const after = phoneHtml(twin.state, id);
            if (before !== after) {
              throw new Error(`phone ${id} shows ${twin.label} (${s.phase}, ${data(s).stage})`);
            }
            renders += 2;
          }
          checked.add(twin.label);
        }
      }
      expect(renders).toBeGreaterThan(0);
      expect(checked.has('authorship')).toBe(true);
    },
    120_000,
  );
});
