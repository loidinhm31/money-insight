# Money Insight project roadmap

Last updated: 2026-12-08


## Net savings debt toggle (2026-12-08)

- **Phases 1–3: complete (2026-12-08); 5/5 plan tasks complete.** Phase 1 added debt-aware Net Savings math and the client preference; Phase 2 integrated the toggle and breakdown in `spendingStore`; Phase 3 added dashboard popovers, wiring, and verification.
- **Verification:** Phase 3 scoped tests 3 files / 16 passed; full suite 51 files / 352 passed; `pnpm type-check`, `pnpm lint`, and `pnpm build` passed (0 Phase 3 lint warnings).
- **Approval/review:** User approved after Cycle 2 code review (9.5/10; 0 critical, 0 warnings) and merge-risk assessment (medium).
- **Validation limit:** Live Radix popover interaction and visual theme/mobile checks were not exercised; browser backend unavailable. Restricted `localStorage` property access remains a Phase 1 follow-up outside the helper's `try/catch`.

See [the implementation plan](../plans/261208-1435-net-savings-debt-toggle/plan.md).

## Quick transaction fill fixes (2026-12-08)

- **Fix: in review; browser verification pending**
  - Suggested amounts weight recent rows, so a changed recurring amount takes over once it repeats.
  - Category pick fills amount and typed amount fills category; user input is never overwritten. Transfer-named categories are never suggested.
  - Chips wrap; older and extra patterns sit under "More".
  - Open follow-ups: browser smoke of the new behavior (the 2026-12-04 smoke predates it); no hook-level test for the debounce.

## Quick transaction patterns (2026-12-04)

- **Feature: complete on standalone app; host smoke pending**
  - Add-mode form shows one-tap "Quick add" chips (max 6 expense / 4 income) learned in memory from the user's manual and CSV-imported transactions. Tap fills category, account, currency, note, and suggested amount; never date, direction, or submit. No new storage, Dexie version, or sync contract.
  - Plan: `plans/261204-0437-money-insight-quick-transaction-patterns/plan.md` (repo root). Plan frontmatter still lists phases as Pending; implementation is in the submodule's 13 uncommitted files.
  - Checks: 278/278 tests, tsc, lint (0 errors), prettier, both builds pass.
  - Browser smoke on standalone app: chips for expense/income, tap fill, edit mode hides chips, transfer shows none, Tab/Enter, no horizontal scroll at 360px or 1280px.
  - Perf at 2,000 rows: median 4.3ms, p95 6.0ms (target <5ms p95; p95 misses target).
  - Open follow-ups:
    - Host Shadow DOM, theme, and per-user isolation smoke: blocked on test credentials.
    - In-dialog batch re-rank via `TransactionPage` (`closeOnSuccess=false`): not exercised.
    - Accepted (review L2): chip active/stale state does not refresh across hour/day boundary while dialog stays open.

## Custom account-type value dashboard (2026-08-08)

- **Phase 01 — approved; release-gated**
  - Synced `dashboardPreferences` foundation, Dexie migration, DI wiring, sync paths, validation, and schema artifact are implemented.
  - Before release: deploy `dashboardPreferences` through the active server `_schemas` configuration and pass authenticated real two-session delta-sync/stale-conflict validation.
  - Approved warning: same-device preference delete/save is not transactional; live server integration proof is outstanding.
- **Phase 02 — complete (2026-08-08 15:45:49 ICT)**
  - Shared account-value projection implemented with per-currency current balances, 12 completed month-end points, and net-change fallback.
  - Encoded ISO calendar-date convention documented and enforced; grouped compatible transactions reused across current/history calculations.
  - Review evidence: January/local-midnight/same-day ordering assertions; focused tests 9/9; repository type-check 4/4 packages.
- **Phase 03 — complete (2026-08-09 23:30:55 ICT); release-gated**
  - Responsive, accessible account-value widget with multi-select account-type configuration, synced preference loading/saving, per-currency cards/charts, and empty/error/loading states.
  - Widget derives from the full account/transaction state and remains independent of dashboard report filters.
  - `valuesHidden` masks displayed and accessible values, chart labels, and tooltips; it is a display privacy control, not access control.
  - UI validation and review passed; external two-session sync validation remains outstanding under Phase 01's release constraint.
- **Phase 04 — complete (2026-08-10); approved with external-validation bypass**
  - Extended `AccountTypeValueWidget` coverage for loading, error, and no-match states, multi-currency values, and account-type configuration behavior.
  - Quality gates: 244/244 UI tests, type-check, lint (0 errors), and production build passed.
  - The user explicitly waived live server schema deployment and authenticated two-session sync/conflict validation for this phase. Those checks remain a release follow-up/known limitation; they are not represented as verified evidence.

See [the implementation plan](../plans/260808-1123-custom-account-value-dashboard/plan.md).

## Credit-card due/payment confirmation UX (2026-08-02)

- **Credit-card due/payment confirmation UX — complete**
  - Credit Card-only recurring due-day/reminder settings with derived date-only status (`upcoming`, `overdue`, `confirmed`, `not-configured`).
  - Responsive accessible per-card confirmation dialog; same-currency funding account, clearing amount, date, note, negative-balance gate, duplicate/error handling.
  - Confirmation remains local/atomic: excluded paired transfer, account cycle advance, and targeted store refresh; transfer legs stay out of reports.

See [the implementation plan](../plans/260801-1053-credit-card-payment-due-notifications/phase-04-add-account-payment-confirmation-ux.md).

## Completed milestones

- **Account rename transaction migration — 100% (2026-07-28)**
  - Atomic rename propagates account labels across transactions, transfer metadata,
    debt/settlement references, and budget scopes.
  - Sync dirty/version handling validated for outbound and inbound records.
  - Quality gates: 156 tests, direct UI TypeScript check, final review 9.5/10.

See [the implementation plan](../plans/260728-1650-account-rename-transaction-migration/plan.md)
for acceptance criteria and validation details.

- **Transaction and account search — 100% (2026-07-29)**
  - Added local, debounced search to Transactions and Accounts while preserving account
    totals, grouping, persisted filters, and existing row actions.
  - Quality gates: 25 UI test files / 156 tests, production web build, browser visual/ARIA
    smoke checks, and final review 9.5/10 with no critical findings or warnings.

See [the implementation plan](../plans/260729-2214-transaction-account-search/plan.md)
for acceptance criteria and validation details.

- **Budget cycle history — 100% (2026-07-30)**
  - Added bounded previous/current month browsing for budget usage, including first-cycle and future-month guards.
  - Historical usage is recalculated from current transactions and budget definitions; no snapshots or sync/schema changes.
  - Quality gates: full suite 159/159, focused cycle tests 10/10, direct UI/web TypeScript checks, and production web build (existing Vite chunking warnings only).

See [the implementation plan](../plans/260730-0119-budget-cycle-history/plan.md)
for acceptance criteria and validation details.

- **Transaction date-grouped list — 100% (2026-07-30)**
  - Transactions now default to expanded daily groups; non-day periods retain bordered date sections so same-date rows remain clear.
  - Compact rows preserve special transaction states, privacy masking, and keyboard activation; current periods keep This Month/Week/etc. labels while future dates use exact dates.
  - No API, schema, sync, or service changes.
  - Quality gates: full UI Vitest 171/171, production web and native builds, and clean code review after fixes. Browser verification was limited by the local app having no populated transaction fixture; the Day default empty state was verified.

See [the implementation plan](../plans/260730-0206-transaction-date-grouped-list/plan.md)
for acceptance criteria and validation details.
