import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  formatNumericInput,
  parseNumericInput,
  suggestAmountForCategory,
  suggestCategoryForAmount,
} from "../lib";
import type { Category, Transaction } from "../types";
import {
  QUICK_FILL_DEBOUNCE_MS,
  getQuickPatternAutoAmount,
  resolveAmountAfterCategoryChange,
  resolveCategoryAfterAmountInput,
  shouldClearAutoValueOnDirectionChange,
} from "../lib/transaction-quick-fill-helpers";

export interface UseTransactionQuickFillOptions {
  mode: "add" | "edit";
  amount: string;
  category: string;
  account: string;
  currency: string;
  isExpense: boolean;
  transactions: readonly Transaction[];
  categories: readonly Category[];
  setAmount: (value: string) => void;
  setCategory: (value: string) => void;
}

export interface UseTransactionQuickFillResult {
  handleCategoryChange: (nextCategory: string) => void;
  handleAmountChange: (rawValue: string) => void;
  handleDirectionChange: (nextIsExpense: boolean) => void;
  recordPatternFill: (formattedAmount: string) => void;
  resetQuickFill: () => void;
}

/**
 * Two-way quick-fill hook for TransactionForm (add mode only).
 * Tracks field ownership via refs so user-owned inputs are never overwritten.
 */
export function useTransactionQuickFill(
  options: UseTransactionQuickFillOptions,
): UseTransactionQuickFillResult {
  const latestRef = useRef(options);
  const lastAutoAmountRef = useRef<string | null>(null);
  const lastAutoCategoryRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Layout effect so event handlers and timers never read a stale render's values.
  useLayoutEffect(() => {
    latestRef.current = options;
  });

  const clearDebounceTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearDebounceTimer();
    };
  }, [clearDebounceTimer]);

  const resetQuickFill = useCallback(() => {
    clearDebounceTimer();
    lastAutoAmountRef.current = null;
    lastAutoCategoryRef.current = null;
  }, [clearDebounceTimer]);

  const recordPatternFill = useCallback(
    (formattedAmount: string) => {
      clearDebounceTimer();
      lastAutoCategoryRef.current = null;
      lastAutoAmountRef.current = getQuickPatternAutoAmount(formattedAmount);
    },
    [clearDebounceTimer],
  );

  const handleCategoryChange = useCallback(
    (nextCategory: string) => {
      const latest = latestRef.current;
      latest.setCategory(nextCategory);

      if (latest.mode !== "add") {
        return;
      }

      clearDebounceTimer();
      lastAutoCategoryRef.current = null;

      const suggestedAmount = suggestAmountForCategory({
        transactions: latest.transactions,
        category: nextCategory,
        isExpense: latest.isExpense,
        currency: latest.currency,
        account: latest.account || undefined,
      });

      const resolution = resolveAmountAfterCategoryChange({
        currentAmount: latest.amount,
        lastAutoAmount: lastAutoAmountRef.current,
        suggestedAmount,
      });
      if (!resolution) {
        return;
      }

      lastAutoAmountRef.current = resolution.autoAmount;
      latest.setAmount(resolution.amount);
    },
    [clearDebounceTimer],
  );

  const handleAmountChange = useCallback(
    (rawValue: string) => {
      const formatted = formatNumericInput(rawValue);
      latestRef.current.setAmount(formatted);

      if (latestRef.current.mode !== "add") {
        return;
      }

      lastAutoAmountRef.current = null;
      clearDebounceTimer();

      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        const latest = latestRef.current;
        if (latest.mode !== "add") {
          return;
        }

        const parsed = parseNumericInput(formatted);
        const suggestedCategory =
          Number.isFinite(parsed) && parsed > 0
            ? suggestCategoryForAmount({
                transactions: latest.transactions,
                categories: latest.categories,
                amount: parsed,
                isExpense: latest.isExpense,
                currency: latest.currency,
              })
            : undefined;

        const resolution = resolveCategoryAfterAmountInput({
          currentCategory: latest.category,
          lastAutoCategory: lastAutoCategoryRef.current,
          suggestedCategory,
        });
        if (!resolution) {
          return;
        }

        lastAutoCategoryRef.current = resolution.autoCategory;
        latest.setCategory(resolution.category);
      }, QUICK_FILL_DEBOUNCE_MS);
    },
    [clearDebounceTimer],
  );

  /** Clear auto-filled category/amount left over from the other direction (user values are kept). */
  const handleDirectionChange = useCallback((nextIsExpense: boolean) => {
    const latest = latestRef.current;
    if (latest.mode !== "add") {
      return;
    }
    const directions = { previousIsExpense: latest.isExpense, nextIsExpense };

    if (
      shouldClearAutoValueOnDirectionChange({
        currentValue: latest.category,
        lastAutoValue: lastAutoCategoryRef.current,
        ...directions,
      })
    ) {
      lastAutoCategoryRef.current = null;
      latest.setCategory("");
    }
    if (
      shouldClearAutoValueOnDirectionChange({
        currentValue: latest.amount,
        lastAutoValue: lastAutoAmountRef.current,
        ...directions,
      })
    ) {
      lastAutoAmountRef.current = null;
      latest.setAmount("");
    }
  }, []);

  return {
    handleCategoryChange,
    handleAmountChange,
    handleDirectionChange,
    recordPatternFill,
    resetQuickFill,
  };
}
