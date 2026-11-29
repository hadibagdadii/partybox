/** Showdown: both duelists answer the same one. */
import { pack } from './pack.js';

export const showdownPrompts = pack('showdown', [
  {
    id: 'sd-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'Pitch a gym for dinosaurs with tiny arms.',
  },
  { id: 'sd-dinosaur-2', era: 'dinosaur', tier: 'family', text: "Write a volcano's apology note." },
  { id: 'sd-egypt-1', era: 'egypt', tier: 'family', text: 'Name a podcast hosted by Cleopatra.' },
  {
    id: 'sd-egypt-2',
    era: 'egypt',
    tier: 'family',
    text: "Write a mummy's morning routine in one line.",
  },
  {
    id: 'sd-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'Invent the worst possible astrolabe feature.',
  },
  {
    id: 'sd-baghdad-2',
    era: 'baghdad',
    tier: 'family',
    text: 'Title a bestseller written by a very tired translator.',
  },
  {
    id: 'sd-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: "Write a knight's out-of-office message.",
  },
  {
    id: 'sd-medieval-2',
    era: 'medieval',
    tier: 'family',
    text: 'Name the dragon nobody is afraid of.',
  },
  {
    id: 'sd-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'Name the new dance-battle move sweeping the frontier.',
  },
  {
    id: 'sd-wildwest-2',
    era: 'wildwest',
    tier: 'family',
    text: "Write a horse's complaint about its cowboy.",
  },
  { id: 'sd-future-1', era: 'future', tier: 'family', text: "Write a robot's breakup text." },
  {
    id: 'sd-future-2',
    era: 'future',
    tier: 'family',
    text: 'Name a nostalgia cafe for homesick androids.',
  },
  {
    id: 'sd-any-1',
    era: 'any',
    tier: 'family',
    text: "Write the slogan for GUS's time machine repair shop.",
  },
  {
    id: 'sd-any-2',
    era: 'any',
    tier: 'family',
    text: 'What should an intern never say to their own great-grandparent?',
  },
  {
    id: 'sd-any-3',
    era: 'any',
    tier: 'family',
    text: 'Name the worst souvenir to bring home from the past.',
  },
  { id: 'sd-any-4', era: 'any', tier: 'cheeky', text: "Roast a time traveler's outfit." },
  {
    id: 'sd-medieval-3',
    era: 'medieval',
    tier: 'cheeky',
    text: "Write the town crier's announcement about your opponent.",
  },
  {
    id: 'sd-egypt-3',
    era: 'egypt',
    tier: 'cheeky',
    text: 'What did your opponent get carved on their tomb?',
  },
  { id: 'sd-any-5', era: 'any', tier: 'spicy', text: 'Write the worst pick-up line in history.' },
  {
    id: 'sd-wildwest-3',
    era: 'wildwest',
    tier: 'spicy',
    text: 'What really happens upstairs at the saloon? Wrong answers only.',
  },
  {
    id: 'sd-any-6',
    era: 'any',
    tier: 'spicy',
    text: 'What did Henry VIII put on his dating profile?',
  },
]);
