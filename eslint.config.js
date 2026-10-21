// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');
const reactNative = require('eslint-plugin-react-native');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    // Deno entry points (Edge Functions) are not app code; their logic is tested in Jest.
    ignores: ['dist/*', 'coverage/*', '.expo/*', 'supabase/functions/**/index.ts'],
  },
  {
    // Design system rules (docs/05-DESIGN-SYSTEM.md): styling only through theme tokens.
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-native': reactNative },
    rules: {
      'react-native/no-color-literals': 'error',
      'react-native/no-inline-styles': 'error',
    },
  },
  {
    // Pure logic (docs/01-ARCHITECTURE.md → Layering rule): no React, React Native, Expo or DB
    // at runtime. Type-only imports are fine. `now` and RNG are passed in.
    files: [
      'src/features/study/scheduler/**/*.ts',
      'src/features/study/session/**/*.ts',
      'src/features/study/modes/rating.ts',
      'src/features/study/modes/registry.ts',
      'src/features/study/modes/choice.ts',
      'src/features/study/modes/checkAnswer.ts',
      'src/features/study/modes/sides.ts',
      'src/features/study/modes/match.ts',
      'src/features/study/difficulty.ts',
      'src/lib/random.ts',
      'src/lib/speechLanguage.ts',
      'src/features/cards/imageFiles.ts',
      'src/features/search/query.ts',
      'src/features/import-export/csv.ts',
      'src/features/starter/decks.ts',
      'src/lib/dates.ts',
      'src/lib/format.ts',
      'src/features/**/validation.ts',
      'src/lib/text.ts',
      'src/lib/languages.ts',
      'src/i18n/language.ts',
      'src/features/streak/streak.ts',
      'src/features/stats/stats.ts',
      'src/features/reminders/plan.ts',
      'src/features/reminders/wordPlan.ts',
      'src/features/sync/merge.ts',
      'src/features/share/pdf.ts',
      'src/features/update/version.ts',
      'src/features/share/deckPackage.ts',
      'supabase/functions/*/logic.ts',
      'supabase/functions/*/handler.ts',
      'supabase/functions/*/providers.ts',
    ],
    ignores: ['**/__tests__/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*', 'expo', 'expo-*', '@expo/*', 'drizzle-orm*', '@/db*'],
              allowTypeImports: true,
              message:
                'Pure logic must not depend on React/Expo/DB at runtime (type imports are OK).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.js', 'jest.mocks.js'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  {
    files: ['src/theme/palette.ts'],
    rules: { 'react-native/no-color-literals': 'off' },
  },
]);
