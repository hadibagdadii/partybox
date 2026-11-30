import type { z } from 'zod';
import type { Rng } from './rng.js';

/** A seated player as the room hands it to a game. */
export interface SeatInfo {
  id: string;
  name: string;
}

export interface GameError {
  code: 'wrong_phase' | 'not_your_turn' | 'invalid_action';
  message: string;
}

export type ReduceResult<State, Event> =
  { ok: true; state: State; events: Event[] } | { ok: false; error: GameError };

/** An action plus the seat that sent it. The room fills in `playerId`, never the client. */
export interface PlayerAction<Action> {
  playerId: string;
  action: Action;
}

/**
 * Contract every game implements so it plugs into the shared room system.
 * Engines are pure: no I/O, no clock, randomness only through `rng`.
 */
export interface GameModule<State, Action, Event, HostView, PlayerView, Options = unknown> {
  id: string;
  /** Neutral fallback name; games with a theme show their themed title in their own screens. */
  displayName: string;
  minPlayers: number;
  maxPlayers: number;
  /** Slides in the game's lobby tutorial; the room tracks the slide, the game draws it. */
  tutorialSlides?: number;
  /** Validates untrusted action payloads before they reach `reduce`. */
  actionSchema: z.ZodType<Action, z.ZodTypeDef, unknown>;
  /** Host options the room collected; validates untrusted options before they reach the game. */
  optionsSchema?: z.ZodType<Options, z.ZodTypeDef, unknown>;
  /** Options a room uses when the host changes nothing. */
  defaultOptions?: Options;
  /** `options` is omitted for games without host options, or to use `defaultOptions`. */
  createInitialState(players: readonly SeatInfo[], rng: Rng, options?: Options): State;
  /** Rejects wrong-phase or wrong-player actions with a typed error, never by throwing. */
  reduce(state: State, action: PlayerAction<Action>, rng: Rng): ReduceResult<State, Event>;
  /** Public information only: never roles, deck order, or hands. */
  getHostView(state: State): HostView;
  /** Host view plus only what this player is allowed to know. */
  getPlayerView(state: State, playerId: string): PlayerView;
  isOver(state: State): boolean;
  /** Ids of players the game cannot advance without. The host screen lists them. */
  waitingOn?(state: State): string[];
  /** Every action `playerId` may send right now. Dev bots pick from these. */
  legalActions?(state: State, playerId: string): Action[];
  /**
   * Action `type`s only the room's VIP may send (e.g. starting the next round). The engine accepts
   * them from anyone; the room enforces who sends them.
   */
  vipOnlyActions?: readonly string[];
  /** Neutral id of the winning team once the game is over, for server logs. */
  winnerTeam?(state: State): string | null;
  /** Timers the game keeps in its state, driven by the room's clock. */
  clock?: GameClock<State, Action>;
  /**
   * Moves the room makes for players who have no choice left to make. The room applies them right
   * after a change, before any view is sent, until there are none.
   */
  autoActions?(state: State): PlayerAction<Action>[];
  /** The room action that takes an answer off the table; only games the host can moderate. */
  hideAnswer?(answerId: string): PlayerAction<Action>;
  /** The room action that ends a stuck stage now, as if its timer ran out; only games the host can moderate. */
  skipStage?(): PlayerAction<Action>;
  /** Options to carry into the room's next game, such as the prompts already played. */
  carryOptions?(state: State): Partial<Options>;
  /**
   * Fits lobby options to the seats, for options that depend on who is there (e.g. crews).
   * Called when seats or options change; `reshuffle` asks for a fresh random deal.
   */
  lobbyOptions?(
    options: Options,
    players: readonly SeatInfo[],
    rng: Rng,
    reshuffle: boolean,
  ): Options;
}

/**
 * Engines have no clock. The room sends `tick` with its own time: once as soon as a timer starts,
 * which sets the deadline, and again when the deadline passes.
 */
export interface GameClock<State, Action> {
  /** The running timer, or null when nothing is timed. `seq` changes with every new timer. */
  timer(state: State): { seq: number; deadline: number | null } | null;
  /** The room's tick at `now`, sent as `playerId`, which is never a seat. */
  tick(now: number): PlayerAction<Action>;
}

/** A game module with its types erased, as the room system holds it. */
export type AnyGameModule = GameModule<unknown, unknown, unknown, unknown, unknown>;
