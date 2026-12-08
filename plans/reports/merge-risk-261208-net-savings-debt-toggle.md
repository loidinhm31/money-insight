# Merge Risk Assessment — Phase 1: Pure Debt Net Savings Calculation & Client Preferences

- **Scope:** Working tree vs `refs/heads/main` (merge-base `581c1cfb1865c641c937fa5e88e43711324dbbdc`, working tree uncommitted + untracked Phase 1 files)
- **Plan:** `plans/261208-1435-net-savings-debt-toggle/plan.md` (`phase-01-debt-net-savings-calculation-and-preferences.md`)
- **Overall Risk:** `low`

## Structural Summary

```mermaid
flowchart LR
  Types["ProcessedTransaction (+source?)"] --> Calc["calculateNetSavingsBreakdown"]
  Calc --> Stats["MoneyInsightAnalyzer.getStatistics(options?)"]
  Prefs["dashboard-net-savings-preferences (localStorage)"] --> Barrel["src/lib/index.ts"]
  Calc --> Barrel
  Stats --> Barrel
```

## Merge Risk Card

**Merge risk: low**

**Alignment:** good ✅
- Matches Phase 1 acceptance criteria in `plans/261208-1435-net-savings-debt-toggle/phase-01-debt-net-savings-calculation-and-preferences.md:33-44`: `ProcessedTransaction.source?` (`src/shared/types/index.ts:26`), `calculateNetSavingsBreakdown` (`src/lib/net-savings-debt.ts:46-123`), `MoneyInsightAnalyzer.getStatistics` (`src/lib/analysis.ts:296-331`), and `dashboard-net-savings-preferences.ts:1-81`.

**Impact:** small ✅
- Tracked diff is `+26/-5` across `src/shared/types/index.ts`, `src/lib/analysis.ts`, and `src/lib/index.ts`, plus 2 pure library modules and 2 unit test files. No auth, DB schema, sync, or `Statistics` interface changes.

**Verification:** good ✅
- `evc-tester` (`task_ff66e4e2826a`) and `evc-code-reviewer` (`task_ebb52f98dad8`) verified `pnpm test:run src/lib/net-savings-debt.test.ts src/lib/dashboard-net-savings-preferences.test.ts` (2 files, 16 passed, exit 0), `pnpm type-check` (exit 0), `pnpm lint` (exit 0, 0 warnings in Phase 1 files), and `pnpm test:run` (48 files, 330 passed, exit 0). No UI surface in Phase 1.

**Rollback cost:** low ✅
- Reversible via `git checkout` on 3 modified files and removal of 4 new files; zero migrations or persisted schema changes.

**Error detection:** decent 👀
- `typeof localStorage === "undefined"` executes outside `try/catch` in `loadDashboardNetSavingsPreferences` (`src/lib/dashboard-net-savings-preferences.ts:30-32`) and `saveDashboardNetSavingsPreferences` (`src/lib/dashboard-net-savings-preferences.ts:69-71`); a restricted iframe throwing `SecurityError` on `window.localStorage` access would throw uncaught.

## Evidence Table

| Surface | Evidence | Outcome |
|---|---|---|
| Scoped Phase 1 tests | `pnpm test:run src/lib/net-savings-debt.test.ts src/lib/dashboard-net-savings-preferences.test.ts` | 16/16 passed (exit 0) |
| Full test suite | `pnpm test:run` | 48 files, 330/330 passed (exit 0) |
| Type check | `pnpm type-check` | exit 0 |
| Lint | `pnpm lint` / `eslint` on 7 Phase 1 files | exit 0 (0 Phase 1 warnings) |
| Code review | `plans/reports/code-reviewer-261208-1630-phase-01-net-savings-debt.md` | 9/10, 0 critical, 1 warning |

## Unresolved Questions

None.
