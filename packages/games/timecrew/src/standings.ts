import type { Contestant } from './state.js';

/** Positive when `a` stands ahead of `b`: Fix Tokens, then chronons. */
type Standing = Pick<Contestant, 'tokens' | 'chronons'>;

export const compareStanding = (a: Standing, b: Standing): number =>
  a.tokens - b.tokens || a.chronons - b.chronons;

/** 1-based place; contestants tied on tokens and chronons share it. */
export const rankOf = (c: Standing, all: readonly Standing[]): number =>
  1 + all.filter((o) => compareStanding(o, c) > 0).length;

/** Contestants with at least two thirds of the field strictly ahead of them. */
export function bottomThird(contestants: readonly Contestant[]): string[] {
  const needed = Math.ceil((contestants.length * 2) / 3);
  return contestants
    .filter((c) => contestants.filter((o) => compareStanding(o, c) > 0).length >= needed)
    .map((c) => c.id);
}

/** Most tokens, then chronons; contestants still tied win together. */
export function winnersOf(contestants: readonly Contestant[]): string[] {
  const best = [...contestants].sort((a, b) => compareStanding(b, a))[0] as Contestant;
  return contestants.filter((c) => compareStanding(c, best) === 0).map((c) => c.id);
}
