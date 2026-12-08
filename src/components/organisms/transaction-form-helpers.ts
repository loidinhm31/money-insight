import type { Category } from "../../types";
import {
  deriveQuickPatternGroups,
  formatNumericInput,
  normalizeQuickPatternNote,
  type DeriveQuickPatternsInput,
  type QuickPattern,
  type QuickPatternGroups,
} from "../../lib";

export function getAllowedCategories(
  categories: Category[],
  isExpense: boolean,
  selectedCategory?: string,
): Category[] {
  const filtered = categories.filter((category) => category.isExpense === isExpense);

  if (!selectedCategory?.trim()) {
    return filtered;
  }

  const selected = categories.find((category) => category.name === selectedCategory);
  if (!selected || filtered.some((category) => category.name === selectedCategory)) {
    return filtered;
  }

  return [...filtered, selected];
}

export function isKnownCategory(categories: Category[], categoryName: string): boolean {
  return categories.some((category) => category.name === categoryName);
}

export interface QuickPatternFormValues {
  category: string;
  account: string;
  currency: string;
  note: string;
  amount: string;
}

export interface QuickPatternActiveState {
  category: string;
  account: string;
  currency: string;
  note: string;
}

const EMPTY_QUICK_PATTERN_GROUPS: QuickPatternGroups = {
  primary: [],
  more: [],
};

/** Return derived quick-pattern groups in add mode only; edit mode never shows chips. */
export function getFormQuickPatterns(
  mode: "add" | "edit",
  input: DeriveQuickPatternsInput,
): QuickPatternGroups {
  return mode === "add"
    ? deriveQuickPatternGroups(input)
    : EMPTY_QUICK_PATTERN_GROUPS;
}

/** Return a positive finite suggested amount for a quick pattern, or undefined. */
export function getSuggestedPatternAmount(
  pattern: QuickPattern,
): number | undefined {
  return typeof pattern.suggestedAmount === "number" &&
    Number.isFinite(pattern.suggestedAmount) &&
    pattern.suggestedAmount > 0
    ? pattern.suggestedAmount
    : undefined;
}

/** Build form field updates for a tapped quick pattern without date, direction, or submit state. */
export function getQuickPatternFormValues(
  pattern: QuickPattern,
): QuickPatternFormValues {
  const suggestedAmount = getSuggestedPatternAmount(pattern);
  return {
    category: pattern.category,
    account: pattern.account,
    currency: pattern.currency,
    note: pattern.note ?? "",
    amount: suggestedAmount ? formatNumericInput(String(suggestedAmount)) : "",
  };
}

/** Check whether the current form fields match a quick pattern (normalized note comparison). */
export function isQuickPatternActive(
  pattern: QuickPattern,
  current: QuickPatternActiveState,
): boolean {
  return (
    pattern.category === current.category &&
    pattern.account === current.account &&
    pattern.currency === current.currency &&
    normalizeQuickPatternNote(current.note) ===
      normalizeQuickPatternNote(pattern.note ?? "")
  );
}
