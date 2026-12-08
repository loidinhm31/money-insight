import { describe, expect, it } from "vitest";
import { formatNumericInput, parseNumericInput } from "./utils";
import { suggestAmountForCategory, suggestCategoryForAmount } from "./transaction-quick-fill-suggestions";
import type { Category, Transaction } from "../types";
import {
    QUICK_FILL_DEBOUNCE_MS,
    getQuickPatternAutoAmount,
    resolveAmountAfterCategoryChange,
    resolveCategoryAfterAmountInput,
    resolveQuickPatternMoreExpanded,
    shouldClearAutoValueOnDirectionChange,
} from "./transaction-quick-fill-helpers";

const FIXED_NOW = new Date(2026, 11, 8, 10, 0, 0);

function makeTx(id: string, overrides: Partial<Transaction> = {}): Transaction {
    const amount = overrides.amount ?? -50000;
    const date = overrides.date ?? "2026-12-05";
    return {
        id,
        source: "manual",
        note: "",
        amount,
        category: "Mortgage",
        account: "Bank",
        currency: "VND",
        date,
        excludeReport: false,
        expense: amount < 0 ? Math.abs(amount) : 0,
        income: amount > 0 ? amount : 0,
        yearMonth: date.slice(0, 7),
        year: Number(date.slice(0, 4)),
        month: Number(date.slice(5, 7)),
        createdAt: `${date}T09:00:00`,
        updatedAt: `${date}T09:00:00`,
        syncVersion: 1,
        syncedAt: null,
        ...overrides,
    };
}

const categories: Category[] = [
    { id: "c-mortgage", name: "Mortgage", isExpense: true, syncVersion: 1, syncedAt: null },
    { id: "c-food", name: "Food", isExpense: true, syncVersion: 1, syncedAt: null },
    { id: "c-gym", name: "Gym", isExpense: true, syncVersion: 1, syncedAt: null },
    { id: "c-salary", name: "Salary", isExpense: false, syncVersion: 1, syncedAt: null },
];

describe("resolveAmountAfterCategoryChange", () => {
    it("fills an empty amount with formatted suggestion and marks it auto-filled", () => {
        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "",
                lastAutoAmount: null,
                suggestedAmount: 3500000,
            }),
        ).toEqual({
            amount: "3,500,000",
            autoAmount: "3,500,000",
        });
    });

    it("replaces an auto-filled amount when a second category suggests a different amount", () => {
        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "3,500,000",
                lastAutoAmount: "3,500,000",
                suggestedAmount: 45000,
            }),
        ).toEqual({
            amount: "45,000",
            autoAmount: "45,000",
        });
    });

    it("never overwrites a user-typed amount or a user-edited auto-filled amount", () => {
        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "120,000",
                lastAutoAmount: null,
                suggestedAmount: 3500000,
            }),
        ).toBeNull();

        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "3,400,000",
                lastAutoAmount: "3,500,000",
                suggestedAmount: 45000,
            }),
        ).toBeNull();
    });

    it("clears an auto-filled amount when the newly picked category has no suggestion", () => {
        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "3,500,000",
                lastAutoAmount: "3,500,000",
                suggestedAmount: undefined,
            }),
        ).toEqual({
            amount: "",
            autoAmount: null,
        });
    });

    it("returns null when amount is empty and there is no valid suggestion", () => {
        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "",
                lastAutoAmount: null,
                suggestedAmount: undefined,
            }),
        ).toBeNull();

        expect(
            resolveAmountAfterCategoryChange({
                currentAmount: "",
                lastAutoAmount: null,
                suggestedAmount: 0,
            }),
        ).toBeNull();
    });
});

describe("resolveCategoryAfterAmountInput", () => {
    it("fills an empty category when a debounced amount produces an unambiguous suggestion", () => {
        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "",
                lastAutoCategory: null,
                suggestedCategory: "Mortgage",
            }),
        ).toEqual({
            category: "Mortgage",
            autoCategory: "Mortgage",
        });
    });

    it("replaces an auto-filled category when another typed amount produces a new suggestion", () => {
        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "Mortgage",
                lastAutoCategory: "Mortgage",
                suggestedCategory: "Food",
            }),
        ).toEqual({
            category: "Food",
            autoCategory: "Food",
        });
    });

    it("never overwrites a user-picked category or a user-changed auto-filled category", () => {
        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "Food",
                lastAutoCategory: null,
                suggestedCategory: "Mortgage",
            }),
        ).toBeNull();

        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "Food",
                lastAutoCategory: "Mortgage",
                suggestedCategory: "Gym",
            }),
        ).toBeNull();
    });

    it("clears an auto-filled category when the typed amount has no suggestion", () => {
        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "Mortgage",
                lastAutoCategory: "Mortgage",
                suggestedCategory: undefined,
            }),
        ).toEqual({
            category: "",
            autoCategory: null,
        });
    });

    it("returns null when category is empty and there is no suggestion", () => {
        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "",
                lastAutoCategory: null,
                suggestedCategory: undefined,
            }),
        ).toBeNull();

        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "",
                lastAutoCategory: null,
                suggestedCategory: "   ",
            }),
        ).toBeNull();
    });
});

describe("quick-fill configuration & pattern helpers", () => {
    it("uses 400ms debounce and records pattern chip amount ownership only when non-empty", () => {
        expect(QUICK_FILL_DEBOUNCE_MS).toBe(400);
        expect(getQuickPatternAutoAmount("45,000")).toBe("45,000");
        expect(getQuickPatternAutoAmount("")).toBeNull();
    });
});

describe("two-way quick-fill integration with Mortgage 3.3M -> 3.5M fixture", () => {
    const mortgageHistory: Transaction[] = [
        ...["2026-01-05", "2026-02-05", "2026-03-05", "2026-04-05", "2026-05-05", "2026-06-05", "2026-07-05"].map(
            (date, idx) =>
                makeTx(`m-old-${idx}`, {
                    category: "Mortgage",
                    amount: -3300000,
                    date,
                }),
        ),
        ...["2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05", "2026-12-05"].map((date, idx) =>
            makeTx(`m-new-${idx}`, {
                category: "Mortgage",
                amount: -3500000,
                date,
            }),
        ),
    ];

    it("auto-fills 3,500,000 on Mortgage pick, clears on Gym pick, and auto-fills Mortgage on 3500000 input", () => {
        // (a) Category -> Amount
        const suggestedAmount = suggestAmountForCategory({
            transactions: mortgageHistory,
            category: "Mortgage",
            isExpense: true,
            currency: "VND",
            account: "Bank",
            now: FIXED_NOW,
        });
        expect(suggestedAmount).toBe(3500000);

        const step1 = resolveAmountAfterCategoryChange({
            currentAmount: "",
            lastAutoAmount: null,
            suggestedAmount,
        });
        expect(step1).toEqual({
            amount: "3,500,000",
            autoAmount: "3,500,000",
        });

        // Picking a second category with no history clears the auto-filled amount
        const gymAmount = suggestAmountForCategory({
            transactions: mortgageHistory,
            category: "Gym",
            isExpense: true,
            currency: "VND",
            account: "Bank",
            now: FIXED_NOW,
        });
        expect(gymAmount).toBeUndefined();

        const step2 = resolveAmountAfterCategoryChange({
            currentAmount: step1!.amount,
            lastAutoAmount: step1!.autoAmount,
            suggestedAmount: gymAmount,
        });
        expect(step2).toEqual({
            amount: "",
            autoAmount: null,
        });

        // (b) Amount -> Category
        const typedFormatted = formatNumericInput("3500000");
        expect(typedFormatted).toBe("3,500,000");
        const suggestedCategory = suggestCategoryForAmount({
            transactions: mortgageHistory,
            categories,
            amount: parseNumericInput(typedFormatted),
            isExpense: true,
            currency: "VND",
            now: FIXED_NOW,
        });
        expect(suggestedCategory).toBe("Mortgage");

        const step3 = resolveCategoryAfterAmountInput({
            currentCategory: "",
            lastAutoCategory: null,
            suggestedCategory,
        });
        expect(step3).toEqual({
            category: "Mortgage",
            autoCategory: "Mortgage",
        });

        // User-picked category ("Food") is never overwritten by typing 3500000
        expect(
            resolveCategoryAfterAmountInput({
                currentCategory: "Food",
                lastAutoCategory: null,
                suggestedCategory,
            }),
        ).toBeNull();
    });
});

describe("shouldClearAutoValueOnDirectionChange", () => {
    const base = {
        currentValue: "Mortgage",
        lastAutoValue: "Mortgage",
        previousIsExpense: true,
        nextIsExpense: false,
    };

    it("clears an auto-filled category or amount when direction flips", () => {
        expect(shouldClearAutoValueOnDirectionChange(base)).toBe(true);
        expect(
            shouldClearAutoValueOnDirectionChange({ ...base, currentValue: "3,500,000", lastAutoValue: "3,500,000" }),
        ).toBe(true);
    });

    it("keeps user-owned values", () => {
        expect(shouldClearAutoValueOnDirectionChange({ ...base, lastAutoValue: null })).toBe(false);
        expect(shouldClearAutoValueOnDirectionChange({ ...base, currentValue: "Rent" })).toBe(false);
        expect(
            shouldClearAutoValueOnDirectionChange({ ...base, currentValue: "3,600,000", lastAutoValue: "3,500,000" }),
        ).toBe(false);
    });

    it("does nothing when the same direction is re-selected or the field is empty", () => {
        expect(shouldClearAutoValueOnDirectionChange({ ...base, nextIsExpense: true })).toBe(false);
        expect(shouldClearAutoValueOnDirectionChange({ ...base, currentValue: "" })).toBe(false);
    });
});

describe("resolveQuickPatternMoreExpanded", () => {
    it("opens by itself only when More holds the active pattern", () => {
        expect(resolveQuickPatternMoreExpanded(null, true)).toBe(true);
        expect(resolveQuickPatternMoreExpanded(null, false)).toBe(false);
    });

    it("lets an explicit Less or More click win over the active pattern", () => {
        expect(resolveQuickPatternMoreExpanded(false, true)).toBe(false);
        expect(resolveQuickPatternMoreExpanded(true, false)).toBe(true);
    });
});
