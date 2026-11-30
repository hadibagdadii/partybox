import type { GameError, PlayerAction, ReduceResult, Rng } from '@partybox/shared';
import { ROOM_ACTOR, roomActionSchema, type RoomAction, type TimecrewAction } from './actions.js';
import { stepAudit } from './audit.js';
import { err, type Ctx, type EngineConfig } from './ctx.js';
import {
  chooseFork,
  expireForks,
  expireRoll,
  passBoost,
  roll,
  startJump,
  startMovement,
  useBoost,
} from './jump.js';
import { expireDuelWriting, stepMission, submitDuel } from './missions/run.js';
import { endRepair, passRepair, useItem } from './repair.js';
import { buy, challenge, finishChoices, passShop, startChoices } from './spaces.js';
import type { TimecrewEvent, TimecrewState } from './state.js';
import { theme } from './theme.js';

type Result = ReduceResult<TimecrewState, TimecrewEvent>;

/** States are plain JSON data, so a JSON round trip is a full deep copy. */
const cloneState = (s: TimecrewState): TimecrewState =>
  JSON.parse(JSON.stringify(s)) as TimecrewState;

const isRoomAction = (action: TimecrewAction): action is RoomAction =>
  action.type === 'tick' || action.type === 'hideAnswer' || action.type === 'skip';

export function reduce(
  config: EngineConfig,
  prev: TimecrewState,
  { playerId, action }: PlayerAction<TimecrewAction>,
  rng: Rng,
): Result {
  const fail = (error: GameError): Result => ({ ok: false, error });
  if (isRoomAction(action)) {
    if (playerId !== ROOM_ACTOR) return fail(err('not_your_turn', theme.errors.roomOnly));
    if (!roomActionSchema.safeParse(action).success) {
      return fail(err('invalid_action', theme.errors.wrongPhase));
    }
  }
  if (prev.phase === 'over') return fail(err('wrong_phase', theme.errors.gameOver));
  if (!isRoomAction(action) && !prev.players.some((p) => p.id === playerId)) {
    return fail(err('not_your_turn', theme.errors.notSeated));
  }
  const ctx: Ctx = { s: cloneState(prev), events: [], rng, config };
  const error = handle(ctx, playerId, action);
  if (error) return fail(error);
  return { ok: true, state: ctx.s, events: ctx.events };
}

/** The first tick after a timer starts sets its deadline; one at or past it applies the default. */
function tick(ctx: Ctx, now: number): void {
  const { timer } = ctx.s;
  if (timer.deadline === null) timer.deadline = now + timer.durationMs;
  else if (now >= timer.deadline) expire(ctx);
}

function expire(ctx: Ctx): void {
  switch (ctx.s.phase) {
    case 'paradox':
      return startJump(ctx);
    case 'roll':
      return expireRoll(ctx);
    case 'boost':
      return startMovement(ctx);
    case 'forks':
      return expireForks(ctx);
    case 'resolve':
      return startChoices(ctx);
    case 'choices':
      return finishChoices(ctx);
    case 'duelWrite':
      return expireDuelWriting(ctx);
    case 'mission':
    case 'duel':
      stepMission(ctx, (module, data) => module.expire(data, ctx.rng));
      return;
    case 'repair':
      return endRepair(ctx);
    case 'audit':
      return stepAudit(ctx);
    case 'over':
      return;
  }
}

const wrongPhase = (): GameError => err('wrong_phase', theme.errors.wrongPhase);

function handle(ctx: Ctx, actorId: string, action: TimecrewAction): GameError | null {
  const { s } = ctx;
  const inMission = s.phase === 'mission' || s.phase === 'duel';
  switch (action.type) {
    case 'tick':
      tick(ctx, action.now);
      return null;
    case 'skip':
      if (!inMission && s.phase !== 'duelWrite') return wrongPhase();
      expire(ctx);
      return null;
    case 'hideAnswer':
      if (!inMission) return wrongPhase();
      return stepMission(ctx, (module, data) => module.hide(data, action.answerId, ctx.rng));
    case 'roll':
      return s.phase === 'roll' ? roll(ctx, actorId) : wrongPhase();
    case 'useBoost':
      return s.phase === 'boost' ? useBoost(ctx, actorId, action.item) : wrongPhase();
    case 'pass':
      if (s.phase === 'boost') return passBoost(ctx, actorId);
      if (s.phase === 'choices') return passShop(ctx, actorId);
      if (s.phase === 'repair') return passRepair(ctx, actorId);
      return wrongPhase();
    case 'chooseFork':
      return s.phase === 'forks' ? chooseFork(ctx, actorId, action.spaceId) : wrongPhase();
    case 'buy':
      return s.phase === 'choices' ? buy(ctx, actorId, action.item) : wrongPhase();
    case 'challenge':
      return s.phase === 'choices' ? challenge(ctx, actorId, action.targetId) : wrongPhase();
    case 'useItem':
      return s.phase === 'repair'
        ? useItem(ctx, actorId, action.item, action.targetId, action.era)
        : wrongPhase();
    case 'submit':
      if (s.phase === 'duelWrite') return submitDuel(ctx, actorId, action.answer, action.duel);
      if (!inMission) return wrongPhase();
      return stepMission(ctx, (module, data) =>
        module.submit(data, actorId, action.answer, ctx.rng),
      );
    case 'crewPick':
      if (!inMission) return wrongPhase();
      return stepMission(ctx, (module, data) =>
        module.crewPick(data, actorId, action.answerId, ctx.rng),
      );
    case 'vote':
      if (!inMission) return wrongPhase();
      return stepMission(ctx, (module, data) =>
        module.vote(data, actorId, action.answerIds, action.final, ctx.rng),
      );
  }
}
