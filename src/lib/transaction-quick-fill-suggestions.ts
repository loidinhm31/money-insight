import { SUPPORTED_CURRENCIES } from "../shared/constants";
import { BALANCE_ADJUSTMENT_CATEGORY, TRANSFER_CATEGORY } from "../shared/types";
import type { Category, Transaction } from "../types";
import { estimateSuggestedAmount } from "./transaction-quick-pattern-estimation";
import { diffCalendarDays, parseLocalIsoDate, recencyWeight } from "./transaction-quick-pattern-scoring";

/** Shared quick-pattern thresholds and recency parameters. */
export const QUICK_PATTERN_DEFAULTS = {
    windowDays: 365,
    maxRows: 2000,
    minBaseOccurrences: 2,
    minNoteOccurrences: 3,
    expenseHalfLifeDays: 30,
    incomeHalfLifeDays: 90,
    maxExpenseChips: 6,
    maxIncomeChips: 4,
    maxPerCategory: 2,
    /** Extra chips kept behind the collapsed "More" toggle (rendered only when expanded). */
    maxMoreChips: 12,
} as const;

const SUPPORTED_CURRENCY_SET = new Set<string>(SUPPORTED_CURRENCIES);
const UNAMBIGUOUS_CATEGORY_SHARE = 0.6;

/** Input for suggesting a typical positive amount given a selected category. */
export interface CategoryAmountSuggestionInput {
    transactions: readonly Transaction[];
    category: string;
    isExpense: boolean;
    currency: string;
    account?: string;
    now?: Date;
}

/** Input for suggesting an unambiguous category given a positive typed amount. */
export interface AmountCategorySuggestionInput {
    transactions: readonly Transaction[];
    categories: readonly Category[];
    amount: number;
    isExpense: boolean;
    currency: string;
    now?: Date;
}

/** Category-name fragments that mark a transfer (EN + VI), matched case-insensitively. */
const TRANSFER_CATEGORY_KEYWORDS = ["transfer", "chuyển khoản"] as const;

/**
 * True for transfer-like categories, including CSV-imported or manual rows that carry no transferId
 * (e.g. "Transfer", "Outgoing Transfer", "Chuyển khoản"). These are never recommended.
 */
export function isTransferLikeCategory(category: string): boolean {
    if (category === TRANSFER_CATEGORY) return true;
    const normalized = category.normalize("NFC").trim().toLowerCase();
    return TRANSFER_CATEGORY_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

/** Shared learning-corpus predicate (DRY with deriveQuickPatterns). */
export function isQuickPatternLearnableTransaction(tx: Transaction, isExpense: boolean): boolean {
    if (tx.source !== "manual" && tx.source !== "csv_import") return false;
    if (tx.transferId || tx.excludeReport === true || tx.category === BALANCE_ADJUSTMENT_CATEGORY) return false;
    if (isTransferLikeCategory(tx.category)) return false;
    if (!Number.isFinite(tx.amount) || (isExpense ? tx.amount >= 0 : tx.amount <= 0)) return false;
    if (!SUPPORTED_CURRENCY_SET.has(tx.currency)) return false;
    return parseLocalIsoDate(tx.date) !== null;
}

/** Suggested positive amount for a category (current currency), or undefined. */
export function suggestAmountForCategory(input: CategoryAmountSuggestionInput): number | undefined {
    const { transactions, category, isExpense, currency, account } = input;
    if (!category.trim()) return undefined;

    const now = input.now ?? new Date();
    const matchingRows: Transaction[] = [];
    for (const tx of transactions) {
        if (!isQuickPatternLearnableTransaction(tx, isExpense)) continue;
        if (tx.category !== category || tx.currency !== currency) continue;
        const parsed = parseLocalIsoDate(tx.date);
        if (!parsed || diffCalendarDays(now, parsed) > QUICK_PATTERN_DEFAULTS.windowDays) continue;
        matchingRows.push(tx);
    }

    const accountRows = account ? matchingRows.filter((tx) => tx.account === account) : [];
    const targetRows = accountRows.length >= QUICK_PATTERN_DEFAULTS.minBaseOccurrences ? accountRows : matchingRows;
    if (targetRows.length < QUICK_PATTERN_DEFAULTS.minBaseOccurrences) return undefined;

    const halfLife = isExpense ? QUICK_PATTERN_DEFAULTS.expenseHalfLifeDays : QUICK_PATTERN_DEFAULTS.incomeHalfLifeDays;
    return estimateSuggestedAmount(targetRows, currency, now, halfLife);
}

/** Category whose history unambiguously uses exactly this amount, or undefined. */
export function suggestCategoryForAmount(input: AmountCategorySuggestionInput): string | undefined {
    const { transactions, categories, amount, isExpense, currency } = input;
    if (!Number.isFinite(amount) || amount <= 0) return undefined;

    const allowedCategories = new Set(categories.filter((c) => c.isExpense === isExpense).map((c) => c.name));
    if (allowedCategories.size === 0) return undefined;

    const now = input.now ?? new Date();
    const halfLife = isExpense ? QUICK_PATTERN_DEFAULTS.expenseHalfLifeDays : QUICK_PATTERN_DEFAULTS.incomeHalfLifeDays;

    const groups = new Map<string, { count: number; score: number; latestDate: string }>();
    let totalScore = 0;

    for (const tx of transactions) {
        if (!isQuickPatternLearnableTransaction(tx, isExpense)) continue;
        if (tx.currency !== currency || !allowedCategories.has(tx.category)) continue;
        if (Math.abs(tx.amount) !== amount) continue;
        const parsed = parseLocalIsoDate(tx.date);
        if (!parsed) continue;
        const deltaDays = diffCalendarDays(now, parsed);
        if (deltaDays > QUICK_PATTERN_DEFAULTS.windowDays) continue;

        const weight = recencyWeight(deltaDays, halfLife);
        totalScore += weight;
        const prev = groups.get(tx.category);
        if (!prev) groups.set(tx.category, { count: 1, score: weight, latestDate: tx.date });
        else {
            prev.count += 1;
            prev.score += weight;
            if (tx.date > prev.latestDate) prev.latestDate = tx.date;
        }
    }

    let best: {
        category: string;
        count: number;
        score: number;
        latestDate: string;
    } | null = null;
    for (const [category, group] of groups.entries()) {
        const betterScore = !best || group.score > best.score;
        const tieWinner =
            best &&
            group.score === best.score &&
            (group.latestDate > best.latestDate || (group.latestDate === best.latestDate && category < best.category));
        if (betterScore || tieWinner) best = { category, ...group };
    }

    if (!best || best.count < QUICK_PATTERN_DEFAULTS.minBaseOccurrences || totalScore <= 0) {
        return undefined;
    }
    return best.score / totalScore >= UNAMBIGUOUS_CATEGORY_SHARE ? best.category : undefined;
}
