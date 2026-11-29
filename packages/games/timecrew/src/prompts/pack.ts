import type { Era, MissionId, Tone } from '../ids.js';
import type { Prompt } from './types.js';

type Row = readonly [id: string, era: Era | 'any', text: string, answer?: unknown];

/** One mini game's prompts in one tier, written without repeating either on every line. */
export const pack = (game: MissionId, tier: Tone, rows: readonly Row[]): Prompt[] =>
  rows.map(([id, era, text, answer]) => ({
    id,
    game,
    era,
    tier,
    text,
    ...(answer === undefined ? {} : { answer }),
  }));
