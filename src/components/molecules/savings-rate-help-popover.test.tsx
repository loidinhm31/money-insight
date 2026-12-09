import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatCurrency } from "../../lib";
import {
  SavingsRateHelpPopover,
  SavingsRateHelpPopoverBody,
} from "./savings-rate-help-popover";

describe("SavingsRateHelpPopover", () => {
  it("renders accessible CircleHelp trigger with zero dark: classes", () => {
    const markup = renderToStaticMarkup(
      <SavingsRateHelpPopover
        includeDebtInNetSavings
        netSavings={5_500_000}
        incomeBase={12_000_000}
        savingsRate={45.8}
        valuesHidden={false}
      />,
    );

    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-label="Show savings rate calculation"');
    expect(markup).not.toContain("dark:");
  });
});

describe("SavingsRateHelpPopoverBody", () => {
  it("renders Total Income formula and arithmetic when debt is included", () => {
    const markup = renderToStaticMarkup(
      <SavingsRateHelpPopoverBody
        includeDebtInNetSavings
        netSavings={5_500_000}
        incomeBase={12_000_000}
        savingsRate={45.83}
        valuesHidden={false}
      />,
    );

    expect(markup).toContain(
      "Savings Rate = Net Savings / Total Income × 100",
    );
    expect(markup).toContain("Net Savings = Total Income - Total Expenses");
    expect(markup).toContain(
      `Current period: (${formatCurrency(5_500_000)} / ${formatCurrency(12_000_000)}) × 100 = 45.8%`,
    );
    expect(markup).toContain("If total income is 0, this card shows 0%.");
    expect(markup).not.toContain("Non-debt Income");
    expect(markup).not.toContain("dark:");
  });

  it("renders Non-debt Income formula and arithmetic when debt is excluded", () => {
    const markup = renderToStaticMarkup(
      <SavingsRateHelpPopoverBody
        includeDebtInNetSavings={false}
        netSavings={4_000_000}
        incomeBase={10_000_000}
        savingsRate={40}
        valuesHidden={false}
      />,
    );

    expect(markup).toContain(
      "Savings Rate = Net Savings / Non-debt Income × 100",
    );
    expect(markup).toContain(
      "Net Savings = Non-debt Income - Non-debt Expenses (excludes debt)",
    );
    expect(markup).toContain(
      `Current period: (${formatCurrency(4_000_000)} / ${formatCurrency(10_000_000)}) × 100 = 40.0%`,
    );
    expect(markup).toContain("If non-debt income is 0, this card shows 0%.");
    expect(markup).not.toContain("Total Income");
    expect(markup).not.toContain("dark:");
  });

  it("omits current-period numeric equation when valuesHidden is true or stats absent", () => {
    const hiddenMarkup = renderToStaticMarkup(
      <SavingsRateHelpPopoverBody
        includeDebtInNetSavings={false}
        netSavings={4_000_000}
        incomeBase={10_000_000}
        savingsRate={40}
        valuesHidden
      />,
    );
    const noStatsMarkup = renderToStaticMarkup(
      <SavingsRateHelpPopoverBody
        includeDebtInNetSavings
        netSavings={5_500_000}
        incomeBase={12_000_000}
        savingsRate={45.8}
        valuesHidden={false}
        hasStats={false}
      />,
    );

    expect(hiddenMarkup).not.toContain("Current period:");
    expect(hiddenMarkup).not.toContain("4.000.000");
    expect(hiddenMarkup).not.toContain("10.000.000");
    expect(hiddenMarkup).not.toContain("40.0%");
    expect(noStatsMarkup).not.toContain("Current period:");
  });
});
