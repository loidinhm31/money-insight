import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  type NetSavingsDebtBreakdown,
  type TotalBalanceDebtBreakdown,
} from "../../lib";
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

  it("renders Wallet Balances Total Balance with debt toggle ON/OFF and per-wallet accordion summary", () => {
    const walletBalances = [
      {
        account: "Cash",
        balance: 8_500_000,
        totalIncome: 14_000_000,
        totalExpense: 5_500_000,
      },
    ];
    const totalBalanceOn: TotalBalanceDebtBreakdown = {
      includeDebtInTotalBalance: true,
      totalBalanceWithDebt: 8_500_000,
      totalBalanceWithoutDebt: 7_000_000,
      activeTotalBalance: 8_500_000,
      payableNetFlow: 2_000_000,
      receivableNetFlow: -500_000,
      debtNetImpact: 1_500_000,
      debtTransactionCount: 2,
    };
    const totalBalanceOff: TotalBalanceDebtBreakdown = {
      ...totalBalanceOn,
      includeDebtInTotalBalance: false,
      activeTotalBalance: 7_000_000,
    };

    const onMarkup = renderToStaticMarkup(
      <Dashboard
        {...baseProps}
        walletBalances={walletBalances}
        includeDebtInTotalBalance
        totalBalanceBreakdown={totalBalanceOn}
      />,
    );
    const offMarkup = renderToStaticMarkup(
      <Dashboard
        {...baseProps}
        walletBalances={walletBalances}
        includeDebtInTotalBalance={false}
        totalBalanceBreakdown={totalBalanceOff}
      />,
    );

    expect(onMarkup).toContain(formatCurrency(8_500_000));
    expect(onMarkup).toContain(
      `Incl. debt • Debt: +${formatCurrency(1_500_000)}`,
    );
    expect(onMarkup).toContain(
      'aria-label="Configure debt in Total Balance (currently included)"',
    );

    expect(offMarkup).toContain(formatCurrency(7_000_000));
    expect(offMarkup).toContain(
      `Excl. debt • Debt: +${formatCurrency(1_500_000)}`,
    );
    expect(offMarkup).toContain(
      'aria-label="Configure debt in Total Balance (currently excluded)"',
    );
    expect(offMarkup).toContain("View 1 wallet");
  });

  it("masks Total Balance and its debt subtitle when valuesHidden is true", () => {
    const totalBalanceOff: TotalBalanceDebtBreakdown = {
      includeDebtInTotalBalance: false,
      totalBalanceWithDebt: 8_500_000,
      totalBalanceWithoutDebt: 7_000_000,
      activeTotalBalance: 7_000_000,
      payableNetFlow: 2_000_000,
      receivableNetFlow: -500_000,
      debtNetImpact: 1_500_000,
      debtTransactionCount: 2,
    };

    const markup = renderToStaticMarkup(
      <Dashboard
        {...baseProps}
        valuesHidden
        accountValueWidget={{ ...baseProps.accountValueWidget, valuesHidden: true }}
        walletBalances={[
          {
            account: "Cash",
            balance: 8_500_000,
            totalIncome: 14_000_000,
            totalExpense: 5_500_000,
          },
        ]}
        includeDebtInTotalBalance={false}
        totalBalanceBreakdown={totalBalanceOff}
      />,
    );

    expect(markup).toContain("Excl. debt • Debt: ••••");
    expect(markup).not.toContain("7.000.000");
    expect(markup).not.toContain("1.500.000");
    expect(markup).toMatch(/Total Balance<\/span><p[^>]*class="[^"]*text-foreground"[^>]*>/);
  });
});
