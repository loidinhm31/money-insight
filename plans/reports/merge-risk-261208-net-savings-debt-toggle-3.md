# Merge Risk Assessment — Phase 3: Dashboard UI Popovers, Wiring & Full Verification

- **Scope:** Working tree vs `HEAD` (`c89240f`, Phase 3 delta) on branch `feat/debt-net-savings` (merge-base vs `origin/main`: `581c1cfb1865c641c937fa5e88e43711324dbbdc`)
- **Plan:** `plans/261208-1435-net-savings-debt-toggle/plan.md` (`phase-03-dashboard-ui-and-verification.md`)
- **Overall Risk:** `medium`

## Structural Summary

```mermaid
flowchart LR
  Store["useSpendingStore"] -->|"includeDebtInNetSavings, netSavingsBreakdown, setIncludeDebtInNetSavings"| Page["DashboardPage"]
  Page --> Dash["Dashboard"]
  Dash -->|"subtitle + icon"| DebtPop["NetSavingsDebtPopover"]
  Dash -->|"mode-aware icon"| RatePop["SavingsRateHelpPopover"]
```

## Merge Risk Card

**Merge risk: medium**

**Alignment:** good ✅
- Matches Phase 3 acceptance criteria (`phase-03-dashboard-ui-and-verification.md:29-58`): `NetSavingsDebtPopover` (`src/components/molecules/net-savings-debt-popover.tsx:40-142`), `SavingsRateHelpPopover` (`src/components/molecules/savings-rate-help-popover.tsx:17-81`), `Dashboard.tsx:201-247`, and `DashboardPage.tsx:31-38,176-178`. Zero `dark:` classes.

**Impact:** small ✅
- Tracked diff `+57/-40` across 3 files plus 2 new molecules (<150 LOC) and 3 test files. Optional `DashboardProps` preserve caller compatibility; no changes to charts, `Wallet Balances`, or IndexedDB. Minor mobile/cyber styling warnings noted in review (`net-savings-debt-popover.tsx:58,123-135`).

**Verification:** poor ⚠️
- `evc-tester` (`task_50231af64feb`) and `evc-code-reviewer` (`task_2b9932cc6e5d`) verified `renderToStaticMarkup` tests (`3 files, 16/16 passed`, exit 0), full `pnpm test:run` (`51 files, 352/352 passed`, exit 0), `pnpm type-check` (exit 0), `pnpm lint` (exit 0, 0 Phase 3 warnings), and `pnpm build` (exit 0).
- **Gap:** Interactive Radix Popover open/checkbox toggle and visual mobile/3-theme rendering were not verified in a live browser (`orca status --json` reports `browser_unavailable`; no `/evc-cmd-test-x-ui` screenshots or recordings).

**Rollback cost:** low ✅
- Reversible via `git checkout` on 3 modified files and removing 5 new files; zero DB/storage migrations.

**Error detection:** decent 👀
- `Dashboard.tsx:235-246` passes `hasStats={Boolean(stats)}` when `includeDebtInNetSavings === false` without guarding `Boolean(netSavingsBreakdown)`, which could show `/ 0 ₫` if a custom caller omits `netSavingsBreakdown`.

## Evidence Table

| Surface | Evidence | Outcome |
|---|---|---|
| Scoped component tests | `pnpm test:run src/components/molecules/net-savings-debt-popover.test.tsx src/components/molecules/savings-rate-help-popover.test.tsx src/components/templates/Dashboard.test.tsx` | 16/16 passed (exit 0) |
| Full test suite | `pnpm test:run` | 51 files, 352/352 passed (exit 0) |
| Type check & Lint | `pnpm type-check`, `pnpm lint` | exit 0 (0 Phase 3 warnings) |
| Production build | `pnpm build` | exit 0 (`tsc` + `vite build`) |
| Live browser UI check | `orca status --json` (`browser_unavailable`) | Not run (missing browser backend) |
| Code review | `plans/reports/code-reviewer-261208-1920-phase-03-dashboard-ui.md` | 8.5/10, 0 critical, 3 warnings |

## Unresolved Questions

None.
