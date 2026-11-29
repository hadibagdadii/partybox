/** Estimate the Past: number questions. */
import { pack } from './pack.js';

export const estimatePrompts = pack('estimate', [
  {
    id: 'es-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'How long is "Sue", one of the biggest T. rex skeletons ever found, in metres?',
    answer: { value: 12.3, scale: 6, unit: 'metres' },
  },
  {
    id: 'es-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: 'About how many million stone blocks are in the Great Pyramid?',
    answer: { value: 2.3, scale: 2, unit: 'million blocks' },
  },
  {
    id: 'es-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'In what year was Baghdad founded?',
    answer: { value: 762, scale: 200, unit: 'year' },
  },
  {
    id: 'es-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: "How many years did the Hundred Years' War actually last?",
    answer: { value: 116, scale: 40, unit: 'years' },
  },
  {
    id: 'es-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'About how many miles long was the Pony Express route?',
    answer: { value: 1900, scale: 1000, unit: 'miles' },
  },
  {
    id: 'es-future-1',
    era: 'future',
    tier: 'family',
    text: 'How many minutes does sunlight take to reach Earth?',
    answer: { value: 8.3, scale: 8, unit: 'minutes' },
  },
  {
    id: 'es-egypt-2',
    era: 'egypt',
    tier: 'cheeky',
    text: "How many years passed between Cleopatra's death and the first Moon landing?",
    answer: { value: 1998, scale: 800, unit: 'years' },
  },
  {
    id: 'es-any-1',
    era: 'any',
    tier: 'cheeky',
    text: 'How many bathrooms are in the White House?',
    answer: { value: 35, scale: 30, unit: 'bathrooms' },
  },
  {
    id: 'es-future-2',
    era: 'future',
    tier: 'cheeky',
    text: 'In what year was the first text message sent?',
    answer: { value: 1992, scale: 20, unit: 'year' },
  },
  {
    id: 'es-any-2',
    era: 'any',
    tier: 'spicy',
    text: 'In what year did US Prohibition end and the bars reopen?',
    answer: { value: 1933, scale: 30, unit: 'year' },
  },
  {
    id: 'es-any-3',
    era: 'any',
    tier: 'spicy',
    text: 'In what year did the US approve the birth control pill?',
    answer: { value: 1960, scale: 30, unit: 'year' },
  },
]);
