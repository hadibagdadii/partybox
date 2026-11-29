import type {
  AwardId,
  BoostItem,
  Era,
  GusCard,
  ItemId,
  Mode,
  ParadoxEvent,
  Phase,
  RepairItem,
  SpaceType,
} from './ids.js';
import type { MissionResult } from './missions/types.js';
import type { TimecrewOptions } from './options.js';

export interface Player {
  id: string;
  name: string;
  contestantId: string;
}

export interface Stats {
  votes: number;
  brain: number;
  wormholes: number;
  spent: number;
  menace: number;
  duelsWon: number;
  glitches: number;
  fooled: number;
}

/** A pawn on the board: one player in solo mode, one crew in crew mode. */
export interface Contestant {
  id: string;
  name: string;
  /** In rotation order. */
  memberIds: string[];
  spaceId: string;
  chronons: number;
  tokens: number;
  items: ItemId[];
  frozen: boolean;
  doubleDown: boolean;
  stats: Stats;
}

/** One contestant's roll and movement during a jump. */
export interface Mover {
  contestantId: string;
  die: number;
  /** Null until rolled. */
  value: number | null;
  /** Boost items to be used; they leave the inventory when pawns move. */
  boosts: BoostItem[];
  passed: boolean;
  stepsLeft: number;
  /** Chosen next space at the current fork. */
  choice: string | null;
}

/** A shop visit or duel challenge waiting to be resolved. */
export interface Choice {
  contestantId: string;
  kind: 'shop' | 'duel';
  done: boolean;
  item: ItemId | null;
  targetId: string | null;
}

export interface Duel {
  challengerId: string;
  targetId: string;
}

export interface ActiveMission {
  moduleId: string;
  promptId: string;
  /** The module's own state. */
  data: unknown;
}

export interface Timer {
  /** Changes whenever a new timer starts. */
  seq: number;
  durationMs: number;
  /** Set by the first tick after the timer starts. */
  deadline: number | null;
}

export interface Award {
  id: AwardId;
  winnerIds: string[];
}

export interface Audit {
  awards: Award[];
  /** How many awards have been revealed and their tokens handed out. */
  revealed: number;
}

export interface Payout {
  contestantId: string;
  rank: number | null;
  amount: number;
  doubled: boolean;
}

/** Public record of this round, detailed enough to animate. Never carries a private choice. */
export type TimecrewEvent =
  | { type: 'roundStarted'; round: number }
  | { type: 'paradox'; event: ParadoxEvent }
  | { type: 'frozenSkip'; contestantId: string }
  | { type: 'boosted'; contestantId: string; items: BoostItem[] }
  | { type: 'moved'; contestantId: string; roll: number; path: string[] }
  | { type: 'reachedAnomaly'; contestantId: string }
  | {
      type: 'batch';
      space: SpaceType;
      results: {
        contestantId: string;
        delta?: number;
        to?: string;
        withId?: string;
        card?: GusCard;
      }[];
    }
  | { type: 'itemGained'; contestantId: string }
  | { type: 'itemLost'; contestantId: string }
  | { type: 'bought'; contestantId: string }
  | { type: 'challenged'; challengerId: string; targetId: string }
  | { type: 'missionStarted'; missionId: string }
  | { type: 'missionPaid'; missionId: string; payouts: Payout[] }
  | { type: 'duelStarted'; challengerId: string; targetId: string }
  | {
      type: 'duelResolved';
      challengerId: string;
      targetId: string;
      winnerId: string | null;
      amount: number;
    }
  | { type: 'tokenBought'; contestantId: string; price: number }
  | { type: 'anomalyMoved'; spaceId: string }
  | {
      type: 'itemUsed';
      contestantId: string;
      item: RepairItem;
      targetId?: string;
      era?: Era;
      amount?: number;
    }
  | { type: 'auditStarted'; count: number }
  | { type: 'award'; award: Award }
  | { type: 'gameOver'; winners: string[] };

export type TimecrewEventType = TimecrewEvent['type'];

export interface TimecrewState {
  options: TimecrewOptions;
  /** The mode actually played: crews falls back to solo under 6 players. */
  mode: Mode;
  players: Player[];
  contestants: Contestant[];
  round: number;
  phase: Phase;
  timer: Timer;
  anomaly: string;
  /** Contestants that reached the anomaly this round. */
  reached: string[];
  /** Contestants in the bottom third at the start of this jump. */
  catchUp: string[];
  priceMultiplier: number;
  payoutMultiplier: number;
  paradoxHistory: ParadoxEvent[];
  movers: Mover[];
  choices: Choice[];
  /** Duels challenged this round, in the order they run. */
  duels: Duel[];
  duelIndex: number;
  /**
   * Duel missions not yet voted on, in order: all of them while they write, then the ones after
   * the running duel. Never copied into a view.
   */
  duelMissions: ActiveMission[];
  mission: ActiveMission | null;
  /** The most recent finished mission's results, once paid. */
  lastResult: { missionId: string; result: MissionResult; payouts: Payout[] } | null;
  missionHistory: string[];
  usedPromptIds: string[];
  /** Contestants done with the repair window. */
  passed: string[];
  audit: Audit | null;
  winners: string[] | null;
  /** This round's public events, after last round's until pawns move. */
  log: TimecrewEvent[];
}
