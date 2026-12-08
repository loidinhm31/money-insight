# Phase 1: Pure Debt Net Savings Calculation & Client Preferences

## Context Links

- Overview: [plan.md](./plan.md)
- Scout reports: [scout-261208-1435-net-savings-and-prefs.md](../reports/scout-261208-1435-net-savings-and-prefs.md), [scout-261208-1435-debt-and-transactions.md](../reports/scout-261208-1435-debt-and-transactions.md)
- Standards & Architecture: [docs/code-standards.md](../../docs/code-standards.md), [docs/architecture.md](../../docs/architecture.md)
- Reference files: [src/shared/types/index.ts](../../src/shared/types/index.ts), [src/lib/analysis.ts](../../src/lib/analysis.ts), [src/lib/transactionPagePreferences.ts](../../src/lib/transactionPagePreferences.ts), [src/adapters/web/indexedDbHelpers.ts](../../src/adapters/web/indexedDbHelpers.ts)

## Overview

- **Priority:** P2
- **Status:** Completed (2026-12-08)
- **Effort:** 1.5h
- **Summary:** Extend `ProcessedTransaction` with optional `source`, add pure single-pass debt Net Savings / Savings Rate breakdown math, update `MoneyInsightAnalyzer.getStatistics()`, add defensive `localStorage` preference helpers, and cover with Vitest unit tests.

## Key Insights

- `IndexedDBDebtAdapter` generates real transactions with `excludeReport: false` and `source`:
  - `debt_initialization`: Payable = `Debt Borrowed` (`income > 0`), Receivable = `Debt Lent` (`expense > 0`).
  - `debt_settlement`: Payable = `Debt Payment` (`expense > 0`), Receivable = `Debt Collection` (`income > 0`).
- Classifying Payable vs Receivable by `(source, income/expense)` (not category string) ensures exact identity even if a transaction's category is edited:
  - `payableNetFlow = Σ(debt_initialization.income) - Σ(debt_settlement.expense)`
  - `receivableNetFlow = Σ(debt_settlement.income) - Σ(debt_initialization.expense)`
  - Invariant: `payableNetFlow + receivableNetFlow === debtIncome - debtExpense === netSavingsWithDebt - netSavingsWithoutDebt`.
- `ProcessedTransaction` in `src/shared/types/index.ts` lacks `source`. Adding optional `source?: TransactionSource` preserves full compatibility with CSV parsing (`src/lib/dataProcessing.ts`) and existing fixtures.
- `src/shared/types/index.ts` exports `Statistics` used by `IStatisticsService`, `IndexedDBStatisticsAdapter`, and `HttpStatisticsAdapter`; do NOT modify that interface.
- `src/lib/transactionPagePreferences.ts` establishes the repo's exact defensive `localStorage` pattern (`money-insight:*` key prefix, `typeof localStorage === "undefined"` guard, `try/catch` around `getItem`/`JSON.parse`/`setItem`).

## Requirements

### Functional
- `isDebtTransactionSource(source)` returns `true` iff `source === "debt_initialization" || source === "debt_settlement"`.
- `calculateNetSavingsBreakdown(transactions, includeDebtInNetSavings = true)` returns:
  - `includeDebtInNetSavings`, `payableNetFlow`, `receivableNetFlow`, `debtNetImpact`, `debtIncome`, `debtExpense`, `nonDebtIncome`, `nonDebtExpense`, `netSavingsWithDebt`, `netSavingsWithoutDebt`, `activeNetSavings`, `savingsRateIncomeBase`, `activeSavingsRate`, `debtTransactionCount`.
- When `includeDebtInNetSavings` is `true`: `activeNetSavings = netSavingsWithDebt`, `savingsRateIncomeBase = totalIncome`, `activeSavingsRate = totalIncome > 0 ? (netSavingsWithDebt / totalIncome) * 100 : 0`.
- When `includeDebtInNetSavings` is `false`: `activeNetSavings = netSavingsWithoutDebt`, `savingsRateIncomeBase = nonDebtIncome`, `activeSavingsRate = nonDebtIncome > 0 ? (netSavingsWithoutDebt / nonDebtIncome) * 100 : 0`.
- `MoneyInsightAnalyzer.getStatistics(transactions?, options?)` accepts optional `{ includeDebtInNetSavings?: boolean }` (default `true`); only `netSavings` and `savingsRate` vary with the flag; `totalExpense`, `totalIncome`, `avgTransaction`, `transactionCount`, `categoryCount`, `accountCount`, `dateRange` stay unchanged.
- `dashboard-net-savings-preferences.ts` persists `{ includeDebtInNetSavings: boolean }` under `money-insight:dashboard-net-savings-preferences` with default `true` and safe fallback on missing, malformed, wrong-type, or unavailable `localStorage`.

### Non-Functional
- New modules use kebab-case naming and remain under 200 LOC each.
- Zero new runtime dependencies; pure functions with zero circular imports (do not import `src/services/debtService.ts` from `src/lib/`).
- Strict TypeScript (`noImplicitAny`, no `any`).

## Architecture

```
ProcessedTransaction (+ optional source)
        │
        ▼
src/lib/net-savings-debt.ts (pure single-pass calculation)
        │
        ├──► src/lib/analysis.ts (getStatistics with optional includeDebtInNetSavings)
        └──► src/lib/index.ts (barrel export)

src/lib/dashboard-net-savings-preferences.ts (defensive localStorage helper)
        └──► src/lib/index.ts (barrel export)
```

## Related Code Files

- **Modify:** `src/shared/types/index.ts` — add optional `source?: TransactionSource;` to `ProcessedTransaction`.
- **Create:** `src/lib/net-savings-debt.ts` — `NetSavingsDebtBreakdown`, `isDebtTransactionSource`, `calculateNetSavingsBreakdown`.
- **Modify:** `src/lib/analysis.ts` — accept optional `options?: { includeDebtInNetSavings?: boolean }` in `getStatistics()` and delegate `netSavings`/`savingsRate` to `calculateNetSavingsBreakdown()`.
- **Create:** `src/lib/dashboard-net-savings-preferences.ts` — `DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY`, `DashboardNetSavingsPreferences`, `getDefaultDashboardNetSavingsPreferences`, `loadDashboardNetSavingsPreferences`, `saveDashboardNetSavingsPreferences`.
- **Modify:** `src/lib/index.ts` — re-export new functions, constants, and types.
- **Create:** `src/lib/net-savings-debt.test.ts` — unit tests for breakdown math & `MoneyInsightAnalyzer.getStatistics()`.
- **Create:** `src/lib/dashboard-net-savings-preferences.test.ts` — unit tests for storage load/save/fallback.

## Implementation Steps

### Task: `add-net-savings-debt-calculation`

1. **Modify `src/shared/types/index.ts`:**
   - Add `source?: TransactionSource;` to `ProcessedTransaction` (around line 26).
   - Do NOT alter `Statistics` (lines 463-471) or any other type.
2. **Create `src/lib/net-savings-debt.ts` (<120 LOC):**
   - Define `NetSavingsDebtBreakdown` interface and `NetSavingsTransactionInput = Pick<ProcessedTransaction, "income" | "expense" | "source">`.
   - Implement `isDebtTransactionSource(source?: TransactionSource): boolean`.
   - Implement single-pass `calculateNetSavingsBreakdown(transactions: readonly NetSavingsTransactionInput[], includeDebtInNetSavings = true): NetSavingsDebtBreakdown`:
     - Normalize negative zero (`0` instead of `-0`) where appropriate.
     - Accumulate `nonDebtIncome`, `nonDebtExpense`, `debtIncome`, `debtExpense`, `payableNetFlow`, `receivableNetFlow`, `debtTransactionCount`.
     - Derive `netSavingsWithDebt`, `netSavingsWithoutDebt`, `debtNetImpact = payableNetFlow + receivableNetFlow`, `activeNetSavings`, `savingsRateIncomeBase`, `activeSavingsRate`.
3. **Modify `src/lib/analysis.ts`:**
   - Import `calculateNetSavingsBreakdown` from `./net-savings-debt`.
   - Update `getStatistics(transactions: ProcessedTransaction[] = this.transactions, options?: { includeDebtInNetSavings?: boolean })`:
     - Compute `const includeDebtInNetSavings = options?.includeDebtInNetSavings ?? true;`.
     - Compute `const breakdown = calculateNetSavingsBreakdown(transactions, includeDebtInNetSavings);`.
     - Keep `totalExpense`, `totalIncome`, `avgTransaction`, `transactionCount`, `categoryCount`, `accountCount`, `dateRange` identical.
     - Return `netSavings: breakdown.activeNetSavings` and `savingsRate: breakdown.activeSavingsRate`.
   - Do NOT alter `analyzeMonthly`, `analyzeYearly`, `analyzeCategorySpending`, `detectBottlenecks`, or `getMonthlyReport`.
4. **Modify `src/lib/index.ts`:**
   - Export `calculateNetSavingsBreakdown`, `isDebtTransactionSource`, `type NetSavingsDebtBreakdown`, `type NetSavingsTransactionInput` from `./net-savings-debt`.
5. **Create `src/lib/net-savings-debt.test.ts`:**
   - Test empty list, non-debt-only transactions (ON == OFF), Payable initialization (`Debt Borrowed`) + settlement (`Debt Payment`), Receivable initialization (`Debt Lent`) + settlement (`Debt Collection`), mixed normal + Payable + Receivable transactions, `nonDebtIncome === 0` edge case (returns `savingsRate = 0` when OFF even with debt income > 0), negative `nonDebtNetSavings`, `source: undefined` treated as non-debt, and invariant `payableNetFlow + receivableNetFlow === netSavingsWithDebt - netSavingsWithoutDebt`.
   - Test `MoneyInsightAnalyzer.getStatistics()` with default options (ON), explicit `includeDebtInNetSavings: false`, and date-range `filterTransactions()` + `getStatistics()` verifying `totalIncome` and `totalExpense` remain unchanged while `netSavings` & `savingsRate` update.
   - Non-goals: Do not touch `IndexedDBDebtAdapter`, `IndexedDBStatisticsAdapter`, or `spendingStore.ts`.

### Task: `add-net-savings-client-preferences`

1. **Create `src/lib/dashboard-net-savings-preferences.ts` (<70 LOC):**
   - Export `DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY = "money-insight:dashboard-net-savings-preferences"`.
   - Export `interface DashboardNetSavingsPreferences { includeDebtInNetSavings: boolean }`.
   - Export `getDefaultDashboardNetSavingsPreferences()` returning `{ includeDebtInNetSavings: true }`.
   - Export `loadDashboardNetSavingsPreferences()` guarding `typeof localStorage === "undefined"`, catching `getItem`/`JSON.parse` errors, validating `parsed !== null && typeof parsed === "object" && typeof parsed.includeDebtInNetSavings === "boolean"`, falling back to defaults.
   - Export `saveDashboardNetSavingsPreferences(preferences)` guarding `typeof localStorage === "undefined"` and catching `setItem` errors silently.
2. **Modify `src/lib/index.ts`:**
   - Export `DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY`, `getDefaultDashboardNetSavingsPreferences`, `loadDashboardNetSavingsPreferences`, `saveDashboardNetSavingsPreferences`, `type DashboardNetSavingsPreferences` from `./dashboard-net-savings-preferences`.
3. **Create `src/lib/dashboard-net-savings-preferences.test.ts`:**
   - Mirror `src/lib/transactionPagePreferences.test.ts` mock `Storage` pattern.
   - Test missing key returns `{ includeDebtInNetSavings: true }`, saving `false` then loading returns `false`, saving `true` returns `true`, corrupt JSON falls back to `true`, non-boolean value (`"false"`, `0`, `null`, `{}`) falls back to `true`, unavailable `localStorage` (`undefined`) returns `true` and save does not throw, throwing `getItem`/`setItem` (restricted iframe/quota) falls back cleanly without throwing.
   - Non-goals: Do not write to IndexedDB or touch `DashboardPreferences` sync types.

## Todo List

```evcrate-tasks
[
  {
    "id": "add-net-savings-debt-calculation",
    "title": "Add optional ProcessedTransaction.source and pure debt Net Savings breakdown calculation",
    "blocked_by": [],
    "allowed_files": [
      "src/shared/types/index.ts",
      "src/lib/net-savings-debt.ts",
      "src/lib/analysis.ts",
      "src/lib/index.ts",
      "src/lib/net-savings-debt.test.ts"
    ],
    "constraints": [
      "Do not modify the exported Statistics interface in src/shared/types/index.ts or any statistics adapter.",
      "Do not change totalExpense, totalIncome, monthlyAnalysis, yearlyAnalysis, categorySpending, or bottlenecks calculations.",
      "Keep src/lib/net-savings-debt.ts under 200 LOC and free of service/adapter imports."
    ],
    "acceptance": [
      "ProcessedTransaction includes optional source?: TransactionSource without breaking existing callers.",
      "calculateNetSavingsBreakdown computes Payable net flow, Receivable net flow, debtNetImpact, netSavingsWithDebt, netSavingsWithoutDebt, savingsRateIncomeBase, and activeSavingsRate in one pass.",
      "MoneyInsightAnalyzer.getStatistics defaults to includeDebtInNetSavings=true and excludes debt_initialization/debt_settlement from netSavings and savingsRate (using nonDebtIncome denominator, 0 when <=0) when false, keeping totalIncome and totalExpense unchanged."
    ],
    "verification": [
      "pnpm test:run src/lib/net-savings-debt.test.ts",
      "pnpm type-check"
    ]
  },
  {
    "id": "add-net-savings-client-preferences",
    "title": "Add defensive localStorage preference helper for Net Savings debt toggle",
    "blocked_by": [
      "add-net-savings-debt-calculation"
    ],
    "allowed_files": [
      "src/lib/dashboard-net-savings-preferences.ts",
      "src/lib/index.ts",
      "src/lib/dashboard-net-savings-preferences.test.ts"
    ],
    "constraints": [
      "Use key money-insight:dashboard-net-savings-preferences in localStorage only; never touch IndexedDB or _pendingChanges.",
      "Follow src/lib/transactionPagePreferences.ts defensive pattern and keep file under 200 LOC."
    ],
    "acceptance": [
      "Default preference returns includeDebtInNetSavings: true.",
      "Load/save round-trips boolean values and gracefully falls back to true on missing, corrupt JSON, wrong-typed, throwing, or undefined localStorage."
    ],
    "verification": [
      "pnpm test:run src/lib/dashboard-net-savings-preferences.test.ts",
      "pnpm type-check"
    ]
  }
]
```

- [x] <!-- evcrate-task:add-net-savings-debt-calculation --> Add optional `ProcessedTransaction.source` and pure debt Net Savings breakdown calculation
- [x] <!-- evcrate-task:add-net-savings-client-preferences --> Add defensive `localStorage` preference helper for Net Savings debt toggle

## Success Criteria

- Both unit test suites pass (`src/lib/net-savings-debt.test.ts`, `src/lib/dashboard-net-savings-preferences.test.ts`).
- `pnpm type-check` passes with zero errors.
- No existing tests regress.

## Risk Assessment

- **Risk:** `avgTransaction` or existing `getStatistics` consumers break if return shape changes.
  - **Mitigation:** Keep `getStatistics` return keys unchanged and `options` optional with `includeDebtInNetSavings = true` default.
- **Risk:** Edited debt transaction category breaks Payable/Receivable classification.
  - **Mitigation:** Classify by `(source, income/expense)` rather than category label.
- **Rollback:** Revert the new files and two small diffs (`src/shared/types/index.ts`, `src/lib/analysis.ts`, `src/lib/index.ts`); no DB or schema migration involved.

## Security Considerations

- Strictly client-side boolean preference; no sensitive financial values written to `localStorage`.
- `JSON.parse` wrapped in `try/catch` with strict `typeof === "boolean"` check prevents prototype/type confusion.

## Next Steps

- Proceed to [phase-02-spending-store-integration.md](./phase-02-spending-store-integration.md) once both Phase 1 tasks pass verification.
