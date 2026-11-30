/**
 * The only way state reaches clients. The host view is public: who has acted, never what they
 * chose, and nothing a mission keeps secret before its reveal.
 */
import type { ClientAction } from './actions.js';
import { spaceAt } from './board.js';
import { contestant, rollerOf, type EngineConfig } from './ctx.js';
import type { Era, ItemId, MissionFamily, Mode, Phase, RepairItem, Rounds, Tone } from './ids.js';
import { itemTargets } from './items.js';
import { atFork, moverOf, usableBoosts } from './jump.js';
import { legalActions, waitingOn } from './legal.js';
import { duelTurn, duelWriters, isWriting, missionModule } from './missions/run.js';
import type { MissionPrivateView, MissionPublicView } from './missions/types.js';
import { playableItems, tokenPrice } from './repair.js';
import { itemPrice, shopOffers } from './spaces.js';
import { rankOf } from './standings.js';
import type {
  Award,
  Choice,
  Duel,
  Payout,
  Player,
  TimecrewEvent,
  TimecrewState,
  Timer,
} from './state.js';
import { theme } from './theme.js';

export interface ContestantView {
  id: string;
  name: string;
  memberIds: string[];
  rollerId: string;
  spaceId: string;
  chronons: number;
  tokens: number;
  /** How many items; which ones is private. */
  itemCount: number;
  frozen: boolean;
  doubleDown: boolean;
  /** In the bottom third for this jump. */
  catchUp: boolean;
  /** Place by Fix Tokens, then chronons; ties share it. */
  rank: number;
}

export interface MoverView {
  contestantId: string;
  die: number;
  rolled: boolean;
  /** Shown only once pawns move. */
  roll: number | null;
}

export interface TimecrewHostView {
  phase: Phase;
  round: number;
  rounds: Rounds;
  mode: Mode;
  tone: Tone;
  /** Show the 18+ badge. */
  adultsOnly: boolean;
  /** GUS's line for this phase. */
  herald: string;
  timer: Timer;
  anomaly: { spaceId: string; era: Era };
  tokenPrice: number;
  players: Player[];
  contestants: ContestantView[];
  /** Set from the roll until space effects are shown. */
  movers: MoverView[];
  choices: { contestantId: string; kind: Choice['kind']; done: boolean }[];
  duels: Duel[];
  mission: { id: string; family: MissionFamily; view: MissionPublicView } | null;
  duel: (Duel & { index: number; view: MissionPublicView }) | null;
  /** Every duel of the round while they write together: prompts and who has written, no answers. */
  duelWriting: (Duel & { index: number; promptText: string; written: string[] })[] | null;
  /** The last mission's payouts, once made. */
  payouts: { missionId: string; payouts: Payout[] } | null;
  /** Contestants done with the repair window. */
  passed: string[];
  audit: { total: number; awards: Award[] } | null;
  winners: string[] | null;
  waitingOn: string[];
  /** This round's public events. */
  log: TimecrewEvent[];
}

export interface TimecrewPlayerView extends TimecrewHostView {
  /** Null for ids not seated in this game. */
  you: { playerId: string; contestantId: string; isRoller: boolean } | null;
  items: ItemId[];
  roll: { value: number | null; boostsUsed: string[]; usable: string[] } | null;
  forkOptions: string[];
  choice:
    | (Pick<Choice, 'kind' | 'done' | 'item' | 'targetId'> & {
        offers: ItemId[];
        /** What each offer costs right now. */
        prices: Partial<Record<ItemId, number>>;
        targets: string[];
      })
    | null;
  repairItems: { item: RepairItem; targets: string[] }[];
  missionPrivate: MissionPrivateView | null;
  /** The duel you are writing for, as an index into `duelWriting`. */
  duelTurn: number | null;
  legalActions: ClientAction[];
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const jumping = (phase: Phase): boolean =>
  phase === 'roll' || phase === 'boost' || phase === 'forks' || phase === 'resolve';

/**
 * Built field by field: a duel whose two answers are in has already moved on to its ballot, whose
 * view would show them early.
 */
const writingDuels = (config: EngineConfig, s: TimecrewState) =>
  s.duelMissions.map((mission, index) => {
    const duel = s.duels[index]!;
    const unwritten = isWriting(config.duel, mission) ? config.duel.waitingOn(mission.data) : [];
    return {
      ...duel,
      index,
      promptText: config.duel.publicView(mission.data).promptText,
      written: duelWriters(s, duel).filter((id) => !unwritten.includes(id)),
    };
  });

export function getHostView(config: EngineConfig, s: TimecrewState): TimecrewHostView {
  const rollsShown = s.phase === 'forks' || s.phase === 'resolve';
  const module = s.mission ? missionModule({ config }, s.mission.moduleId) : null;
  const duel = s.phase === 'duel' ? s.duels[s.duelIndex]! : null;
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.options.rounds,
    mode: s.mode,
    tone: s.options.tone,
    adultsOnly: s.options.tone === 'spicy',
    herald: theme.gus[s.phase],
    timer: { ...s.timer },
    anomaly: { spaceId: s.anomaly, era: spaceAt(s.anomaly).era },
    tokenPrice: tokenPrice(s),
    players: s.players.map((p) => ({ ...p })),
    contestants: s.contestants.map((c) => ({
      id: c.id,
      name: c.name,
      memberIds: [...c.memberIds],
      rollerId: rollerOf(s, c),
      spaceId: c.spaceId,
      chronons: c.chronons,
      tokens: c.tokens,
      itemCount: c.items.length,
      frozen: c.frozen,
      doubleDown: c.doubleDown,
      catchUp: s.catchUp.includes(c.id),
      rank: rankOf(c, s.contestants),
    })),
    movers: jumping(s.phase)
      ? s.movers.map((m) => ({
          contestantId: m.contestantId,
          die: m.die,
          rolled: m.value !== null,
          roll: rollsShown ? m.value : null,
        }))
      : [],
    choices: s.choices.map(({ contestantId, kind, done }) => ({ contestantId, kind, done })),
    duels: copy(s.duels),
    mission:
      s.phase === 'mission'
        ? {
            id: module!.id,
            family: module!.family,
            view: copy(module!.publicView(s.mission!.data)),
          }
        : null,
    duel: duel
      ? { ...duel, index: s.duelIndex, view: copy(module!.publicView(s.mission!.data)) }
      : null,
    duelWriting: s.phase === 'duelWrite' ? writingDuels(config, s) : null,
    payouts: s.lastResult
      ? copy({ missionId: s.lastResult.missionId, payouts: s.lastResult.payouts })
      : null,
    passed: [...s.passed],
    audit: s.audit
      ? {
          total: s.audit.awards.length,
          awards: copy(s.audit.awards.slice(0, s.audit.revealed)),
        }
      : null,
    winners: s.winners && [...s.winners],
    waitingOn: waitingOn(config, s),
    log: copy(s.log),
  };
}

export function getPlayerView(
  config: EngineConfig,
  s: TimecrewState,
  playerId: string,
): TimecrewPlayerView {
  const host = getHostView(config, s);
  const player = s.players.find((p) => p.id === playerId);
  const nothing = {
    you: null,
    items: [],
    roll: null,
    forkOptions: [],
    choice: null,
    repairItems: [],
    missionPrivate: null,
    duelTurn: null,
    legalActions: [],
  };
  if (!player) return { ...host, ...nothing };

  const c = contestant(s, player.contestantId);
  const mover = jumping(s.phase) ? moverOf(s, c.id) : undefined;
  const choice = s.choices.find((ch) => ch.contestantId === c.id);
  const turn = s.phase === 'duelWrite' ? duelTurn(config, s, playerId) : null;
  // The mission you are acting in: the running one, or the duel you are writing for.
  const mine =
    turn !== null
      ? s.duelMissions[turn]!
      : s.phase === 'mission' || s.phase === 'duel'
        ? s.mission
        : null;
  return {
    ...host,
    you: { playerId, contestantId: c.id, isRoller: rollerOf(s, c) === playerId },
    items: [...c.items],
    roll: mover
      ? {
          value: mover.value,
          boostsUsed: [...mover.boosts],
          usable: s.phase === 'boost' ? usableBoosts(c, mover) : [],
        }
      : null,
    forkOptions:
      s.phase === 'forks' && mover && atFork(s, mover) ? [...spaceAt(c.spaceId).next] : [],
    choice: choice
      ? {
          kind: choice.kind,
          done: choice.done,
          item: choice.item,
          targetId: choice.targetId,
          offers: choice.kind === 'shop' ? shopOffers(s, c) : [],
          prices:
            choice.kind === 'shop'
              ? Object.fromEntries(shopOffers(s, c).map((item) => [item, itemPrice(s, item)]))
              : {},
          targets:
            choice.kind === 'duel'
              ? s.contestants.filter((o) => o.id !== c.id).map((o) => o.id)
              : [],
        }
      : null,
    repairItems:
      s.phase === 'repair'
        ? playableItems(s, c).map((item) => ({ item, targets: itemTargets(s, c, item) }))
        : [],
    missionPrivate: mine
      ? copy(missionModule({ config }, mine.moduleId).privateView(mine.data, playerId))
      : null,
    duelTurn: turn,
    legalActions: legalActions(config, s, playerId),
  };
}
