# Phase 2: Spending Store Integration

## Context Links

- Overview: [plan.md](./plan.md)
- Previous phase: [phase-01-debt-net-savings-calculation-and-preferences.md](./phase-01-debt-net-savings-calculation-and-preferences.md)
- Target files: [src/stores/spendingStore.ts](../../src/stores/spendingStore.ts), [src/stores/spendingStore.test.ts](../../src/stores/spendingStore.test.ts)
- Reference docs: [docs/code-standards.md](../../docs/code-standards.md), [docs/architecture.md](../../docs/architecture.md)

## Overview

- **Priority:** P2
- **Status:** Completed (2026-12-08)
- **Effort:** 1h
- **Summary:** Wire `source` propagation, client-persisted `includeDebtInNetSavings` state/actions, and derived `netSavingsBreakdown` into `useSpendingStore` so toggling recomputes only `statistics.netSavings`, `statistics.savingsRate`, and `netSavingsBreakdown`, and persists to `localStorage`.

## Key Insights

- `toProcessedTransaction` (`src/stores/spendingStore.ts:35-53`) currently drops `tx.source`, so `MoneyInsightAnalyzer` cannot distinguish debt transactions until `source: tx.source` is preserved.
- `buildAnalyzerState` (`src/stores/spendingStore.ts:55-62`) already filters `!t.excludeReport`, so `filteredProcessed` inside `refreshAnalysis()` only contains reportable transactions matching active `filter` (date range, categories, accounts, min/max, search).
- `refreshAnalysis()` (`src/stores/spendingStore.ts:555-667`) computes `statistics`, `categorySpending`, `monthlyAnalysis`, `yearlyAnalysis`, `bottlenecks`, `filteredTransactions`, `walletBalances`, and `currentMonthReport`. Passing `{ includeDebtInNetSavings }` ONLY to `analyzer.getStatistics(filteredProcessed, { includeDebtInNetSavings })` and `calculateNetSavingsBreakdown(filteredProcessed, includeDebtInNetSavings)` guarantees all other derived arrays stay untouched.
- `reset()` (`src/stores/spendingStore.ts:670-692`) is called in test `beforeEach` blocks across `spendingStore.test.ts`. Reloading `includeDebtInNetSavings: loadDashboardNetSavingsPreferences().includeDebtInNetSavings` inside `reset()` ensures tests that clear/stub `localStorage` always get deterministic initial state while preserving persisted values when `localStorage` is populated.

## Requirements

### Functional
- `toProcessedTransaction(tx)` sets `source: tx.source`.
- `SpendingStore` exposes:
  - `includeDebtInNetSavings: boolean` (initial value from `loadDashboardNetSavingsPreferences().includeDebtInNetSavings`, default `true`)
  - `netSavingsBreakdown: NetSavingsDebtBreakdown | null` (initial `null`)
  - `setIncludeDebtInNetSavings: (include: boolean) => void`
  - `toggleIncludeDebtInNetSavings: () => void`
- `setIncludeDebtInNetSavings(include)`:
  - Persists `{ includeDebtInNetSavings: include }` via `saveDashboardNetSavingsPreferences()`.
  - Updates `includeDebtInNetSavings` in store state.
  - Calls `get().refreshAnalysis()` when `analyzer` is initialized (safe no-op when `analyzer` is `null`).
- `toggleIncludeDebtInNetSavings()` delegates to `get().setIncludeDebtInNetSavings(!get().includeDebtInNetSavings)`.
- `refreshAnalysis()` computes `netSavingsBreakdown = calculateNetSavingsBreakdown(filteredProcessed, includeDebtInNetSavings)` and `statistics = analyzer.getStatistics(filteredProcessed, { includeDebtInNetSavings })` and stores both.
- `reset()` clears `netSavingsBreakdown: null` and refreshes `includeDebtInNetSavings` from `loadDashboardNetSavingsPreferences().includeDebtInNetSavings`.

### Non-Functional
- Never reads or writes IndexedDB / `_pendingChanges` when toggling `includeDebtInNetSavings`.
- Preserves existing store action signatures and all existing `spendingStore.test.ts` expectations.

## Architecture

```
localStorage (money-insight:dashboard-net-savings-preferences)
        ▲  (read on init/reset, write on setIncludeDebtInNetSavings)
        │
useSpendingStore (src/stores/spendingStore.ts)
  ├── toProcessedTransaction() ──► preserves source: tx.source
  ├── includeDebtInNetSavings: boolean (default true)
  ├── netSavingsBreakdown: NetSavingsDebtBreakdown | null
  ├── setIncludeDebtInNetSavings(bool) / toggleIncludeDebtInNetSavings()
  └── refreshAnalysis()
        ├── analyzer.getStatistics(filteredProcessed, { includeDebtInNetSavings })
        │     └── updates ONLY netSavings & savingsRate when toggled
        ├── calculateNetSavingsBreakdown(filteredProcessed, includeDebtInNetSavings)
        └── categorySpending / monthlyAnalysis / yearlyAnalysis / bottlenecks /
            walletBalances / filteredTransactions / currentMonthReport (UNCHANGED)
```

## Related Code Files

- **Modify:** `src/stores/spendingStore.ts` — preserve `source`, add state/actions, update `refreshAnalysis()` and `reset()`.
- **Modify:** `src/stores/spendingStore.test.ts` — add focused describe block covering default state, toggle behavior, metric isolation, date-range filtering, and `localStorage` persistence/fallback.

## Implementation Steps

### Task: `integrate-debt-toggle-spending-store`

1. **Modify `src/stores/spendingStore.ts`:**
   - Import `calculateNetSavingsBreakdown`, `loadDashboardNetSavingsPreferences`, `saveDashboardNetSavingsPreferences`, and `type NetSavingsDebtBreakdown` from `../lib`.
   - In `toProcessedTransaction(tx: Transaction)`, add `source: tx.source`.
   - Extend `SpendingStore` interface with:
     - `netSavingsBreakdown: NetSavingsDebtBreakdown | null;`
     - `includeDebtInNetSavings: boolean;`
     - `setIncludeDebtInNetSavings: (include: boolean) => void;`
     - `toggleIncludeDebtInNetSavings: () => void;`
   - Initialize `netSavingsBreakdown: null` and `includeDebtInNetSavings: loadDashboardNetSavingsPreferences().includeDebtInNetSavings`.
   - In `refreshAnalysis()`:
     - Read `includeDebtInNetSavings` alongside `analyzer, filter, transactions, accounts`.
     - Call `const statistics = analyzer.getStatistics(filteredProcessed, { includeDebtInNetSavings });`.
     - Call `const netSavingsBreakdown = calculateNetSavingsBreakdown(filteredProcessed, includeDebtInNetSavings);`.
     - Include `netSavingsBreakdown` in the `set({...})` call.
   - Implement `setIncludeDebtInNetSavings(include)`:
     - Call `saveDashboardNetSavingsPreferences({ includeDebtInNetSavings: include })`.
     - Call `set({ includeDebtInNetSavings: include })`.
     - Call `get().refreshAnalysis()` (which early-returns safely if `!analyzer`).
   - Implement `toggleIncludeDebtInNetSavings()`:
     - Call `get().setIncludeDebtInNetSavings(!get().includeDebtInNetSavings)`.
   - In `reset()`:
     - Set `netSavingsBreakdown: null` and `includeDebtInNetSavings: loadDashboardNetSavingsPreferences().includeDebtInNetSavings`.
2. **Modify `src/stores/spendingStore.test.ts`:**
   - Add a `describe("spendingStore net savings debt toggle", ...)` block with a stubbed `localStorage` mock (restored in `afterEach`).
   - Test cases:
     1. Fresh client defaults to `includeDebtInNetSavings === true`; `statistics.netSavings` and `statistics.savingsRate` include Payable (`debt_initialization` + `debt_settlement`) and Receivable (`debt_initialization` + `debt_settlement`) flows.
     2. Toggling OFF via `toggleIncludeDebtInNetSavings()` / `setIncludeDebtInNetSavings(false)`:
        - Excludes debt transactions from `statistics.netSavings` and `statistics.savingsRate` (denominator = `nonDebtIncome`).
        - Leaves `statistics.totalIncome`, `statistics.totalExpense`, `monthlyAnalysis`, `yearlyAnalysis`, `categorySpending`, `bottlenecks`, `walletBalances`, and `filteredTransactions` strictly unchanged (`toEqual` snapshot before vs after toggle).
        - Populates `netSavingsBreakdown` with exact `payableNetFlow`, `receivableNetFlow`, `debtNetImpact`, `netSavingsWithDebt`, `netSavingsWithoutDebt`, `savingsRateIncomeBase`.
     3. Persists `false` to `localStorage` under `money-insight:dashboard-net-savings-preferences`; calling `reset()` + `initFromDatabase()` restores `includeDebtInNetSavings === false` and applies it to `statistics`.
     4. Date-range filter updates `netSavingsBreakdown` and filtered Net Savings / Savings Rate accurately for only in-range debt transactions.
     5. Excluded debt transaction (`excludeReport: true`) is not counted in either ON or OFF totals or breakdown.
     6. Zero `nonDebtIncome` with debt income present produces `savingsRate === 0` when toggled OFF.
   - Non-goals: Do not modify `debtStore.ts`, `budgetStore.ts`, or any UI component.

## Todo List

```evcrate-tasks
[
  {
    "id": "integrate-debt-toggle-spending-store",
    "title": "Integrate persisted Net Savings debt toggle and breakdown into spendingStore",
    "blocked_by": [
      "add-net-savings-debt-calculation",
      "add-net-savings-client-preferences"
    ],
    "allowed_files": [
      "src/stores/spendingStore.ts",
      "src/stores/spendingStore.test.ts"
    ],
    "constraints": [
      "Persist toggle strictly via dashboard-net-savings-preferences localStorage helper; never write to IndexedDB or _pendingChanges.",
      "Do not alter totalIncome, totalExpense, monthlyAnalysis, yearlyAnalysis, categorySpending, bottlenecks, walletBalances, or filteredTransactions when toggling.",
      "Preserve backward compatibility for loadTransactions and all existing spendingStore tests."
    ],
    "acceptance": [
      "toProcessedTransaction preserves tx.source.",
      "useSpendingStore initializes includeDebtInNetSavings from localStorage (default true) and persists updates via setIncludeDebtInNetSavings / toggleIncludeDebtInNetSavings.",
      "Toggling OFF updates only statistics.netSavings, statistics.savingsRate, and netSavingsBreakdown while leaving all other derived metrics unchanged."
    ],
    "verification": [
      "pnpm test:run src/stores/spendingStore.test.ts",
      "pnpm type-check"
    ]
  }
]
```

- [x] <!-- evcrate-task:integrate-debt-toggle-spending-store --> Integrate persisted Net Savings debt toggle and breakdown into `spendingStore`

## Success Criteria

- `pnpm test:run src/stores/spendingStore.test.ts` passes including all existing and new test cases.
- `pnpm type-check` passes with zero errors.

## Risk Assessment

- **Risk:** Inline test fixtures in `spendingStore.test.ts` that bypass `buildAnalyzerState` might omit `source` on `ProcessedTransaction`.
  - **Mitigation:** `source` is optional and treated as non-debt when `undefined`; existing tests stay unaffected.
- **Risk:** `localStorage` leaking state between test cases.
  - **Mitigation:** `beforeEach` stubs a fresh `localStorage` mock and `reset()` reloads from it; `afterEach` calls `vi.unstubAllGlobals()`.
- **Rollback:** Revert changes to `src/stores/spendingStore.ts` and `src/stores/spendingStore.test.ts`.

## Security Considerations

- Only stores boolean toggle in `localStorage`; no transaction amounts, counterparty names, or account details persisted.

## Next Steps

- Proceed to [phase-03-dashboard-ui-and-verification.md](./phase-03-dashboard-ui-and-verification.md) once Phase 2 passes verification.
