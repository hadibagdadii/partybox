import type { Tone } from './ids.js';

/** Masked in Family games before an answer is shown. Whole words, plus common endings. */
const WORDS = [
  'arse',
  'arsehole',
  'ass',
  'asshole',
  'bastard',
  'bitch',
  'bollock',
  'bullshit',
  'cock',
  'crap',
  'cunt',
  'damn',
  'dick',
  'dickhead',
  'fuck',
  'goddamn',
  'motherfuck',
  'piss',
  'prick',
  'pussy',
  'shit',
  'slut',
  'twat',
  'wank',
  'whore',
];

const PATTERN = new RegExp(`\\b(?:${WORDS.join('|')})(?:s|es|ed|er|ers|ing|y)?\\b`, 'gi');

const stars = (word: string): string => word[0] + '*'.repeat(word.length - 1);

/** The text as everyone may see it: profanity masked in Family games. */
export const shown = (text: string, tone: Tone): string =>
  tone === 'family' ? text.replace(PATTERN, stars) : text;
