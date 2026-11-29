/** Breaking News: the next headline after a scrambled event. */
import { pack } from './pack.js';

export const breakingNewsPrompts = pack('breakingNews', [
  {
    id: 'bn-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'BREAKING: T. rex opens a bank. Write the next headline.',
  },
  {
    id: 'bn-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: "BREAKING: Pharaoh's pyramid reopens as a gym. Write the next headline.",
  },
  {
    id: 'bn-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'BREAKING: Scholar invents autocorrect. Write the next headline.',
  },
  {
    id: 'bn-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: 'BREAKING: Knights discover group chats. Write the next headline.',
  },
  {
    id: 'bn-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'BREAKING: Every duel is now a dance battle. Write the next headline.',
  },
  {
    id: 'bn-future-1',
    era: 'future',
    tier: 'family',
    text: 'BREAKING: Robots demand the return of dial-up. Write the next headline.',
  },
  {
    id: 'bn-egypt-2',
    era: 'egypt',
    tier: 'cheeky',
    text: 'BREAKING: Sphinx admits it has been making up the riddles. Write the next headline.',
  },
  {
    id: 'bn-medieval-2',
    era: 'medieval',
    tier: 'cheeky',
    text: 'BREAKING: Court jester promoted to head of HR. Write the next headline.',
  },
  {
    id: 'bn-future-2',
    era: 'future',
    tier: 'cheeky',
    text: 'BREAKING: Smart fridge starts judging snack choices. Write the next headline.',
  },
  {
    id: 'bn-wildwest-2',
    era: 'wildwest',
    tier: 'spicy',
    text: 'BREAKING: Sheriff found asleep in the saloon in only a hat. Write the next headline.',
  },
  {
    id: 'bn-any-1',
    era: 'any',
    tier: 'spicy',
    text: "BREAKING: Emperor's browser history recovered. Write the next headline.",
  },
]);
