import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,mjs,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    // Drives a browser: parts of it run inside the page.
    files: [
      'scripts/cambio-fps.mjs',
      'scripts/cambio-phone-playthrough.mjs',
      'scripts/tv-playthrough.mjs',
      'scripts/tv-gallery-shots.mjs',
      'scripts/timecrew-board-shots.mjs',
      'scripts/timecrew-fps.mjs',
      'scripts/timecrew-phone-playthrough.mjs',
    ],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: globals.browser },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // The timecrew package root holds prompt answers: app code imports the client entry only.
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.testkit.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@partybox/timecrew',
              message: 'Import @partybox/timecrew/client; the root holds prompt answers.',
            },
          ],
          patterns: [
            {
              group: ['@partybox/timecrew/testing'],
              message: 'Test helpers are for tests only.',
            },
          ],
        },
      ],
    },
  },
  {
    // Game engines are pure: randomness and time must be injected.
    files: ['packages/games/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the injected Rng.' },
        { object: 'Date', property: 'now', message: 'Engines must not read the clock.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'Engines must not read the clock.',
        },
      ],
    },
  },
  prettier,
);
