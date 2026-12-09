# Merge Risk Assessment — Phase 2: Spending Store Integration

- **Scope:** Working tree vs `HEAD` (`d911b4f`, Phase 2 delta) on branch `feat/debt-net-savings` (merge-base vs `origin/main`: `581c1cfb1865c641c937fa5e88e43711324dbbdc`)
- **Plan:** `plans/261208-1435-net-savings-debt-toggle/plan.md` (`phase-02-spending-store-integration.md`)
- **Overall Risk:** `low`

## Structural Summary

```mermaid
flowchart LR
  LS["localStorage (default true)"] --> Store["useSpendingStore"]
  Tx["Transaction (+source)"] --> Proc["toProcessedTransaction"] --> Store
  Store -->|"setIncludeDebtInNetSavings / toggle"| LS
  Store -->|"refreshAnalysis"| Stats["statistics (netSavings, savingsRate)"]
  Store -->|"refreshAnalysis"| Breakdown["netSavingsBreakdown"]
```

## Merge Risk Card

**Merge risk: low**

**Alignment:** good ✅
- Matches Phase 2 acceptance criteria (`phase-02-spending-store-integration.md:27-43`): `toProcessedTransaction` preserves `source: tx.source` (`src/stores/spendingStore.ts:56`), `includeDebtInNetSavings` & `netSavingsBreakdown` state/actions (`src/stores/spendingStore.ts:189-230,273-290,728-737`), and `refreshAnalysis()`/`reset()` (`src/stores/spendingStore.ts:568-587,700-719`).

**Impact:** small ✅
- Phase 2 touches only `src/stores/spendingStore.ts` (`+42/-2`) and `src/stores/spendingStore.test.ts` (`+461/-2`); no IndexedDB/`_pendingChanges` writes and no alterations to `totalIncome`, `totalExpense`, `monthlyAnalysis`, `yearlyAnalysis`, `categorySpending`, `bottlenecks`, `walletBalances`, or `filteredTransactions`.

**Verification:** good ✅
- `evc-tester` (`task_b1ae1cfdb9b5`) and `evc-code-reviewer` (`task_7574cc19d73e`) verified `pnpm test:run src/stores/spendingStore.test.ts` (17/17 passed, exit 0), `pnpm type-check` (exit 0), `pnpm lint` (exit 0, 0 warnings in Phase 2 files), and `pnpm test:run` (48 files, 336/336 passed, exit 0). Minor test-hygiene gaps noted by reviewer (`src/stores/spendingStore.test.ts:1095-1098,1382-1417`).

**Rollback cost:** low ✅
- Reversible via `git checkout -- src/stores/spendingStore.ts src/stores/spendingStore.test.ts`; zero DB or storage schema migrations.

**Error detection:** good ✅
- `refreshAnalysis()` wraps computation in `try/catch` (`src/stores/spendingStore.ts:579-692`), setting store `error`; `setIncludeDebtInNetSavings` safely no-ops analysis when `analyzer === null` (`src/stores/spendingStore.ts:575,728-732`).

## Evidence Table

| Surface | Evidence | Outcome |
|---|---|---|
| Scoped store tests | `pnpm test:run src/stores/spendingStore.test.ts` | 17/17 passed (exit 0) |
| Full test suite | `pnpm test:run` | 48 files, 336/336 passed (exit 0) |
| Type check | `pnpm type-check` | exit 0 |
| Lint | `pnpm lint` | exit 0 (0 Phase 2 warnings) |
| Code review | `plans/reports/code-reviewer-261208-1745-phase-02-spending-store.md` | 9/10, 0 critical, 2 warnings |

## Unresolved Questions

None.
