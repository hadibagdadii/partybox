import type { GameError, Rng } from '@partybox/shared';
import type { Phase } from './ids.js';
import type { AnyMission } from './missions/types.js';
import type { Prompt } from './prompts/types.js';
import type { Contestant, TimecrewEvent, TimecrewState } from './state.js';

/** The missions and prompts a game is built from. */
export interface EngineConfig {
  missions: readonly AnyMission[];
  duel: AnyMission;
  prompts: readonly Prompt[];
}

/** The working copy of state for one action, plus the events it emits. */
export interface Ctx {
  s: TimecrewState;
  events: TimecrewEvent[];
  rng: Rng;
  config: EngineConfig;
}

export const err = (code: GameError['code'], message: string): GameError => ({ code, message });

export function emit(ctx: Ctx, event: TimecrewEvent): void {
  ctx.s.log.push(event);
  ctx.events.push(event);
}

/** Starts a fresh timer. Its deadline is set by the next tick. */
export function startTimer(s: TimecrewState, durationMs: number): void {
  s.timer = { seq: s.timer.seq + 1, durationMs, deadline: null };
}

export function enter(s: TimecrewState, phase: Phase, durationMs: number): void {
  s.phase = phase;
  startTimer(s, durationMs);
}

export function contestant(s: TimecrewState, id: string): Contestant {
  const found = s.contestants.find((c) => c.id === id);
  if (!found) throw new Error(`no contestant ${id}`);
  return found;
}

export const contestantOf = (s: TimecrewState, playerId: string): Contestant =>
  contestant(s, s.players.find((p) => p.id === playerId)!.contestantId);

/** Who rolls and makes the pawn's choices this round. Rotates through a crew. */
export const rollerOf = (s: TimecrewState, c: Contestant): string =>
  c.memberIds[(s.round - 1) % c.memberIds.length] as string;

/** Takes up to `amount` chronons; returns what was actually taken. */
export function take(c: Contestant, amount: number): number {
  const taken = Math.min(c.chronons, amount);
  c.chronons -= taken;
  return taken;
}
