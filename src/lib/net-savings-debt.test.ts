import { describe, expect, it } from "vitest";
import { MoneyInsightAnalyzer } from "./analysis";
import {
  calculateNetSavingsBreakdown,
  isDebtTransactionSource,
  type NetSavingsTransactionInput,
} from "./net-savings-debt";
import type { ProcessedTransaction, TransactionSource } from "../types";

function makeProcessedTransaction(
  overrides: Partial<ProcessedTransaction> & {
    id?: number;
    amount?: number;
    income?: number;
    expense?: number;
    source?: TransactionSource;
  } = {},
): ProcessedTransaction {
  const date = overrides.date ?? new Date("2026-12-05T10:00:00.000Z");
  const amount = overrides.amount ?? 0;
  const income = overrides.income ?? (amount > 0 ? amount : 0);
  const expense = overrides.expense ?? (amount < 0 ? Math.abs(amount) : 0);

  return {
    id: overrides.id ?? 1,
    note: overrides.note ?? "Sample",
    amount,
    category: overrides.category ?? "General",
    account: overrides.account ?? "Cash",
    currency: overrides.currency ?? "VND",
    date,
    excludeReport: overrides.excludeReport ?? false,
    expense,
    income,
    yearMonth: overrides.yearMonth ?? "2026-12",
    year: overrides.year ?? 2026,
    month: overrides.month ?? 12,
    monthName: overrides.monthName ?? "December",
    source: overrides.source,
  };
}

describe("isDebtTransactionSource", () => {
  it("matches debt_initialization and debt_settlement only", () => {
    expect(isDebtTransactionSource("debt_initialization")).toBe(true);
    expect(isDebtTransactionSource("debt_settlement")).toBe(true);
    expect(isDebtTransactionSource("manual")).toBe(false);
    expect(isDebtTransactionSource("csv_import")).toBe(false);
    expect(isDebtTransactionSource("transfer")).toBe(false);
    expect(isDebtTransactionSource("balance_adjustment")).toBe(false);
    expect(isDebtTransactionSource(undefined)).toBe(false);
  });
});

describe("calculateNetSavingsBreakdown", () => {
  it("handles empty transaction lists cleanly without -0", () => {
    const result = calculateNetSavingsBreakdown([]);

    expect(result).toEqual({
      includeDebtInNetSavings: true,
      payableNetFlow: 0,
      receivableNetFlow: 0,
      debtNetImpact: 0,
      debtIncome: 0,
      debtExpense: 0,
      nonDebtIncome: 0,
      nonDebtExpense: 0,
      netSavingsWithDebt: 0,
      netSavingsWithoutDebt: 0,
      activeNetSavings: 0,
      savingsRateIncomeBase: 0,
      activeSavingsRate: 0,
      debtTransactionCount: 0,
    });
    expect(Object.is(result.payableNetFlow, -0)).toBe(false);
    expect(Object.is(result.activeNetSavings, -0)).toBe(false);
  });

  it("matches ON and OFF when only non-debt transactions exist", () => {
    const txs: NetSavingsTransactionInput[] = [
      { income: 1000, expense: 0, source: "manual" },
      { income: 0, expense: 300, source: "csv_import" },
      { income: 0, expense: 100, source: undefined },
    ];

    const on = calculateNetSavingsBreakdown(txs, true);
    const off = calculateNetSavingsBreakdown(txs, false);

    expect(on.activeNetSavings).toBe(600);
    expect(off.activeNetSavings).toBe(600);
    expect(on.activeSavingsRate).toBe(60);
    expect(off.activeSavingsRate).toBe(60);
    expect(on.debtTransactionCount).toBe(0);
    expect(on.debtNetImpact).toBe(0);
  });

  it("attributes Payable initialization and settlement accurately", () => {
    const txs: NetSavingsTransactionInput[] = [
      { income: 500, expense: 0, source: "manual" },
      { income: 0, expense: 200, source: "manual" },
      // Borrow 1000 (Payable init -> +income), repay 400 (Payable settlement -> -expense)
      { income: 1000, expense: 0, source: "debt_initialization" },
      { income: 0, expense: 400, source: "debt_settlement" },
    ];

    const on = calculateNetSavingsBreakdown(txs, true);
    const off = calculateNetSavingsBreakdown(txs, false);

    expect(on.payableNetFlow).toBe(600);
    expect(on.receivableNetFlow).toBe(0);
    expect(on.debtNetImpact).toBe(600);
    expect(on.netSavingsWithDebt).toBe(900);
    expect(on.netSavingsWithoutDebt).toBe(300);
    expect(on.activeNetSavings).toBe(900);
    expect(on.savingsRateIncomeBase).toBe(1500);
    expect(on.activeSavingsRate).toBeCloseTo(60, 5);

    expect(off.activeNetSavings).toBe(300);
    expect(off.savingsRateIncomeBase).toBe(500);
    expect(off.activeSavingsRate).toBeCloseTo(60, 5);
  });

  it("attributes Receivable initialization and settlement accurately", () => {
    const txs: NetSavingsTransactionInput[] = [
      { income: 1000, expense: 0, source: "manual" },
      { income: 0, expense: 300, source: "manual" },
      // Lend 500 (Receivable init -> -expense), collect 200 (Receivable settlement -> +income)
      { income: 0, expense: 500, source: "debt_initialization" },
      { income: 200, expense: 0, source: "debt_settlement" },
    ];

    const on = calculateNetSavingsBreakdown(txs, true);
    const off = calculateNetSavingsBreakdown(txs, false);

    expect(on.payableNetFlow).toBe(0);
    expect(on.receivableNetFlow).toBe(-300);
    expect(on.debtNetImpact).toBe(-300);
    expect(on.netSavingsWithDebt).toBe(400);
    expect(on.netSavingsWithoutDebt).toBe(700);
    expect(on.activeNetSavings).toBe(400);
    expect(on.savingsRateIncomeBase).toBe(1200);
    expect(on.activeSavingsRate).toBeCloseTo((400 / 1200) * 100, 5);

    expect(off.activeNetSavings).toBe(700);
    expect(off.savingsRateIncomeBase).toBe(1000);
    expect(off.activeSavingsRate).toBeCloseTo(70, 5);
  });

  it("handles mixed normal + Payable + Receivable and preserves partition invariant", () => {
    const txs: NetSavingsTransactionInput[] = [
      { income: 2000, expense: 0, source: "manual" },
      { income: 0, expense: 800, source: "manual" },
      { income: 1000, expense: 0, source: "debt_initialization" }, // Payable borrowed
      { income: 0, expense: 250, source: "debt_settlement" }, // Payable payment
      { income: 0, expense: 600, source: "debt_initialization" }, // Receivable lent
      { income: 150, expense: 0, source: "debt_settlement" }, // Receivable collection
    ];

    const result = calculateNetSavingsBreakdown(txs, false);

    expect(result.payableNetFlow).toBe(750);
    expect(result.receivableNetFlow).toBe(-450);
    expect(result.debtNetImpact).toBe(300);
    expect(result.payableNetFlow + result.receivableNetFlow).toBe(
      result.netSavingsWithDebt - result.netSavingsWithoutDebt,
    );
    expect(result.debtTransactionCount).toBe(4);
    expect(result.netSavingsWithoutDebt).toBe(1200);
    expect(result.netSavingsWithDebt).toBe(1500);
    expect(result.activeNetSavings).toBe(1200);
    expect(result.savingsRateIncomeBase).toBe(2000);
    expect(result.activeSavingsRate).toBe(60);
  });

  it("returns 0 savingsRate when OFF and nonDebtIncome is 0 even if debtIncome > 0", () => {
    const txs: NetSavingsTransactionInput[] = [
      { income: 0, expense: 200, source: "manual" },
      { income: 1000, expense: 0, source: "debt_initialization" },
    ];

    const on = calculateNetSavingsBreakdown(txs, true);
    const off = calculateNetSavingsBreakdown(txs, false);

    expect(on.activeNetSavings).toBe(800);
    expect(on.activeSavingsRate).toBe(80);
    expect(off.activeNetSavings).toBe(-200);
    expect(off.savingsRateIncomeBase).toBe(0);
    expect(off.activeSavingsRate).toBe(0);
  });

  it("computes negative savingsRate when nonDebtNetSavings is negative and nonDebtIncome > 0", () => {
    const txs: NetSavingsTransactionInput[] = [
      { income: 400, expense: 0, source: "manual" },
      { income: 0, expense: 600, source: "manual" },
      { income: 500, expense: 0, source: "debt_initialization" },
    ];

    const off = calculateNetSavingsBreakdown(txs, false);

    expect(off.activeNetSavings).toBe(-200);
    expect(off.savingsRateIncomeBase).toBe(400);
    expect(off.activeSavingsRate).toBe(-50);
  });
});

describe("MoneyInsightAnalyzer.getStatistics with includeDebtInNetSavings", () => {
  it("defaults to ON and preserves totalIncome/totalExpense when toggled OFF", () => {
    const txs = [
      makeProcessedTransaction({
        id: 1,
        amount: 2000,
        category: "Salary",
        source: "manual",
      }),
      makeProcessedTransaction({
        id: 2,
        amount: -500,
        category: "Food",
        source: "manual",
      }),
      makeProcessedTransaction({
        id: 3,
        amount: 1000,
        category: "Debt Borrowed",
        source: "debt_initialization",
      }),
      makeProcessedTransaction({
        id: 4,
        amount: -300,
        category: "Debt Lent",
        source: "debt_initialization",
      }),
    ];

    const analyzer = new MoneyInsightAnalyzer(txs);
    const statsDefault = analyzer.getStatistics();
    const statsOff = analyzer.getStatistics(txs, {
      includeDebtInNetSavings: false,
    });

    expect(statsDefault.totalIncome).toBe(3000);
    expect(statsDefault.totalExpense).toBe(800);
    expect(statsDefault.netSavings).toBe(2200);
    expect(statsDefault.savingsRate).toBeCloseTo((2200 / 3000) * 100, 5);

    expect(statsOff.totalIncome).toBe(3000);
    expect(statsOff.totalExpense).toBe(800);
    expect(statsOff.netSavings).toBe(1500);
    expect(statsOff.savingsRate).toBeCloseTo(75, 5);
    expect(statsOff.transactionCount).toBe(statsDefault.transactionCount);
    expect(statsOff.avgTransaction).toBe(statsDefault.avgTransaction);
  });

  it("works cleanly with date-range filtered transactions", () => {
    const txs = [
      makeProcessedTransaction({
        id: 1,
        date: new Date("2026-11-15T10:00:00.000Z"),
        amount: 5000,
        source: "debt_initialization",
      }),
      makeProcessedTransaction({
        id: 2,
        date: new Date("2026-12-03T10:00:00.000Z"),
        amount: 1000,
        source: "manual",
      }),
      makeProcessedTransaction({
        id: 3,
        date: new Date("2026-12-04T10:00:00.000Z"),
        amount: -400,
        source: "manual",
      }),
      makeProcessedTransaction({
        id: 4,
        date: new Date("2026-12-05T10:00:00.000Z"),
        amount: 200,
        source: "debt_settlement",
      }),
    ];

    const analyzer = new MoneyInsightAnalyzer(txs);
    const decemberOnly = analyzer.filterTransactions({
      dateRange: {
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-31T23:59:59.999Z"),
      },
      categories: [],
      accounts: [],
    });

    const statsOn = analyzer.getStatistics(decemberOnly, {
      includeDebtInNetSavings: true,
    });
    const statsOff = analyzer.getStatistics(decemberOnly, {
      includeDebtInNetSavings: false,
    });

    expect(statsOn.netSavings).toBe(800);
    expect(statsOff.netSavings).toBe(600);
    expect(statsOff.totalIncome).toBe(1200);
    expect(statsOff.totalExpense).toBe(400);
  });
});
