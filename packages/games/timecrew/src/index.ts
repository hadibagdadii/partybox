import type { GameModule } from '@partybox/shared';
import { ROOM_ACTOR, actionSchema, type TimecrewAction } from './actions.js';
import { emptyBallots } from './ballots.js';
import { dealCrews, validCrews } from './crews.js';
import type { EngineConfig } from './ctx.js';
import { legalActions, waitingOn } from './legal.js';
import { rotationMissions, showdownDuel } from './missions/index.js';
import { defaultOptions, optionsSchema, type TimecrewOptions } from './options.js';
import { starterPrompts } from './prompts/index.js';
import { reduce } from './reduce.js';
import { CREW_MIN_PLAYERS, MAX_PLAYERS, MIN_PLAYERS } from './rules.js';
import { createInitialState } from './setup.js';
import type { TimecrewEvent, TimecrewState } from './state.js';
import { theme } from './theme.js';
import {
  getHostView,
  getPlayerView,
  type TimecrewHostView,
  type TimecrewPlayerView,
} from './views.js';

export * from './ids.js';
export * from './rules.js';
export { theme, type GusLine, type GusLineContext, type GusMoodId } from './theme.js';
export {
  ROOM_ACTOR,
  actionSchema,
  answerSchema,
  roomActionSchema,
  type Answer,
  type ClientAction,
  type RoomAction,
  type TimecrewAction,
} from './actions.js';
export { defaultOptions, optionsSchema, type TimecrewOptions } from './options.js';
export { BOARD, START_SPACE, spaceAt, type Space } from './board.js';
export { dealCrews, validCrews } from './crews.js';
export type { EngineConfig } from './ctx.js';
export { createCreativeMission } from './missions/creative.js';
export { rotationMissions, showdownDuel } from './missions/index.js';
export { starterPrompts } from './prompts/index.js';
export type * from './missions/types.js';
export type { Prompt } from './prompts/types.js';
export type * from './state.js';
export type { ContestantView, TimecrewHostView, TimecrewPlayerView } from './views.js';

export type TimecrewModule = GameModule<
  TimecrewState,
  TimecrewAction,
  TimecrewEvent,
  TimecrewHostView,
  TimecrewPlayerView,
  TimecrewOptions
>;

export const defaultConfig: EngineConfig = {
  missions: rotationMissions,
  duel: showdownDuel,
  prompts: starterPrompts,
};

/** The game built from a set of missions and prompts. */
export function createTimecrewModule(config: EngineConfig = defaultConfig): TimecrewModule {
  return {
    id: 'timecrew',
    displayName: theme.title,
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    actionSchema,
    optionsSchema,
    defaultOptions,
    createInitialState: (seats, rng, options) => createInitialState(config, seats, rng, options),
    reduce: (state, action, rng) => reduce(config, state, action, rng),
    getHostView: (state) => getHostView(config, state),
    getPlayerView: (state, playerId) => getPlayerView(config, state, playerId),
    isOver: (state) => state.phase === 'over',
    waitingOn: (state) => waitingOn(config, state),
    legalActions: (state, playerId) => legalActions(config, state, playerId),
    clock: {
      timer: (state) =>
        state.phase === 'over' ? null : { seq: state.timer.seq, deadline: state.timer.deadline },
      tick: (now) => ({ playerId: ROOM_ACTOR, action: { type: 'tick', now } }),
    },
    autoActions: (state) => emptyBallots(config, state),
    hideAnswer: (answerId) => ({
      playerId: ROOM_ACTOR,
      action: { type: 'hideAnswer', answerId },
    }),
    skipStage: () => ({ playerId: ROOM_ACTOR, action: { type: 'skip' } }),
    carryOptions: (state) => ({ usedPromptIds: [...state.usedPromptIds] }),
    lobbyOptions: (options, seats, rng, reshuffle) => {
      const ids = seats.map((seat) => seat.id);
      const { crews, ...rest } = options;
      if (options.mode !== 'crews' || ids.length < CREW_MIN_PLAYERS) return rest;
      if (!reshuffle && crews && validCrews(crews, ids)) return options;
      return { ...rest, crews: dealCrews(ids, rng) };
    },
  };
}

export const timecrewModule: TimecrewModule = createTimecrewModule();
