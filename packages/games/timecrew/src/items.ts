import { contestant, emit, type Ctx, err, take } from './ctx.js';
import { ITEM_IDS, type Era, type ItemId, type RepairItem } from './ids.js';
import { pickWeighted } from './random.js';
import { DROP_WEIGHTS, MAX_ITEMS, PICKPOCKET_AMOUNT } from './rules.js';
import { randomSpaceIn } from './board.js';
import type { Contestant, TimecrewState } from './state.js';
import { theme } from './theme.js';
import type { GameError } from '@partybox/shared';

export const hasRoom = (c: Contestant): boolean => c.items.length < MAX_ITEMS;

export function removeItem(c: Contestant, item: ItemId): void {
  const at = c.items.indexOf(item);
  if (at !== -1) c.items.splice(at, 1);
}

/** Gives a random free item, if there is room. Catch-up evens the odds toward pricier items. */
export function dropItem(ctx: Ctx, c: Contestant): ItemId | null {
  if (!hasRoom(c)) return null;
  const even = ctx.s.catchUp.includes(c.id);
  const item = pickWeighted(ITEM_IDS, (i) => (even ? 1 : DROP_WEIGHTS[i]), ctx.rng);
  c.items.push(item);
  emit(ctx, { type: 'itemGained', contestantId: c.id });
  return item;
}

/** Everyone `c` may aim `item` at. */
export function itemTargets(s: TimecrewState, c: Contestant, item: RepairItem): string[] {
  if (item !== 'freezeRay' && item !== 'pickpocket') return [];
  return s.contestants
    .filter((o) => o.id !== c.id && (item !== 'freezeRay' || !o.frozen))
    .map((o) => o.id);
}

/** Plays a repair-window item. Returns an error without changing anything. */
export function useRepairItem(
  ctx: Ctx,
  c: Contestant,
  item: RepairItem,
  targetId: string | undefined,
  era: Era | undefined,
): GameError | null {
  const { s } = ctx;
  if (!c.items.includes(item)) return err('invalid_action', theme.errors.noItem);
  if (item === 'freezeRay' || item === 'pickpocket') {
    if (!targetId) return err('invalid_action', theme.errors.needTarget);
    if (targetId === c.id || !s.contestants.some((o) => o.id === targetId)) {
      return err('invalid_action', theme.errors.badTarget);
    }
    if (!itemTargets(s, c, item).includes(targetId)) {
      return err('invalid_action', theme.errors.alreadyFrozen);
    }
    const target = contestant(s, targetId);
    removeItem(c, item);
    c.stats.menace += 1;
    if (item === 'freezeRay') {
      target.frozen = true;
      emit(ctx, { type: 'itemUsed', contestantId: c.id, item, targetId });
    } else {
      const amount = take(target, PICKPOCKET_AMOUNT);
      c.chronons += amount;
      emit(ctx, { type: 'itemUsed', contestantId: c.id, item, targetId, amount });
    }
    return null;
  }
  if (item === 'butterflyNet') {
    if (!era) return err('invalid_action', theme.errors.needEra);
    removeItem(c, item);
    s.anomaly = randomSpaceIn(era, ctx.rng);
    emit(ctx, { type: 'itemUsed', contestantId: c.id, item, era });
    emit(ctx, { type: 'anomalyMoved', spaceId: s.anomaly });
    return null;
  }
  if (c.doubleDown) return err('invalid_action', theme.errors.alreadyDoubled);
  removeItem(c, item);
  c.doubleDown = true;
  emit(ctx, { type: 'itemUsed', contestantId: c.id, item });
  return null;
}
