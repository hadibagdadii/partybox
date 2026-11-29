/** Timeline Sort: four things, listed here earliest first. */
import { pack } from './pack.js';

export const timelineSortPrompts = pack('timelineSort', [
  {
    id: 'ts-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'Put these in order, earliest first: life before the interns.',
    answer: {
      items: [
        { label: 'Trilobites appear', when: 'about 520 million years ago' },
        { label: 'The first dinosaurs', when: 'about 230 million years ago' },
        { label: 'Tyrannosaurus rex', when: 'about 68 million years ago' },
        { label: 'The first modern humans', when: 'about 300,000 years ago' },
      ],
    },
  },
  {
    id: 'ts-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: 'Put these in order, earliest first: big days in Egypt.',
    answer: {
      items: [
        { label: 'The Great Pyramid is finished', when: 'about 2560 BCE' },
        { label: 'Tutankhamun becomes pharaoh', when: 'about 1332 BCE' },
        { label: 'Alexander the Great takes Egypt', when: '332 BCE' },
        { label: 'Cleopatra becomes queen', when: '51 BCE' },
      ],
    },
  },
  {
    id: 'ts-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'Put these in order, earliest first: the Abbasid age.',
    answer: {
      items: [
        { label: 'Baghdad is founded', when: '762' },
        { label: 'Al-Khwarizmi writes his book on algebra', when: 'about 820' },
        { label: 'Ibn al-Haytham writes his Book of Optics', when: 'about 1011 to 1021' },
        { label: 'The Mongols sack Baghdad', when: '1258' },
      ],
    },
  },
  {
    id: 'ts-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: 'Put these in order, earliest first: medieval headlines.',
    answer: {
      items: [
        { label: 'Charlemagne is crowned emperor', when: '800' },
        { label: 'The Battle of Hastings', when: '1066' },
        { label: 'Magna Carta is sealed', when: '1215' },
        { label: 'Gutenberg prints his Bible', when: 'about 1455' },
      ],
    },
  },
  {
    id: 'ts-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'Put these in order, earliest first: out West.',
    answer: {
      items: [
        { label: 'The California Gold Rush begins', when: '1848' },
        { label: 'The Pony Express starts riding', when: '1860' },
        { label: 'The first transcontinental railroad is finished', when: '1869' },
        { label: 'The gunfight at the O.K. Corral', when: '1881' },
      ],
    },
  },
  {
    id: 'ts-future-1',
    era: 'future',
    tier: 'family',
    text: 'Put these in order, earliest first: the march of progress.',
    answer: {
      items: [
        { label: 'The first telephone call', when: '1876' },
        { label: 'The first powered airplane flight', when: '1903' },
        { label: 'The first people walk on the Moon', when: '1969' },
        { label: 'The first iPhone goes on sale', when: '2007' },
      ],
    },
  },
  {
    id: 'ts-any-1',
    era: 'any',
    tier: 'cheeky',
    text: 'Put these in order, earliest first: snack history.',
    answer: {
      items: [
        { label: 'The sandwich gets its name', when: '1760s' },
        { label: "Fry's makes an early chocolate bar", when: '1847' },
        { label: 'Coca-Cola is first served', when: '1886' },
        { label: 'Sliced bread goes on sale', when: '1928' },
      ],
    },
  },
  {
    id: 'ts-any-2',
    era: 'any',
    tier: 'cheeky',
    text: 'Put these in order, earliest first: ways to ignore someone.',
    answer: {
      items: [
        { label: 'The first postage stamp', when: '1840' },
        { label: 'The first telephone call', when: '1876' },
        { label: 'The first network email', when: '1971' },
        { label: 'The first text message', when: '1992' },
      ],
    },
  },
  {
    id: 'ts-any-3',
    era: 'any',
    tier: 'cheeky',
    text: 'Put these in order, earliest first: bathroom and desk essentials.',
    answer: {
      items: [
        { label: 'Paper is improved in China', when: 'about 105' },
        { label: 'Mechanical clocks appear in Europe', when: 'late 1200s' },
        { label: 'A flush toilet is patented in Britain', when: '1775' },
        { label: 'Packaged toilet paper goes on sale in the US', when: '1857' },
      ],
    },
  },
  {
    id: 'ts-any-4',
    era: 'any',
    tier: 'spicy',
    text: 'Put these in order, earliest first: grown-up inventions.',
    answer: {
      items: [
        { label: 'Rubber condoms are first made', when: '1850s' },
        { label: 'The bikini debuts', when: '1946' },
        { label: 'The US approves the birth control pill', when: '1960' },
        { label: 'The US approves Viagra', when: '1998' },
      ],
    },
  },
  {
    id: 'ts-any-5',
    era: 'any',
    tier: 'spicy',
    text: 'Put these in order, earliest first: a history of vices.',
    answer: {
      items: [
        { label: "London's Gin Craze", when: '1720s to 1750s' },
        { label: 'US Prohibition begins', when: '1920' },
        { label: 'US Prohibition ends', when: '1933' },
        { label: 'The Flamingo casino opens in Las Vegas', when: '1946' },
      ],
    },
  },
]);
