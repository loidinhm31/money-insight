# Merge Risk Assessment — Phase 3 (Cycle 2): Dashboard UI Popovers & Wiring

- **Scope:** Working tree vs `HEAD` (`c89240f`, Phase 3 delta after Cycle 1 fixes) on branch `feat/debt-net-savings` (merge-base vs `origin/main`: `581c1cfb1865c641c937fa5e88e43711324dbbdc`)
- **Plan:** `plans/261208-1435-net-savings-debt-toggle/plan.md` (`phase-03-dashboard-ui-and-verification.md`)
- **Overall Risk:** `medium`

## Structural Summary

```mermaid
flowchart LR
  Store["useSpendingStore"] -->|"includeDebtInNetSavings, netSavingsBreakdown, setIncludeDebtInNetSavings"| Page["DashboardPage"]
  Page --> Dash["Dashboard (hasStats guard)"]
  Dash -->|"subtitle + 44px mobile hit / 20px badge"| DebtPop["NetSavingsDebtPopover"]
  Dash -->|"mode-aware help + 44px mobile hit"| RatePop["SavingsRateHelpPopover"]
```

## Merge Risk Card

**Merge risk: medium**

**Alignment:** good ✅
- Matches Phase 3 acceptance criteria (`phase-03-dashboard-ui-and-verification.md:29-58`): `NetSavingsDebtPopover` (`src/components/molecules/net-savings-debt-popover.tsx:40-148`), `SavingsRateHelpPopover` (`src/components/molecules/savings-rate-help-popover.tsx:17-83`), `Dashboard.tsx:201-250`, `DashboardPage.tsx:31-38,176-178`. Zero `dark:` classes.

**Impact:** small ✅
- Tracked diff `+60/-40` across 3 files plus 2 new molecules (<150 LOC each) and 3 test files. Cycle 1 mobile circle distortion, `.cyber` hover contrast, narrow-viewport `max-w`, and `hasStats` guard resolved (`net-savings-debt-popover.tsx:59,125-141`, `savings-rate-help-popover.tsx:68-78`, `Dashboard.tsx:245-248`).

**Verification:** poor ⚠️
- `evc-tester` (`task_dd41da6e65f5`) and `evc-code-reviewer` (`task_cc904b16aecf`) verified scoped `renderToStaticMarkup` tests (`3 files, 16/16 passed`, exit 0), full `pnpm test:run` (`51 files, 352/352 passed`, exit 0), `pnpm type-check` (exit 0), `pnpm lint` (exit 0, 0 Phase 3 warnings), and `pnpm build` (exit 0).
- **Gap:** Interactive Radix Popover open/checkbox toggle and visual 3-theme/mobile layout were not exercised in a live browser (`orca status --json` reports `browser_unavailable`; no `/evc-cmd-test-x-ui` screenshots/recordings).

**Rollback cost:** low ✅
- Reversible via `git checkout` on 3 modified files and removal of 5 new files; zero DB/storage migrations.

**Error detection:** good ✅
- `Dashboard.tsx:245-248` now guards `hasStats={Boolean(stats) && (includeDebtInNetSavings || Boolean(netSavingsBreakdown))}` so `SavingsRateHelpPopover` never renders `/ 0 ₫` when `netSavingsBreakdown` is absent in OFF mode.

## Evidence Table

| Surface | Evidence | Outcome |
|---|---|---|
| Scoped component tests | `pnpm test:run src/components/molecules/net-savings-debt-popover.test.tsx src/components/molecules/savings-rate-help-popover.test.tsx src/components/templates/Dashboard.test.tsx` | 16/16 passed (exit 0) |
| Full test suite | `pnpm test:run` | 51 files, 352/352 passed (exit 0) |
| Type check & Lint | `pnpm type-check`, `pnpm lint` | exit 0 (0 Phase 3 warnings) |
| Production build | `pnpm build` | exit 0 (`tsc` + `vite build`) |
| Live browser UI check | `orca status --json` (`browser_unavailable`) | Not run (missing browser backend) |
| Code review (Cycle 2) | `plans/reports/code-reviewer-261208-1930-phase-03-dashboard-ui-r2.md` | 9.5/10, 0 critical, 0 warnings |

## Unresolved Questions

None.
