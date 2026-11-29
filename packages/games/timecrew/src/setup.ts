import type { Rng, SeatInfo } from '@partybox/shared';
import { START_SPACE } from './board.js';
import type { Ctx, EngineConfig } from './ctx.js';
import { dealCrews, validCrews } from './crews.js';
import type { Mode } from './ids.js';
import { optionsSchema } from './options.js';
import { shuffle } from './random.js';
import { firstAnomaly, startRound } from './round.js';
import { CREW_MIN_PLAYERS, MAX_PLAYERS, MIN_PLAYERS } from './rules.js';
import type { Contestant, TimecrewState } from './state.js';
import { theme } from './theme.js';

const freshContestant = (id: string, name: string, memberIds: string[]): Contestant => ({
  id,
  name,
  memberIds,
  spaceId: START_SPACE,
  chronons: 0,
  tokens: 0,
  items: [],
  frozen: false,
  doubleDown: false,
  stats: {
    votes: 0,
    brain: 0,
    wormholes: 0,
    spent: 0,
    menace: 0,
    duelsWon: 0,
    glitches: 0,
    fooled: 0,
  },
});

/** Throws on a bad table size or bad options, like every game's setup; the room checks first. */
export function createInitialState(
  config: EngineConfig,
  seats: readonly SeatInfo[],
  rng: Rng,
  options?: unknown,
): TimecrewState {
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS) {
    throw new Error(
      `Time Repair Crew needs ${MIN_PLAYERS}-${MAX_PLAYERS} players, got ${seats.length}`,
    );
  }
  const parsed = optionsSchema.parse(options ?? {});
  const ids = seats.map((seat) => seat.id);
  const mode: Mode = parsed.mode === 'crews' && seats.length >= CREW_MIN_PLAYERS ? 'crews' : 'solo';

  let contestants: Contestant[];
  if (mode === 'crews') {
    const crews =
      parsed.crews && validCrews(parsed.crews, ids) ? parsed.crews : dealCrews(ids, rng);
    const names = shuffle([...theme.crewNames], rng);
    contestants = crews.map((members, i) =>
      freshContestant(`crew-${i + 1}`, names[i]!, [...members]),
    );
  } else {
    contestants = seats.map((seat) => freshContestant(seat.id, seat.name, [seat.id]));
  }

  const s: TimecrewState = {
    options: parsed,
    mode,
    players: seats.map((seat) => ({
      id: seat.id,
      name: seat.name,
      contestantId: contestants.find((c) => c.memberIds.includes(seat.id))!.id,
    })),
    contestants,
    round: 1,
    phase: 'roll',
    timer: { seq: 0, durationMs: 0, deadline: null },
    anomaly: START_SPACE,
    reached: [],
    catchUp: [],
    priceMultiplier: 1,
    payoutMultiplier: 1,
    paradoxHistory: [],
    movers: [],
    choices: [],
    duels: [],
    duelIndex: 0,
    duelMissions: [],
    mission: null,
    lastResult: null,
    missionHistory: [],
    usedPromptIds: [...parsed.usedPromptIds],
    passed: [],
    audit: null,
    winners: null,
    log: [],
  };
  const ctx: Ctx = { s, events: [], rng, config };
  s.anomaly = firstAnomaly(ctx);
  startRound(ctx, 1);
  return s;
}
