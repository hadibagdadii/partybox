import type { GameError } from '@partybox/shared';
import { randomOtherEra, randomSpaceIn, spaceAt } from './board.js';
import { contestant, contestantOf, emit, enter, err, rollerOf, type Ctx } from './ctx.js';
import { startAudit } from './audit.js';
import { REPAIR_ITEMS, type Era, type RepairItem } from './ids.js';
import { itemTargets, useRepairItem } from './items.js';
import { startRound } from './round.js';
import { TIMES, TOKEN_PRICE } from './rules.js';
import type { Contestant, TimecrewState } from './state.js';
import { theme } from './theme.js';

export const tokenPrice = (s: TimecrewState): number => TOKEN_PRICE * s.priceMultiplier;

/** The repair-window items this contestant could play right now. */
export function playableItems(s: TimecrewState, c: Contestant): RepairItem[] {
  if (s.passed.includes(c.id)) return [];
  return REPAIR_ITEMS.filter((item) => {
    if (!c.items.includes(item)) return false;
    if (item === 'doubleDown') return !c.doubleDown;
    if (item === 'butterflyNet') return true;
    return itemTargets(s, c, item).length > 0;
  });
}

const anyPlayable = (s: TimecrewState): boolean =>
  s.contestants.some((c) => playableItems(s, c).length > 0);

/** Everyone who reached the anomaly and can pay buys a token, then the item window opens. */
export function startRepair(ctx: Ctx): void {
  const { s } = ctx;
  s.mission = null;
  s.passed = [];
  const price = tokenPrice(s);
  let bought = false;
  for (const id of s.reached) {
    const c = contestant(s, id);
    if (c.chronons < price) continue;
    c.chronons -= price;
    c.stats.spent += price;
    c.tokens += 1;
    bought = true;
    emit(ctx, { type: 'tokenBought', contestantId: id, price });
  }
  s.reached = [];
  if (bought) {
    s.anomaly = randomSpaceIn(randomOtherEra(spaceAt(s.anomaly).era, ctx.rng), ctx.rng);
    emit(ctx, { type: 'anomalyMoved', spaceId: s.anomaly });
  }
  enter(s, 'repair', anyPlayable(s) ? TIMES.repair : TIMES.repairIdle);
}

export function endRepair(ctx: Ctx): void {
  const { s } = ctx;
  if (s.round >= s.options.rounds) startAudit(ctx);
  else startRound(ctx, s.round + 1);
}

/** The player's contestant, if they make its choices and it has something to play. */
function holder(s: TimecrewState, playerId: string): Contestant | GameError {
  const c = contestantOf(s, playerId);
  if (rollerOf(s, c) !== playerId) return err('not_your_turn', theme.errors.notRoller);
  if (s.passed.includes(c.id)) return err('invalid_action', theme.errors.alreadyDone);
  return c;
}

const isError = (x: Contestant | GameError): x is GameError => 'code' in x;

export function useItem(
  ctx: Ctx,
  playerId: string,
  item: RepairItem,
  targetId?: string,
  era?: Era,
): GameError | null {
  const c = holder(ctx.s, playerId);
  if (isError(c)) return c;
  const error = useRepairItem(ctx, c, item, targetId, era);
  if (error) return error;
  if (!anyPlayable(ctx.s)) endRepair(ctx);
  return null;
}

export function passRepair(ctx: Ctx, playerId: string): GameError | null {
  const { s } = ctx;
  const c = holder(s, playerId);
  if (isError(c)) return c;
  if (playableItems(s, c).length === 0) return err('invalid_action', theme.errors.noItem);
  s.passed.push(c.id);
  if (!anyPlayable(s)) endRepair(ctx);
  return null;
}
