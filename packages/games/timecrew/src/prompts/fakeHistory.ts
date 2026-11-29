/** Fake History: a real odd fact with a blank. The answer is the truth. */
import { pack } from './pack.js';

export const fakeHistoryPrompts = pack('fakeHistory', [
  {
    id: 'fh-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'Going by the fossil record, sharks appeared on Earth before ____ did.',
    answer: 'trees',
  },
  {
    id: 'fh-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: 'According to Herodotus, Egyptians shaved off their ____ when the family cat died.',
    answer: 'eyebrows',
  },
  {
    id: 'fh-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'The caliph Harun al-Rashid sent Charlemagne a living gift named Abul-Abbas: one ____.',
    answer: 'elephant',
  },
  {
    id: 'fh-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: 'In 1386, a court in Falaise, France, put a ____ on trial and had it executed.',
    answer: 'pig',
  },
  {
    id: 'fh-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'In the 1850s, the US Army imported ____ to carry supplies across the Southwest.',
    answer: 'camels',
  },
  {
    id: 'fh-future-1',
    era: 'future',
    tier: 'family',
    text: 'The word "robot" comes from a Czech word for ____.',
    answer: 'forced labor',
  },
  {
    id: 'fh-egypt-2',
    era: 'egypt',
    tier: 'cheeky',
    text: 'Work records from ancient Egypt show a man skipping work because he was brewing ____.',
    answer: 'beer',
  },
  {
    id: 'fh-future-2',
    era: 'future',
    tier: 'cheeky',
    text: 'One of the first webcams was set up so researchers could keep an eye on a ____.',
    answer: 'coffee pot',
  },
  {
    id: 'fh-any-1',
    era: 'any',
    tier: 'cheeky',
    text: 'In 1518, people in Strasbourg could not stop ____, some of them for days on end.',
    answer: 'dancing',
  },
  {
    id: 'fh-egypt-3',
    era: 'egypt',
    tier: 'spicy',
    text: 'An ancient Egyptian pregnancy test had the woman pee on ____.',
    answer: 'barley and wheat',
  },
  {
    id: 'fh-any-2',
    era: 'any',
    tier: 'spicy',
    text: 'Roman laundry workers cleaned togas using stale ____.',
    answer: 'urine',
  },
]);
