import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatCurrency, type NetSavingsDebtBreakdown } from "../../lib";
import type { Transaction } from "../../types";
import { Dashboard, type DashboardProps } from "./Dashboard";

const sampleTransactions: Transaction[] = [
  {
    id: "tx-1",
    source: "manual",
    note: "Salary",
    amount: 10_000_000,
    category: "Salary",
    account: "Main",
    currency: "VND",
    date: "2026-12-01",
    excludeReport: false,
    expense: 0,
    income: 10_000_000,
    yearMonth: "2026-12",
    year: 2026,
    month: 12,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    syncVersion: 1,
    syncedAt: null,
  },
  {
    id: "tx-2",
    source: "debt_initialization",
    note: "Borrowed cash",
    amount: 2_000_000,
    category: "Debt",
    account: "Main",
    currency: "VND",
    date: "2026-12-02",
    excludeReport: false,
    expense: 0,
    income: 2_000_000,
    yearMonth: "2026-12",
    year: 2026,
    month: 12,
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
    syncVersion: 1,
    syncedAt: null,
  },
];

const breakdownOn: NetSavingsDebtBreakdown = {
  includeDebtInNetSavings: true,
  payableNetFlow: 2_000_000,
  receivableNetFlow: -500_000,
  debtNetImpact: 1_500_000,
  debtIncome: 2_000_000,
  debtExpense: 500_000,
  nonDebtIncome: 10_000_000,
  nonDebtExpense: 6_000_000,
  netSavingsWithDebt: 5_500_000,
  netSavingsWithoutDebt: 4_000_000,
  activeNetSavings: 5_500_000,
  savingsRateIncomeBase: 12_000_000,
  activeSavingsRate: 45.8333,
  debtTransactionCount: 2,
};

const breakdownOff: NetSavingsDebtBreakdown = {
  ...breakdownOn,
  includeDebtInNetSavings: false,
  activeNetSavings: 4_000_000,
  savingsRateIncomeBase: 10_000_000,
  activeSavingsRate: 40,
};

const baseProps: DashboardProps = {
  transactions: sampleTransactions,
  categorySpending: [],
  monthlyAnalysis: [],
  bottlenecks: [],
  walletBalances: [],
  currentMonthReport: null,
  stats: {
    transactionCount: 2,
    categoryCount: 2,
    totalExpense: 6_500_000,
    totalIncome: 12_000_000,
    netSavings: 5_500_000,
    avgTransaction: 3_250_000,
    savingsRate: 45.8333,
  },
  filter: {},
  onSearchChange: () => undefined,
  onFilterApply: () => undefined,
  onFilterClear: () => undefined,
  valuesHidden: false,
  onToggleValuesHidden: () => undefined,
  accountValueWidget: {
    selectedAccountTypes: null,
    histories: [],
    isLoading: false,
    error: null,
    valuesHidden: false,
    onSaveSelection: async () => undefined,
    onRetry: async () => undefined,
  },
  hasUnfilteredTransactions: true,
};

describe("Dashboard Net Savings debt toggle rendering", () => {
  it("renders Incl. debt subtitle, popover triggers, and stats when ON", () => {
    const markup = renderToStaticMarkup(
      <Dashboard
        {...baseProps}
        includeDebtInNetSavings
        netSavingsBreakdown={breakdownOn}
      />,
    );

    expect(markup).toContain(formatCurrency(6_500_000));
    expect(markup).toContain(formatCurrency(12_000_000));
    expect(markup).toContain(formatCurrency(5_500_000));
    expect(markup).toContain("45.8%");
    expect(markup).toContain(
      `Incl. debt • Debt: +${formatCurrency(1_500_000)}`,
    );
    expect(markup).toContain(
      'aria-label="Configure debt in Net Savings (currently included)"',
    );
    expect(markup).toContain('aria-label="Show savings rate calculation"');
  });

  it("renders Excl. debt subtitle and active stats while Total Expenses and Total Income stay unchanged when OFF", () => {
    const markup = renderToStaticMarkup(
      <Dashboard
        {...baseProps}
        stats={{
          ...baseProps.stats!,
          netSavings: 4_000_000,
          savingsRate: 40,
        }}
        includeDebtInNetSavings={false}
        netSavingsBreakdown={breakdownOff}
      />,
    );

    expect(markup).toContain(formatCurrency(6_500_000));
    expect(markup).toContain(formatCurrency(12_000_000));
    expect(markup).toContain(formatCurrency(4_000_000));
    expect(markup).toContain("40.0%");
    expect(markup).toContain(
      `Excl. debt • Debt: +${formatCurrency(1_500_000)}`,
    );
    expect(markup).toContain(
      'aria-label="Configure debt in Net Savings (currently excluded)"',
    );
  });

  it("masks Net Savings, subtitle debt impact, and Savings Rate when valuesHidden is true", () => {
    const markup = renderToStaticMarkup(
      <Dashboard
        {...baseProps}
        valuesHidden
        accountValueWidget={{ ...baseProps.accountValueWidget, valuesHidden: true }}
        includeDebtInNetSavings
        netSavingsBreakdown={breakdownOn}
      />,
    );

    expect(markup).toContain("Incl. debt • Debt: ••••");
    expect(markup).toContain("••••");
    expect(markup).not.toContain("5.500.000");
    expect(markup).not.toContain("1.500.000");
    expect(markup).not.toContain("45.8%");
    expect(markup).not.toContain("6.500.000");
    expect(markup).not.toContain("12.000.000");
  });
});
