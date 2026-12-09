---
title: "Net Savings & Savings Rate Debt Toggle"
description: "Add a client-persisted Debt toggle (ON by default) to Net Savings and Savings Rate with breakdown popover."
status: completed
priority: P2
effort: 4h
branch: main
tags: [feature, frontend, net-savings, debt, dashboard, client-preferences]
created: 2026-12-08
---

# Net Savings & Savings Rate Debt Toggle

<!-- evcrate-progress:start -->
Tasks: 5/5 completed; remaining: 0.
<!-- evcrate-progress:end -->

## Overview

Add a `localStorage`-persisted toggle (default `true`) inside the Dashboard **Net Savings** `StatCard` controlling whether debt transactions (`source` in `debt_initialization`, `debt_settlement`; both Payable & Receivable) count toward **Net Savings** and **Savings Rate** (using `nonDebtIncome` as denominator when OFF). All other metrics and views stay unchanged.

## Phases

| # | Phase | Status | Effort | Link |
|---|-------|--------|--------|------|
| 1 | Pure Debt Net Savings Calculation & Client Preferences | Completed (2026-12-08) | 1.5h | [phase-01](./phase-01-debt-net-savings-calculation-and-preferences.md) |
| 2 | Spending Store Integration | Completed (2026-12-08) | 1h | [phase-02](./phase-02-spending-store-integration.md) |
| 3 | Dashboard UI Popovers, Wiring & Full Verification | Completed (2026-12-08) | 1.5h | [phase-03](./phase-03-dashboard-ui-and-verification.md) |

## Preflight Contract

- **Output:** Client-persisted `includeDebtInNetSavings` (`localStorage`, default `true`), pure breakdown & calculation helpers, `spendingStore` integration, Net Savings & Savings Rate popover UI, and unit/store/component tests.
- **Acceptance Criteria:**
  1. Fresh client defaults to `includeDebtInNetSavings = true`; Net Savings (`totalIncome - totalExpense`) and Savings Rate (`netSavings / totalIncome * 100`) match existing behavior.
  2. Toggling OFF excludes `debt_initialization` & `debt_settlement` (Payable + Receivable) from Net Savings & Savings Rate (`nonDebtNetSavings / nonDebtIncome * 100`, `0` if `nonDebtIncome <= 0`); `Total Income`, `Total Expenses`, `MonthlyTrendChart`, `CategorySpending`, `Bottlenecks`, `Wallet Balances`, and transaction history stay unchanged.
  3. Toggle persists in `localStorage` (`money-insight:dashboard-net-savings-preferences`), never writes IndexedDB/`_pendingChanges`, and falls back to `true` on missing/corrupt/unavailable storage.
  4. Net Savings `StatCard` shows `Incl. debt` / `Excl. debt` subtitle + popover toggle & breakdown (Payable net, Receivable net, Net Savings incl./excl. debt), respecting `valuesHidden`.
  5. Savings Rate popover displays accurate formula, denominator (`Total Income` vs `Non-debt Income`), and current-period arithmetic for both ON and OFF.
  6. `pnpm type-check`, `pnpm lint`, `pnpm test:run`, and `pnpm build` pass.
- **Scope Boundary:** In scope: `src/shared/types/index.ts`, `src/lib/`, `src/stores/spendingStore.ts`, `src/components/molecules/`, `src/components/templates/Dashboard.tsx`, `src/components/pages/DashboardPage.tsx`, and tests. Out of scope: `IndexedDBDebtAdapter`, IndexedDB/sync `DashboardPreferences`, `IndexedDBStatisticsAdapter` / `HttpStatisticsAdapter`, `MonthlyTrendChart`, `GroupedTransactionList`, separate Payable/Receivable toggles.
- **Risk / Public Contracts:** Optional `source?: TransactionSource` on `ProcessedTransaction` (backward-compatible); `Statistics` in `src/shared/types/index.ts` untouched; `money-insight:*` key prefix + `try/catch` storage guard for embedded Shadow DOM mode (`glean-hub-app`).
- **Testing Strategy:** Unit tests for preference storage & breakdown math, store tests for toggle isolation/persistence, `renderToStaticMarkup` component tests (Vitest `environment: "node"`) for popovers, `Dashboard` cards, and `valuesHidden` masking.
- **Related Plans:** None unfinished; all 5 existing plans in `plans/` are `completed`.

## Side-Effect Review Checklist

| Area | Assessment & Guardrail |
|------|------------------------|
| Auth / Session | N/A — UI preference only; no auth tokens, logout cleanup, or per-user DB isolation altered. |
| API / Client Compatibility | `Statistics` in `src/shared/types/index.ts`, `IStatisticsService`, `IndexedDBStatisticsAdapter`, `HttpStatisticsAdapter` untouched; `ProcessedTransaction.source` optional; `DashboardProps` additions optional with safe defaults. |
| DB Schema / Migrations | None — strictly `localStorage`; zero Dexie schema changes or `_pendingChanges` sync records. |
| Business Logic Meaning | Strict single-pass partition invariant: `payableNetFlow + receivableNetFlow === debtIncome - debtExpense === netSavingsWithDebt - netSavingsWithoutDebt`; already-excluded (`excludeReport: true`) rows never double-counted. |
| Security / Privacy / Logging | No PII logged; `valuesHidden` masks all breakdown/subtitle amounts with `••••` (no digit-count or sign leak). |
| Performance / Concurrency | Single `O(N)` pass over filtered reportable transactions inside `refreshAnalysis()`; synchronous localStorage write wrapped in `try/catch`. |
| Docs / Config / Deployment | No env/config/build changes; zero new dependencies; Shadow DOM `PopoverContent` reuses `usePortalContainer()` and semantic CSS variables (no `dark:` classes). |

## Open Questions

None.
