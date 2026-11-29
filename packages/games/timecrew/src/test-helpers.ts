import { createRng, type ReduceResult } from '@partybox/shared';
import { ROOM_ACTOR, type TimecrewAction } from './actions.js';
import { previousSpace } from './board.js';
import { rollerOf, type EngineConfig } from './ctx.js';
import type { Phase } from './ids.js';
import { createTimecrewModule, type TimecrewModule } from './index.js';
import type { CreativeState } from './missions/creative.js';
import type { MissionModule } from './missions/types.js';
import type { TimecrewOptions } from './options.js';
import type { Prompt } from './prompts/types.js';
import type { Contestant, TimecrewEvent, TimecrewState } from './state.js';
import { fixtureConfig } from './test-fixtures.js';

/** Seat ids are p0..p(n-1). */
export const pid = (i: number): string => `p${i}`;
export const seats = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: pid(i), name: `Player ${i}` }));

// ---------------------------------------------------------------------------
// A stand-in brain mission: guess a secret number, scored automatically
// ---------------------------------------------------------------------------

export interface BrainState {
  stage: 'answer' | 'reveal' | 'done';
  promptText: string;
  secret: number;
  entrants: { id: string; memberIds: string[] }[];
  guesses: Record<string, number>;
}

const closeness = (guess: number, secret: number): number =>
  Math.max(0, 100 - Math.abs(guess - secret));

function bestScores(s: BrainState) {
  return s.entrants.map((e) => {
    const scores = e.memberIds
      .filter((id) => id in s.guesses)
      .map((id) => closeness(s.guesses[id]!, s.secret));
    const best = Math.max(0, ...scores);
    return {
      entrantId: e.id,
      submitted: scores.length > 0,
      score: best,
      votes: 0,
      brain: best,
      fooled: 0,
    };
  });
}

const missing = (s: BrainState): string[] =>
  s.stage === 'answer'
    ? s.entrants.flatMap((e) => e.memberIds).filter((id) => !(id in s.guesses))
    : [];

export const brainFixture: MissionModule<BrainState> = {
  id: 'estimateFixture',
  family: 'brain',
  setup: (prompt, entrants) => ({
    stage: 'answer',
    promptText: prompt.text,
    secret: prompt.answer as number,
    entrants: entrants.map((e) => ({ id: e.id, memberIds: [...e.memberIds] })),
    guesses: {},
  }),
  submit(s, playerId, answer) {
    if (s.stage !== 'answer' || answer.kind !== 'number') {
      return { code: 'wrong_phase', message: 'closed' };
    }
    if (playerId in s.guesses) return { code: 'invalid_action', message: 'done' };
    s.guesses[playerId] = answer.value;
    if (missing(s).length === 0) s.stage = 'reveal';
    return null;
  },
  crewPick: () => ({ code: 'wrong_phase', message: 'no picks' }),
  vote: () => ({ code: 'wrong_phase', message: 'no votes' }),
  expire(s) {
    s.stage = s.stage === 'answer' ? 'reveal' : 'done';
  },
  hide: () => ({ code: 'invalid_action', message: 'nothing to hide' }),
  timer: (s) =>
    s.stage === 'done' ? null : { id: s.stage, durationMs: s.stage === 'answer' ? 30_000 : 8_000 },
  waitingOn: missing,
  legalActions: (s, playerId) =>
    missing(s).includes(playerId)
      ? [{ type: 'submit', answer: { kind: 'number', value: 1000 } }]
      : [],
  publicView: (s) => ({
    stage: s.stage,
    promptText: s.promptText,
    answered: Object.keys(s.guesses).sort(),
    ...(s.stage === 'answer' ? {} : { secret: s.secret, results: bestScores(s) }),
  }),
  privateView: (s, playerId) => ({ guess: s.guesses[playerId] ?? null }),
  tally: (s) => ({ entries: bestScores(s) }),
  placement(s) {
    const list = bestScores(s);
    return list.map((e) => ({
      entrantId: e.entrantId,
      rank: e.score > 0 ? 1 + list.filter((o) => o.score > e.score).length : null,
    }));
  },
};

export const brainPrompts: Prompt[] = [
  {
    id: 'fx-1',
    game: 'estimateFixture',
    era: 'any',
    tier: 'family',
    text: 'Guess the number.',
    answer: 1000,
  },
];

export const mixedConfig: EngineConfig = {
  missions: [...fixtureConfig.missions, brainFixture],
  duel: fixtureConfig.duel,
  prompts: [...fixtureConfig.prompts, ...brainPrompts],
};

// ---------------------------------------------------------------------------
// Driving a game
// ---------------------------------------------------------------------------

export const game: TimecrewModule = createTimecrewModule(fixtureConfig);
export const mixedGame: TimecrewModule = createTimecrewModule(mixedConfig);

export function newGame(
  count = 3,
  options: Partial<TimecrewOptions> = {},
  seed = 1,
  module = game,
): TimecrewState {
  return module.createInitialState(
    seats(count),
    createRng(seed),
    module.optionsSchema!.parse(options),
  );
}

export function attempt(
  s: TimecrewState,
  playerId: string,
  action: TimecrewAction,
  seed = 99,
  module = game,
): ReduceResult<TimecrewState, TimecrewEvent> {
  return module.reduce(s, { playerId, action }, createRng(seed));
}

/** Applies an action that must succeed. */
export function act(
  s: TimecrewState,
  playerId: string,
  action: TimecrewAction,
  seed = 99,
  module = game,
): TimecrewState {
  const result = attempt(s, playerId, action, seed, module);
  if (!result.ok) throw new Error(`${playerId} ${action.type}: ${result.error.message}`);
  return result.state;
}

export const errorOf = (s: TimecrewState, playerId: string, action: TimecrewAction): string => {
  const result = attempt(s, playerId, action);
  return result.ok ? 'ok' : result.error.message;
};

/** Lets the running timer run out: one tick starts its deadline, the next one passes it. */
export function timeout(s: TimecrewState, seed = 99, module = game): TimecrewState {
  const start = s.timer.deadline ?? 1_000_000;
  const started = act(
    s,
    ROOM_ACTOR,
    { type: 'tick', now: start - s.timer.durationMs },
    seed,
    module,
  );
  const deadline = started.timer.deadline!;
  return act(started, ROOM_ACTOR, { type: 'tick', now: deadline }, seed, module);
}

/** Times stages out until `phase` is reached. */
export function until(s: TimecrewState, phase: Phase, module = game): TimecrewState {
  let next = s;
  for (let i = 0; next.phase !== phase; i++) {
    if (i > 2000 || next.phase === 'over') throw new Error(`never reached ${phase}`);
    next = timeout(next, 99 + i, module);
  }
  return next;
}

// ---------------------------------------------------------------------------
// Stacking a game
// ---------------------------------------------------------------------------

export const edit = (s: TimecrewState, change: (draft: TimecrewState) => void): TimecrewState => {
  const draft = structuredClone(s);
  change(draft);
  return draft;
};

export const who = (s: TimecrewState, i: number): Contestant => s.contestants[i]!;
export const roller = (s: TimecrewState, i: number): string => rollerOf(s, who(s, i));

export interface Plan {
  /** Space each contestant ends on, by index, with a roll of 1. Others go to `dinosaur-2`. */
  land?: Record<number, string>;
  /** Changes applied before pawns move. */
  setup?: (draft: TimecrewState) => void;
}

/**
 * A game in the roll phase with every roll preset, the anomaly out of the way, and no catch-up.
 * Timing the roll out then moves every pawn.
 */
export function stackRoll(s: TimecrewState, plan: Plan = {}): TimecrewState {
  return edit(s, (d) => {
    d.anomaly = 'future-8';
    d.catchUp = [];
    for (const m of d.movers) {
      const i = d.contestants.findIndex((c) => c.id === m.contestantId);
      d.contestants[i]!.spaceId = previousSpace(plan.land?.[i] ?? 'dinosaur-2');
      m.value = 1;
      m.die = 6;
    }
    plan.setup?.(d);
  });
}

/** Moves every pawn as planned. */
export const jumpTo = (s: TimecrewState, plan: Plan = {}, seed = 99): TimecrewState =>
  timeout(stackRoll(s, plan), seed);

export const creative = (s: TimecrewState): CreativeState => s.mission!.data as CreativeState;

/** The game at the mission's writing stage, purses emptied and nothing queued. */
export function atMission(count = 3, options: Partial<TimecrewOptions> = {}): TimecrewState {
  return edit(until(newGame(count, options), 'mission'), (d) => {
    for (const c of d.contestants) {
      c.chronons = 0;
      c.items = [];
    }
    d.duels = [];
    d.reached = [];
  });
}

export const write = (s: TimecrewState, playerId: string, text: string): TimecrewState =>
  act(s, playerId, { type: 'submit', answer: { kind: 'text', text } });

/** Everyone who still has to write sends their id as the answer. */
export function writeAll(s: TimecrewState, text = (id: string) => `answer ${id}`): TimecrewState {
  let next = s;
  for (const id of game.waitingOn!(s)) next = write(next, id, text(id));
  return next;
}

export const answerBy = (s: TimecrewState, playerId: string) =>
  creative(s).answers.find((a) => a.playerId === playerId)!;

export const vote = (
  s: TimecrewState,
  playerId: string,
  answerIds: string[],
  final = true,
): TimecrewState => act(s, playerId, { type: 'vote', answerIds, final });

export const hide = (s: TimecrewState, answerId: string): TimecrewState =>
  act(s, ROOM_ACTOR, { type: 'hideAnswer', answerId });

export const chronons = (s: TimecrewState): number[] => s.contestants.map((c) => c.chronons);

export const eventsOf = <T extends TimecrewEvent['type']>(s: TimecrewState, type: T) =>
  s.log.filter((e): e is Extract<TimecrewEvent, { type: T }> => e.type === type);
