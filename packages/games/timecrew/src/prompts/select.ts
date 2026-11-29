import type { Rng } from '@partybox/shared';
import { TONES, type Era, type Tone } from '../ids.js';
import { pick } from '../random.js';
import { TIER_SHARES } from '../rules.js';
import type { Prompt } from './types.js';

export interface PromptQuery {
  game: string;
  era: Era;
  tone: Tone;
  used: readonly string[];
}

/** Every prompt this query could draw: the era's and any-era ones, in this tone and below. */
export function promptPool(prompts: readonly Prompt[], query: Omit<PromptQuery, 'used'>): Prompt[] {
  const allowed = prompts.filter(
    (p) => p.game === query.game && TONES.indexOf(p.tier) <= TONES.indexOf(query.tone),
  );
  const fitting = allowed.filter((p) => p.era === query.era || p.era === 'any');
  return fitting.length > 0 ? fitting : allowed;
}

/** A tier drawn by the tone's weights. A Family game has nothing to draw. */
function drawTier(tone: Tone, rng: Rng): Tone {
  if (tone === 'family') return 'family';
  let roll = rng.int(100);
  for (const tier of TONES) {
    roll -= TIER_SHARES[tone][tier] ?? 0;
    if (roll < 0) return tier;
  }
  return tone;
}

/** Where to look, best first: the drawn tier, then milder ones, then stronger allowed ones. */
function tierOrder(tier: Tone, tone: Tone): Tone[] {
  const at = TONES.indexOf(tier);
  return [...TONES.slice(0, at + 1).reverse(), ...TONES.slice(at + 1, TONES.indexOf(tone) + 1)];
}

/** A prompt nobody has seen; once every prompt in the pool has been used, it starts over. */
export function selectPrompt(
  prompts: readonly Prompt[],
  query: PromptQuery,
  rng: Rng,
): { prompt: Prompt; used: string[] } {
  const pool = promptPool(prompts, query);
  if (pool.length === 0) throw new Error(`no prompts for ${query.game}`);
  let used = [...query.used];
  const seen = new Set(used);
  let fresh = pool.filter((p) => !seen.has(p.id));
  if (fresh.length === 0) {
    const ids = new Set(pool.map((p) => p.id));
    used = used.filter((id) => !ids.has(id));
    fresh = pool;
  }
  const order = tierOrder(drawTier(query.tone, rng), query.tone);
  const tier = order.find((t) => fresh.some((p) => p.tier === t));
  const prompt = pick(
    fresh.filter((p) => p.tier === tier),
    rng,
  );
  used.push(prompt.id);
  return { prompt, used };
}
