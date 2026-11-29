import { pack } from '../pack.js';

export const spicy = pack('realOrRemix', 'spicy', [
  [
    'rr-any-4',
    'any',
    'Real or remix? Scandal edition.',
    {
      statements: [
        { text: 'A Roman emperor put a tax on urine.', real: true },
        { text: 'Casanova ended his days working as a librarian.', real: true },
        {
          text: 'Graham crackers are named for a preacher who thought bland food tamed lust.',
          real: true,
        },
        { text: 'Victorians routinely dressed piano legs out of modesty.', real: false },
        { text: 'Chastity belts were everyday wear for medieval wives.', real: false },
      ],
    },
  ],
  [
    'rr-any-5',
    'any',
    'Real or remix? Booze edition.',
    {
      statements: [
        { text: 'British sailors got a daily rum ration until 1970.', real: true },
        { text: 'France banned absinthe during the First World War.', real: true },
        { text: 'Ancient Sumerians drank beer through straws.', real: true },
        { text: 'Champagne was invented to cure hiccups.', real: false },
        { text: 'Vikings usually drank from the skulls of their enemies.', real: false },
      ],
    },
  ],
  [
    'rr-any-70',
    'any',
    'Real or remix? Bedroom history edition.',
    {
      statements: [
        { text: 'An Egyptian papyrus mentions crocodile dung in a contraceptive.', real: true },
        { text: 'Some of the oldest condoms were found in an English castle toilet.', real: true },
        { text: 'Victorian doctors routinely treated hysteria with vibrators.', real: false },
        { text: 'The first bikini model was a nude dancer.', real: true },
        { text: 'The oldest known condoms were made of rubber.', real: false },
      ],
    },
  ],
  [
    'rr-any-71',
    'any',
    'Real or remix? Party animals edition.',
    {
      statements: [
        { text: "Pompeii's biggest brothel had ten rooms.", real: true },
        { text: "Crude boasts survive as graffiti on the walls of Pompeii's brothel.", real: true },
        { text: 'US Prohibition lasted only two years.', real: false },
        { text: 'The US approved Viagra in 1998.', real: true },
        { text: 'Casanova wrote his memoirs in a Paris prison cell.', real: false },
      ],
    },
  ],
]);
