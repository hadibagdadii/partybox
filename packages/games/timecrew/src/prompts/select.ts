import type { Rng } from '@partybox/shared';
import { TONES, type Era, type Tone } from '../ids.js';
import { pick } from '../random.js';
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

/** A prompt nobody has seen; once a pool runs dry it starts over. */
export function selectPrompt(
  prompts: readonly Prompt[],
  query: PromptQuery,
  rng: Rng,
): { prompt: Prompt; used: string[] } {
  const pool = promptPool(prompts, query);
  if (pool.length === 0) throw new Error(`no prompts for ${query.game}`);
  let used = [...query.used];
  let fresh = pool.filter((p) => !used.includes(p.id));
  if (fresh.length === 0) {
    used = used.filter((id) => !pool.some((p) => p.id === id));
    fresh = pool;
  }
  const prompt = pick(fresh, rng);
  used.push(prompt.id);
  return { prompt, used };
}
