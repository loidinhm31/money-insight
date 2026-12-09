# Code Review: Phase 1 — Pure Debt Net Savings Calculation & Client Preferences

- **Date:** 2026-12-08
- **Plan:** `plans/261208-1435-net-savings-debt-toggle/phase-01-debt-net-savings-calculation-and-preferences.md`
- **Score:** 9/10
- **Verdict:** Ready with 1 minor non-blocking warning (should fix before/during next pass)

## Scope Reviewed

- `src/shared/types/index.ts` (optional `source?: TransactionSource` on `ProcessedTransaction`; `Statistics` untouched)
- `src/lib/net-savings-debt.ts` (124 LOC)
- `src/lib/analysis.ts` (`MoneyInsightAnalyzer.getStatistics` options + breakdown delegation)
- `src/lib/dashboard-net-savings-preferences.ts` (81 LOC)
- `src/lib/index.ts` (barrel re-exports)
- `src/lib/net-savings-debt.test.ts` (10 tests)
- `src/lib/dashboard-net-savings-preferences.test.ts` (6 tests)

## Phase 1 Acceptance Verification

- `ProcessedTransaction.source?: TransactionSource` added without modifying `Statistics` or adapters: **PASS**
- `isDebtTransactionSource` & single-pass `calculateNetSavingsBreakdown` classify by `(source, income/expense)` (category-agnostic), preserve partition invariant (`payableNetFlow + receivableNetFlow === debtIncome - debtExpense === netSavingsWithDebt - netSavingsWithoutDebt`), normalize `-0`, and return `activeSavingsRate = 0` when `savingsRateIncomeBase <= 0`: **PASS**
- `MoneyInsightAnalyzer.getStatistics` defaults `includeDebtInNetSavings = true`; when `false`, updates only `netSavings` & `savingsRate`, leaving `totalIncome`, `totalExpense`, `avgTransaction`, `transactionCount`, `categoryCount`, `accountCount`, `dateRange`, and all other analyzer methods untouched: **PASS**
- `dashboard-net-savings-preferences.ts` persists `{ includeDebtInNetSavings: boolean }` under `money-insight:dashboard-net-savings-preferences` with default `true` and zero IndexedDB/`_pendingChanges` writes: **PASS**
- Module naming (kebab-case), LOC (<200), strict TypeScript (no `any`), zero new deps/circular imports: **PASS**

## Critical Issues (MUST FIX)

None.

## Warnings (SHOULD FIX)

1. **`src/lib/dashboard-net-savings-preferences.ts:30-32,69-71` — `localStorage` getter `SecurityError` outside `try/catch`**
   - `if (typeof localStorage === "undefined")` runs before `try { ... }`. In sandboxed/restricted embeds where accessing `window.localStorage` itself throws `DOMException` (`SecurityError`), both `loadDashboardNetSavingsPreferences()` and `saveDashboardNetSavingsPreferences()` throw uncaught instead of falling back cleanly.
   - **Fix:** Move `if (typeof localStorage === "undefined")` inside the `try` block in both functions and add a test with a throwing `localStorage` property getter in `src/lib/dashboard-net-savings-preferences.test.ts`.

## Suggestions (NICE TO HAVE)

1. **`src/lib/dashboard-net-savings-preferences.ts:74-77`**: Serialize explicitly `{ includeDebtInNetSavings: preferences.includeDebtInNetSavings }` instead of `JSON.stringify(preferences)` so wider runtime objects cannot accidentally persist extra keys to `localStorage`.
2. **`src/lib/dashboard-net-savings-preferences.ts:43-49`**: Prefer `!Array.isArray(parsed) && Object.prototype.hasOwnProperty.call(parsed, "includeDebtInNetSavings")` over `"includeDebtInNetSavings" in parsed` to avoid inherited property checks.
3. **`src/lib/analysis.ts:301-306`**: `getStatistics()` runs two `.reduce()` passes for `totalExpense`/`totalIncome` before `calculateNetSavingsBreakdown()`. Keeping them preserves exact pre-existing behavior (acceptable for small arrays); optional future cleanup could derive totals from `breakdown` if `NaN` behavior is aligned.
4. **`src/lib/net-savings-debt.test.ts:10-17`**: Drop redundant intersection `& { id?: number; amount?: number; income?: number; expense?: number; source?: TransactionSource; }` on `Partial<ProcessedTransaction>`. Consider adding assertions for `categoryCount`/`accountCount`/`dateRange` invariance and cancelling debt flows (`+500` borrowed, `-500` repaid -> `0`, not `-0`).

## Validation Verified

- `pnpm type-check`: exit 0
- `pnpm eslint <7 Phase 1 files>`: exit 0 (0 errors, 0 warnings)
- `pnpm lint`: exit 0 (0 errors, 24 pre-existing warnings, none in Phase 1 files)
- `pnpm test:run src/lib/net-savings-debt.test.ts src/lib/dashboard-net-savings-preferences.test.ts`: 2 files, 16 passed, 0 failed, exit 0
- `pnpm test:run`: 48 files, 330 passed, 0 failed, 0 skipped, exit 0

## Unresolved Questions

None.
