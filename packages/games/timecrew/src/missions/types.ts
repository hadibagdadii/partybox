import type { GameError, Rng } from '@partybox/shared';
import type { Answer } from '../actions.js';
import type { MissionFamily, Tone } from '../ids.js';
import type { Prompt } from '../prompts/types.js';

/** A contestant taking part in one mission. */
export interface MissionEntrant {
  id: string;
  /** Who answers for this entrant. */
  memberIds: string[];
}

export interface MissionContext {
  /** Players who vote. A player never votes for their own entrant's answer. */
  voters: { playerId: string; entrantId: string | null }[];
  tone: Tone;
  rng: Rng;
}

/** What a player may send to a running mission. */
export type MissionAction =
  | { type: 'submit'; answer: Answer; duel?: number }
  | { type: 'crewPick'; answerId: string }
  | { type: 'vote'; answerIds: string[]; final: boolean };

/**
 * One step of a mission. Each step has its own timer; ids never repeat within a mission. A duel
 * module's first stage is `write`: every duel of a round writes at the same time.
 */
export interface MissionStage {
  id: string;
  durationMs: number;
}

export interface MissionEntry {
  entrantId: string;
  /** Sent something in time, blank or hidden included. Earns at least the participation payout. */
  submitted: boolean;
  /** Higher is better; 0 cannot place. */
  score: number;
  votes: number;
  /** Points from an automatically scored mission. */
  brain: number;
  /** Players this entrant's fake answer fooled. */
  fooled: number;
}

export interface MissionPlacement {
  entrantId: string;
  /** 1-based; ties share a rank and the next rank is skipped. Null when the entry cannot place. */
  rank: number | null;
}

export interface MissionPublicView {
  stage: string;
  promptText: string;
  [key: string]: unknown;
}

export type MissionPrivateView = Record<string, unknown>;

/**
 * One mini game. `S` must be plain JSON: it lives inside the game state. The mutating methods work
 * on a copy the engine made, and must not change anything when they return an error.
 */
export interface MissionModule<S = unknown> {
  id: string;
  family: MissionFamily;
  setup(prompt: Prompt, entrants: readonly MissionEntrant[], ctx: MissionContext): S;
  submit(s: S, playerId: string, answer: Answer, rng: Rng): GameError | null;
  /** A crew member's private pick of the crew's entry. */
  crewPick(s: S, playerId: string, answerId: string, rng: Rng): GameError | null;
  vote(s: S, playerId: string, answerIds: string[], final: boolean, rng: Rng): GameError | null;
  /** The current stage's timer ran out. */
  expire(s: S, rng: Rng): void;
  /** Takes an answer out of voting and scoring. */
  hide(s: S, answerId: string, rng: Rng): GameError | null;
  /** The running stage and its time limit; null once the mission is finished. */
  timer(s: S): MissionStage | null;
  waitingOn(s: S): string[];
  legalActions(s: S, playerId: string): MissionAction[];
  /** Safe for the TV: no authorship or correct answers before the reveal, no private choices. */
  publicView(s: S): MissionPublicView;
  privateView(s: S, playerId: string): MissionPrivateView;
  tally(s: S): MissionResult;
  placement(s: S): MissionPlacement[];
}

export interface MissionResult {
  entries: MissionEntry[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyMission = MissionModule<any>;
