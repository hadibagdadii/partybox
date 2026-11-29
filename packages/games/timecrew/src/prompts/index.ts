/** The starter pack, enough to play test games. The full Family, Cheeky and Spicy packs come later. */
import { anachronismHuntPrompts } from './anachronismHunt.js';
import { breakingNewsPrompts } from './breakingNews.js';
import { eraMashupPrompts } from './eraMashup.js';
import { estimatePrompts } from './estimate.js';
import { explainItToPrompts } from './explainItTo.js';
import { fakeHistoryPrompts } from './fakeHistory.js';
import { oneStarReviewPrompts } from './oneStarReview.js';
import { realOrRemixPrompts } from './realOrRemix.js';
import { showdownPrompts } from './showdown.js';
import { timelineSortPrompts } from './timelineSort.js';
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
