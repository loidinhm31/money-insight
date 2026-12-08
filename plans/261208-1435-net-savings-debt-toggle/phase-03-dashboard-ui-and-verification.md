# Phase 3: Dashboard UI Popovers, Wiring & Full Verification

## Context Links

- Overview: [plan.md](./plan.md)
- Previous phases: [phase-01-debt-net-savings-calculation-and-preferences.md](./phase-01-debt-net-savings-calculation-and-preferences.md), [phase-02-spending-store-integration.md](./phase-02-spending-store-integration.md)
- Target files: [src/components/molecules/index.ts](../../src/components/molecules/index.ts), [src/components/templates/Dashboard.tsx](../../src/components/templates/Dashboard.tsx), [src/components/pages/DashboardPage.tsx](../../src/components/pages/DashboardPage.tsx)
- Pattern references: [src/components/molecules/StatCard.tsx](../../src/components/molecules/StatCard.tsx), [src/components/organisms/AccountTypeValueWidgetConfig.tsx](../../src/components/organisms/AccountTypeValueWidgetConfig.tsx), [src/components/atoms/popover.tsx](../../src/components/atoms/popover.tsx), [src/components/organisms/AccountTypeValueWidget.test.tsx](../../src/components/organisms/AccountTypeValueWidget.test.tsx)
- Standards: [docs/code-standards.md](../../docs/code-standards.md), [docs/architecture.md](../../docs/architecture.md)

## Overview

- **Priority:** P2
- **Status:** Completed (2026-12-08)
- **Effort:** 1.5h
- **Summary:** Build accessible Net Savings Debt and Savings Rate popovers (aligned with `evc-ui-ux-designer` standards), wire them into `DashboardPage` and `Dashboard`, add `renderToStaticMarkup` component tests, and run the full verification suite (`type-check`, `lint`, `test:run`, `build`).

## Key Insights

- `Dashboard.tsx` is already 472 LOC; extracting `net-savings-debt-popover.tsx` and `savings-rate-help-popover.tsx` keeps new modules under 200 LOC (kebab-case) and shrinks `Dashboard.tsx`.
- `PopoverContent` (`src/components/atoms/popover.tsx`) already binds `usePortalContainer()`, ensuring Shadow DOM safety inside `glean-hub-app`.
- Theme system uses 3 themes (`light`, `dark`, `cyber`) via CSS variables (`var(--color-success)`, `var(--color-destructive)`, `var(--color-primary)`, semantic Tailwind tokens like `text-foreground`, `text-muted-foreground`, `border-border`, `bg-muted`). **Never use Tailwind `dark:` classes or hardcoded hex/color utilities.**
- `StatCard` (`src/components/molecules/StatCard.tsx:48`) renders `subtitle` with `hidden sm:block`, whereas `icon` renders on all viewports. Placing the popover trigger button in `icon` (with subtle visual cue when debt is excluded, e.g. accent icon color + `aria-label` naming current state) ensures mobile users can also see and toggle the setting.
- `vitest.config.ts` uses `environment: "node"` without `@testing-library/react` or `jsdom`. Radix `PopoverContent` portals return empty in SSR; therefore export pure presentational `NetSavingsDebtPopoverBody` and `SavingsRateHelpPopoverBody` components so tests verify both trigger markup AND full popover contents (checkbox state, breakdown values, formulas, `valuesHidden` masking, and absence of `dark:` classes) via `renderToStaticMarkup`.
- `formatCurrency` in `src/lib/utils.ts` emits `-` for negatives and no sign for positives; signed flow formatting must add `+` only when `amount > 0` and normalize `-0` to `0`.

## Requirements

### Functional
- **Net Savings `StatCard`:**
  - `subtitle`:
    - When `debtTransactionCount > 0`:
      - Unmasked: `${modeLabel} • Debt: ${formatSignedCurrency(debtNetImpact)}` (where `modeLabel` is `"Incl. debt"` when ON, `"Excl. debt"` when OFF).
      - Masked (`valuesHidden`): `${modeLabel} • Debt: ••••` (no digit count or sign leaked).
    - When no debt transactions in period (or breakdown null): `${modeLabel}`.
  - `icon`: `<NetSavingsDebtPopover>` trigger button (`type="button"`, `aria-label="Configure debt in Net Savings (currently included/excluded)"`, focus-visible ring matching Savings Rate help trigger, subtle primary tint when OFF).
  - Inside `NetSavingsDebtPopover`:
    - Accessible `<label>` + `<input type="checkbox">` (matching `AccountTypeValueWidgetConfig.tsx` pattern: `accent-[var(--color-primary)]`, keyboard-accessible, clear label `"Include debt in Net Savings"` + concise description `"Count Payable & Receivable debt transactions in Net Savings and Savings Rate."`).
    - Current-period breakdown:
      - `Payable net` (signed currency or `••••`)
      - `Receivable net` (signed currency or `••••`)
      - Divider
      - `Net Savings (incl. debt)` (currency or `••••`, highlighted when ON)
      - `Net Savings (excl. debt)` (currency or `••••`, highlighted when OFF)
      - When `debtTransactionCount === 0`: muted note `"No debt transactions in the current period."`
- **Savings Rate `StatCard`:**
  - `icon`: `<SavingsRateHelpPopover>` reflecting active mode:
    - ON: `Savings Rate = Net Savings / Total Income × 100`, `Net Savings = Total Income - Total Expenses`, `Current period: (<netSavings> / <totalIncome>) × 100 = <rate>%`, `If total income is 0, this card shows 0%.`
    - OFF: `Savings Rate = Net Savings / Non-debt Income × 100`, `Net Savings = Non-debt Income - Non-debt Expenses (excludes debt)`, `Current period: (<netSavings> / <nonDebtIncome>) × 100 = <rate>%`, `If non-debt income is 0, this card shows 0%.`
    - When `valuesHidden === true`: omit the `Current period:` numeric equation line (preserving existing privacy behavior).
- **Dashboard & DashboardPage Wiring:**
  - `DashboardProps` gains optional `includeDebtInNetSavings?: boolean` (default `true`), `netSavingsBreakdown?: NetSavingsDebtBreakdown | null` (default `null`), and `onToggleIncludeDebtInNetSavings?: (include: boolean) => void`.
  - `DashboardPage` reads `includeDebtInNetSavings`, `netSavingsBreakdown`, `setIncludeDebtInNetSavings` from `useSpendingStore()` and passes them to `<Dashboard>`.

### Non-Functional
- **UI/UX Alignment (`evc-ui-ux-designer`):** Review during implementation for WCAG contrast across `light`/`dark`/`cyber` themes, 44px touch target / accessible checkbox row spacing inside popover, clear active-mode hierarchy, zero layout shift on `StatCard` 2x2 / 4-column grid, and Shadow DOM safety (zero `dark:` classes).
- Each new file <200 LOC, kebab-case naming, strict TypeScript.

## Architecture

```
DashboardPage (useSpendingStore)
  │ passes: stats, netSavingsBreakdown, includeDebtInNetSavings,
  │         onToggleIncludeDebtInNetSavings, valuesHidden
  ▼
Dashboard (src/components/templates/Dashboard.tsx)
  ├── StatCard("Net Savings")
  │     ├── subtitle: formatNetSavingsSubtitle(...)
  │     └── icon: <NetSavingsDebtPopover> ──► <NetSavingsDebtPopoverBody>
  └── StatCard("Savings Rate")
        └── icon: <SavingsRateHelpPopover> ──► <SavingsRateHelpPopoverBody>
```

## Related Code Files

- **Create:** `src/components/molecules/net-savings-debt-popover.tsx` (<150 LOC) — `NetSavingsDebtPopover`, `NetSavingsDebtPopoverBody`, `formatNetSavingsSubtitle`, `formatSignedCurrency`.
- **Create:** `src/components/molecules/savings-rate-help-popover.tsx` (<95 LOC) — `SavingsRateHelpPopover`, `SavingsRateHelpPopoverBody`.
- **Modify:** `src/components/molecules/index.ts` — barrel exports for new popovers and prop types.
- **Create:** `src/components/molecules/net-savings-debt-popover.test.tsx` — component markup & masking tests.
- **Create:** `src/components/molecules/savings-rate-help-popover.test.tsx` — ON/OFF formula & masking tests.
- **Modify:** `src/components/templates/Dashboard.tsx` — wire Net Savings `StatCard` (`subtitle`, `icon`) and Savings Rate `StatCard` (`icon`) using new popovers.
- **Modify:** `src/components/pages/DashboardPage.tsx` — pass `includeDebtInNetSavings`, `netSavingsBreakdown`, `setIncludeDebtInNetSavings` from `useSpendingStore()`.
- **Create:** `src/components/templates/Dashboard.test.tsx` — verify Net Savings & Savings Rate `StatCard` rendering for ON, OFF, and `valuesHidden` states.

## Implementation Steps

### Task: `build-dashboard-net-savings-popovers`

1. **Create `src/components/molecules/net-savings-debt-popover.tsx` (<150 LOC):**
   - Implement `formatSignedCurrency(amount: number): string` (`amount > 0 ? `+${formatCurrency(amount)}` : formatCurrency(amount === 0 ? 0 : amount)`).
   - Implement `formatNetSavingsSubtitle(includeDebtInNetSavings: boolean, breakdown: NetSavingsDebtBreakdown | null, valuesHidden: boolean): string`.
   - Implement exported `NetSavingsDebtPopoverBody` (props: `includeDebtInNetSavings`, `breakdown`, `valuesHidden`, `onToggle`):
     - Accessible checkbox inside a clickable `<label className="flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md border border-border p-2.5 transition-colors hover:bg-muted">` with `<input type="checkbox" checked={includeDebtInNetSavings} onChange={(e) => onToggle?.(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />`.
     - Breakdown rows for Payable net, Receivable net, Net Savings (incl. debt), and Net Savings (excl. debt), coloring signed values with `var(--color-success)` / `var(--color-destructive)` when `!valuesHidden` and rendering `••••` when `valuesHidden`.
     - Show empty-period note when `!breakdown || breakdown.debtTransactionCount === 0`.
   - Implement exported `NetSavingsDebtPopover` wrapping `Popover` / `PopoverTrigger` / `PopoverContent` (`align="end"`, `className="w-80 space-y-3 p-3"`):
     - Trigger button uses `SlidersHorizontal` (`lucide-react`), `type="button"`, descriptive `aria-label` reflecting current included/excluded state, and semantic highlight when `includeDebtInNetSavings === false`.
2. **Create `src/components/molecules/savings-rate-help-popover.tsx` (<95 LOC):**
   - Implement exported `SavingsRateHelpPopoverBody` (props: `includeDebtInNetSavings`, `netSavings`, `incomeBase`, `savingsRate`, `valuesHidden`):
     - Switch denominator label (`Total Income` vs `Non-debt Income`), Net Savings formula line, current-period arithmetic (omitted when `valuesHidden`), and zero-income note based on `includeDebtInNetSavings`.
   - Implement exported `SavingsRateHelpPopover` wrapping `Popover` / `PopoverTrigger` / `PopoverContent` with existing `CircleHelp` trigger button (`aria-label="Show savings rate calculation"`).
3. **Modify `src/components/molecules/index.ts`:**
   - Re-export `NetSavingsDebtPopover`, `NetSavingsDebtPopoverBody`, `formatNetSavingsSubtitle`, `type NetSavingsDebtPopoverProps`, `SavingsRateHelpPopover`, `SavingsRateHelpPopoverBody`, `type SavingsRateHelpPopoverProps`.
4. **Create unit/markup tests (Vitest `environment: "node"`, `renderToStaticMarkup`):**
   - `src/components/molecules/net-savings-debt-popover.test.tsx`:
     - Verify trigger `aria-label` and `type="button"` for ON vs OFF.
     - Verify `NetSavingsDebtPopoverBody` renders checked/unchecked checkbox, Payable net, Receivable net, Net Savings (incl. debt), Net Savings (excl. debt).
     - Verify `valuesHidden={true}` masks all numeric breakdown values with `••••` and never leaks raw amounts.
     - Verify `formatNetSavingsSubtitle` outputs `Incl. debt` / `Excl. debt`, signed debt impact when unmasked, `••••` when masked, and omits debt suffix when `debtTransactionCount === 0`.
     - Verify zero `dark:` classes in rendered markup (Shadow DOM safety).
   - `src/components/molecules/savings-rate-help-popover.test.tsx`:
     - Verify ON text (`Total Income`, `Total Income - Total Expenses`, `If total income is 0`), OFF text (`Non-debt Income`, `Non-debt Income - Non-debt Expenses`, `If non-debt income is 0`), current-period arithmetic using the active `incomeBase`, and omission of numeric equation when `valuesHidden={true}`.
   - Non-goals: Do not install `jsdom` or `@testing-library/react`.

### Task: `wire-dashboard-debt-toggle-and-verify`

1. **Modify `src/components/templates/Dashboard.tsx`:**
   - Extend `DashboardProps` with optional:
     - `includeDebtInNetSavings?: boolean;` (default `true`)
     - `netSavingsBreakdown?: NetSavingsDebtBreakdown | null;` (default `null`)
     - `onToggleIncludeDebtInNetSavings?: (include: boolean) => void;`
   - Update Net Savings `StatCard` (lines 193-204) to pass `subtitle={formatNetSavingsSubtitle(includeDebtInNetSavings, netSavingsBreakdown, valuesHidden)}` and `icon={<NetSavingsDebtPopover ... />}`.
   - Replace inline Savings Rate `Popover` (lines 213-248) with `<SavingsRateHelpPopover includeDebtInNetSavings={includeDebtInNetSavings} netSavings={stats?.netSavings ?? 0} incomeBase={includeDebtInNetSavings ? (stats?.totalIncome ?? 0) : (netSavingsBreakdown?.savingsRateIncomeBase ?? 0)} savingsRate={stats?.savingsRate ?? 0} valuesHidden={valuesHidden} hasStats={Boolean(stats)} />`.
   - Remove now-unused `CircleHelp`, `Popover`, `PopoverContent`, `PopoverTrigger` imports from `Dashboard.tsx` if no longer referenced there.
2. **Modify `src/components/pages/DashboardPage.tsx`:**
   - Destructure `includeDebtInNetSavings`, `netSavingsBreakdown`, `setIncludeDebtInNetSavings` from `useSpendingStore()`.
   - Pass them to `<Dashboard>`.
3. **Create `src/components/templates/Dashboard.test.tsx`:**
   - Render `<Dashboard>` via `renderToStaticMarkup` (wrapped in `<MemoryRouter>` if needed by child sections, with minimal fixture props) to verify:
     - Net Savings card shows `Incl. debt` + debt impact when ON and `Excl. debt` when OFF, plus accessible popover trigger.
     - `Total Expenses` and `Total Income` cards display unchanged figures while Net Savings and Savings Rate display active stats.
     - `valuesHidden={true}` masks Net Savings value, Net Savings subtitle debt amount, and Savings Rate (`••••`) without leaking raw numbers.
4. **UI/UX alignment & Full Verification Gate:**
   - Align rendered UI and accessibility details with `evc-ui-ux-designer` checklist (semantic CSS vars across light/dark/cyber, keyboard focus rings, touch target size, no `dark:` classes, no card height jitter).
   - Run full repository verification commands and confirm all exit 0:
     - `pnpm type-check`
     - `pnpm lint`
     - `pnpm test:run`
     - `pnpm build`
   - Verify every item in `plan.md` Side-Effect Review Checklist (no IndexedDB writes, no `Statistics` contract drift, no `dark:` classes).

## Todo List

```evcrate-tasks
[
  {
    "id": "build-dashboard-net-savings-popovers",
    "title": "Create accessible Net Savings debt popover and Savings Rate help popover molecules",
    "blocked_by": [
      "integrate-debt-toggle-spending-store"
    ],
    "allowed_files": [
      "src/components/molecules/net-savings-debt-popover.tsx",
      "src/components/molecules/savings-rate-help-popover.tsx",
      "src/components/molecules/index.ts",
      "src/components/molecules/net-savings-debt-popover.test.tsx",
      "src/components/molecules/savings-rate-help-popover.test.tsx"
    ],
    "constraints": [
      "Use semantic CSS variables and Tailwind v4 tokens only; never use dark: classes or hardcoded color utilities.",
      "Keep each new file under 200 LOC with kebab-case naming.",
      "Do not add new dependencies; test with renderToStaticMarkup in Vitest node environment.",
      "Align accessibility, masking, and theme styling with evc-ui-ux-designer standards."
    ],
    "acceptance": [
      "NetSavingsDebtPopover provides an accessible checkbox toggle (ON by default) and current-period breakdown (Payable net, Receivable net, Net Savings incl./excl. debt), masking values with •••• when valuesHidden is true.",
      "SavingsRateHelpPopover displays Total Income formula/numbers when ON and Non-debt Income formula/numbers when OFF, omitting numeric arithmetic when valuesHidden is true.",
      "Zero dark: classes appear in rendered markup."
    ],
    "verification": [
      "pnpm test:run src/components/molecules/net-savings-debt-popover.test.tsx src/components/molecules/savings-rate-help-popover.test.tsx",
      "pnpm type-check",
      "pnpm lint"
    ]
  },
  {
    "id": "wire-dashboard-debt-toggle-and-verify",
    "title": "Wire Net Savings debt toggle into Dashboard and DashboardPage and run full verification",
    "blocked_by": [
      "integrate-debt-toggle-spending-store",
      "build-dashboard-net-savings-popovers"
    ],
    "allowed_files": [
      "src/components/pages/DashboardPage.tsx",
      "src/components/templates/Dashboard.tsx",
      "src/components/templates/Dashboard.test.tsx"
    ],
    "constraints": [
      "Keep new DashboardProps fields optional with safe defaults so existing consumers remain compatible.",
      "Do not alter MonthlyTrendChart, CategoryPieChart, BottleneckAlerts, Wallet Balances, or GroupedTransactionList behavior.",
      "Complete evc-ui-ux-designer alignment check before final completion."
    ],
    "acceptance": [
      "DashboardPage connects includeDebtInNetSavings, netSavingsBreakdown, and setIncludeDebtInNetSavings from useSpendingStore to Dashboard.",
      "Net Savings StatCard renders Incl. debt / Excl. debt subtitle and NetSavingsDebtPopover trigger; Savings Rate StatCard renders mode-aware SavingsRateHelpPopover.",
      "All valuesHidden masking checks pass and pnpm type-check, pnpm lint, pnpm test:run, and pnpm build all pass."
    ],
    "verification": [
      "pnpm test:run src/components/templates/Dashboard.test.tsx",
      "pnpm type-check",
      "pnpm lint",
      "pnpm test:run",
      "pnpm build"
    ]
  }
]
```

- [x] <!-- evcrate-task:build-dashboard-net-savings-popovers --> Create accessible Net Savings debt popover and Savings Rate help popover molecules
- [x] <!-- evcrate-task:wire-dashboard-debt-toggle-and-verify --> Wire Net Savings debt toggle into `Dashboard` and `DashboardPage` and run full verification

## Success Criteria

- Net Savings `StatCard` displays mode subtitle and opens accessible toggle + breakdown popover.
- Savings Rate popover accurately switches between `Total Income` (ON) and `Non-debt Income` (OFF).
- `valuesHidden` masks every financial amount across card values, subtitle, and both popovers.
- `pnpm type-check`, `pnpm lint`, `pnpm test:run`, and `pnpm build` all pass cleanly.

## Risk Assessment

- **Risk:** Popover portal clipping in embedded `glean-hub-app` Shadow DOM.
  - **Mitigation:** Reuse `src/components/atoms/popover.tsx` which already mounts into `usePortalContainer()`.
- **Risk:** Mobile `< sm` viewport hides `StatCard` subtitle (`hidden sm:block`).
  - **Mitigation:** Icon trigger in `StatCard` header stays visible on all viewports and indicates OFF state visually + via `aria-label`.
- **Rollback:** Revert changes in `DashboardPage.tsx`, `Dashboard.tsx`, `molecules/index.ts`, and remove the new molecule/test files.

## Security Considerations

- `valuesHidden` prevents shoulder-surfing leaks across card value, subtitle debt impact (`••••`), Net Savings breakdown (`••••`), and Savings Rate arithmetic (omitted).
- No HTML injection or raw user-supplied strings interpolated as HTML.

## Next Steps

- Phase 3 approved after Cycle 2 review and merge-risk assessment; standalone/embedded live-browser smoke remains unverified because the browser backend was unavailable.
