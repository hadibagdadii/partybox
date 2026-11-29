/** Anachronism Hunt: a scene, the things in it, and the index of the one that does not belong. */
import { pack } from './pack.js';

export const anachronismHuntPrompts = pack('anachronismHunt', [
  {
    id: 'ah-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'A quiet morning in the Late Cretaceous. What does not belong?',
    answer: {
      things: ['Ferns', 'A T. rex nest', 'A smoking volcano', 'A dragonfly', 'A traffic cone'],
      intruder: 4,
    },
  },
  {
    id: 'ah-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: 'A busy day building a pyramid. What does not belong?',
    answer: {
      things: [
        'Copper chisels',
        'A wooden sledge',
        'Jars of beer',
        'A steel crane',
        'Reed baskets',
      ],
      intruder: 3,
    },
  },
  {
    id: 'ah-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'Late night in a Baghdad library. What does not belong?',
    answer: {
      things: [
        'A yellow highlighter',
        'An astrolabe',
        'Paper manuscripts',
        'A reed pen',
        'An oil lamp',
      ],
      intruder: 0,
    },
  },
  {
    id: 'ah-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: 'A royal feast in a stone castle. What does not belong?',
    answer: {
      things: [
        'Bread used as plates',
        'A microwave',
        'A lute player',
        'A roast boar',
        'Wall tapestries',
      ],
      intruder: 1,
    },
  },
  {
    id: 'ah-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'Happy hour at the saloon. What does not belong?',
    answer: {
      things: [
        'Swinging doors',
        'A spittoon',
        'A karaoke machine',
        'A deck of cards',
        'An upright piano',
      ],
      intruder: 2,
    },
  },
  {
    id: 'ah-future-1',
    era: 'future',
    tier: 'family',
    text: 'Rush hour in a neon megacity. What does not belong?',
    answer: {
      things: [
        'A rotary phone booth',
        'A flying taxi',
        'A hologram billboard',
        'A delivery drone',
        'A robot dog walker',
      ],
      intruder: 0,
    },
  },
  {
    id: 'ah-medieval-2',
    era: 'medieval',
    tier: 'cheeky',
    text: 'Your friend swears this costume party is 100% medieval. What does not belong?',
    answer: {
      things: ['Goblets', 'A lute', 'A velvet cloak', 'A wax-sealed letter', 'A selfie stick'],
      intruder: 4,
    },
  },
  {
    id: 'ah-any-1',
    era: 'any',
    tier: 'cheeky',
    text: 'A Viking crew packs for a raid. What does not belong?',
    answer: {
      things: ['An energy drink', 'A longship', 'Round shields', 'Iron axes', 'Wool cloaks'],
      intruder: 0,
    },
  },
  {
    id: 'ah-any-2',
    era: 'any',
    tier: 'cheeky',
    text: "A Roman senator's very important meeting. What does not belong?",
    answer: {
      things: ['A toga', 'A wax tablet', 'A stylus', 'A marble bench', 'A slideshow clicker'],
      intruder: 4,
    },
  },
  {
    id: 'ah-any-3',
    era: 'any',
    tier: 'spicy',
    text: 'A wild night at a Roman banquet. What does not belong?',
    answer: {
      things: ['Dining couches', 'Jars of wine', 'A disco ball', 'A lyre player', 'Oil lamps'],
      intruder: 2,
    },
  },
  {
    id: 'ah-any-4',
    era: 'any',
    tier: 'spicy',
    text: 'Two Victorians sneak away from the ball. What does not belong?',
    answer: {
      things: [
        'A dating app notification',
        'A gas lamp',
        'A folding fan',
        'A dance card',
        'A corset',
      ],
      intruder: 0,
    },
  },
]);
