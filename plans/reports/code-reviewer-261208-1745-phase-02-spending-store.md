# Code Review: Phase 2 — Spending Store Integration

- **Plan:** `plans/261208-1435-net-savings-debt-toggle/phase-02-spending-store-integration.md` (overview: `plans/261208-1435-net-savings-debt-toggle/plan.md`)
- **Base:** `d911b4f` (`feat/debt-net-savings`)
- **Reviewed Files:**
  - `src/stores/spendingStore.ts` (+44/-4)
  - `src/stores/spendingStore.test.ts` (+463/-4)
- **Score:** `9/10`

## Summary

Phase 2 cleanly integrates `source` propagation, `includeDebtInNetSavings` (`localStorage`-persisted, default `true`), `netSavingsBreakdown`, `setIncludeDebtInNetSavings`, and `toggleIncludeDebtInNetSavings` into `useSpendingStore`. All Phase 2 functional/non-functional acceptance criteria are met: no IndexedDB/`_pendingChanges` writes on toggle, no PII stored, backward-compatible `loadTransactions` and `ProcessedTransaction.source?`, and zero unrelated metric changes.

## Critical Issues (MUST FIX)

None.

## Warnings (SHOULD FIX)

1. **`src/stores/spendingStore.test.ts:1382-1417` — Test claims ON & OFF coverage but only asserts ON state.**
   - `"does not count excludeReport debt transactions in ON or OFF breakdown"` initializes the store (`includeDebtInNetSavings === true`) and asserts once without calling `setIncludeDebtInNetSavings(false)`.
   - Fix: Toggle OFF inside the test and assert `statistics?.netSavings`, `statistics?.savingsRate`, `netSavingsBreakdown?.debtTransactionCount`, and `netSavingsBreakdown?.debtNetImpact` remain unchanged.

2. **`src/stores/spendingStore.test.ts:1095-1098` — Singleton store state not reset in `afterEach`.**
   - `afterEach` unstubs `localStorage` without calling `useSpendingStore.getState().reset()`, leaving `includeDebtInNetSavings === false` after tests that toggle OFF (e.g., line 1450).
   - Fix: Call `useSpendingStore.getState().reset()` after `vi.unstubAllGlobals()` in `afterEach` so future `describe` blocks never inherit dirty singleton state.

## Suggestions (NICE TO HAVE)

1. **`src/stores/spendingStore.ts:581-587`, `src/stores/spendingStore.ts:728-732` — Redundant breakdown pass & full recompute on toggle.**
   - `analyzer.getStatistics(filteredProcessed, { includeDebtInNetSavings })` calls `calculateNetSavingsBreakdown` internally (`src/lib/analysis.ts:303`), and `refreshAnalysis()` calls it again immediately on line 584.
   - `setIncludeDebtInNetSavings` invokes full `refreshAnalysis()` (re-allocating `categorySpending`, `monthlyAnalysis`, `yearlyAnalysis`, `bottlenecks`, `walletBalances`, `filteredTransactions`, `currentMonthReport`, plus 3 synchronous `set()` calls) even when `include === get().includeDebtInNetSavings`.
   - Matches Phase 2 plan verbatim for KISS and fine for personal-finance dataset sizes; if large-dataset toggle latency or chart re-renders become noticeable, skip `refreshAnalysis()` on no-op or update only `statistics` + `netSavingsBreakdown`.

2. **`src/stores/spendingStore.test.ts:1189-1274` — Minor isolation/edge-case test additions.**
   - Assert `currentMonthReport` and untouched `statistics` fields (`avgTransaction`, `transactionCount`, `categoryCount`, `accountCount`, `dateRange`) stay equal across toggle.
   - Add assertions for toggling back ON (`toggleIncludeDebtInNetSavings()` twice) and calling `setIncludeDebtInNetSavings(false)` before `initFromDatabase()` (`analyzer === null`).

3. **`src/stores/spendingStore.test.ts:1000-1445` — Test boilerplate reduction (DRY).**
   - `createStorageMock()` duplicates `src/lib/dashboard-net-savings-preferences.test.ts:9-32`, and 18 inline `makeBudgetTransaction` literals repeat `yearMonth`/`year`/`month`/`income`/`expense`. A small local factory deriving those from `(amount, date)` would shorten the suite.

## Validation Verified

- `pnpm test:run src/stores/spendingStore.test.ts` — 17/17 passed, exit 0
- `pnpm type-check` — exit 0
- `pnpm lint` — exit 0 (0 errors, 24 pre-existing warnings; 0 in `spendingStore.ts` or `spendingStore.test.ts`)
- `pnpm test:run` — 48 files, 336/336 passed, 0 failed, 0 skipped, exit 0

## Unresolved Questions

None.
