import type { ProcessedTransaction, TransactionSource } from "../shared/types";

/**
 * Minimal transaction slice required to compute Net Savings with or without debt flows.
 */
export type NetSavingsTransactionInput = Pick<
  ProcessedTransaction,
  "income" | "expense" | "source"
>;

/**
 * Aggregated Net Savings and Savings Rate breakdown separating Payable/Receivable debt cashflows.
 */
export interface NetSavingsDebtBreakdown {
  includeDebtInNetSavings: boolean;
  payableNetFlow: number;
  receivableNetFlow: number;
  debtNetImpact: number;
  debtIncome: number;
  debtExpense: number;
  nonDebtIncome: number;
  nonDebtExpense: number;
  netSavingsWithDebt: number;
  netSavingsWithoutDebt: number;
  activeNetSavings: number;
  savingsRateIncomeBase: number;
  activeSavingsRate: number;
  debtTransactionCount: number;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Returns true when a transaction source represents debt initialization or settlement.
 */
export function isDebtTransactionSource(source?: TransactionSource): boolean {
  return source === "debt_initialization" || source === "debt_settlement";
}

/**
 * Computes Net Savings, Savings Rate, and Payable/Receivable debt flow breakdown in a single pass.
 *
 * Classification relies on `(source, income/expense)` rather than category labels so user-edited
 * categories keep accurate attribution:
 * - `debt_initialization`: income -> Payable borrowed (+); expense -> Receivable lent (-)
 * - `debt_settlement`: expense -> Payable payment (-); income -> Receivable collection (+)
 */
export function calculateNetSavingsBreakdown(
  transactions: readonly NetSavingsTransactionInput[],
  includeDebtInNetSavings = true,
): NetSavingsDebtBreakdown {
  let nonDebtIncome = 0;
  let nonDebtExpense = 0;
  let debtIncome = 0;
  let debtExpense = 0;
  let payableNetFlow = 0;
  let receivableNetFlow = 0;
  let debtTransactionCount = 0;

  for (const tx of transactions) {
    const income = tx.income || 0;
    const expense = tx.expense || 0;

    if (tx.source === "debt_initialization") {
      debtTransactionCount += 1;
      debtIncome += income;
      debtExpense += expense;
      payableNetFlow += income;
      receivableNetFlow -= expense;
      continue;
    }

    if (tx.source === "debt_settlement") {
      debtTransactionCount += 1;
      debtIncome += income;
      debtExpense += expense;
      payableNetFlow -= expense;
      receivableNetFlow += income;
      continue;
    }

    nonDebtIncome += income;
    nonDebtExpense += expense;
  }

  const normalizedPayable = normalizeZero(payableNetFlow);
  const normalizedReceivable = normalizeZero(receivableNetFlow);
  const debtNetImpact = normalizeZero(debtIncome - debtExpense);
  const netSavingsWithoutDebt = normalizeZero(nonDebtIncome - nonDebtExpense);
  const netSavingsWithDebt = normalizeZero(
    netSavingsWithoutDebt + debtNetImpact,
  );
  const totalIncome = normalizeZero(nonDebtIncome + debtIncome);

  const activeNetSavings = includeDebtInNetSavings
    ? netSavingsWithDebt
    : netSavingsWithoutDebt;
  const savingsRateIncomeBase = includeDebtInNetSavings
    ? totalIncome
    : normalizeZero(nonDebtIncome);
  const activeSavingsRate =
    savingsRateIncomeBase > 0
      ? normalizeZero((activeNetSavings / savingsRateIncomeBase) * 100)
      : 0;

  return {
    includeDebtInNetSavings,
    payableNetFlow: normalizedPayable,
    receivableNetFlow: normalizedReceivable,
    debtNetImpact,
    debtIncome: normalizeZero(debtIncome),
    debtExpense: normalizeZero(debtExpense),
    nonDebtIncome: normalizeZero(nonDebtIncome),
    nonDebtExpense: normalizeZero(nonDebtExpense),
    netSavingsWithDebt,
    netSavingsWithoutDebt,
    activeNetSavings,
    savingsRateIncomeBase,
    activeSavingsRate,
    debtTransactionCount,
  };
}
