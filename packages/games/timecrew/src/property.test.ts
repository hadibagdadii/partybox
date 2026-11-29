import { createRng, type Rng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR, actionSchema, type TimecrewAction } from './actions.js';
import { ROUND_CHOICES, TONES } from './ids.js';
import { createTimecrewModule, timecrewModule, type TimecrewModule } from './index.js';
import type { CreativeState } from './missions/creative.js';
import type { FakeState } from './missions/fakeHistory.js';
import { rotationMissions, showdownDuel, estimateMission } from './missions/index.js';
import { starterPrompts } from './prompts/index.js';
import { MAX_DUELS, MAX_ITEMS } from './rules.js';
import type { TimecrewState } from './state.js';
import { seats } from './test-helpers.js';
import { findLeak } from './test-leaks.js';

/** 200 games by default; `PROPERTY_RUNS=1000 pnpm test` (or `pnpm test:full`) for more. */
const RUNS = Number(process.env.PROPERTY_RUNS ?? 200);
const STEP_CAP = 20_000;

/** Plain checks rather than `expect` in the hot loop keep thousands of games fast. */
function check(ok: boolean, seed: number, what: string): void {
  if (!ok) throw new Error(`seed ${seed}: ${what}`);
}

const pick = <T>(rng: Rng, items: readonly T[]): T => items[rng.int(items.length)] as T;

/** Answers a mission can still have hidden. */
function hideable(s: TimecrewState): string[] {
  const data = s.mission?.data as (CreativeState & FakeState) | undefined;
  if (!data?.answers || data.stage === 'done') return [];
  // Fake History hides from its list once there is one.
  const list = data.options?.length ? data.options : data.answers;
  return list.filter((a) => !a.hidden).map((a) => a.id);
}

/** Swaps a bot's stock answer for something random. */
function canned(s: TimecrewState, action: TimecrewAction, rng: Rng, n: number): TimecrewAction {
  if (action.type !== 'submit') return action;
  if (action.answer.kind === 'number') {
    return { ...action, answer: { kind: 'number', value: rng.int(2500) } };
  }
  if (action.answer.kind !== 'text') return action;
  const truth = (s.mission?.data as Partial<FakeState> | undefined)?.truth;
  // Now and then a blank, the true answer, or something others are likely to write too.
  const odd = ['', truth ?? '', 'the same thing'][rng.int(30)];
  const text = odd ?? `answer-${n}`;
  return { ...action, answer: { kind: 'text', text } };
}

const SECRET_ACTIONS = new Set(['submit', 'crewPick', 'vote', 'buy', 'challenge', 'chooseFork']);

interface Seen {
  [key: string]: number;
}

function playRandomGame(
  seed: number,
  seen: Seen,
  game: TimecrewModule = timecrewModule,
): TimecrewState {
  const picker = createRng(seed * 7919 + 17);
  const count = 3 + picker.int(18);
  const tone = pick(picker, TONES);
  const options = game.optionsSchema!.parse({
    rounds: pick(picker, ROUND_CHOICES),
    mode: picker.int(2) ? 'crews' : 'solo',
    tone,
    adultsConfirmed: tone === 'spicy',
  });
  const idle = seed % 10 === 0;
  const engineRng = createRng(seed);
  let s = game.createInitialState(seats(count), engineRng, options);
  let clock = 0;
  let bought = 0;
  let awarded = 0;
  let written = 0;
  const note = (key: string) => (seen[key] = (seen[key] ?? 0) + 1);
  note(s.mode);
  note(count >= 9 ? 'big table' : 'small table');

  const send = (playerId: string, action: TimecrewAction): void => {
    const result = game.reduce(s, { playerId, action }, engineRng);
    if (!result.ok) {
      throw new Error(`seed ${seed}: ${JSON.stringify(action)} ${result.error.message}`);
    }
    // A private choice must not announce itself unless it moved the game on.
    if (SECRET_ACTIONS.has(action.type) && result.state.timer.seq === s.timer.seq) {
      check(result.events.length === 0, seed, `${action.type} emitted an event`);
    }
    s = result.state;
    for (const e of result.events) {
      note(e.type);
      if (e.type === 'tokenBought') bought += 1;
      if (e.type === 'award') awarded += e.award.winnerIds.length;
      if (e.type === 'paradox') note(e.event);
      if (e.type === 'itemUsed') note(e.item);
      if (e.type === 'boosted') e.items.forEach(note);
      if (e.type === 'batch') {
        for (const r of e.results) {
          if (r.card) note(r.card);
          if (e.space === 'duel' && r.delta) note('consolation');
        }
      }
    }
  };

  /** Lets the running timer expire. */
  const expire = (): void => {
    send(ROOM_ACTOR, { type: 'tick', now: clock });
    clock = s.timer.deadline ?? clock;
    if (!game.isOver(s)) send(ROOM_ACTOR, { type: 'tick', now: clock });
  };

  for (let step = 0; step < STEP_CAP && !game.isOver(s); step++) {
    note(`phase:${s.phase}`);

    const leak = findLeak(game, s, picker, step % 25 === 0);
    check(leak === null, seed, leak ?? '');
    const data = s.mission?.data as (CreativeState & FakeState) | undefined;
    if (s.mission) note(`mission:${s.mission.moduleId}`);
    if (data) note(`stage:${data.stage}`);
    if (data?.options?.some((o) => o.truth && o.entrantIds.length > 0)) note('wrote the truth');
    if (s.duels.length > 1 && s.phase === 'duelWrite') note('several duels');
    check(s.duels.length <= MAX_DUELS, seed, `${s.duels.length} duels`);

    const waiting = game.waitingOn!(s);
    for (const id of step % 10 === 0 ? waiting : waiting.slice(0, 1)) {
      check(game.legalActions!(s, id).length > 0, seed, `${id} is waited on but cannot act`);
    }
    check(s.timer.durationMs > 0, seed, `no timer in ${s.phase}`);

    const targets = hideable(s);
    if (!idle && targets.length > 0 && picker.next() < 0.03) {
      send(ROOM_ACTOR, { type: 'hideAnswer', answerId: pick(picker, targets) });
      note('hidden');
      continue;
    }

    if (idle || waiting.length === 0 || picker.next() < 0.04) {
      expire();
    } else {
      const playerId = pick(picker, waiting);
      const offered = pick(picker, game.legalActions!(s, playerId));
      const action = canned(s, offered, picker, (written += 1));
      send(playerId, actionSchema.parse(action));
    }

    for (const c of s.contestants) {
      check(Number.isInteger(c.chronons) && c.chronons >= 0, seed, `${c.id} has ${c.chronons}`);
      check(c.items.length <= MAX_ITEMS, seed, `${c.id} holds ${c.items.length} items`);
    }
    const tokens = s.contestants.reduce((n, c) => n + c.tokens, 0);
    check(tokens === bought + awarded, seed, `${tokens} tokens, ${bought} + ${awarded} given`);
  }
  return s;
}

describe('random games', () => {
  it(`${RUNS} seeded games all finish with a winner and keep every secret`, () => {
    const seen: Seen = {};
    for (let seed = 1; seed <= RUNS; seed++) {
      const s = playRandomGame(seed, seen);
      expect(timecrewModule.isOver(s), `seed ${seed} did not finish`).toBe(true);
      expect(s.winners!.length, `seed ${seed} has no winner`).toBeGreaterThan(0);
    }
    // The random games really exercised the rules.
    const wanted = [
      'solo',
      'crews',
      'big table',
      'small table',
      'phase:forks',
      'phase:boost',
      'phase:choices',
      'phase:duelWrite',
      'phase:duel',
      'several duels',
      'consolation',
      'wrote the truth',
      ...[...rotationMissions, showdownDuel].map((m) => `mission:${m.id}`),
      'stage:pick',
      'stage:answer',
      'phase:audit',
      'stage:crewPick',
      'stage:ballot',
      'stage:stars',
      'hidden',
      'tokenBought',
      'duelResolved',
      'frozenSkip',
      'award',
      'swapEras',
      'doublePrices',
      'doublePayouts',
      'freeItems',
      'rewind',
      'fastForward',
      'freezeRay',
      'pickpocket',
      'butterflyNet',
      'doubleDown',
      'payday',
      'butterfingers',
    ];
    expect(wanted.filter((key) => !seen[key])).toEqual([]);
  }, 600_000);

  it('catches a brain mission that shows its answer early', () => {
    const leaky = {
      ...estimateMission,
      publicView: (s: Parameters<typeof estimateMission.publicView>[0]) => ({
        ...estimateMission.publicView(s),
        planted: s.solution,
      }),
    };
    const game = createTimecrewModule({
      missions: [leaky],
      duel: showdownDuel,
      prompts: starterPrompts,
    });
    expect(() => playRandomGame(1, {}, game)).toThrow(/the TV leaks correct answer/);
  });
  it('catches a brain mission that leaks its answer to a phone', () => {
    const leaky = {
      ...estimateMission,
      privateView: (s: Parameters<typeof estimateMission.privateView>[0], playerId: string) => ({
        ...estimateMission.privateView(s, playerId),
        planted: s.solution,
      }),
    };
    const game = createTimecrewModule({
      missions: [leaky],
      duel: showdownDuel,
      prompts: starterPrompts,
    });
    expect(() => playRandomGame(1, {}, game)).toThrow(/a phone leaks correct answer/);
  });
});
