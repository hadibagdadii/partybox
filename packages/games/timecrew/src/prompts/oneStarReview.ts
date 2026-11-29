/** One-Star Review: a historical place, reviewed by an angry tourist. */
import { pack } from './pack.js';

export const oneStarReviewPrompts = pack('oneStarReview', [
  {
    id: 'rv-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'One star: review the tar pits as a swimming spot.',
  },
  {
    id: 'rv-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: 'One star: review your guided tour of the Great Pyramid.',
  },
  {
    id: 'rv-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: "One star: review the House of Wisdom's late-fee policy.",
  },
  {
    id: 'rv-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: "One star: review a castle's moat-view room.",
  },
  {
    id: 'rv-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'One star: review a stagecoach ride across the desert.',
  },
  {
    id: 'rv-future-1',
    era: 'future',
    tier: 'family',
    text: 'One star: review a hotel run entirely by robots.',
  },
  {
    id: 'rv-egypt-2',
    era: 'egypt',
    tier: 'cheeky',
    text: 'One star: review a Nile cruise with too many crocodiles.',
  },
  {
    id: 'rv-medieval-2',
    era: 'medieval',
    tier: 'cheeky',
    text: 'One star: review the seat you got at the jousting tournament.',
  },
  {
    id: 'rv-any-1',
    era: 'any',
    tier: 'cheeky',
    text: "One star: review your best friend's time machine driving.",
  },
  {
    id: 'rv-medieval-3',
    era: 'medieval',
    tier: 'spicy',
    text: "One star: review the castle's toilet, a hole over the moat.",
  },
  {
    id: 'rv-wildwest-2',
    era: 'wildwest',
    tier: 'spicy',
    text: "One star: review the saloon's bathtub, used by six cowboys before you.",
  },
]);
