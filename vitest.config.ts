import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'packages/*/scripts/**/*.test.ts',
      'apps/*/src/**/*.test.{ts,tsx}',
      'tools/**/*.test.mjs',
    ],
    coverage: {
      provider: 'v8',
      // Left out: the messages of i18n (`vi.ts`, `en.ts`: data), a React hook (`use-ai-job.ts`: no
      // DOM in Vitest), what only tests use, and the scripts and tool config run by hand.
      include: [
        'packages/domain/src/**/*.ts',
        'packages/db/src/**/*.ts',
        'packages/ai/src/**/*.ts',
        'apps/desktop/src/data/**/*.ts',
        'apps/desktop/src/shell/*.ts',
        'apps/desktop/src/routes/**/*-view.ts',
        'apps/desktop/src/routes/**/*-form.ts',
        'apps/desktop/src/routes/period-scope.ts',
        'apps/desktop/src/routes/classes.ts',
        'apps/desktop/src/routes/date-range.ts',
        'apps/desktop/src/routes/date-text.ts',
        'apps/desktop/src/routes/i18n-node.ts',
        'apps/desktop/src/routes/period-labels.ts',
        'apps/desktop/src/routes/search-rank.ts',
        // Its hook useOpenTeams runs in no unit test (no DOM in Vitest); its sets do (toggledTeams).
        'apps/desktop/src/routes/team-rm-table.ts',
        'apps/desktop/src/routes/customers/customer-search.ts',
        'apps/desktop/src/routes/forecast/forecast-file.ts',
        'apps/desktop/src/routes/reports/each-mark.ts',
        'apps/desktop/src/routes/overview/highlight-links.ts',
        'apps/desktop/src/routes/overview/highlight-text.ts',
        'apps/desktop/src/routes/**/*-workbook.ts',
        'apps/desktop/src/routes/reports/print-brief.ts',
        'apps/desktop/src/routes/team/rm-search.ts',
        'apps/desktop/src/routes/**/*-chart.ts',
        'apps/desktop/src/i18n/index.ts',
        'apps/desktop/src/i18n/language.ts',
        'apps/desktop/src/i18n/message.ts',
        'apps/desktop/src/setup/setup-view.ts',
        'packages/ui/src/**/*.ts',
        'packages/ui/scripts/token-guard.ts',
      ],
      exclude: ['**/*.test.ts', '**/*.d.ts'],
      // One threshold per area, so a drop in one is not hidden by the others (T-101).
      // Numbers are the floor of what each area measured when set; raise them, never lower.
      thresholds: {
        'packages/domain/src/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        'packages/ai/src/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        'packages/db/src/**': {
          statements: 99,
          branches: 97,
          functions: 100,
          lines: 99,
        },
        'apps/desktop/src/data/**': {
          statements: 97,
          branches: 92,
          functions: 93,
          lines: 98,
        },
        // useRoute.ts is a React hook with no unit test (no DOM in Vitest); e2e covers it.
        'apps/desktop/src/shell/*.ts': {
          statements: 75,
          branches: 86,
          functions: 77,
          lines: 75,
        },
        // Only the pure view and form helpers of routes are measured; the React screens are covered
        // by e2e.
        'apps/desktop/src/routes/**': {
          statements: 99,
          branches: 94,
          functions: 99,
          lines: 99,
        },
        // The message lookup, out of index.ts since T-650 (review of PR 2007).
        'apps/desktop/src/i18n/message.ts': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        // `t()` and the sentences of a `DbError`.
        'apps/desktop/src/i18n/index.ts': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        // The language of the run (ADR-0018 §1); the default `reload` of changeLanguage, the
        // browser's, runs in no unit test.
        'apps/desktop/src/i18n/language.ts': {
          statements: 95,
          branches: 90,
          functions: 87,
          lines: 94,
        },
        // The steps of the first setup; its screen is covered by e2e.
        'apps/desktop/src/setup/setup-view.ts': {
          statements: 100,
          branches: 98,
          functions: 100,
          lines: 100,
        },
        // The .ts helpers of the UI kit (DR6-62); its components (.tsx) are covered by e2e.
        'packages/ui/src/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        // The guard of `pnpm lint:tokens`, out of packages/ui/src since T-396 (review of PR 1157).
        'packages/ui/scripts/token-guard.ts': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
      },
    },
  },
});
