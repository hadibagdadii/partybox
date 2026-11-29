/** Explain It To...: a modern thing, a historical listener, one sentence. */
import { pack } from './pack.js';

export const explainItToPrompts = pack('explainItTo', [
  {
    id: 'xp-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'Explain sunscreen to a stegosaurus.',
  },
  { id: 'xp-egypt-1', era: 'egypt', tier: 'family', text: 'Explain Wi-Fi to a pharaoh.' },
  {
    id: 'xp-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'Explain autocorrect to a scholar who copies books by hand.',
  },
  {
    id: 'xp-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: 'Explain a labor union to a king.',
  },
  {
    id: 'xp-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'Explain a parking meter to a cowboy.',
  },
  {
    id: 'xp-future-1',
    era: 'future',
    tier: 'family',
    text: 'Explain a landline telephone to a robot.',
  },
  {
    id: 'xp-egypt-2',
    era: 'egypt',
    tier: 'cheeky',
    text: 'Explain "leaving someone on read" to Cleopatra.',
  },
  {
    id: 'xp-medieval-2',
    era: 'medieval',
    tier: 'cheeky',
    text: 'Explain your screen time report to a monk.',
  },
  {
    id: 'xp-any-1',
    era: 'any',
    tier: 'cheeky',
    text: 'Explain why you are always late to the inventor of the sundial.',
  },
  {
    id: 'xp-wildwest-2',
    era: 'wildwest',
    tier: 'spicy',
    text: 'Explain a dating app to a saloon matchmaker.',
  },
  {
    id: 'xp-any-2',
    era: 'any',
    tier: 'spicy',
    text: 'Explain a hangover to the person who invented wine.',
  },
]);
