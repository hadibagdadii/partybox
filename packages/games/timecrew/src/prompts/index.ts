/** Every hand-written prompt. PROMPTS.md says how they are written, FACTS.md where facts came from. */
import { anachronismHuntPrompts } from './anachronismHunt/index.js';
import { breakingNewsPrompts } from './breakingNews/index.js';
import { eraMashupPrompts } from './eraMashup/index.js';
import { estimatePrompts } from './estimate/index.js';
import { explainItToPrompts } from './explainItTo/index.js';
import { fakeHistoryPrompts } from './fakeHistory/index.js';
import { oneStarReviewPrompts } from './oneStarReview/index.js';
import { realOrRemixPrompts } from './realOrRemix/index.js';
import { showdownPrompts } from './showdown/index.js';
import { timelineSortPrompts } from './timelineSort/index.js';
import type { Prompt } from './types.js';

export const starterPrompts: readonly Prompt[] = [
  ...explainItToPrompts,
  ...breakingNewsPrompts,
  ...oneStarReviewPrompts,
  ...fakeHistoryPrompts,
  ...eraMashupPrompts,
  ...timelineSortPrompts,
  ...estimatePrompts,
  ...realOrRemixPrompts,
  ...anachronismHuntPrompts,
  ...showdownPrompts,
];
