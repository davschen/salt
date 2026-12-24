const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

const FEATURE_IMPORTS = [
  { group: ['@/ui/*'], message: "Import the design library only from '@/ui'." },
  {
    group: ['@/features/*'],
    message: 'A feature must not import another feature; move shared code to @/ui or @/lib.',
  },
];

module.exports = [
  ...expoConfig,
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'preview/**',
      '.expo/**',
      'scripts/**',
      'supabase/functions/**',
      'coverage/**',
      '*.config.js',
    ],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/#[0-9a-fA-F]{3,8}\\b/]',
          message: 'Use a color token, not a raw hex color (docs/design-system.md).',
        },
        {
          selector: 'Literal[value=/rgba?\\(/]',
          message: 'Use a color token, not a raw rgb/rgba color.',
        },
        {
          selector: "Property[key.name='fontFamily']",
          message: 'Use a font token class, not fontFamily.',
        },
        {
          selector: "Property[key.name='shadowColor']",
          message: 'Use a shadow token, not a raw shadow.',
        },
        {
          selector:
            "JSXOpeningElement[name.name='TextInput'] JSXAttribute[name.name='className'] :matches(Literal[value=/\\buppercase\\b/], TemplateElement[value.raw=/\\buppercase\\b/])",
          message:
            'iOS changes the text itself: use the font-display-caps font for a field in caps.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/ui/*'],
              message: "Import the design library only from '@/ui'.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/app/*',
                '@/features/*',
                '@/data/*',
                '@/lib/*',
                '@/app',
                '@/features',
                '@/data',
                '@/lib',
              ],
              message:
                'The design library must not import app code (docs/frontend-conventions.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/*/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: FEATURE_IMPORTS }] },
  },
  {
    // docs/design-system.md, "iPhone's or salt's". Tests may listen in on the alert.
    files: ['src/features/*/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: FEATURE_IMPORTS,
          paths: [
            {
              name: 'react-native',
              importNames: ['Alert', 'ActionSheetIOS', 'Switch'],
              message:
                "Use `ask`, `Menu`, `HoldMenu` or `Toggle` from '@/ui' (docs/design-system.md, \"iPhone's or salt's\").",
            },
          ],
        },
      ],
    },
  },
  {
    // Jest mock factories have to require() modules lazily.
    files: ['**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  prettierConfig,
];
