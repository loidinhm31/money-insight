import type { TotalBalanceDebtBreakdown } from "../../lib";
import {
  DebtBreakdownPopover,
  DebtBreakdownPopoverBody,
  formatDebtSubtitle,
  type DebtBreakdownCopy,
  type DebtBreakdownPopoverProps,
} from "./debt-breakdown-popover";

const TOTAL_BALANCE_COPY: DebtBreakdownCopy = {
  targetLabel: "Total Balance",
  toggleTitle: "Include debt in Total Balance",
  toggleDescription:
    "Count Payable & Receivable debt cashflows in Total Balance. Individual wallets still show actual cash.",
  withDebtLabel: "Total Balance (incl. debt)",
  withoutDebtLabel: "Total Balance (excl. debt)",
  emptyNote: "No debt transactions across your wallets.",
};

export interface TotalBalanceDebtPopoverProps {
  includeDebtInTotalBalance: boolean;
  breakdown: TotalBalanceDebtBreakdown | null;
  valuesHidden: boolean;
  onToggle?: (include: boolean) => void;
}

/** Formats Total Balance subtitle with active mode and optional all-time debt impact. */
export function formatTotalBalanceSubtitle(
  includeDebtInTotalBalance: boolean,
  breakdown: TotalBalanceDebtBreakdown | null,
  valuesHidden: boolean,
): string {
  return formatDebtSubtitle(
    includeDebtInTotalBalance,
    breakdown?.debtNetImpact ?? 0,
    breakdown?.debtTransactionCount ?? 0,
    valuesHidden,
  );
}

function toSharedProps({
  includeDebtInTotalBalance,
  breakdown,
  valuesHidden,
  onToggle,
}: TotalBalanceDebtPopoverProps): DebtBreakdownPopoverProps {
  return {
    includeDebt: includeDebtInTotalBalance,
    payableNetFlow: breakdown?.payableNetFlow ?? 0,
    receivableNetFlow: breakdown?.receivableNetFlow ?? 0,
    amountWithDebt: breakdown?.totalBalanceWithDebt ?? 0,
    amountWithoutDebt: breakdown?.totalBalanceWithoutDebt ?? 0,
    debtTransactionCount: breakdown?.debtTransactionCount ?? 0,
    valuesHidden,
    copy: TOTAL_BALANCE_COPY,
    onToggle,
  };
}

/** Pure presentational body for TotalBalanceDebtPopover (exported for static markup tests). */
export function TotalBalanceDebtPopoverBody(props: TotalBalanceDebtPopoverProps) {
  return <DebtBreakdownPopoverBody {...toSharedProps(props)} />;
}

/** Trigger + Shadow-DOM-safe Popover controlling whether debt counts in Total Balance. */
export function TotalBalanceDebtPopover(props: TotalBalanceDebtPopoverProps) {
  return <DebtBreakdownPopover {...toSharedProps(props)} />;
}
