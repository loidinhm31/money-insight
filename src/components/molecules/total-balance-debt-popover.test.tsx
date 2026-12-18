import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatCurrency, type TotalBalanceDebtBreakdown } from "../../lib";
import {
  formatTotalBalanceSubtitle,
  TotalBalanceDebtPopover,
  TotalBalanceDebtPopoverBody,
} from "./total-balance-debt-popover";

const sampleBreakdown: TotalBalanceDebtBreakdown = {
  includeDebtInTotalBalance: true,
  totalBalanceWithDebt: 8_500_000,
  totalBalanceWithoutDebt: 7_000_000,
  activeTotalBalance: 8_500_000,
  payableNetFlow: 2_000_000,
  receivableNetFlow: -500_000,
  debtNetImpact: 1_500_000,
  debtTransactionCount: 2,
};

const emptyBreakdown: TotalBalanceDebtBreakdown = {
  ...sampleBreakdown,
  totalBalanceWithoutDebt: 8_500_000,
  payableNetFlow: 0,
  receivableNetFlow: 0,
  debtNetImpact: 0,
  debtTransactionCount: 0,
};

describe("formatTotalBalanceSubtitle", () => {
  it("shows mode and signed debt impact when debt transactions exist", () => {
    expect(formatTotalBalanceSubtitle(true, sampleBreakdown, false)).toBe(
      `Incl. debt • Debt: +${formatCurrency(1_500_000)}`,
    );
    expect(
      formatTotalBalanceSubtitle(
        false,
        { ...sampleBreakdown, debtNetImpact: -500_000 },
        false,
      ),
    ).toBe(`Excl. debt • Debt: ${formatCurrency(-500_000)}`);
  });

  it("masks debt impact when valuesHidden is true and omits suffix when no debt", () => {
    expect(formatTotalBalanceSubtitle(false, sampleBreakdown, true)).toBe(
      "Excl. debt • Debt: ••••",
    );
    expect(formatTotalBalanceSubtitle(true, emptyBreakdown, false)).toBe(
      "Incl. debt",
    );
    expect(formatTotalBalanceSubtitle(false, null, false)).toBe("Excl. debt");
  });
});

describe("TotalBalanceDebtPopover", () => {
  it("renders accessible trigger attributes for ON and OFF states without dark: classes", () => {
    const onMarkup = renderToStaticMarkup(
      <TotalBalanceDebtPopover
        includeDebtInTotalBalance
        breakdown={sampleBreakdown}
        valuesHidden={false}
      />,
    );
    const offMarkup = renderToStaticMarkup(
      <TotalBalanceDebtPopover
        includeDebtInTotalBalance={false}
        breakdown={sampleBreakdown}
        valuesHidden={false}
      />,
    );

    expect(onMarkup).toContain(
      'aria-label="Configure debt in Total Balance (currently included)"',
    );
    expect(offMarkup).toContain(
      'aria-label="Configure debt in Total Balance (currently excluded)"',
    );
    expect(offMarkup).toContain("var(--color-primary)");
    expect(onMarkup).not.toContain("dark:");
    expect(offMarkup).not.toContain("dark:");
  });
});

describe("TotalBalanceDebtPopoverBody", () => {
  it("renders checked checkbox and Total Balance incl/excl breakdown when ON", () => {
    const markup = renderToStaticMarkup(
      <TotalBalanceDebtPopoverBody
        includeDebtInTotalBalance
        breakdown={sampleBreakdown}
        valuesHidden={false}
      />,
    );

    expect(markup).toContain("Include debt in Total Balance");
    expect(markup).toContain(
      "Count Payable &amp; Receivable debt cashflows in Total Balance. Individual wallets still show actual cash.",
    );
    expect(markup).toContain("Total Balance (incl. debt)");
    expect(markup).toContain(formatCurrency(8_500_000));
    expect(markup).toContain("Total Balance (excl. debt)");
    expect(markup).toContain(formatCurrency(7_000_000));
    expect(markup).toMatch(
      /aria-current="true"[^>]*><span>Total Balance \(incl\. debt\)<\/span>/,
    );
  });

  it("highlights excluded row when OFF and masks all values when hidden", () => {
    const offMarkup = renderToStaticMarkup(
      <TotalBalanceDebtPopoverBody
        includeDebtInTotalBalance={false}
        breakdown={sampleBreakdown}
        valuesHidden={false}
      />,
    );
    const maskedMarkup = renderToStaticMarkup(
      <TotalBalanceDebtPopoverBody
        includeDebtInTotalBalance={false}
        breakdown={sampleBreakdown}
        valuesHidden
      />,
    );

    expect(offMarkup).not.toContain("checked=");
    expect(offMarkup).toMatch(
      /aria-current="true"[^>]*><span>Total Balance \(excl\. debt\)<\/span>/,
    );
    expect(maskedMarkup.match(/••••/g)?.length).toBe(4);
    expect(maskedMarkup).not.toContain("8.500.000");
    expect(maskedMarkup).not.toContain("7.000.000");
    expect(maskedMarkup).not.toContain("var(--color-success)");
    expect(maskedMarkup).not.toContain("var(--color-destructive)");
  });

  it("shows empty note when no debt transactions exist across wallets", () => {
    const markup = renderToStaticMarkup(
      <TotalBalanceDebtPopoverBody
        includeDebtInTotalBalance
        breakdown={emptyBreakdown}
        valuesHidden={false}
      />,
    );
    expect(markup).toContain("No debt transactions across your wallets.");
  });
});
