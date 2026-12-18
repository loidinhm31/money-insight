import { describe, expect, it } from "vitest";
import { calculateTotalBalanceBreakdown } from "./total-balance-debt";
import type { NetSavingsTransactionInput } from "./net-savings-debt";

describe("calculateTotalBalanceBreakdown", () => {
  it("handles empty wallets and empty transactions without -0", () => {
    const result = calculateTotalBalanceBreakdown([], []);

    expect(result).toEqual({
      includeDebtInTotalBalance: true,
      totalBalanceWithDebt: 0,
      totalBalanceWithoutDebt: 0,
      activeTotalBalance: 0,
      payableNetFlow: 0,
      receivableNetFlow: 0,
      debtNetImpact: 0,
      debtTransactionCount: 0,
    });
    expect(Object.is(result.totalBalanceWithoutDebt, -0)).toBe(false);
  });

  it("subtracts Payable cash and adds back Receivable cash when OFF", () => {
    // Initial: 1000, Salary: +2000, Food: -800
    // Payable: borrowed +1000, repaid -250 -> +750 cash
    // Receivable: lent -600, collected +150 -> -450 cash
    // Actual wallet cash: 1000 + 2000 - 800 + 750 - 450 = 2500
    // Net worth without debt: 2500 - 300 = 2200
    const wallets = [{ balance: 1800 }, { balance: 700 }];
    const txs: NetSavingsTransactionInput[] = [
      { income: 2000, expense: 0, source: "manual" },
      { income: 0, expense: 800, source: "manual" },
      { income: 1000, expense: 0, source: "debt_initialization" },
      { income: 0, expense: 250, source: "debt_settlement" },
      { income: 0, expense: 600, source: "debt_initialization" },
      { income: 150, expense: 0, source: "debt_settlement" },
    ];

    const on = calculateTotalBalanceBreakdown(wallets, txs, true);
    const off = calculateTotalBalanceBreakdown(wallets, txs, false);

    expect(on.totalBalanceWithDebt).toBe(2500);
    expect(on.totalBalanceWithoutDebt).toBe(2200);
    expect(on.activeTotalBalance).toBe(2500);
    expect(on.payableNetFlow).toBe(750);
    expect(on.receivableNetFlow).toBe(-450);
    expect(on.debtNetImpact).toBe(300);
    expect(on.debtTransactionCount).toBe(4);

    expect(off.activeTotalBalance).toBe(2200);
  });

  it("handles negative total balance without debt when Payable exceeds wallet cash", () => {
    const wallets = [{ balance: 500 }];
    const txs: NetSavingsTransactionInput[] = [
      { income: 1000, expense: 0, source: "debt_initialization" },
    ];

    const off = calculateTotalBalanceBreakdown(wallets, txs, false);
    expect(off.totalBalanceWithDebt).toBe(500);
    expect(off.totalBalanceWithoutDebt).toBe(-500);
    expect(off.activeTotalBalance).toBe(-500);
  });
});
