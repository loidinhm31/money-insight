import {
  calculateNetSavingsBreakdown,
  type NetSavingsTransactionInput,
} from "./net-savings-debt";

/**
 * Aggregated Total Balance breakdown separating actual cash from Payable/Receivable debt cashflows.
 */
export interface TotalBalanceDebtBreakdown {
  includeDebtInTotalBalance: boolean;
  totalBalanceWithDebt: number;
  totalBalanceWithoutDebt: number;
  activeTotalBalance: number;
  payableNetFlow: number;
  receivableNetFlow: number;
  debtNetImpact: number;
  debtTransactionCount: number;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Computes all-time Total Balance with and without Payable/Receivable debt cashflows.
 *
 * `walletBalances` already reflect actual cash (initialBalance + all income - all expense).
 * Excluding debt (`totalBalanceWithDebt - debtNetImpact`) subtracts remaining Payable cash
 * and adds back remaining Receivable cash, yielding net worth across wallets.
 */
export function calculateTotalBalanceBreakdown(
  walletBalances: readonly { balance: number }[],
  transactions: readonly NetSavingsTransactionInput[],
  includeDebtInTotalBalance = true,
): TotalBalanceDebtBreakdown {
  const totalBalanceWithDebt = normalizeZero(
    walletBalances.reduce((sum, wallet) => sum + wallet.balance, 0),
  );
  const debtBreakdown = calculateNetSavingsBreakdown(
    transactions,
    includeDebtInTotalBalance,
  );
  const totalBalanceWithoutDebt = normalizeZero(
    totalBalanceWithDebt - debtBreakdown.debtNetImpact,
  );
  const activeTotalBalance = includeDebtInTotalBalance
    ? totalBalanceWithDebt
    : totalBalanceWithoutDebt;

  return {
    includeDebtInTotalBalance,
    totalBalanceWithDebt,
    totalBalanceWithoutDebt,
    activeTotalBalance,
    payableNetFlow: debtBreakdown.payableNetFlow,
    receivableNetFlow: debtBreakdown.receivableNetFlow,
    debtNetImpact: debtBreakdown.debtNetImpact,
    debtTransactionCount: debtBreakdown.debtTransactionCount,
  };
}
