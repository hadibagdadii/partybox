/**
 * Stand-in missions and prompts for the board and kit tests, which need to know which mission comes
 * up. The real ones have their own tests.
 */
import type { EngineConfig } from './ctx.js';
import { createCreativeMission } from './missions/creative.js';
import type { Prompt } from './prompts/types.js';
import { TIMES } from './rules.js';

export const placeholderMission = createCreativeMission({
  id: 'placeholder',
  times: {
    write: TIMES.write,
    crewPick: TIMES.crewPick,
    ballot: TIMES.ballot,
    reveal: TIMES.reveal,
  },
});

export const placeholderDuel = createCreativeMission({
  id: 'placeholderDuel',
  duel: true,
  times: {
    write: TIMES.duelWrite,
    crewPick: TIMES.crewPick,
    ballot: TIMES.duelBallot,
    reveal: TIMES.duelReveal,
  },
});

/** A small pack in the final format. The full Family, Cheeky and Spicy packs come later. */
export const placeholderPrompts: readonly Prompt[] = [
  {
    id: 'ph-dinosaur-1',
    game: 'placeholder',
    era: 'dinosaur',
    tier: 'family',
    text: 'Explain sunscreen to a stegosaurus.',
  },
  {
    id: 'ph-dinosaur-2',
    game: 'placeholder',
    era: 'dinosaur',
    tier: 'family',
    text: 'Explain homework to a velociraptor.',
  },
  {
    id: 'ph-dinosaur-3',
    game: 'placeholder',
    era: 'dinosaur',
    tier: 'family',
    text: 'Explain a savings account to a T. rex.',
  },
  {
    id: 'ph-egypt-1',
    game: 'placeholder',
    era: 'egypt',
    tier: 'family',
    text: 'Explain Wi-Fi to a pharaoh.',
  },
  {
    id: 'ph-egypt-2',
    game: 'placeholder',
    era: 'egypt',
    tier: 'family',
    text: 'Explain a treadmill to a pyramid builder.',
  },
  {
    id: 'ph-egypt-3',
    game: 'placeholder',
    era: 'egypt',
    tier: 'family',
    text: 'Explain group photos to a sphinx.',
  },
  {
    id: 'ph-baghdad-1',
    game: 'placeholder',
    era: 'baghdad',
    tier: 'family',
    text: 'Explain autocorrect to a translator.',
  },
  {
    id: 'ph-baghdad-2',
    game: 'placeholder',
    era: 'baghdad',
    tier: 'family',
    text: 'Explain a search engine to a librarian.',
  },
  {
    id: 'ph-baghdad-3',
    game: 'placeholder',
    era: 'baghdad',
    tier: 'family',
    text: 'Explain a calculator to an astronomer.',
  },
  {
    id: 'ph-medieval-1',
    game: 'placeholder',
    era: 'medieval',
    tier: 'family',
    text: 'Explain a strike to a king.',
  },
  {
    id: 'ph-medieval-2',
    game: 'placeholder',
    era: 'medieval',
    tier: 'family',
    text: 'Explain online shopping to a blacksmith.',
  },
  {
    id: 'ph-medieval-3',
    game: 'placeholder',
    era: 'medieval',
    tier: 'family',
    text: 'Explain roller skates to a knight.',
  },
  {
    id: 'ph-wildwest-1',
    game: 'placeholder',
    era: 'wildwest',
    tier: 'family',
    text: 'Explain a parking meter to a cowboy.',
  },
  {
    id: 'ph-wildwest-2',
    game: 'placeholder',
    era: 'wildwest',
    tier: 'family',
    text: 'Explain karaoke to a sheriff.',
  },
  {
    id: 'ph-wildwest-3',
    game: 'placeholder',
    era: 'wildwest',
    tier: 'family',
    text: 'Explain a smoothie to a saloon keeper.',
  },
  {
    id: 'ph-future-1',
    game: 'placeholder',
    era: 'future',
    tier: 'family',
    text: 'Explain a landline to a robot.',
  },
  {
    id: 'ph-future-2',
    game: 'placeholder',
    era: 'future',
    tier: 'family',
    text: 'Explain a paper map to a self-driving car.',
  },
  {
    id: 'ph-future-3',
    game: 'placeholder',
    era: 'future',
    tier: 'family',
    text: 'Explain alarm clocks to an android.',
  },
  {
    id: 'phd-dinosaur',
    game: 'placeholderDuel',
    era: 'dinosaur',
    tier: 'family',
    text: 'Pitch a gym for dinosaurs with tiny arms.',
  },
  {
    id: 'phd-egypt',
    game: 'placeholderDuel',
    era: 'egypt',
    tier: 'family',
    text: 'Name a podcast hosted by Cleopatra.',
  },
  {
    id: 'phd-baghdad',
    game: 'placeholderDuel',
    era: 'baghdad',
    tier: 'family',
    text: 'Invent the worst possible astrolabe feature.',
  },
  {
    id: 'phd-medieval',
    game: 'placeholderDuel',
    era: 'medieval',
    tier: 'family',
    text: "Write a knight's out-of-office message.",
  },
  {
    id: 'phd-wildwest',
    game: 'placeholderDuel',
    era: 'wildwest',
    tier: 'family',
    text: 'Name the new duel dance move.',
  },
  {
    id: 'phd-future',
    game: 'placeholderDuel',
    era: 'future',
    tier: 'family',
    text: "Write a robot's breakup text.",
  },
  {
    id: 'phx-1',
    game: 'placeholder',
    era: 'any',
    tier: 'cheeky',
    text: 'Explain why your friend is always late to a sundial maker.',
  },
  {
    id: 'phx-2',
    game: 'placeholder',
    era: 'any',
    tier: 'cheeky',
    text: 'Explain your group chat to a town crier.',
  },
  {
    id: 'phx-3',
    game: 'placeholder',
    era: 'any',
    tier: 'spicy',
    text: 'Explain a dating app to a Victorian chaperone.',
  },
  {
    id: 'phx-4',
    game: 'placeholder',
    era: 'any',
    tier: 'spicy',
    text: 'Explain a hangover to the inventor of wine.',
  },
  {
    id: 'phx-5',
    game: 'placeholderDuel',
    era: 'any',
    tier: 'cheeky',
    text: "Roast a time traveler's outfit.",
  },
  {
    id: 'phx-6',
    game: 'placeholderDuel',
    era: 'any',
    tier: 'spicy',
    text: 'Write the worst pick-up line in history.',
  },
];

export const fixtureConfig: EngineConfig = {
  missions: [placeholderMission],
  duel: placeholderDuel,
  prompts: placeholderPrompts,
};
