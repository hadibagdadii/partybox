/**
 * Which variant of a GUS line to say. Each category keeps a count; its k-th use takes slot k of a
 * shuffle of that category's variants, and a new shuffle starts once all have been heard. So no
 * line repeats in a game until its category is used up, and the same game hears the same lines.
 * No Math.random: the shuffle is seeded from the room code, the category, the cycle and the round
 * the cycle started in.
 */

/** FNV-1a: a small stable string hash. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a tiny seeded generator, enough for shuffling a handful of lines. */
function generator(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(n: number, seed: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  const next = generator(seed);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

interface Cycle {
  order: number[];
  used: number;
  cycle: number;
}

export class VariantBag {
  private cycles = new Map<string, Cycle>();

  constructor(private readonly roomCode: string) {}

  /** The variant to say for this category, out of `n`, drawn in `round`. */
  draw(category: string, n: number, round: number): number {
    if (n <= 1) return 0;
    let c = this.cycles.get(category);
    if (!c || c.used >= c.order.length || c.order.length !== n) {
      const cycle = c ? c.cycle + 1 : 0;
      const order = shuffled(n, hash(`${this.roomCode}|${category}|${cycle}|${round}`));
      // Never the same line twice in a row across a new shuffle.
      const last = c && c.order.length === n ? c.order[c.order.length - 1] : undefined;
      if (order[0] === last) [order[0], order[1]] = [order[1]!, order[0]!];
      c = { order, used: 0, cycle };
      this.cycles.set(category, c);
    }
    const index = c.order[c.used]!;
    c.used += 1;
    return index;
  }
}
