import type { GameError } from '@partybox/shared';
import { mainSpaces, previousSpace, randomOtherEra, randomSpaceIn, spaceAt } from './board.js';
import { contestant, contestantOf, emit, enter, err, rollerOf, take, type Ctx } from './ctx.js';
import { GUS_CARDS, ITEM_IDS, SPACE_TYPES, type GusCard, type ItemId } from './ids.js';
import { dropItem, hasRoom, removeItem } from './items.js';
import { startMission } from './missions/run.js';
import { pick, pickWeighted, shuffle } from './random.js';
import {
  BACKSLIDE_STEPS,
  BUTTERFINGERS_FEE,
  CATCH_UP_CARD_WEIGHT,
  CHRONON_GAIN,
  DUEL_CONSOLATION,
  FINE,
  GLITCH_LOSS,
  GOOD_CARDS,
  ITEM_PRICES,
  MAX_DUELS,
  PAYDAY,
  TIMES,
  TURBO_STEPS,
  WHIP_ROUND,
} from './rules.js';
import type { Choice, Contestant, TimecrewEvent, TimecrewState } from './state.js';
import { theme } from './theme.js';

type Result = Extract<TimecrewEvent, { type: 'batch' }>['results'][number];

/**
 * Puts a pawn on a space without triggering its effect. Landing on the anomaly counts as reaching
 * it; `passed` marks a pawn that walked over it on the way.
 */
export function arrive(ctx: Ctx, c: Contestant, spaceId: string, passed = false): void {
  c.spaceId = spaceId;
  if ((passed || spaceId === ctx.s.anomaly) && !ctx.s.reached.includes(c.id)) {
    ctx.s.reached.push(c.id);
    emit(ctx, { type: 'reachedAnomaly', contestantId: c.id });
  }
}

function step(ctx: Ctx, c: Contestant, steps: number, next: (id: string) => string): string {
  for (let i = 0; i < steps; i++) arrive(ctx, c, next(c.spaceId));
  return c.spaceId;
}

/** Applies one GUS card and returns what to show for it. */
export function applyCard(ctx: Ctx, c: Contestant, card: GusCard): Result {
  const { s } = ctx;
  const result: Result = { contestantId: c.id, card };
  switch (card) {
    case 'payday':
      c.chronons += PAYDAY;
      result.delta = PAYDAY;
      break;
    case 'fine':
      result.delta = -take(c, FINE);
      break;
    case 'supplyDrop':
      dropItem(ctx, c);
      break;
    case 'turbo':
      result.to = step(ctx, c, TURBO_STEPS, (id) => spaceAt(id).next[0] as string);
      break;
    case 'backslide':
      result.to = step(ctx, c, BACKSLIDE_STEPS, previousSpace);
      break;
    case 'anomalyPing': {
      const to = randomSpaceIn(spaceAt(s.anomaly).era, ctx.rng);
      arrive(ctx, c, to);
      result.to = to;
      break;
    }
    case 'whipRound': {
      let total = 0;
      for (const other of s.contestants) {
        if (other.id !== c.id) total += take(other, WHIP_ROUND);
      }
      c.chronons += total;
      result.delta = total;
      break;
    }
    case 'butterfingers':
      if (c.items.length > 0) {
        removeItem(c, pick(c.items, ctx.rng));
        emit(ctx, { type: 'itemLost', contestantId: c.id });
      } else {
        result.delta = -take(c, BUTTERFINGERS_FEE);
      }
      break;
  }
  return result;
}

export const drawCard = (ctx: Ctx, c: Contestant): GusCard => {
  const boosted = ctx.s.catchUp.includes(c.id);
  return pickWeighted(
    GUS_CARDS,
    (card) => (boosted && GOOD_CARDS.includes(card) ? CATCH_UP_CARD_WEIGHT : 1),
    ctx.rng,
  );
};

/** One contestant's effect for an automatic space type. Shop and duel are chosen afterwards. */
function effect(ctx: Ctx, c: Contestant, type: (typeof SPACE_TYPES)[number]): Result | null {
  const { s } = ctx;
  switch (type) {
    case 'chronon':
      c.chronons += CHRONON_GAIN;
      return { contestantId: c.id, delta: CHRONON_GAIN };
    case 'glitch':
      c.stats.glitches += 1;
      return { contestantId: c.id, delta: -take(c, GLITCH_LOSS) };
    case 'wormhole': {
      c.stats.wormholes += 1;
      const era = randomOtherEra(spaceAt(c.spaceId).era, ctx.rng);
      const to = pick(mainSpaces(era), ctx.rng).id;
      arrive(ctx, c, to);
      return { contestantId: c.id, to };
    }
    case 'gus':
      return applyCard(ctx, c, drawCard(ctx, c));
    case 'paradox': {
      const other = pick(
        s.contestants.filter((o) => o.id !== c.id),
        ctx.rng,
      );
      const delta = other.chronons - c.chronons;
      [c.chronons, other.chronons] = [other.chronons, c.chronons];
      return { contestantId: c.id, withId: other.id, delta };
    }
    case 'shop':
    case 'duel':
      return null;
  }
}

/** What an item costs right now; Inflation doubles it. */
export const itemPrice = (s: TimecrewState, item: ItemId): number =>
  ITEM_PRICES[item] * s.priceMultiplier;

export const shopOffers = (s: TimecrewState, c: Contestant): ItemId[] =>
  hasRoom(c) ? ITEM_IDS.filter((i) => itemPrice(s, i) <= c.chronons) : [];

/** Who gets to challenge: everyone who landed on a Duel space, or a random few of them. */
const duelists = (ctx: Ctx, landed: Contestant[]): Contestant[] =>
  landed.length <= MAX_DUELS ? landed : shuffle([...landed], ctx.rng).slice(0, MAX_DUELS);

/** Space effects for every pawn that moved, one type at a time, then the shop and duel choices. */
export function resolveSpaces(ctx: Ctx): void {
  const { s } = ctx;
  // Grouped before any effect, so a pawn moved by one does not trigger a second space.
  const groups = SPACE_TYPES.map((type) => ({
    type,
    landed: s.movers
      .map((m) => contestant(s, m.contestantId))
      .filter((c) => spaceAt(c.spaceId).type === type),
  }));
  const order: (typeof SPACE_TYPES)[number][] = [
    'chronon',
    'glitch',
    'wormhole',
    'gus',
    'paradox',
    'shop',
    'duel',
  ];
  const pending: Choice[] = [];
  for (const type of order) {
    const landed = groups.find((g) => g.type === type)!.landed;
    if (landed.length === 0) continue;
    if (type === 'shop' || type === 'duel') {
      const asked = type === 'duel' ? duelists(ctx, landed) : landed;
      const results = landed.map((c): Result => {
        if (asked.includes(c)) {
          pending.push({
            contestantId: c.id,
            kind: type,
            done: false,
            item: null,
            targetId: null,
          });
          return { contestantId: c.id };
        }
        c.chronons += DUEL_CONSOLATION;
        return { contestantId: c.id, delta: DUEL_CONSOLATION };
      });
      emit(ctx, { type: 'batch', space: type, results });
      continue;
    }
    const sequence = type === 'paradox' ? shuffle([...landed], ctx.rng) : landed;
    const results: Result[] = [];
    for (const c of sequence) results.push(effect(ctx, c, type)!);
    emit(ctx, { type: 'batch', space: type, results });
  }
  s.choices = pending;
  enter(s, 'resolve', TIMES.resolve);
}

/** After the results display: ask the shoppers and challengers, then play the mission. */
export function startChoices(ctx: Ctx): void {
  const { s } = ctx;
  // Offers are checked now, after every effect has changed purses.
  s.choices = s.choices.filter(
    (ch) => ch.kind === 'duel' || shopOffers(s, contestant(s, ch.contestantId)).length > 0,
  );
  if (s.choices.length > 0) enter(s, 'choices', TIMES.choices);
  else startMission(ctx);
}

function ownChoice(s: TimecrewState, playerId: string, kind: Choice['kind']): Choice | GameError {
  const c = contestantOf(s, playerId);
  if (rollerOf(s, c) !== playerId) return err('not_your_turn', theme.errors.notRoller);
  const choice = s.choices.find((ch) => ch.contestantId === c.id);
  if (!choice || choice.kind !== kind) return err('invalid_action', theme.errors.wrongPhase);
  if (choice.done) return err('invalid_action', theme.errors.alreadyDone);
  return choice;
}

const isError = (x: Choice | GameError): x is GameError => 'code' in x;

const closeIfDone = (ctx: Ctx): void => {
  if (ctx.s.choices.every((ch) => ch.done)) finishChoices(ctx);
};

export function buy(ctx: Ctx, playerId: string, item: ItemId): GameError | null {
  const { s } = ctx;
  const choice = ownChoice(s, playerId, 'shop');
  if (isError(choice)) return choice;
  const c = contestant(s, choice.contestantId);
  if (!hasRoom(c)) return err('invalid_action', theme.errors.inventoryFull);
  if (!shopOffers(s, c).includes(item)) return err('invalid_action', theme.errors.cannotAfford);
  choice.item = item;
  choice.done = true;
  closeIfDone(ctx);
  return null;
}

export function passShop(ctx: Ctx, playerId: string): GameError | null {
  const choice = ownChoice(ctx.s, playerId, 'shop');
  if (isError(choice)) return choice;
  choice.done = true;
  closeIfDone(ctx);
  return null;
}

export function challenge(ctx: Ctx, playerId: string, targetId: string): GameError | null {
  const { s } = ctx;
  const choice = ownChoice(s, playerId, 'duel');
  if (isError(choice)) return choice;
  if (targetId === choice.contestantId || !s.contestants.some((c) => c.id === targetId)) {
    return err('invalid_action', theme.errors.badTarget);
  }
  choice.targetId = targetId;
  choice.done = true;
  closeIfDone(ctx);
  return null;
}

/** Applies every choice together; a silent challenger gets a random opponent. */
export function finishChoices(ctx: Ctx): void {
  const { s } = ctx;
  for (const choice of s.choices) {
    const c = contestant(s, choice.contestantId);
    if (choice.kind === 'shop') {
      if (!choice.item) continue;
      const price = itemPrice(s, choice.item);
      c.chronons -= price;
      c.stats.spent += price;
      c.items.push(choice.item);
      emit(ctx, { type: 'bought', contestantId: c.id });
    } else {
      const targetId =
        choice.targetId ??
        pick(
          s.contestants.filter((o) => o.id !== c.id),
          ctx.rng,
        ).id;
      s.duels.push({ challengerId: c.id, targetId });
      emit(ctx, { type: 'challenged', challengerId: c.id, targetId });
    }
  }
  s.choices = [];
  startMission(ctx);
}
