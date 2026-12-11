import type { NetSavingsDebtBreakdown } from "../../lib";
import {
  DebtBreakdownPopover,
  DebtBreakdownPopoverBody,
  formatDebtSubtitle,
  formatSignedCurrency,
  type DebtBreakdownCopy,
  type DebtBreakdownPopoverProps,
} from "./debt-breakdown-popover";

export { formatSignedCurrency };

const NET_SAVINGS_COPY: DebtBreakdownCopy = {
  targetLabel: "Net Savings",
  toggleTitle: "Include debt in Net Savings",
  toggleDescription:
    "Count Payable & Receivable debt transactions in Net Savings and Savings Rate.",
  withDebtLabel: "Net Savings (incl. debt)",
  withoutDebtLabel: "Net Savings (excl. debt)",
  emptyNote: "No debt transactions in the current period.",
};

export interface NetSavingsDebtPopoverProps {
  includeDebtInNetSavings: boolean;
  breakdown: NetSavingsDebtBreakdown | null;
  valuesHidden: boolean;
  onToggle?: (include: boolean) => void;
}

/** Formats Net Savings StatCard subtitle with active mode and optional debt impact. */
export function formatNetSavingsSubtitle(
  includeDebtInNetSavings: boolean,
  breakdown: NetSavingsDebtBreakdown | null,
  valuesHidden: boolean,
): string {
  return formatDebtSubtitle(
    includeDebtInNetSavings,
    breakdown?.debtNetImpact ?? 0,
    breakdown?.debtTransactionCount ?? 0,
    valuesHidden,
  );
}

function toSharedProps({
  includeDebtInNetSavings,
  breakdown,
  valuesHidden,
  onToggle,
}: NetSavingsDebtPopoverProps): DebtBreakdownPopoverProps {
  return {
    includeDebt: includeDebtInNetSavings,
    payableNetFlow: breakdown?.payableNetFlow ?? 0,
    receivableNetFlow: breakdown?.receivableNetFlow ?? 0,
    amountWithDebt: breakdown?.netSavingsWithDebt ?? 0,
    amountWithoutDebt: breakdown?.netSavingsWithoutDebt ?? 0,
    debtTransactionCount: breakdown?.debtTransactionCount ?? 0,
    valuesHidden,
    copy: NET_SAVINGS_COPY,
    onToggle,
  };
}

/** Pure presentational body for NetSavingsDebtPopover (exported for static markup tests). */
export function NetSavingsDebtPopoverBody(props: NetSavingsDebtPopoverProps) {
  return <DebtBreakdownPopoverBody {...toSharedProps(props)} />;
}

/** Trigger + Shadow-DOM-safe Popover controlling whether debt counts in Net Savings. */
export function NetSavingsDebtPopover(props: NetSavingsDebtPopoverProps) {
  return <DebtBreakdownPopover {...toSharedProps(props)} />;
}
