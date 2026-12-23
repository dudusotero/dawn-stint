// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const NOT_DETERMINISTIC =
  'Not guaranteed to give the same result on every browser; game rules use only basic arithmetic, ' +
  'Math.sqrt and the deterministic helpers in src/core (add one if missing). Constitution III.';

// Math functions whose results may differ between JavaScript engines (implementation-approximated).
const ENGINE_DEPENDENT_MATH = [
  'random',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'exp',
  'expm1',
  'log',
  'log1p',
  'log2',
  'log10',
  'pow',
  'cbrt',
  'hypot',
];

const ENGINE_FREE = 'Game rules are engine-free and run without a browser. Constitution III.';
const NO_CLOCK = 'Game rules count ticks; they never read the clock. Constitution III.';

export default defineConfig([
  globalIgnores([
    'dist/',
    'coverage/',
    'playwright-report/',
    'test-results/',
    // Wrangler's local state and bundles (`pnpm preview:online`).
    '.wrangler/',
    '.specify/',
    '.claude/',
    'specs/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    // The relay's Worker script (spec 013): the Workers runtime offers the service-worker globals.
    files: ['worker/**/*.ts'],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts', 'scripts/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Deterministic, engine-free game rules: the same seed and inputs give the same state on every
    // browser, so runs replay exactly and every player of an online room races on the same road.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: ENGINE_FREE },
            {
              group: ['**/render', '**/render/**', '**/ui', '**/ui/**', '**/audio', '**/audio/**'],
              message: ENGINE_FREE,
            },
            {
              group: [
                '**/input',
                '**/input/**',
                '**/debug',
                '**/debug/**',
                '**/net',
                '**/net/**',
                '**/save',
                '**/save/**',
              ],
              message: 'Adapters depend on the core, never the other way round. Constitution III.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: ENGINE_FREE },
        { name: 'document', message: ENGINE_FREE },
        { name: 'navigator', message: ENGINE_FREE },
        { name: 'localStorage', message: ENGINE_FREE },
        { name: 'fetch', message: ENGINE_FREE },
        { name: 'WebSocket', message: ENGINE_FREE },
        { name: 'crypto', message: 'Use the seeded RNG in src/core/rng.ts. Constitution III.' },
        { name: 'Date', message: NO_CLOCK },
        { name: 'performance', message: NO_CLOCK },
        { name: 'setTimeout', message: NO_CLOCK },
        { name: 'setInterval', message: NO_CLOCK },
        { name: 'requestAnimationFrame', message: NO_CLOCK },
      ],
      'no-restricted-properties': [
        'error',
        ...ENGINE_DEPENDENT_MATH.map((property) => ({
          object: 'Math',
          property,
          message: NOT_DETERMINISTIC,
        })),
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "BinaryExpression[operator='**']", message: NOT_DETERMINISTIC },
        { selector: "AssignmentExpression[operator='**=']", message: NOT_DETERMINISTIC },
      ],
    },
  },
]);
