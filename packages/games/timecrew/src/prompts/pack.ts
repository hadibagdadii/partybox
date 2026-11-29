import type { MissionId } from '../ids.js';
import type { Prompt } from './types.js';

/** One mini game's prompts, written without repeating its id on every line. */
export const pack = (game: MissionId, prompts: Omit<Prompt, 'game'>[]): Prompt[] =>
  prompts.map((p) => ({ ...p, game }));
