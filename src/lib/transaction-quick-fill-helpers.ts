import { formatNumericInput } from "./utils";

export const QUICK_FILL_DEBOUNCE_MS = 400;

export interface ResolveAmountAfterCategoryChangeInput {
    currentAmount: string;
    lastAutoAmount: string | null;
    suggestedAmount: number | undefined;
}

export interface AmountQuickFillResolution {
    amount: string;
    autoAmount: string | null;
}

export interface ResolveCategoryAfterAmountInput {
    currentCategory: string;
    lastAutoCategory: string | null;
    suggestedCategory: string | undefined;
}

export interface CategoryQuickFillResolution {
    category: string;
    autoCategory: string | null;
}

/**
 * Resolve the amount field update after a manual category selection.
 * Returns null when the amount is user-owned or nothing needs to change.
 */
export function resolveAmountAfterCategoryChange(
    input: ResolveAmountAfterCategoryChangeInput,
): AmountQuickFillResolution | null {
    const { currentAmount, lastAutoAmount, suggestedAmount } = input;
    const isEmpty = currentAmount.trim() === "";
    const isAutoFilled = lastAutoAmount !== null && currentAmount === lastAutoAmount;

    if (!isEmpty && !isAutoFilled) {
        return null;
    }

    if (typeof suggestedAmount === "number" && Number.isFinite(suggestedAmount) && suggestedAmount > 0) {
        const formatted = formatNumericInput(String(suggestedAmount));
        return { amount: formatted, autoAmount: formatted };
    }

    if (!isEmpty && isAutoFilled) {
        return { amount: "", autoAmount: null };
    }

    return null;
}

/**
 * Resolve the category field update after a debounced user-typed amount.
 * Returns null when the category is user-owned or nothing needs to change.
 */
export function resolveCategoryAfterAmountInput(
    input: ResolveCategoryAfterAmountInput,
): CategoryQuickFillResolution | null {
    const { currentCategory, lastAutoCategory, suggestedCategory } = input;
    const isEmpty = currentCategory.trim() === "";
    const isAutoFilled = lastAutoCategory !== null && currentCategory === lastAutoCategory;

    if (!isEmpty && !isAutoFilled) {
        return null;
    }

    const normalizedSuggestion = suggestedCategory?.trim() ? suggestedCategory : undefined;
    if (normalizedSuggestion) {
        return {
            category: normalizedSuggestion,
            autoCategory: normalizedSuggestion,
        };
    }

    if (!isEmpty && isAutoFilled) {
        return { category: "", autoCategory: null };
    }

    return null;
}

/**
 * Whether toggling expense/income must clear a field (category or amount): only when the
 * direction actually changes and the field still holds the value quick-fill put there.
 */
export function shouldClearAutoValueOnDirectionChange(input: {
    currentValue: string;
    lastAutoValue: string | null;
    previousIsExpense: boolean;
    nextIsExpense: boolean;
}): boolean {
    const { currentValue, lastAutoValue, previousIsExpense, nextIsExpense } = input;
    return (
        previousIsExpense !== nextIsExpense &&
        lastAutoValue !== null &&
        currentValue !== "" &&
        currentValue === lastAutoValue
    );
}

/**
 * Whether the quick-add "More" section is open. An explicit More/Less click wins;
 * until then it opens by itself while it holds the active pattern.
 */
export function resolveQuickPatternMoreExpanded(userChoice: boolean | null, hasActiveInMore: boolean): boolean {
    return userChoice ?? hasActiveInMore;
}

/** Return the auto-amount ownership marker for a tapped quick-pattern chip. */
export function getQuickPatternAutoAmount(formattedAmount: string): string | null {
    return formattedAmount.trim() ? formattedAmount : null;
}
