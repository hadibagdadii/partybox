import { randomSpaceIn, sameSpotIn, spaceAt } from './board.js';
import { emit, enter, type Ctx } from './ctx.js';
import { ERAS, PARADOX_EVENTS, type Era } from './ids.js';
import { dropItem } from './items.js';
import { startJump } from './jump.js';
import { pick } from './random.js';
import { PARADOX_ROUNDS, TIMES } from './rules.js';
import { arrive } from './spaces.js';
import { bottomThird } from './standings.js';

/** Clears the last round's leftovers (its log stays until pawns move), then opens with a Paradox Event or the jump. */
export function startRound(ctx: Ctx, round: number): void {
  const { s } = ctx;
  s.round = round;
  s.reached = [];
  s.movers = [];
  s.choices = [];
  s.duels = [];
  s.duelIndex = 0;
  s.duelMissions = [];
  s.mission = null;
  s.lastResult = null;
  s.passed = [];
  s.priceMultiplier = 1;
  s.payoutMultiplier = 1;
  s.catchUp = bottomThird(s.contestants);
  emit(ctx, { type: 'roundStarted', round });
  if (PARADOX_ROUNDS.includes(round)) startParadox(ctx);
  else startJump(ctx);
}

function startParadox(ctx: Ctx): void {
  const { s } = ctx;
  const event = pick(
    PARADOX_EVENTS.filter((e) => !s.paradoxHistory.includes(e)),
    ctx.rng,
  );
  s.paradoxHistory.push(event);
  emit(ctx, { type: 'paradox', event });
  switch (event) {
    case 'swapEras': {
      // One rotation of the eras, so every pawn changes era.
      const shift = 1 + ctx.rng.int(ERAS.length - 1);
      for (const c of s.contestants) {
        const from = ERAS.indexOf(spaceAt(c.spaceId).era);
        const era = ERAS[(from + shift) % ERAS.length] as Era;
        arrive(ctx, c, sameSpotIn(c.spaceId, era));
      }
      break;
    }
    case 'doublePrices':
      s.priceMultiplier = 2;
      break;
    case 'doublePayouts':
      s.payoutMultiplier = 2;
      break;
    case 'freeItems':
      for (const c of s.contestants) dropItem(ctx, c);
      break;
  }
  enter(s, 'paradox', TIMES.paradox);
}

/** A random space in an era, for a new game's anomaly. */
export const firstAnomaly = (ctx: Ctx): string => {
  const eras = ERAS.filter((e) => e !== 'dinosaur');
  return randomSpaceIn(pick(eras, ctx.rng), ctx.rng);
};
