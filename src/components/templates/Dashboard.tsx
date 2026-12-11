import type { ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Button,
} from "../atoms";
import {
  formatNetSavingsSubtitle,
  formatTotalBalanceSubtitle,
  NetSavingsDebtPopover,
  SavingsRateHelpPopover,
  StatCard,
  TotalBalanceDebtPopover,
} from "../molecules";
import {
  CategoryPieChart,
  MonthlyTrendChart,
  BottleneckAlerts,
  TransactionList,
  DateRangeFilter,
  SearchInput,
  MonthlyReportSection,
  TopSpendingSection,
  ReportsSection,
  AccountTypeValueWidget,
} from "../organisms";
import type { AccountTypeValueWidgetProps } from "../organisms";
import {
  formatCurrency,
  type NetSavingsDebtBreakdown,
  type TotalBalanceDebtBreakdown,
} from "../../lib";
import { Eye, EyeOff, Wallet } from "lucide-react";
import type {
  Transaction,
  CategorySpending,
  MonthlyAnalysis,
  SpendingBottleneck,
  MonthlyReport,
} from "../../types";

interface WalletBalance {
  account: string;
  balance: number;
  totalIncome: number;
  totalExpense: number;
}

export interface DashboardProps {
  transactions: Transaction[];
  categorySpending: CategorySpending[];
  monthlyAnalysis: MonthlyAnalysis[];
  bottlenecks: SpendingBottleneck[];
  walletBalances: WalletBalance[];
  currentMonthReport: MonthlyReport | null;
  stats: {
    transactionCount: number;
    categoryCount: number;
    totalExpense: number;
    totalIncome: number;
    netSavings: number;
    avgTransaction: number;
    savingsRate: number;
  } | null;
  filter: {
    dateRange?: {
      startDate: Date | undefined;
      endDate: Date | undefined;
    };
    search?: string;
  };
  onSearchChange: (search: string) => void;
  onFilterApply: (dateRange: { startDate: Date; endDate: Date }) => void;
  onFilterClear: () => void;
  valuesHidden: boolean;
  onToggleValuesHidden: () => void;
  accountValueWidget: AccountTypeValueWidgetProps;
  emptyActivityContent?: ReactNode;
  hasUnfilteredTransactions: boolean;
  includeDebtInNetSavings?: boolean;
  netSavingsBreakdown?: NetSavingsDebtBreakdown | null;
  onToggleIncludeDebtInNetSavings?: (include: boolean) => void;
  includeDebtInTotalBalance?: boolean;
  totalBalanceBreakdown?: TotalBalanceDebtBreakdown | null;
  onToggleIncludeDebtInTotalBalance?: (include: boolean) => void;
}

export function Dashboard({
  transactions,
  categorySpending,
  monthlyAnalysis,
  bottlenecks,
  walletBalances,
  currentMonthReport,
  stats,
  filter,
  onSearchChange,
  onFilterApply,
  onFilterClear,
  valuesHidden,
  onToggleValuesHidden,
  accountValueWidget,
  emptyActivityContent,
  hasUnfilteredTransactions,
  includeDebtInNetSavings = true,
  netSavingsBreakdown = null,
  onToggleIncludeDebtInNetSavings,
  includeDebtInTotalBalance = true,
  totalBalanceBreakdown = null,
  onToggleIncludeDebtInTotalBalance,
}: DashboardProps) {
  // Mask value with asterisks matching the original length
  const maskValue = (value: string) => "*".repeat(value.length);

  const hasVisibleTransactions = transactions.length > 0;

  return (
    <div className="container mx-auto px-4 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-heading text-foreground">
            Money Analysis
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            {stats?.transactionCount ?? 0} transactions • {stats?.categoryCount ?? 0}{" "}
            categories
            {filter.search && ` • Searching: "${filter.search}"`}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          {hasUnfilteredTransactions ? (
            <>
              <SearchInput value={filter.search || ""} onChange={onSearchChange} />
              <DateRangeFilter
                dateRange={filter.dateRange}
                onApply={onFilterApply}
                onClear={onFilterClear}
              />
            </>
          ) : null}
          <Button
            aria-label={valuesHidden ? "Show financial values" : "Hide financial values"}
            className="h-8 w-8 p-0"
            onClick={onToggleValuesHidden}
            size="sm"
            title={valuesHidden ? "Show values" : "Hide values"}
            variant="ghost"
          >
            {valuesHidden ? (
              <EyeOff aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            ) : (
              <Eye aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
        </div>
      </div>

      <AccountTypeValueWidget {...accountValueWidget} />

      {hasVisibleTransactions ? (
        <>
          {/* Quick Stats */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-muted-foreground">
          Financial Summary
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleValuesHidden}
          className="h-8 w-8 p-0"
          title={valuesHidden ? "Show values" : "Hide values"}
        >
          {valuesHidden ? (
            <EyeOff className="h-4 w-4 text-muted-foreground" />
          ) : (
            <Eye className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>
      </div>
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Expenses"
          value={(() => {
            const formatted = formatCurrency(stats?.totalExpense || 0);
            return valuesHidden ? maskValue(formatted) : formatted;
          })()}
          subtitle={
            valuesHidden
              ? undefined
              : `Avg: ${formatCurrency(stats?.avgTransaction || 0)}/transaction`
          }
        />
        <StatCard
          title="Total Income"
          value={(() => {
            const formatted = formatCurrency(stats?.totalIncome || 0);
            return valuesHidden ? maskValue(formatted) : formatted;
          })()}
          valueColor="var(--color-success)"
        />
        <StatCard
          title="Net Savings"
          value={(() => {
            const formatted = formatCurrency(stats?.netSavings || 0);
            return valuesHidden ? maskValue(formatted) : formatted;
          })()}
          subtitle={formatNetSavingsSubtitle(
            includeDebtInNetSavings,
            netSavingsBreakdown,
            valuesHidden,
          )}
          valueColor={
            (stats?.netSavings || 0) >= 0
              ? "var(--color-success)"
              : "var(--color-destructive)"
          }
          icon={
            <NetSavingsDebtPopover
              includeDebtInNetSavings={includeDebtInNetSavings}
              breakdown={netSavingsBreakdown}
              valuesHidden={valuesHidden}
              onToggle={onToggleIncludeDebtInNetSavings}
            />
          }
        />
        <StatCard
          title="Savings Rate"
          value={
            valuesHidden ? "••••" : `${(stats?.savingsRate ?? 0).toFixed(1)}%`
          }
          subtitle={
            (stats?.savingsRate || 0) >= 30 ? "Excellent!" : "Target: 30%"
          }
          icon={
            <SavingsRateHelpPopover
              includeDebtInNetSavings={includeDebtInNetSavings}
              netSavings={stats?.netSavings ?? 0}
              incomeBase={
                includeDebtInNetSavings
                  ? (stats?.totalIncome ?? 0)
                  : (netSavingsBreakdown?.savingsRateIncomeBase ?? 0)
              }
              savingsRate={stats?.savingsRate ?? 0}
              valuesHidden={valuesHidden}
              hasStats={
                Boolean(stats) &&
                (includeDebtInNetSavings || Boolean(netSavingsBreakdown))
              }
            />
          }
        />
      </div>

      {/* Wallet Balances */}
      {walletBalances.length > 0 && (() => {
        const rawTotalBalance = walletBalances.reduce(
          (sum, w) => sum + w.balance,
          0,
        );
        const totalBalance = totalBalanceBreakdown
          ? includeDebtInTotalBalance
            ? totalBalanceBreakdown.totalBalanceWithDebt
            : totalBalanceBreakdown.totalBalanceWithoutDebt
          : rawTotalBalance;
        const formattedTotalBalance = formatCurrency(totalBalance);

        return (
        <Card>
          <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-base sm:text-lg font-heading text-foreground">
                  Wallet Balances
                </CardTitle>
              </div>
              <TotalBalanceDebtPopover
                includeDebtInTotalBalance={includeDebtInTotalBalance}
                breakdown={totalBalanceBreakdown}
                valuesHidden={valuesHidden}
                onToggle={onToggleIncludeDebtInTotalBalance}
              />
            </div>
            <div className="mt-2">
              <span className="text-sm text-muted-foreground">
                Total Balance
              </span>
              <p
                className="text-xl sm:text-2xl font-bold font-heading text-foreground"
                style={
                  valuesHidden
                    ? undefined
                    : {
                        color:
                          totalBalance >= 0
                            ? "var(--color-success)"
                            : "var(--color-destructive)",
                      }
                }
              >
                {valuesHidden
                  ? maskValue(formattedTotalBalance)
                  : formattedTotalBalance}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatTotalBalanceSubtitle(
                  includeDebtInTotalBalance,
                  totalBalanceBreakdown,
                  valuesHidden,
                )}
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 pt-0">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="wallets" className="border-b-0">
                <AccordionTrigger className="text-sm hover:no-underline py-2">
                  <span className="text-muted-foreground">
                    View {walletBalances.length} wallet
                    {walletBalances.length > 1 ? "s" : ""}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 pt-2">
                    {walletBalances.map((wallet) => {
                      const formattedBalance = formatCurrency(wallet.balance);
                      return (
                        <div
                          key={wallet.account}
                          className="flex items-center justify-between py-2 border-b border-border last:border-b-0"
                        >
                          <span className="text-sm font-medium text-secondary-foreground">
                            {wallet.account}
                          </span>
                          <span
                            className="text-sm font-semibold"
                            style={{
                              color:
                                wallet.balance >= 0
                                  ? "var(--color-success)"
                                  : "var(--color-destructive)",
                            }}
                          >
                            {valuesHidden
                              ? maskValue(formattedBalance)
                              : formattedBalance}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
        );
      })()}

      {/* Top Spending */}
      <TopSpendingSection
        transactions={transactions}
        valuesHidden={valuesHidden}
      />

      {/* Monthly Report */}
      {currentMonthReport && (
        <MonthlyReportSection
          report={currentMonthReport}
          valuesHidden={valuesHidden}
        />
      )}

      {/* Spending Insights */}
      <BottleneckAlerts bottlenecks={bottlenecks} valuesHidden={valuesHidden} />

      {/* Main Visualizations */}
      <Tabs defaultValue="overview" className="space-y-3 sm:space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="overview" className="text-xs sm:text-sm">
            Overview
          </TabsTrigger>
          <TabsTrigger value="monthly" className="text-xs sm:text-sm">
            Monthly
          </TabsTrigger>
          <TabsTrigger value="categories" className="text-xs sm:text-sm">
            Categories
          </TabsTrigger>
          <TabsTrigger value="transactions" className="text-xs sm:text-sm">
            Transactions
          </TabsTrigger>
          <TabsTrigger value="reports" className="text-xs sm:text-sm">
            Reports
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-3 sm:space-y-4">
          <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                <CardTitle className="text-base sm:text-lg font-heading text-foreground">
                  Spending by Category
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 pt-0">
                <CategoryPieChart
                  data={categorySpending}
                  valuesHidden={valuesHidden}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                <CardTitle className="text-base sm:text-lg font-heading text-foreground">
                  Monthly Trend
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 pt-0">
                <MonthlyTrendChart
                  data={monthlyAnalysis}
                  valuesHidden={valuesHidden}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="monthly">
          <Card>
            <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
              <CardTitle className="text-base sm:text-lg font-heading text-foreground">
                Monthly Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 pt-0">
              <MonthlyTrendChart
                data={monthlyAnalysis}
                valuesHidden={valuesHidden}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card>
            <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
              <CardTitle className="text-base sm:text-lg font-heading text-foreground">
                Category Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 pt-0">
              <CategoryPieChart
                data={categorySpending}
                valuesHidden={valuesHidden}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
              <CardTitle className="text-base sm:text-lg font-heading text-foreground">
                All Transactions
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 pt-0">
              <TransactionList
                transactions={transactions}
                valuesHidden={valuesHidden}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <ReportsSection
            transactions={transactions}
            valuesHidden={valuesHidden}
          />
        </TabsContent>
      </Tabs>
        </>
      ) : (
        emptyActivityContent ?? (
          <Card>
            <CardContent className="p-4 sm:p-6">
              <p className="font-medium text-foreground">
                No transactions match the current filters.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Clear a filter to return to your financial analysis.
              </p>
            </CardContent>
          </Card>
        )
      )}
    </div>
  );
}
