import {
  createRng,
  generateRoomCode,
  type AckResult,
  type AnyGameModule,
  type ErrorCode,
  type GameOption,
  type HostViewMessage,
  type PlayerAction,
  type PlayerViewMessage,
} from '@partybox/shared';
import { randomInt, randomUUID } from 'node:crypto';
import type { Room, Seat } from './room.js';
export { AWAY_LONG_MS } from './room.js';
import { silentLogger, type Logger } from '../logger.js';
import type { RoomStore } from './room-store.js';
import { buildHostView, buildPlayerView, maySend, roomOptions } from './views.js';

/** A bot seat the game is waiting on, with every action it may take on its turn. */
export interface BotTurn {
  botId: string;
  gameId: string;
  actions: unknown[];
}

export interface RoomServiceOptions {
  store: RoomStore;
  games: ReadonlyMap<string, AnyGameModule>;
  defaultGameId: string;
  /** Integer in [0, n). Used for room codes and game seeds. */
  randInt?: (maxExclusive: number) => number;
  newId?: () => string;
  /** Clock for the away flag and game timers. */
  now?: () => number;
  /** Rooms allowed at once, across everyone. */
  maxRooms?: number;
  /** Rooms one owner (client IP hash) may hold open at once. */
  maxRoomsPerOwner?: number;
  logger?: Logger;
  /**
   * Per game id: which legal actions count as a bot's turn move. Out-of-turn moves such as
   * Cambio snaps are left to the bot runner's reflexes.
   */
  botTurnFilters?: ReadonlyMap<string, (action: unknown) => boolean>;
}

/** A bot seat in a running game, for out-of-turn moves built from the host view. */
export interface BotSeat {
  botId: string;
  gameId: string;
}

/** A game's running timer, with its deadline already set. */
export interface ClockTimer {
  seq: number;
  deadline: number;
}

/** More follow-up moves than any one change could need; reaching it means a game is looping. */
const MAX_SETTLE_STEPS = 500;

export const DEFAULT_MAX_ROOMS = 200;
export const DEFAULT_MAX_ROOMS_PER_OWNER = 3;

function fail(
  code: ErrorCode,
  message: string,
): { ok: false; error: { code: ErrorCode; message: string } } {
  return { ok: false, error: { code, message } };
}

const roomNotFound = () => fail('room_not_found', 'No room with that code');
const notInRoom = () => fail('not_in_room', 'You are not in this room');

/**
 * All room rules, with no knowledge of sockets. The socket layer calls these and
 * then pushes `hostView` / `playerView` projections to the right clients.
 */
export class RoomService {
  private readonly store: RoomStore;
  private readonly games: ReadonlyMap<string, AnyGameModule>;
  private readonly defaultGameId: string;
  private readonly randInt: (maxExclusive: number) => number;
  private readonly newId: () => string;
  private readonly now: () => number;
  private readonly maxRooms: number;
  private readonly maxRoomsPerOwner: number;
  private readonly logger: Logger;
  private readonly botTurnFilters: ReadonlyMap<string, (action: unknown) => boolean>;

  constructor(options: RoomServiceOptions) {
    this.store = options.store;
    this.games = options.games;
    this.defaultGameId = options.defaultGameId;
    this.randInt = options.randInt ?? ((n) => randomInt(n));
    this.newId = options.newId ?? randomUUID;
    this.now = options.now ?? Date.now;
    this.maxRooms = options.maxRooms ?? DEFAULT_MAX_ROOMS;
    this.maxRoomsPerOwner = options.maxRoomsPerOwner ?? DEFAULT_MAX_ROOMS_PER_OWNER;
    this.logger = options.logger ?? silentLogger;
    this.botTurnFilters = options.botTurnFilters ?? new Map();
  }

  /** `ownerKey` identifies the creator (an IP hash) for the per-owner cap. */
  createRoom(
    gameId = this.defaultGameId,
    ownerKey: string | null = null,
  ): AckResult<{ code: string; hostToken: string }> {
    if (!this.games.has(gameId)) return fail('unknown_game', `No game called ${gameId}`);
    let total = 0;
    let owned = 0;
    for (const room of this.store.all()) {
      total++;
      if (ownerKey !== null && room.ownerKey === ownerKey) owned++;
    }
    if (total >= this.maxRooms) {
      this.logger.warn({ ipHash: ownerKey, cap: 'total' }, 'room_cap_hit');
      return fail('too_many_rooms', 'The server is full right now. Try again later.');
    }
    if (owned >= this.maxRoomsPerOwner) {
      this.logger.warn({ ipHash: ownerKey, cap: 'per_ip' }, 'room_cap_hit');
      return fail('too_many_rooms', 'Too many rooms are open from your network already.');
    }
    const code = generateRoomCode(this.randInt, (c) => this.store.has(c));
    const room: Room = {
      code,
      hostToken: this.newId(),
      gameId,
      phase: 'lobby',
      seats: [],
      vipId: null,
      game: null,
      options: new Map(),
      carried: new Map(),
      rng: createRng(this.randInt(2 ** 31)),
      tutorial: null,
      removedTokens: new Set(),
      ownerKey,
    };
    this.store.save(room);
    this.logger.info({ code, gameId, ipHash: ownerKey }, 'room_created');
    return { ok: true, code, hostToken: room.hostToken };
  }

  /** Switches the room's game while everyone is still in the lobby. */
  setGame(code: string, gameId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const game = this.games.get(gameId);
    if (!game) return fail('unknown_game', `No game called ${gameId}`);
    if (room.phase !== 'lobby') return fail('game_in_progress', 'That game has already started');
    if (room.seats.length > game.maxPlayers) {
      return fail('room_full', `${game.displayName} allows at most ${game.maxPlayers} players`);
    }
    room.gameId = gameId;
    this.fitOptions(room);
    this.store.save(room);
    return { ok: true };
  }

  /** Host changes some of the current game's options in the lobby. */
  setOptions(code: string, patch: Record<string, unknown>): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const game = this.gameFor(room);
    if (room.phase !== 'lobby') return fail('wrong_phase', 'Options can only change in the lobby');
    const current = roomOptions(room, game);
    if (!game.optionsSchema || !current) {
      return fail('invalid_options', `${game.displayName} has no options`);
    }
    const parsed = game.optionsSchema.safeParse({ ...current, ...patch });
    if (!parsed.success) return fail('invalid_options', 'Those options are not valid');
    room.options.set(game.id, parsed.data as Record<string, unknown>);
    this.fitOptions(room);
    this.store.save(room);
    return { ok: true };
  }

  /** Host asks for a fresh deal of whatever the game deals in the lobby (e.g. crews). */
  reshuffle(code: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (room.phase !== 'lobby') return fail('wrong_phase', 'Options can only change in the lobby');
    const game = this.gameFor(room);
    if (!game.lobbyOptions) {
      return fail('invalid_options', `${game.displayName} has nothing to reshuffle`);
    }
    this.fitOptions(room, true);
    this.store.save(room);
    return { ok: true };
  }

  availableGames(): GameOption[] {
    return [...this.games.values()].map((g) => ({
      id: g.id,
      name: g.displayName,
      minPlayers: g.minPlayers,
      maxPlayers: g.maxPlayers,
    }));
  }

  resumeHost(code: string, hostToken: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (room.hostToken !== hostToken) return fail('invalid_token', 'That host session has expired');
    this.store.save(room);
    return { ok: true };
  }

  /** `name` must already be trimmed and length-checked by the payload schema. */
  join(code: string, name: string): AckResult<{ playerId: string; playerToken: string }> {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const game = this.gameFor(room);
    if (room.phase !== 'lobby') return fail('game_in_progress', 'That game has already started');
    if (room.seats.length >= game.maxPlayers) return fail('room_full', 'That room is full');
    if (this.nameTaken(room, name)) return fail('name_taken', 'Someone already has that name');

    const seat = this.addSeat(room, name, false);
    return { ok: true, playerId: seat.id, playerToken: seat.token };
  }

  /** Reclaims a seat after a refresh, lock, or dropped connection. */
  resumePlayer(code: string, playerToken: string): AckResult<{ playerId: string }> {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const seat = room.seats.find((s) => !s.isBot && s.token === playerToken);
    if (!seat) {
      return room.removedTokens.has(playerToken)
        ? fail('removed', 'You were removed from the room')
        : fail('invalid_token', 'That seat is no longer yours');
    }
    seat.connected = true;
    seat.disconnectedAt = null;
    this.store.save(room);
    return { ok: true, playerId: seat.id };
  }

  setConnected(code: string, playerId: string, connected: boolean): void {
    const room = this.store.get(code);
    const seat = room?.seats.find((s) => s.id === playerId);
    if (!room || !seat || seat.isBot) return;
    seat.connected = connected;
    seat.disconnectedAt = connected ? null : (seat.disconnectedAt ?? this.now());
    this.store.save(room);
  }

  addBot(code: string): AckResult<{ playerId: string }> {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const game = this.gameFor(room);
    if (room.phase !== 'lobby') return fail('game_in_progress', 'That game has already started');
    if (room.seats.length >= game.maxPlayers) return fail('room_full', 'That room is full');
    let n = 1;
    while (this.nameTaken(room, `Bot ${n}`)) n++;
    const seat = this.addSeat(room, `Bot ${n}`, true);
    return { ok: true, playerId: seat.id };
  }

  start(code: string, playerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.vipId !== playerId) return fail('not_vip', 'Only the VIP can start the game');
    return this.startRoom(room);
  }

  /** Dev-only: the host starts the game, so a room of bots with no VIP can play. */
  devStart(code: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    return this.startRoom(room);
  }

  private startRoom(room: Room): AckResult {
    const game = this.gameFor(room);
    if (room.phase !== 'lobby') return fail('wrong_phase', 'The game has already started');
    if (room.seats.length < game.minPlayers) {
      return fail('not_enough_players', `Need at least ${game.minPlayers} players`);
    }
    const rng = createRng(room.rng.int(2 ** 31));
    const seats = room.seats.map((s) => ({ id: s.id, name: s.name }));
    const current = roomOptions(room, game);
    let options: unknown = undefined;
    if (current) {
      options = { ...current, ...room.carried.get(game.id) };
      // Setup throws on bad options; turn that into an answer instead.
      const parsed = game.optionsSchema!.safeParse(options);
      if (!parsed.success) return fail('invalid_options', 'Those options are not valid');
    }
    room.game = { state: game.createInitialState(seats, rng, options), rng };
    room.phase = 'playing';
    room.tutorial = null;
    this.store.save(room);
    this.logger.info(
      { code: room.code, gameId: room.gameId, players: seats.length },
      'game_started',
    );
    this.settle(room, game);
    return { ok: true };
  }

  /** VIP opens the game's tutorial on the TV instead of starting straight away. */
  startTutorial(code: string, playerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const denied = this.vipInLobby(room, playerId);
    if (denied) return denied;
    if (!this.gameFor(room).tutorialSlides) return fail('no_tutorial', 'This game has no tutorial');
    room.tutorial = 0;
    this.store.save(room);
    return { ok: true };
  }

  /** Moves one slide; Next on the last slide starts the game. Back on the first stays put. */
  stepTutorial(code: string, playerId: string, dir: 'next' | 'back'): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const denied = this.vipInLobby(room, playerId);
    if (denied) return denied;
    if (room.tutorial === null) return fail('wrong_phase', 'The tutorial is not running');
    const total = this.gameFor(room).tutorialSlides ?? 0;
    if (dir === 'next' && room.tutorial >= total - 1) return this.startRoom(room);
    room.tutorial = dir === 'next' ? room.tutorial + 1 : Math.max(0, room.tutorial - 1);
    this.store.save(room);
    return { ok: true };
  }

  /** Ends the tutorial and starts the game. */
  skipTutorial(code: string, playerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    const denied = this.vipInLobby(room, playerId);
    if (denied) return denied;
    if (room.tutorial === null) return fail('wrong_phase', 'The tutorial is not running');
    return this.startRoom(room);
  }

  act(code: string, playerId: string, rawAction: unknown): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.phase !== 'playing' || !room.game) {
      return fail('wrong_phase', 'There is no game in progress');
    }
    const game = this.gameFor(room);
    const parsed = game.actionSchema.safeParse(rawAction);
    if (!parsed.success) return fail('invalid_action', 'That action is not valid');
    if (!maySend(room, game, playerId, parsed.data)) {
      return fail('not_vip', 'Only the VIP can do that');
    }

    const result = this.apply(room, game, { playerId, action: parsed.data });
    if (!result.ok) return result;
    this.settle(room, game);
    this.store.save(room);
    return { ok: true };
  }

  /** Host takes an answer off the TV. The game decides whether that answer can go. */
  hideAnswer(code: string, answerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (room.phase !== 'playing' || !room.game) {
      return fail('wrong_phase', 'There is no game in progress');
    }
    const game = this.gameFor(room);
    if (!game.hideAnswer) {
      return fail('invalid_action', `${game.displayName} has no answers to hide`);
    }
    const result = this.apply(room, game, game.hideAnswer(answerId));
    if (!result.ok) return result;
    this.settle(room, game);
    this.store.save(room);
    return { ok: true };
  }

  /** Host ends a stuck stage now, as if its timer had run out. The game decides which stages. */
  skipStage(code: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (room.phase !== 'playing' || !room.game) {
      return fail('wrong_phase', 'There is no game in progress');
    }
    const game = this.gameFor(room);
    if (!game.skipStage) {
      return fail('invalid_action', `${game.displayName} has no stages to skip`);
    }
    const result = this.apply(room, game, game.skipStage());
    if (!result.ok) return result;
    this.settle(room, game);
    this.store.save(room);
    return { ok: true };
  }

  /** The running game timer, or null when nothing is waiting on the clock. */
  clockTimer(code: string): ClockTimer | null {
    const room = this.store.get(code);
    if (!room || room.phase !== 'playing' || !room.game) return null;
    const timer = this.gameFor(room).clock?.timer(room.game.state);
    return timer && timer.deadline !== null ? { seq: timer.seq, deadline: timer.deadline } : null;
  }

  /** Tells the game the time is `now`. Returns whether the game moved on. */
  tick(code: string, now: number): boolean {
    const room = this.store.get(code);
    if (!room || room.phase !== 'playing' || !room.game) return false;
    const game = this.gameFor(room);
    if (!game.clock) return false;
    const seq = game.clock.timer(room.game.state)?.seq;
    const result = this.apply(room, game, game.clock.tick(now));
    if (!result.ok) return false;
    const moved = game.clock.timer(room.game.state)?.seq !== seq;
    this.settle(room, game);
    this.store.save(room, { touch: false });
    return moved;
  }

  /** VIP sends everyone back to the lobby after a game ends. */
  reset(code: string, playerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.vipId !== playerId) return fail('not_vip', 'Only the VIP can do that');
    if (room.phase !== 'over') return fail('wrong_phase', 'The game is not over yet');
    room.phase = 'lobby';
    room.game = null;
    this.store.save(room);
    return { ok: true };
  }

  /** VIP starts a fresh game with the same players, in a new seat order from the room's RNG. */
  playAgain(code: string, playerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.vipId !== playerId) return fail('not_vip', 'Only the VIP can do that');
    if (room.phase !== 'over') return fail('wrong_phase', 'The game is not over yet');
    const seats = room.seats;
    for (let i = seats.length - 1; i > 0; i--) {
      const j = room.rng.int(i + 1);
      [seats[i], seats[j]] = [seats[j]!, seats[i]!];
    }
    room.phase = 'lobby';
    room.game = null;
    return this.startRoom(room);
  }

  /** Host ends the game for everyone. Roles are dropped with the state, never revealed. */
  endGame(code: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (room.phase === 'lobby') return fail('wrong_phase', 'There is no game in progress');
    if (room.phase === 'playing') {
      this.logger.info({ code, gameId: room.gameId, winner: null, endedBy: 'host' }, 'game_ended');
    }
    room.phase = 'lobby';
    room.game = null;
    room.tutorial = null;
    this.store.save(room);
    return { ok: true };
  }

  /** Host removes a seat. Only in the lobby: mid-game it would break the roles. */
  kick(code: string, playerId: string): AckResult<{ playerId: string }> {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.phase !== 'lobby') {
      return fail('cannot_remove', 'Players can only be removed in the lobby');
    }
    this.removeSeat(room, playerId);
    return { ok: true, playerId };
  }

  /** A player leaves the lobby. */
  leave(code: string, playerId: string): AckResult {
    const room = this.store.get(code);
    if (!room) return roomNotFound();
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.phase !== 'lobby') return fail('game_in_progress', 'You can leave once the game ends');
    this.removeSeat(room, playerId);
    return { ok: true };
  }

  /** One move into the game's reducer; the caller settles and saves. */
  private apply(room: Room, game: AnyGameModule, move: PlayerAction<unknown>): AckResult {
    const result = game.reduce(room.game!.state, move, room.game!.rng);
    if (!result.ok) return { ok: false, error: result.error };
    room.game!.state = result.state;
    return { ok: true };
  }

  /**
   * Everything the room owes a game after a change, done before any view is built: the first tick
   * of a new timer (so views carry its deadline), moves for players with no choice left, the
   * options to carry into the next game, and the end of the game.
   */
  private settle(room: Room, game: AnyGameModule): void {
    if (!room.game) return;
    for (let step = 0; !game.isOver(room.game.state); step++) {
      if (step === MAX_SETTLE_STEPS) throw new Error(`Room ${room.code} game does not settle`);
      const timer = game.clock?.timer(room.game.state);
      const move =
        timer && timer.deadline === null
          ? game.clock!.tick(this.now())
          : game.autoActions?.(room.game.state)[0];
      if (!move) break;
      const result = this.apply(room, game, move);
      if (!result.ok) {
        this.logger.error({ code: room.code, error: result.error }, 'error');
        break;
      }
    }
    const carried = game.carryOptions?.(room.game.state);
    if (carried) room.carried.set(game.id, carried as Record<string, unknown>);
    if (room.phase === 'playing' && game.isOver(room.game.state)) {
      room.phase = 'over';
      const winner = game.winnerTeam?.(room.game.state) ?? null;
      this.logger.info({ code: room.code, gameId: room.gameId, winner }, 'game_ended');
    }
  }

  /** Keeps options that depend on the seats (e.g. crews) matching them. */
  private fitOptions(room: Room, reshuffle = false): void {
    const game = this.gameFor(room);
    if (!game.lobbyOptions) return;
    const current = roomOptions(room, game);
    if (!current) return;
    const seats = room.seats.map((s) => ({ id: s.id, name: s.name }));
    const next = game.lobbyOptions(current, seats, room.rng, reshuffle);
    room.options.set(game.id, next as Record<string, unknown>);
  }

  /** Bots the game is waiting on. Humans are never acted for, connected or not. */
  botTurns(code: string): BotTurn[] {
    const room = this.store.get(code);
    if (!room || room.phase !== 'playing' || !room.game) return [];
    const game = this.gameFor(room);
    if (!game.waitingOn || !game.legalActions) return [];
    const { state } = room.game;
    const waiting = new Set(game.waitingOn(state));
    const isTurn = this.botTurnFilters.get(game.id) ?? (() => true);
    return room.seats
      .filter((s) => s.isBot && waiting.has(s.id))
      .map((s) => ({
        botId: s.id,
        gameId: room.gameId,
        actions: (game.legalActions?.(state, s.id) ?? []).filter(
          (a) => isTurn(a) && maySend(room, game, s.id, a),
        ),
      }))
      .filter((turn) => turn.actions.length > 0);
  }

  /** Every bot seat while a game is being played, whether or not it is their turn. */
  botSeats(code: string): BotSeat[] {
    const room = this.store.get(code);
    if (!room || room.phase !== 'playing' || !room.game) return [];
    return room.seats.filter((s) => s.isBot).map((s) => ({ botId: s.id, gameId: room.gameId }));
  }

  sweepIdle(): string[] {
    return this.store.sweepIdle();
  }

  hostView(code: string): HostViewMessage | null {
    const room = this.store.get(code);
    return room ? buildHostView(room, this.gameFor(room), this.availableGames(), this.now()) : null;
  }

  playerView(code: string, playerId: string): PlayerViewMessage | null {
    const room = this.store.get(code);
    return room ? buildPlayerView(room, this.gameFor(room), playerId, this.now()) : null;
  }

  /** Human seats that may have a phone listening. Bots have no client. */
  humanPlayerIds(code: string): string[] {
    return (
      this.store
        .get(code)
        ?.seats.filter((s) => !s.isBot)
        .map((s) => s.id) ?? []
    );
  }

  /** Null if `playerId` is the VIP and the room is in the lobby; the error otherwise. */
  private vipInLobby(room: Room, playerId: string): AckResult | null {
    if (!room.seats.some((s) => s.id === playerId)) return notInRoom();
    if (room.vipId !== playerId) return fail('not_vip', 'Only the VIP can do that');
    if (room.phase !== 'lobby') return fail('wrong_phase', 'The game has already started');
    return null;
  }

  /** Drops a seat, remembers its token, and passes VIP to the next human in join order. */
  private removeSeat(room: Room, playerId: string): void {
    const seat = room.seats.find((s) => s.id === playerId);
    if (!seat) return;
    room.seats = room.seats.filter((s) => s.id !== playerId);
    if (!seat.isBot) room.removedTokens.add(seat.token);
    if (room.vipId === playerId) room.vipId = room.seats.find((s) => !s.isBot)?.id ?? null;
    this.fitOptions(room);
    this.store.save(room);
  }

  private addSeat(room: Room, name: string, isBot: boolean): Seat {
    const seat: Seat = {
      id: this.newId(),
      name,
      token: this.newId(),
      isBot,
      connected: true,
      disconnectedAt: null,
    };
    room.seats.push(seat);
    if (!isBot && room.vipId === null) room.vipId = seat.id;
    this.fitOptions(room);
    this.store.save(room);
    return seat;
  }

  private nameTaken(room: Room, name: string): boolean {
    const key = name.trim().toLocaleLowerCase();
    return room.seats.some((s) => s.name.toLocaleLowerCase() === key);
  }

  private gameFor(room: Room): AnyGameModule {
    const game = this.games.get(room.gameId);
    if (!game) throw new Error(`Room ${room.code} has unknown game ${room.gameId}`);
    return game;
  }
}
