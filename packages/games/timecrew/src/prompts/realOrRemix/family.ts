import { pack } from '../pack.js';

export const family = pack('realOrRemix', 'family', [
  [
    'rr-dinosaur-1',
    'dinosaur',
    'Real or remix? Dinosaur edition.',
    {
      statements: [
        { text: 'Birds are living dinosaurs.', real: true },
        { text: 'T. rex lived closer in time to us than to Stegosaurus.', real: true },
        { text: 'Some dinosaurs had feathers.', real: true },
        { text: 'Cave people hunted Triceratops.', real: false },
        { text: 'Pterodactyls were a kind of dinosaur.', real: false },
      ],
    },
  ],
  [
    'rr-egypt-1',
    'egypt',
    'Real or remix? Egypt edition.',
    {
      statements: [
        { text: 'Egyptians made mummies of cats.', real: true },
        {
          text: 'A recipe for tooth powder survives on an old papyrus found in Egypt.',
          real: true,
        },
        { text: 'Pyramid builders were given bread and beer.', real: true },
        { text: 'Cleopatra ordered the Great Pyramid built.', real: false },
        { text: 'The pyramids were built with iron cranes.', real: false },
      ],
    },
  ],
  [
    'rr-baghdad-1',
    'baghdad',
    'Real or remix? Baghdad edition.',
    {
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
  ],
  [
    'rr-medieval-1',
    'medieval',
    'Real or remix? Medieval edition.',
    {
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
  ],
  [
    'rr-wildwest-1',
    'wildwest',
    'Real or remix? Wild West edition.',
    {
      statements: [
        { text: 'The US Army once tried out camels in the Southwest.', real: true },
        { text: 'Riveted jeans were patented in the 1870s.', real: true },
        { text: 'An early fax machine was patented before the US Civil War.', real: true },
        { text: 'Most cowboys wore baseball caps.', real: false },
        { text: 'The Pony Express ran for more than thirty years.', real: false },
      ],
    },
  ],
  [
    'rr-future-1',
    'future',
    'Real or remix? Far Future edition.',
    {
      statements: [
        { text: 'A day on Venus is longer than its year.', real: true },
        { text: 'There is a sports car orbiting the Sun.', real: true },
        { text: 'In 1947, engineers taped a real moth into a computer logbook.', real: true },
        {
          text: 'Neptune has circled the Sun more than ten times since it was discovered.',
          real: false,
        },
        { text: 'The whole internet is stored in one building in Switzerland.', real: false },
      ],
    },
  ],
  [
    'rr-dinosaur-10',
    'dinosaur',
    'Real or remix? Raptor edition.',
    {
      statements: [
        { text: 'Velociraptor was about the size of a turkey.', real: true },
        { text: "Scientists once put Iguanodon's thumb spike on its nose.", real: true },
        { text: 'Velociraptor stood taller than an adult human.', real: false },
        { text: 'Sharks were around before the first trees.', real: true },
        { text: 'Trilobites appeared after the first dinosaurs.', real: false },
      ],
    },
  ],
  [
    'rr-dinosaur-11',
    'dinosaur',
    'Real or remix? Fossil edition.',
    {
      statements: [
        { text: 'Fossil dung suggests some long-necked dinosaurs ate grass.', real: true },
        { text: 'The T. rex called Sue is more than 12 metres long.', real: true },
        { text: "Iguanodon's spike turned out to be a tail weapon.", real: false },
        { text: 'The earliest shark evidence is a few tiny scales.', real: true },
        { text: 'Trees are older than sharks.', real: false },
      ],
    },
  ],
  [
    'rr-egypt-10',
    'egypt',
    'Real or remix? Pharaoh edition.',
    {
      statements: [
        { text: 'Tutankhamun was buried with a dagger made of meteorite iron.', real: true },
        { text: 'Workers building royal tombs went on strike over late food rations.', real: true },
        { text: 'The Great Pyramid was built from about 23 thousand blocks.', real: false },
        { text: 'Cleopatra was the last ruler of Egypt before Rome took over.', real: true },
        { text: "Tutankhamun's dagger was made of plastic.", real: false },
      ],
    },
  ],
  [
    'rr-egypt-11',
    'egypt',
    'Real or remix? Nile edition.',
    {
      statements: [
        { text: 'Herodotus says Egyptians shaved their eyebrows when a pet cat died.', real: true },
        {
          text: 'Herodotus wrote that the Egyptians kept no cats.',
          real: false,
        },
        { text: 'The Great Pyramid was once taller than it is today.', real: true },
        { text: 'Cleopatra ruled Egypt for more than a hundred years.', real: false },
        {
          text: 'Alexander the Great took Egypt about three centuries before Cleopatra died.',
          real: true,
        },
      ],
    },
  ],
  [
    'rr-baghdad-10',
    'baghdad',
    'Real or remix? House of Wisdom edition.',
    {
      statements: [
        {
          text: 'A Baghdad book from about 850 describes a machine that plays the flute.',
          real: true,
        },
        { text: 'The scholar al-Jahiz wrote a book about animals.', real: true },
        { text: 'Baghdad translators worked mainly from Chinese books.', real: false },
        { text: 'Some translators reached Greek books through Syriac versions.', real: true },
        { text: 'The Banu Musa were three sisters.', real: false },
      ],
    },
  ],
  [
    'rr-baghdad-11',
    'baghdad',
    'Real or remix? Round City edition.',
    {
      statements: [
        { text: 'The early Round City of Baghdad had a double wall.', real: true },
        { text: "Caliph al-Ma'mun had scholars measure the size of the Earth.", real: true },
        {
          text: 'Those scholars measured the Earth by watching ships sink over the horizon.',
          real: false,
        },
        { text: 'A caliph sent Charlemagne an elephant as a gift.', real: true },
        { text: 'The gift elephant was sent to Charlemagne by boat up the Thames.', real: false },
      ],
    },
  ],
  [
    'rr-medieval-10',
    'medieval',
    'Real or remix? Castle edition.',
    {
      statements: [
        { text: 'A king of England kept a white bear at the Tower of London.', real: true },
        { text: 'The Domesday Book records rents paid in eels.', real: true },
        { text: 'The Bayeux Tapestry is about seven metres long.', real: false },
        { text: 'Charlemagne was crowned emperor on Christmas Day.', real: true },
        { text: 'The Tower of Pisa started leaning only in the 1900s.', real: false },
      ],
    },
  ],
  [
    'rr-medieval-11',
    'medieval',
    'Real or remix? Knight edition.',
    {
      statements: [
        { text: 'Knights often appear in medieval book margins fighting snails.', real: true },
        { text: 'A full suit of field armor weighed about as much as a small car.', real: false },
        { text: 'Early mechanical clocks often had no dial, only a bell.', real: true },
        { text: "A knight's armor was usually built as one solid metal tube.", real: false },
        { text: 'The Tower of Pisa began to lean while it was still being built.', real: true },
      ],
    },
  ],
  [
    'rr-wildwest-10',
    'wildwest',
    'Real or remix? Outlaw edition.',
    {
      statements: [
        { text: 'The robber Black Bart left poems at some of his holdups.', real: true },
        { text: 'Wyatt Earp once refereed a heavyweight boxing match.', real: true },
        { text: 'Black Bart robbed trains, never stagecoaches.', real: false },
        { text: "The crowd cheered Earp's decision as the fairest call ever made.", real: false },
        {
          text: "Some camels were born on the ship bringing the Army's camels to Texas.",
          real: true,
        },
      ],
    },
  ],
  [
    'rr-wildwest-11',
    'wildwest',
    'Real or remix? Frontier edition.',
    {
      statements: [
        { text: 'The first transcontinental railroad was joined with a golden spike.', real: true },
        { text: 'The Pony Express ran for only about a year and a half.', real: true },
        { text: 'Riveted work pants were the idea of a tailor named Jacob Davis.', real: true },
        { text: 'The two railroad lines met in the middle of the Mississippi River.', real: false },
        { text: "The Army's camels were brought over from Australia.", real: false },
      ],
    },
  ],
  [
    'rr-future-10',
    'future',
    'Real or remix? Gadget edition.',
    {
      statements: [
        { text: 'The first computer mouse had a wooden case.', real: true },
        { text: 'The first computer mouse had twelve buttons.', real: false },
        {
          text: 'The buyer of a broken laser pointer on early eBay said he collected them.',
          real: true,
        },
        { text: 'The first YouTube video was filmed at a zoo.', real: true },
        { text: 'The first YouTube video lasted three hours.', real: false },
      ],
    },
  ],
  [
    'rr-future-11',
    'future',
    'Real or remix? Space edition.',
    {
      statements: [
        { text: 'An astronaut hit golf balls on the Moon.', real: true },
        { text: 'Apollo astronauts said moon dust smelled like spent gunpowder.', real: true },
        { text: 'Moon dust samples on Earth smell strongly of gunpowder.', real: false },
        { text: 'The space station circles Earth in about an hour and a half.', real: true },
        { text: 'The space station takes about a week to circle Earth once.', real: false },
      ],
    },
  ],
  [
    'rr-any-10',
    'any',
    'Real or remix? Creature edition.',
    {
      statements: [
        { text: 'Octopus blood is blue.', real: true },
        { text: 'Ostriches turn their eggs with their beaks.', real: true },
        { text: 'Goldfish have been trained to press a lever for food.', real: true },
        { text: 'The emus surrendered to the Australian army in 1932.', real: false },
        { text: 'Octopuses have no heart at all.', real: false },
      ],
    },
  ],
  [
    'rr-any-11',
    'any',
    'Real or remix? Invention edition.',
    {
      statements: [
        { text: 'Bubble wrap was first meant to be wallpaper.', real: true },
        { text: 'Coca-Cola was first sold at a pharmacy soda fountain.', real: true },
        { text: 'The Eiffel Tower was built for the World Cup.', real: false },
        { text: 'The first postage stamp was issued in Britain.', real: true },
        { text: 'The first telephone call was made from a lighthouse to a ship.', real: false },
      ],
    },
  ],
]);
