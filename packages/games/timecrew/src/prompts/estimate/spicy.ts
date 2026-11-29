import { pack } from '../pack.js';

export const spicy = pack('estimate', 'spicy', [
  [
    'es-any-2',
    'any',
    'In what year did US Prohibition end and the bars reopen?',
    { value: 1933, scale: 30, unit: 'year' },
  ],
  [
    'es-any-3',
    'any',
    'In what year did the US approve the birth control pill?',
    { value: 1960, scale: 30, unit: 'year' },
  ],
  [
    'es-any-70',
    'any',
    "How many rooms did Pompeii's biggest brothel have?",
    { value: 10, scale: 10, unit: 'rooms' },
  ],
  [
    'es-any-71',
    'any',
    'How many years after the birth control pill did the US approve Viagra?',
    { value: 38, scale: 30, unit: 'years' },
  ],
]);
