# Code Review: Phase 3 — Dashboard UI Popovers, Wiring & Full Verification

- **Plan:** `plans/261208-1435-net-savings-debt-toggle/phase-03-dashboard-ui-and-verification.md`
- **Base commit:** `c89240f` (`feat/debt-net-savings`)
- **Score:** 8.5/10
- **Verdict:** PASS WITH WARNINGS (0 critical, 3 warnings, 5 suggestions)

## Reviewed Files

- `src/components/molecules/net-savings-debt-popover.tsx` (142 LOC)
- `src/components/molecules/savings-rate-help-popover.tsx` (81 LOC)
- `src/components/molecules/index.ts`
- `src/components/molecules/net-savings-debt-popover.test.tsx` (156 LOC)
- `src/components/molecules/savings-rate-help-popover.test.tsx` (103 LOC)
- `src/components/templates/Dashboard.tsx` (471 LOC)
- `src/components/pages/DashboardPage.tsx` (191 LOC)
- `src/components/templates/Dashboard.test.tsx` (177 LOC)

## Critical Issues (MUST FIX)

None.

- Privacy masking (`valuesHidden`): subtitle debt impact + all 4 breakdown rows mask to `••••` with flow colors stripped; Savings Rate numeric equation omitted.
- Shadow DOM / 3-theme safety: zero `dark:` classes; reuses `PopoverContent` (`usePortalContainer()`).
- Compatibility & isolation: `DashboardProps` additions optional with safe defaults; `Statistics`, IndexedDB/`_pendingChanges`, charts, and transaction lists untouched.
- Security: no HTML injection, no PII logging, no untrusted input interpolation.

## Warnings (SHOULD FIX)

1. **Mobile `min-height: 44px` distorts OFF-state trigger pill** — `src/components/molecules/net-savings-debt-popover.tsx:123-135` (interacts with `src/styles/global.css:546-551`)
   - Unlayered `@media (max-width: 640px) { button { min-height: 44px; } }` overrides Tailwind's `h-5` while `w-5` stays `20px`. When OFF, `rounded-full bg-primary/10` renders as a `20px × 44px` vertical oval on `<= 640px` viewports and remains 20px wide.
   - **Fix:** Keep visual circle badge (`h-5 w-5 rounded-full bg-primary/10 ...`) on an inner `<span>` and give the button a consistent square hit target (`-m-2.5 h-10 w-10 sm:m-0 sm:h-5 sm:w-5` or `min-w-11 sm:min-w-0 sm:min-h-0 sm:h-5 sm:w-5`).

2. **Possible `/ 0 ₫` display in `SavingsRateHelpPopover` when `netSavingsBreakdown` omitted** — `src/components/templates/Dashboard.tsx:235-246`
   - `hasStats={Boolean(stats)}` permits rendering `Current period: (<netSavings> / 0 ₫) × 100 = <rate>%` if a caller passes `stats` with `includeDebtInNetSavings={false}` and `netSavingsBreakdown={null}` (supported by optional `DashboardProps`).
   - **Fix:** Change to `hasStats={Boolean(stats) && (includeDebtInNetSavings || Boolean(netSavingsBreakdown))}`.

3. **Invisible checkbox `<label>` hover state in Cyber theme** — `src/components/molecules/net-savings-debt-popover.tsx:58` (interacts with `src/styles/global.css:189,203`)
   - In `.cyber`, `--color-popover` and `--color-muted` are both `#1E293B`, so `hover:bg-muted` produces no visual hover change inside `PopoverContent`.
   - **Fix:** Replace `hover:bg-muted` with `hover:bg-secondary/60` (contrasts on Light, Dark, and Cyber).

## Suggestions (NICE TO HAVE)

1. **Narrow-viewport popover width bound** — `src/components/molecules/net-savings-debt-popover.tsx:137`, `src/components/molecules/savings-rate-help-popover.tsx:76`: add `max-w-[calc(100vw-2rem)]` alongside `w-80` / `w-72` for 320px viewports and narrow embedded host panes.
2. **Strengthen OFF-mode active-row test** — `src/components/molecules/net-savings-debt-popover.test.tsx:122-131`: assert active highlight class (`border-[var(--color-primary)]`) shifts from `(incl. debt)` to `(excl. debt)` when OFF.
3. **Sub-unit rounding in `formatSignedCurrency`** — `src/components/molecules/net-savings-debt-popover.tsx:17-20`: VND formats with `maximumFractionDigits: 0`, so amounts in `(-0.5, 0.5)` would render `+0 ₫`/`-0 ₫`; `Math.round(amount)` before zero/sign check avoids this.
4. **Screen-reader active-row cue** — `src/components/molecules/net-savings-debt-popover.tsx:88-104`: optional `aria-current="true"` or subtle `"Active"` label on active Net Savings summary row.
5. **Store selector scope (pre-existing)** — `src/components/pages/DashboardPage.tsx:20-41`: `useSpendingStore()` subscribes to full store (pre-existing pattern, not introduced in Phase 3); worth adopting selectors in future cleanup per `docs/code-standards.md`.

## Verification Commands Checked

- Independently executed:
  - `pnpm test:run src/components/molecules/net-savings-debt-popover.test.tsx src/components/molecules/savings-rate-help-popover.test.tsx src/components/templates/Dashboard.test.tsx` → PASS (3 files, 16 tests, exit 0)
  - `pnpm type-check` → PASS (exit 0)
  - `pnpm lint` → PASS (0 errors, 24 pre-existing warnings, 0 in Phase 3 files, exit 0)
- Tester-reported (consistent with diff/checks):
  - `pnpm test:run` → 51 files, 352 passed, exit 0
  - `pnpm build` → exit 0

## Unresolved Questions

None.
