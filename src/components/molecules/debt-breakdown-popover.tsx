import { SlidersHorizontal } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../atoms";
import { cn, formatCurrency } from "../../lib";

const MASKED_VALUE = "••••";
const ACTIVE_ROW_CLASS =
  "border-l-2 border-[var(--color-primary)] bg-secondary/60 font-medium text-foreground";

export interface DebtBreakdownCopy {
  targetLabel: string;
  toggleTitle: string;
  toggleDescription: string;
  withDebtLabel: string;
  withoutDebtLabel: string;
  emptyNote: string;
}

export interface DebtBreakdownPopoverProps {
  includeDebt: boolean;
  payableNetFlow: number;
  receivableNetFlow: number;
  amountWithDebt: number;
  amountWithoutDebt: number;
  debtTransactionCount: number;
  valuesHidden: boolean;
  copy: DebtBreakdownCopy;
  onToggle?: (include: boolean) => void;
}

/** Formats signed cashflow, rounding to display units and normalizing `-0`. */
export function formatSignedCurrency(amount: number): string {
  const rounded = Math.round(amount);
  const normalized = rounded === 0 ? 0 : rounded;
  return normalized > 0 ? `+${formatCurrency(normalized)}` : formatCurrency(normalized);
}

/** Formats mode subtitle (`Incl. debt` / `Excl. debt`) with masked or signed debt impact. */
export function formatDebtSubtitle(
  includeDebt: boolean,
  debtNetImpact: number,
  debtTransactionCount: number,
  valuesHidden: boolean,
): string {
  const modeLabel = includeDebt ? "Incl. debt" : "Excl. debt";
  if (debtTransactionCount === 0) return modeLabel;
  const debtDisplay = valuesHidden ? MASKED_VALUE : formatSignedCurrency(debtNetImpact);
  return `${modeLabel} • Debt: ${debtDisplay}`;
}

function getFlowColor(amount: number, valuesHidden: boolean, neutralZero: boolean): string | undefined {
  if (valuesHidden || (neutralZero && amount === 0)) return undefined;
  return amount >= 0 ? "var(--color-success)" : "var(--color-destructive)";
}

/** Shared accessible popover body with checkbox toggle and Payable/Receivable breakdown. */
export function DebtBreakdownPopoverBody({
  includeDebt,
  payableNetFlow,
  receivableNetFlow,
  amountWithDebt,
  amountWithoutDebt,
  debtTransactionCount,
  valuesHidden,
  copy,
  onToggle,
}: DebtBreakdownPopoverProps) {
  const hasDebtActivity = debtTransactionCount > 0;
  const debtRows = [
    { label: "Payable net", amount: payableNetFlow },
    { label: "Receivable net", amount: receivableNetFlow },
  ];
  const summaryRows = [
    { label: copy.withDebtLabel, amount: amountWithDebt, active: includeDebt },
    { label: copy.withoutDebtLabel, amount: amountWithoutDebt, active: !includeDebt },
  ];

  return (
    <div className="space-y-3">
      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-md border border-border p-2.5 transition-colors hover:bg-secondary/60 focus-within:ring-2 focus-within:ring-ring">
        <input
          type="checkbox"
          checked={includeDebt}
          onChange={(event) => onToggle?.(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-snug text-foreground">
            {copy.toggleTitle}
          </span>
          <span className="block text-xs leading-relaxed text-muted-foreground">
            {copy.toggleDescription}
          </span>
        </span>
      </label>

      <div className="space-y-1.5 text-xs">
        {debtRows.map(({ label, amount }) => (
          <div key={label} className="flex items-center justify-between gap-2 px-2 py-0.5">
            <span className="text-muted-foreground">{label}</span>
            <span
              className="font-medium tabular-nums text-foreground"
              style={{ color: getFlowColor(amount, valuesHidden, true) }}
            >
              {valuesHidden ? MASKED_VALUE : formatSignedCurrency(amount)}
            </span>
          </div>
        ))}
        <div className="my-1 border-t border-border" role="separator" />
        {summaryRows.map(({ label, amount, active }) => (
          <div
            key={label}
            aria-current={active ? "true" : undefined}
            className={cn(
              "flex items-center justify-between gap-2 rounded px-2 py-1 transition-colors",
              active ? ACTIVE_ROW_CLASS : "text-muted-foreground",
            )}
          >
            <span>{label}</span>
            <span
              className="tabular-nums"
              style={{ color: getFlowColor(amount, valuesHidden, false) }}
            >
              {valuesHidden ? MASKED_VALUE : formatCurrency(amount)}
            </span>
          </div>
        ))}
      </div>

      {!hasDebtActivity ? (
        <p className="text-xs leading-relaxed text-muted-foreground">{copy.emptyNote}</p>
      ) : null}
    </div>
  );
}

/** Shared trigger + Shadow-DOM-safe Popover for toggling Payable/Receivable debt inclusion. */
export function DebtBreakdownPopover(props: DebtBreakdownPopoverProps) {
  const { includeDebt, copy } = props;
  const stateLabel = includeDebt ? "included" : "excluded";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="-my-2 -mr-2 inline-flex min-w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:my-0 sm:mr-0 sm:h-5 sm:w-5 sm:min-w-0"
          aria-label={`Configure debt in ${copy.targetLabel} (currently ${stateLabel})`}
          title={`Debt ${stateLabel} in ${copy.targetLabel}`}
        >
          <span
            className={cn(
              "inline-flex h-5 w-5 items-center justify-center rounded-full transition-colors",
              includeDebt
                ? "text-muted-foreground hover:text-foreground"
                : "bg-primary/10 text-[var(--color-primary)] hover:bg-primary/15",
            )}
          >
            <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3">
        <DebtBreakdownPopoverBody {...props} />
      </PopoverContent>
    </Popover>
  );
}
