import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatCurrency, type NetSavingsDebtBreakdown } from "../../lib";
import {
  formatNetSavingsSubtitle,
  formatSignedCurrency,
  NetSavingsDebtPopover,
  NetSavingsDebtPopoverBody,
} from "./net-savings-debt-popover";

const sampleBreakdown: NetSavingsDebtBreakdown = {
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

const emptyBreakdown: NetSavingsDebtBreakdown = {
  ...sampleBreakdown,
  payableNetFlow: 0,
  receivableNetFlow: 0,
  debtNetImpact: 0,
  debtIncome: 0,
  debtExpense: 0,
  netSavingsWithDebt: 4_000_000,
  netSavingsWithoutDebt: 4_000_000,
  debtTransactionCount: 0,
};

describe("formatSignedCurrency", () => {
  it("prefixes positive values, preserves negative signs, and normalizes zero and sub-unit values", () => {
    expect(formatSignedCurrency(500_000)).toBe(`+${formatCurrency(500_000)}`);
    expect(formatSignedCurrency(-250_000)).toBe(formatCurrency(-250_000));
    expect(formatSignedCurrency(0)).toBe(formatCurrency(0));
    expect(formatSignedCurrency(-0)).toBe(formatCurrency(0));
    expect(formatSignedCurrency(0.4)).toBe(formatCurrency(0));
    expect(formatSignedCurrency(-0.4)).toBe(formatCurrency(0));
  });
});

describe("formatNetSavingsSubtitle", () => {
  it("shows mode and signed debt impact when debt transactions exist", () => {
    expect(formatNetSavingsSubtitle(true, sampleBreakdown, false)).toBe(
      `Incl. debt • Debt: +${formatCurrency(1_500_000)}`,
    );
    expect(
      formatNetSavingsSubtitle(
        false,
        { ...sampleBreakdown, debtNetImpact: -750_000 },
        false,
      ),
    ).toBe(`Excl. debt • Debt: ${formatCurrency(-750_000)}`);
  });

  it("masks debt impact with •••• without leaking sign or digits", () => {
    const maskedOn = formatNetSavingsSubtitle(true, sampleBreakdown, true);
    const maskedOff = formatNetSavingsSubtitle(
      false,
      { ...sampleBreakdown, debtNetImpact: -750_000 },
      true,
    );
    expect(maskedOn).toBe("Incl. debt • Debt: ••••");
    expect(maskedOff).toBe("Excl. debt • Debt: ••••");
    expect(maskedOn).not.toContain("+");
    expect(maskedOff).not.toContain("-");
  });

  it("omits debt suffix when period has no debt transactions or breakdown is null", () => {
    expect(formatNetSavingsSubtitle(true, emptyBreakdown, false)).toBe("Incl. debt");
    expect(formatNetSavingsSubtitle(false, null, false)).toBe("Excl. debt");
    expect(formatNetSavingsSubtitle(true, emptyBreakdown, true)).toBe("Incl. debt");
  });
});

describe("NetSavingsDebtPopover", () => {
  it("renders accessible trigger attributes reflecting included and excluded states", () => {
    const onMarkup = renderToStaticMarkup(
      <NetSavingsDebtPopover includeDebtInNetSavings breakdown={sampleBreakdown} valuesHidden={false} />,
    );
    const offMarkup = renderToStaticMarkup(
      <NetSavingsDebtPopover includeDebtInNetSavings={false} breakdown={sampleBreakdown} valuesHidden={false} />,
    );
    expect(onMarkup).toContain('type="button"');
    expect(onMarkup).toContain('aria-label="Configure debt in Net Savings (currently included)"');
    expect(offMarkup).toContain('type="button"');
    expect(offMarkup).toContain('aria-label="Configure debt in Net Savings (currently excluded)"');
    expect(offMarkup).toContain("var(--color-primary)");
    expect(offMarkup).toContain("h-5 w-5 items-center justify-center rounded-full");
    expect(offMarkup).toContain("min-w-11");
    expect(onMarkup).not.toContain("dark:");
    expect(offMarkup).not.toContain("dark:");
  });
});

describe("NetSavingsDebtPopoverBody", () => {
  it("renders checked checkbox and breakdown rows when ON", () => {
    const markup = renderToStaticMarkup(
      <NetSavingsDebtPopoverBody includeDebtInNetSavings breakdown={sampleBreakdown} valuesHidden={false} />,
    );
    expect(markup).toContain('type="checkbox"');
    expect(markup).toContain("checked");
    expect(markup).toContain("Include debt in Net Savings");
    expect(markup).toContain("Count Payable &amp; Receivable debt transactions in Net Savings and Savings Rate.");
    expect(markup).toContain("Payable net");
    expect(markup).toContain(`+${formatCurrency(2_000_000)}`);
    expect(markup).toContain("Receivable net");
    expect(markup).toContain(formatCurrency(-500_000));
    expect(markup).toContain("Net Savings (incl. debt)");
    expect(markup).toContain(formatCurrency(5_500_000));
    expect(markup).toContain("Net Savings (excl. debt)");
    expect(markup).toContain(formatCurrency(4_000_000));
    expect(markup).not.toContain("No debt transactions in the current period.");
    expect(markup).not.toContain("dark:");
  });

  it("renders unchecked checkbox and highlights excluded row when OFF", () => {
    const markup = renderToStaticMarkup(
      <NetSavingsDebtPopoverBody includeDebtInNetSavings={false} breakdown={sampleBreakdown} valuesHidden={false} />,
    );
    expect(markup).toContain('type="checkbox"');
    expect(markup).not.toContain("checked=");
    expect(markup).not.toContain('checked=""');
    expect(markup).toContain("Net Savings (excl. debt)");
    expect(markup).toContain("hover:bg-secondary/60");
    expect(markup).toMatch(
      /aria-current="true"[^>]*><span>Net Savings \(excl\. debt\)<\/span>/,
    );
    expect(markup).not.toMatch(
      /aria-current="true"[^>]*><span>Net Savings \(incl\. debt\)<\/span>/,
    );
    expect(markup).not.toContain("dark:");
  });

  it("masks all numeric breakdown values when valuesHidden is true", () => {
    const markup = renderToStaticMarkup(
      <NetSavingsDebtPopoverBody includeDebtInNetSavings breakdown={sampleBreakdown} valuesHidden />,
    );
    expect(markup.match(/••••/g)?.length).toBe(4);
    expect(markup).not.toContain("2.000.000");
    expect(markup).not.toContain("500.000");
    expect(markup).not.toContain("5.500.000");
    expect(markup).not.toContain("4.000.000");
    expect(markup).not.toContain("var(--color-success)");
    expect(markup).not.toContain("var(--color-destructive)");
  });

  it("shows empty-period note when there are no debt transactions", () => {
    const zeroMarkup = renderToStaticMarkup(
      <NetSavingsDebtPopoverBody includeDebtInNetSavings breakdown={emptyBreakdown} valuesHidden={false} />,
    );
    const nullMarkup = renderToStaticMarkup(
      <NetSavingsDebtPopoverBody includeDebtInNetSavings={false} breakdown={null} valuesHidden={false} />,
    );
    expect(zeroMarkup).toContain("No debt transactions in the current period.");
    expect(nullMarkup).toContain("No debt transactions in the current period.");
  });
});
