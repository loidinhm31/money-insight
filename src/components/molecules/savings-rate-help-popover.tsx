import { CircleHelp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../atoms";
import { formatCurrency } from "../../lib";

export interface SavingsRateHelpPopoverProps {
  includeDebtInNetSavings: boolean;
  netSavings: number;
  incomeBase: number;
  savingsRate: number;
  valuesHidden: boolean;
  hasStats?: boolean;
}

/**
 * Pure presentational body for SavingsRateHelpPopover (exported for static markup testing).
 */
export function SavingsRateHelpPopoverBody({
  includeDebtInNetSavings,
  netSavings,
  incomeBase,
  savingsRate,
  valuesHidden,
  hasStats = true,
}: SavingsRateHelpPopoverProps) {
  const denominatorLabel = includeDebtInNetSavings
    ? "Total Income"
    : "Non-debt Income";
  const netSavingsFormula = includeDebtInNetSavings
    ? "Net Savings = Total Income - Total Expenses"
    : "Net Savings = Non-debt Income - Non-debt Expenses (excludes debt)";
  const zeroIncomeNote = includeDebtInNetSavings
    ? "If total income is 0, this card shows 0%."
    : "If non-debt income is 0, this card shows 0%.";

  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">
          How it&apos;s calculated
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Savings Rate = Net Savings / {denominatorLabel} × 100
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {netSavingsFormula}
        </p>
      </div>
      {!valuesHidden && hasStats ? (
        <p className="text-xs leading-relaxed tabular-nums text-muted-foreground">
          Current period: ({formatCurrency(netSavings)} /{" "}
          {formatCurrency(incomeBase)}) × 100 = {savingsRate.toFixed(1)}%
        </p>
      ) : null}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {zeroIncomeNote}
      </p>
    </>
  );
}

/**
 * Trigger + Shadow-DOM-safe Popover explaining the active Savings Rate formula.
 */
export function SavingsRateHelpPopover(props: SavingsRateHelpPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="-my-2 -mr-2 inline-flex min-w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:my-0 sm:mr-0 sm:h-5 sm:w-5 sm:min-w-0"
          aria-label="Show savings rate calculation"
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full">
            <CircleHelp aria-hidden="true" className="h-4 w-4" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)] space-y-2 p-3">
        <SavingsRateHelpPopoverBody {...props} />
      </PopoverContent>
    </Popover>
  );
}
