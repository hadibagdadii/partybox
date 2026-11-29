import { contestant, emit, enter, type Ctx } from './ctx.js';
import { AWARD_IDS, type AwardId } from './ids.js';
import { shuffle } from './random.js';
import { AUDIT_AWARDS, TIMES } from './rules.js';
import { winnersOf } from './standings.js';
import type { Award, Contestant, Stats } from './state.js';

export const AWARD_STAT: Record<AwardId, keyof Stats> = {
  crowdFavorite: 'votes',
  bigBrain: 'brain',
  frequentFlyer: 'wormholes',
  bigSpender: 'spent',
  menace: 'menace',
  duelist: 'duelsWon',
  unluckyIntern: 'glitches',
  ghostWriter: 'fooled',
};

/** Everyone tied for the lead in an award's stat; empty when nobody has any. */
export function leaders(contestants: readonly Contestant[], award: AwardId): string[] {
  const stat = AWARD_STAT[award];
  const best = Math.max(...contestants.map((c) => c.stats[stat]));
  return best > 0 ? contestants.filter((c) => c.stats[stat] === best).map((c) => c.id) : [];
}

/** Draws the awards. They are revealed, and their tokens paid, one per audit step. */
export function startAudit(ctx: Ctx): void {
  const { s } = ctx;
  const candidates = AWARD_IDS.map((id) => ({ id, winnerIds: leaders(s.contestants, id) })).filter(
    (a) => a.winnerIds.length > 0,
  );
  const awards: Award[] = shuffle(candidates, ctx.rng).slice(0, AUDIT_AWARDS);
  s.audit = { awards, revealed: 0 };
  emit(ctx, { type: 'auditStarted', count: awards.length });
  enter(s, 'audit', TIMES.audit);
}

/** Reveals the next award; once all have been shown, names the winners. */
export function stepAudit(ctx: Ctx): void {
  const { s } = ctx;
  const audit = s.audit!;
  const award = audit.awards[audit.revealed];
  if (award) {
    audit.revealed += 1;
    for (const id of award.winnerIds) contestant(s, id).tokens += 1;
    emit(ctx, { type: 'award', award });
    enter(s, 'audit', TIMES.audit);
    return;
  }
  s.winners = winnersOf(s.contestants);
  emit(ctx, { type: 'gameOver', winners: [...s.winners] });
  enter(s, 'over', 0);
}
