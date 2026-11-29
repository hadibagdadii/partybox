import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { timecrewModule as game } from './index.js';
import { rotationMissions } from './missions/index.js';
import { AUDIT_AWARDS, MAX_DUELS, PARADOX_ROUNDS, TIMES } from './rules.js';
import type { TimecrewState } from './state.js';
import { atRealMission, type Table } from './test-kit.js';
import { act, edit, newGame as startGame, timeout as tickOut } from './test-helpers.js';

const newGame = (count: number, options = {}, seed = 1) => startGame(count, options, seed, game);
const timeout = (s: TimecrewState, seed = 99) => tickOut(s, seed, game);

const TABLES = [
  [3, 'solo'],
  [8, 'solo'],
  [12, 'solo'],
  [20, 'solo'],
  [8, 'crews'],
  [12, 'crews'],
  [20, 'crews'],
] as const;

/** Plays a whole game; `active` players take a random legal action, else every stage times out. */
function play(start: TimecrewState, active: boolean, seed: number): TimecrewState {
  const rng = createRng(seed);
  let s = start;
  for (let step = 0; step < 20_000 && !game.isOver(s); step++) {
    const waiting = active ? game.waitingOn!(s) : [];
    if (waiting.length === 0) s = timeout(s, step);
    else {
      const id = waiting[rng.int(waiting.length)]!;
      const legal = game.legalActions!(s, id);
      s = act(s, id, legal[rng.int(legal.length)]!, step, game);
    }
  }
  return s;
}

describe('whole games', () => {
  it.each(TABLES)('finishes with %i players, %s, everyone playing', (count, mode) => {
    const s = play(newGame(count, { mode }, count), true, count);
    expect(s.mode).toBe(mode);
    expect(s).toMatchObject({ phase: 'over', round: 12 });
    expect(s.winners!.length).toBeGreaterThan(0);
  });

  it.each(TABLES)('never stalls with %i players, %s, nobody touching a phone', (count, mode) => {
    const s = play(newGame(count, { mode, rounds: 15 }, count), false, count);
    expect(s).toMatchObject({ phase: 'over', round: 15 });
    expect(s.winners!.length).toBeGreaterThan(0);
    expect(s.paradoxHistory).toHaveLength(2);
  });

  it('takes turns between the families and plays all nine mini games', () => {
    let s = newGame(5, { rounds: 12 });
    while (!game.isOver(s)) s = timeout(s);
    const families = s.missionHistory.map(
      (id) => rotationMissions.find((m) => m.id === id)!.family,
    );
    expect(s.missionHistory).toHaveLength(12);
    for (let i = 1; i < families.length; i++) expect(families[i]).not.toBe(families[i - 1]);
    expect(new Set(s.missionHistory).size).toBe(9);
  });
});

/**
 * Plays out the current mission or the queued duels, adding up every stage's full timer. Everyone
 * but one player acts, so the stages after stay as long as they can be.
 */
function fullTime(t: Table, running: () => boolean): number {
  let spent = 0;
  while (running()) {
    spent += t.s.timer.durationMs;
    const seq = t.s.timer.seq;
    // Duel writing counts in full even when the last answer arrives just before the buzzer, and
    // only then does every duel go to a vote.
    const actors = t.s.phase === 'duelWrite' ? t.waiting() : t.waiting().slice(0, -1);
    for (const id of actors) {
      while (t.s.timer.seq === seq && t.waiting().includes(id)) {
        t.send(id, t.module.legalActions!(t.s, id)[0]!);
      }
    }
    if (t.s.timer.seq === seq) t.expire();
  }
  return spent;
}

describe('the hour', () => {
  it('keeps 12 rounds of 20 players with 3 duels each under 70 minutes of timers', () => {
    const longest = Math.max(
      ...rotationMissions.flatMap((mission) =>
        (['solo', 'crews'] as const).map((mode) => {
          const t = atRealMission(mission, 20, { mode });
          return fullTime(t, () => t.s.phase === 'mission');
        }),
      ),
    );

    const t = atRealMission(rotationMissions[0]!, 20);
    t.s = edit(t.s, (d) => {
      d.duels = Array.from({ length: MAX_DUELS }, (_, i) => ({
        challengerId: d.contestants[i * 2]!.id,
        targetId: d.contestants[i * 2 + 1]!.id,
      }));
    });
    while (t.s.phase === 'mission') t.expire();
    const duels = fullTime(t, () => t.s.phase === 'duelWrite' || t.s.phase === 'duel');
    expect(duels).toBe(25_000 + 3 * (12_000 + 6_000));

    // Every other stage of a round, as if none were ever skipped.
    const board =
      TIMES.roll + TIMES.boost + TIMES.forks + TIMES.resolve + TIMES.choices + TIMES.repair;
    const rounds = 12;
    const total =
      rounds * (board + longest + duels) +
      PARADOX_ROUNDS.length * TIMES.paradox +
      (AUDIT_AWARDS + 1) * TIMES.audit;
    console.info(
      `longest mission ${longest / 1000}s, duels ${duels / 1000}s, ` +
        `12 rounds ${(total / 60_000).toFixed(1)} min`,
    );
    expect(total).toBeLessThan(70 * 60_000);
  });
});
