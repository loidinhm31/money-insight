import { describe, expect, it } from "vitest";
import type { QuickPattern } from "../../lib";
import type { Account, Category, Transaction } from "../../types";
import {
  getAllowedCategories,
  getFormQuickPatterns,
  getQuickPatternFormValues,
  getSuggestedPatternAmount,
  isKnownCategory,
  isQuickPatternActive,
} from "./transaction-form-helpers";

const categories = [
  { id: "expense-1", name: "Food", isExpense: true },
  { id: "expense-2", name: "Transport", isExpense: true },
  { id: "income-1", name: "Salary", isExpense: false },
] as const;

describe("transaction-form-helpers", () => {
  it("shows only expense categories for expense transactions", () => {
    expect(getAllowedCategories([...categories] as any, true).map((category) => category.name)).toEqual([
      "Food",
      "Transport",
    ]);
  });

  it("shows only income categories for income transactions", () => {
    expect(getAllowedCategories([...categories] as any, false).map((category) => category.name)).toEqual([
      "Salary",
    ]);
  });

  it("keeps a mismatched saved category available while editing a legacy transaction", () => {
    expect(
      getAllowedCategories([...categories] as any, true, "Salary").map((category) => category.name),
    ).toEqual(["Food", "Transport", "Salary"]);
  });

  it("rejects unknown category names", () => {
    expect(isKnownCategory([...categories] as any, "Unknown")).toBe(false);
    expect(isKnownCategory([...categories] as any, "Salary")).toBe(true);
  });
});

const patternNow = new Date(2026, 11, 4, 9, 0, 0);

const patternCategories: Category[] = [
  { id: "c1", name: "Food", isExpense: true, syncVersion: 1, syncedAt: null },
  { id: "c2", name: "Salary", isExpense: false, syncVersion: 1, syncedAt: null },
];

const patternAccounts: Account[] = [
  {
    id: "a1",
    name: "Cash",
    initialBalance: 0,
    currency: "VND",
    createdAt: "2026-12-01T00:00:00",
    updatedAt: "2026-12-01T00:00:00",
    syncVersion: 1,
    syncedAt: null,
  },
];

function makeTx(id: string, overrides: Partial<Transaction> = {}): Transaction {
  return {
    id,
    source: "manual",
    note: "Morning Coffee",
    amount: -45000,
    category: "Food",
    account: "Cash",
    currency: "VND",
    date: "2026-12-03",
    excludeReport: false,
    expense: 45000,
    income: 0,
    yearMonth: "2026-12",
    year: 2026,
    month: 12,
    createdAt: "2026-12-03T09:00:00",
    updatedAt: "2026-12-03T09:00:00",
    syncVersion: 1,
    syncedAt: null,
    ...overrides,
  };
}

const samplePattern: QuickPattern = {
  id: "expense|Food|Cash|VND|morning coffee",
  isExpense: true,
  category: "Food",
  account: "Cash",
  currency: "VND",
  note: "Morning Coffee",
  suggestedAmount: 45000,
  occurrenceCount: 3,
  score: 2.9,
  lastUsedDate: "2026-12-03",
};

describe("quick-pattern form helpers", () => {
  it("gates quick patterns to add mode and returns empty array in edit mode", () => {
    const transactions = [makeTx("t1"), makeTx("t2"), makeTx("t3")];
    const input = {
      transactions,
      categories: patternCategories,
      accounts: patternAccounts,
      isExpense: true,
      now: patternNow,
    };

    expect(getFormQuickPatterns("edit", input)).toEqual({ primary: [], more: [] });
    const { primary: addPatterns, more } = getFormQuickPatterns("add", input);
    expect(more).toEqual([]);
    expect(addPatterns).toHaveLength(1);
    expect(addPatterns[0]).toMatchObject({
      category: "Food",
      account: "Cash",
      currency: "VND",
      note: "Morning Coffee",
      suggestedAmount: 45000,
    });
  });

  it("maps pattern tap values with formatted amount, empty-string fallbacks, and no date/direction/submit keys", () => {
    const withValues = getQuickPatternFormValues(samplePattern);
    expect(withValues).toEqual({
      category: "Food",
      account: "Cash",
      currency: "VND",
      note: "Morning Coffee",
      amount: "45,000",
    });
    expect(Object.keys(withValues).sort()).toEqual([
      "account",
      "amount",
      "category",
      "currency",
      "note",
    ]);

    const withoutOptionalFields = getQuickPatternFormValues({
      ...samplePattern,
      note: undefined,
      suggestedAmount: undefined,
    });
    expect(withoutOptionalFields).toEqual({
      category: "Food",
      account: "Cash",
      currency: "VND",
      note: "",
      amount: "",
    });
    expect(getSuggestedPatternAmount(samplePattern)).toBe(45000);
    expect(getSuggestedPatternAmount({ ...samplePattern, suggestedAmount: 0 })).toBeUndefined();
    expect(getSuggestedPatternAmount({ ...samplePattern, suggestedAmount: -100 })).toBeUndefined();
  });

  it("matches active pattern using category, account, currency, and normalized note", () => {
    expect(
      isQuickPatternActive(samplePattern, {
        category: "Food",
        account: "Cash",
        currency: "VND",
        note: "  morning   coffee ",
      }),
    ).toBe(true);

    expect(
      isQuickPatternActive(
        { ...samplePattern, note: undefined },
        { category: "Food", account: "Cash", currency: "VND", note: "   " },
      ),
    ).toBe(true);

    expect(
      isQuickPatternActive(samplePattern, {
        category: "Transport",
        account: "Cash",
        currency: "VND",
        note: "Morning Coffee",
      }),
    ).toBe(false);

    expect(
      isQuickPatternActive(samplePattern, {
        category: "Food",
        account: "Bank",
        currency: "VND",
        note: "Morning Coffee",
      }),
    ).toBe(false);

    expect(
      isQuickPatternActive(samplePattern, {
        category: "Food",
        account: "Cash",
        currency: "USD",
        note: "Morning Coffee",
      }),
    ).toBe(false);

    expect(
      isQuickPatternActive(samplePattern, {
        category: "Food",
        account: "Cash",
        currency: "VND",
        note: "",
      }),
    ).toBe(false);
  });
});
