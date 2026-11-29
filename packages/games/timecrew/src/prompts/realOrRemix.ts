/** Real or Remix: five statements a set, each real or made up. */
import { pack } from './pack.js';

export const realOrRemixPrompts = pack('realOrRemix', [
  {
    id: 'rr-dinosaur-1',
    era: 'dinosaur',
    tier: 'family',
    text: 'Real or remix? Dinosaur edition.',
    answer: {
      statements: [
        { text: 'Birds are living dinosaurs.', real: true },
        { text: 'T. rex lived closer in time to us than to Stegosaurus.', real: true },
        { text: 'Some dinosaurs had feathers.', real: true },
        { text: 'Cave people hunted Triceratops.', real: false },
        { text: 'Pterodactyls were a kind of dinosaur.', real: false },
      ],
    },
  },
  {
    id: 'rr-egypt-1',
    era: 'egypt',
    tier: 'family',
    text: 'Real or remix? Egypt edition.',
    answer: {
      statements: [
        { text: 'Egyptians made mummies of cats.', real: true },
        { text: 'Egyptians had a recipe for tooth powder.', real: true },
        { text: 'Pyramid builders were given bread and beer.', real: true },
        { text: 'Cleopatra ordered the Great Pyramid built.', real: false },
        { text: 'The pyramids were built with iron cranes.', real: false },
      ],
    },
  },
  {
    id: 'rr-baghdad-1',
    era: 'baghdad',
    tier: 'family',
    text: 'Real or remix? Baghdad edition.',
    answer: {
      statements: [
        { text: 'The word "algebra" comes from Arabic.', real: true },
        {
          text: 'The word "algorithm" comes from the name of the scholar al-Khwarizmi.',
          real: true,
        },
        { text: 'Scholars in Abbasid Baghdad translated Greek books into Arabic.', real: true },
        { text: 'Baghdad was first laid out as a perfect square.', real: false },
        { text: 'Abbasid libraries kept their books on stone tablets.', real: false },
      ],
    },
  },
  {
    id: 'rr-medieval-1',
    era: 'medieval',
    tier: 'family',
    text: 'Real or remix? Medieval edition.',
    answer: {
      statements: [
        { text: 'Some medieval shoes had very long pointed toes.', real: true },
        { text: 'Animals were sometimes put on trial.', real: true },
        {
          text: 'Oxford was teaching students before the Aztecs founded Tenochtitlan.',
          real: true,
        },
        { text: 'A knight in armor could not stand up after a fall.', real: false },
        { text: 'Most educated medieval Europeans thought the Earth was flat.', real: false },
      ],
    },
  },
  {
    id: 'rr-wildwest-1',
    era: 'wildwest',
    tier: 'family',
    text: 'Real or remix? Wild West edition.',
    answer: {
      statements: [
        { text: 'The US Army once tried out camels in the Southwest.', real: true },
        { text: 'Riveted jeans were patented in the 1870s.', real: true },
        { text: 'An early fax machine was patented before the US Civil War.', real: true },
        { text: 'Most cowboys wore baseball caps.', real: false },
        { text: 'The Pony Express ran for more than thirty years.', real: false },
      ],
    },
  },
  {
    id: 'rr-future-1',
    era: 'future',
    tier: 'family',
    text: 'Real or remix? Far Future edition.',
    answer: {
      statements: [
        { text: 'A day on Venus is longer than its year.', real: true },
        { text: 'There is a sports car orbiting the Sun.', real: true },
        { text: 'In 1947, engineers taped a real moth into a computer logbook.', real: true },
        { text: 'A walking robot has strolled across the Moon.', real: false },
        { text: 'The whole internet is stored in one building in Switzerland.', real: false },
      ],
    },
  },
  {
    id: 'rr-any-1',
    era: 'any',
    tier: 'cheeky',
    text: 'Real or remix? Snack edition.',
    answer: {
      statements: [
        { text: 'Botanically, a banana is a berry.', real: true },
        { text: 'Tomato ketchup was once sold as medicine.', real: true },
        { text: 'Carrots used to come in purple long before orange took over.', real: true },
        { text: 'Sealed honey goes bad after one year.', real: false },
        { text: 'Pineapples grow on tall trees.', real: false },
      ],
    },
  },
  {
    id: 'rr-any-2',
    era: 'any',
    tier: 'cheeky',
    text: 'Real or remix? Animal edition.',
    answer: {
      statements: [
        { text: 'Wombats leave cube-shaped poop.', real: true },
        { text: 'An octopus has three hearts.', real: true },
        { text: 'A group of flamingos is called a flamboyance.', real: true },
        { text: 'A goldfish forgets everything after three seconds.', real: false },
        { text: 'Ostriches hide by burying their heads in sand.', real: false },
      ],
    },
  },
  {
    id: 'rr-any-3',
    era: 'any',
    tier: 'cheeky',
    text: 'Real or remix? Body edition.',
    answer: {
      statements: [
        { text: 'Your stomach lining keeps replacing itself.', real: true },
        { text: 'Fingernails grow faster than toenails.', real: true },
        { text: 'Adults have fewer bones than newborn babies.', real: true },
        { text: 'People only ever use ten percent of their brains.', real: false },
        { text: 'Hair and nails keep growing after death.', real: false },
      ],
    },
  },
  {
    id: 'rr-any-4',
    era: 'any',
    tier: 'spicy',
    text: 'Real or remix? Scandal edition.',
    answer: {
      statements: [
        { text: 'A Roman emperor put a tax on urine.', real: true },
        { text: 'Casanova ended his days working as a librarian.', real: true },
        {
          text: 'Graham crackers come from a preacher who thought bland food tamed lust.',
          real: true,
        },
        { text: 'Victorians routinely dressed piano legs out of modesty.', real: false },
        { text: 'Chastity belts were everyday wear for medieval wives.', real: false },
      ],
    },
  },
  {
    id: 'rr-any-5',
    era: 'any',
    tier: 'spicy',
    text: 'Real or remix? Booze edition.',
    answer: {
      statements: [
        { text: 'British sailors got a daily rum ration until 1970.', real: true },
        { text: 'France banned absinthe during the First World War.', real: true },
        { text: 'Ancient Sumerians drank beer through straws.', real: true },
        { text: 'Champagne was invented to cure hiccups.', real: false },
        { text: 'Vikings usually drank from the skulls of their enemies.', real: false },
      ],
    },
  },
]);
