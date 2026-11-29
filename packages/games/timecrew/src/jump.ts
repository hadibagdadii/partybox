import type { GameError } from '@partybox/shared';
import { spaceAt } from './board.js';
import { contestant, contestantOf, emit, enter, err, rollerOf, type Ctx } from './ctx.js';
import { BOOST_ITEMS, type BoostItem } from './ids.js';
import { removeItem } from './items.js';
import { pick } from './random.js';
import { CATCH_UP_DIE, DIE, FAST_FORWARD_STEPS, TIMES } from './rules.js';
import { arrive, resolveSpaces } from './spaces.js';
import type { Contestant, Mover, TimecrewState } from './state.js';
import { theme } from './theme.js';

/** Frozen contestants sit this jump out; everyone else rolls at once. */
export function startJump(ctx: Ctx): void {
  const { s } = ctx;
  s.movers = [];
  for (const c of s.contestants) {
    if (c.frozen) {
      c.frozen = false;
      emit(ctx, { type: 'frozenSkip', contestantId: c.id });
      continue;
    }
    s.movers.push({
      contestantId: c.id,
      die: s.catchUp.includes(c.id) ? CATCH_UP_DIE : DIE,
      value: null,
      boosts: [],
      passed: false,
      stepsLeft: 0,
      choice: null,
    });
  }
  if (s.movers.length === 0) resolveSpaces(ctx);
  else enter(s, 'roll', TIMES.roll);
}

export const moverOf = (s: TimecrewState, contestantId: string): Mover | undefined =>
  s.movers.find((m) => m.contestantId === contestantId);

/** The mover this player rolls for, or why they cannot act for one. */
function ownMover(s: TimecrewState, playerId: string): Mover | GameError {
  const c = contestantOf(s, playerId);
  if (rollerOf(s, c) !== playerId) return err('not_your_turn', theme.errors.notRoller);
  return moverOf(s, c.id) ?? err('invalid_action', theme.errors.wrongPhase);
}

const isError = (x: Mover | GameError): x is GameError => 'code' in x;

const rollDie = (ctx: Ctx, mover: Mover): void => {
  mover.value = 1 + ctx.rng.int(mover.die);
};

export function roll(ctx: Ctx, playerId: string): GameError | null {
  const mover = ownMover(ctx.s, playerId);
  if (isError(mover)) return mover;
  if (mover.value !== null) return err('invalid_action', theme.errors.alreadyDone);
  rollDie(ctx, mover);
  if (ctx.s.movers.every((m) => m.value !== null)) startBoost(ctx);
  return null;
}

export function expireRoll(ctx: Ctx): void {
  for (const m of ctx.s.movers) if (m.value === null) rollDie(ctx, m);
  startBoost(ctx);
}

/** The boost items this contestant may still use on this roll. */
export function usableBoosts(c: Contestant, mover: Mover): BoostItem[] {
  if (mover.passed) return [];
  return BOOST_ITEMS.filter((item) => c.items.includes(item) && !mover.boosts.includes(item));
}

const boostPending = (s: TimecrewState): boolean =>
  s.movers.some((m) => usableBoosts(contestant(s, m.contestantId), m).length > 0);

function startBoost(ctx: Ctx): void {
  if (boostPending(ctx.s)) enter(ctx.s, 'boost', TIMES.boost);
  else startMovement(ctx);
}

export function useBoost(ctx: Ctx, playerId: string, item: BoostItem): GameError | null {
  const { s } = ctx;
  const mover = ownMover(s, playerId);
  if (isError(mover)) return mover;
  const c = contestant(s, mover.contestantId);
  if (mover.boosts.includes(item)) return err('invalid_action', theme.errors.boostUsed);
  if (mover.passed) return err('invalid_action', theme.errors.alreadyDone);
  if (!c.items.includes(item)) return err('invalid_action', theme.errors.noItem);
  mover.boosts.push(item);
  if (item === 'rewind') rollDie(ctx, mover);
  if (!boostPending(s)) startMovement(ctx);
  return null;
}

export function passBoost(ctx: Ctx, playerId: string): GameError | null {
  const { s } = ctx;
  const mover = ownMover(s, playerId);
  if (isError(mover)) return mover;
  if (usableBoosts(contestant(s, mover.contestantId), mover).length === 0) {
    return err('invalid_action', theme.errors.alreadyDone);
  }
  mover.passed = true;
  if (!boostPending(s)) startMovement(ctx);
  return null;
}

/** Spends the boost items, fixes each pawn's step count, and starts walking. */
export function startMovement(ctx: Ctx): void {
  const { s } = ctx;
  // Last round's repair stays in the log until now, so the TV can still show it.
  s.log = s.log.slice(s.log.map((e) => e.type).lastIndexOf('roundStarted'));
  for (const m of s.movers) {
    const c = contestant(s, m.contestantId);
    for (const item of m.boosts) removeItem(c, item);
    if (m.boosts.length > 0) {
      emit(ctx, { type: 'boosted', contestantId: c.id, items: [...m.boosts] });
    }
    m.stepsLeft = m.value! + (m.boosts.includes('fastForward') ? FAST_FORWARD_STEPS : 0);
  }
  walk(ctx);
}

export const atFork = (s: TimecrewState, m: Mover): boolean =>
  m.stepsLeft > 0 && spaceAt(contestant(s, m.contestantId).spaceId).next.length > 1;

/** Moves every pawn until it is done or needs a fork choice; all choices are asked together. */
function walk(ctx: Ctx): void {
  const { s } = ctx;
  for (const m of s.movers) {
    const c = contestant(s, m.contestantId);
    const path: string[] = [];
    let crossed = false;
    while (m.stepsLeft > 0) {
      const options = spaceAt(c.spaceId).next;
      if (options.length > 1 && m.choice === null) break;
      const to = m.choice ?? (options[0] as string);
      m.choice = null;
      m.stepsLeft -= 1;
      path.push(to);
      if (to === s.anomaly) crossed = true;
      c.spaceId = to;
    }
    if (path.length > 0) {
      emit(ctx, { type: 'moved', contestantId: c.id, roll: m.value!, path });
      if (crossed) arrive(ctx, c, c.spaceId, true);
    }
  }
  if (s.movers.some((m) => atFork(s, m))) enter(s, 'forks', TIMES.forks);
  else resolveSpaces(ctx);
}

export function chooseFork(ctx: Ctx, playerId: string, spaceId: string): GameError | null {
  const { s } = ctx;
  const mover = ownMover(s, playerId);
  if (isError(mover)) return mover;
  if (!atFork(s, mover)) return err('invalid_action', theme.errors.alreadyDone);
  if (mover.choice !== null) return err('invalid_action', theme.errors.alreadyDone);
  if (!spaceAt(contestant(s, mover.contestantId).spaceId).next.includes(spaceId)) {
    return err('invalid_action', theme.errors.badPath);
  }
  mover.choice = spaceId;
  if (s.movers.every((m) => !atFork(s, m) || m.choice !== null)) walk(ctx);
  return null;
}

export function expireForks(ctx: Ctx): void {
  const { s } = ctx;
  for (const m of s.movers) {
    if (atFork(s, m) && m.choice === null) {
      m.choice = pick(spaceAt(contestant(s, m.contestantId).spaceId).next, ctx.rng);
    }
  }
  walk(ctx);
}
