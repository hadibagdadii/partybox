import type { Era, Tone } from '../ids.js';

export interface Prompt {
  id: string;
  /** The mission id this prompt is written for. */
  game: string;
  era: Era | 'any';
  tier: Tone;
  text: string;
  /** Answer data for Fake History, Real or Remix, and brain prompts. Secret until the reveal. */
  answer?: unknown;
}
