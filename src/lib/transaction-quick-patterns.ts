import { SUPPORTED_CURRENCIES } from "../shared/constants";
import { BALANCE_ADJUSTMENT_CATEGORY } from "../shared/types";
import type { Account, Category, Transaction } from "../types";
import { estimateSuggestedAmount, estimateSuggestedNote } from "./transaction-quick-pattern-estimation";
import {
    dayOfMonthBoost,
    dayOfWeekBoost,
    diffCalendarDays,
    normalizeQuickPatternNote,
    parseLocalIsoDate,
    recencyWeight,
    timeOfDayBoost,
} from "./transaction-quick-pattern-scoring";

export interface QuickPattern {
    id: string;
    isExpense: boolean;
    category: string;
    account: string;
    currency: string;
    note?: string;
    suggestedAmount?: number;
    occurrenceCount: number;
    score: number;
    lastUsedDate: string;
}

export interface DeriveQuickPatternsInput {
    transactions: readonly Transaction[];
    categories: readonly Category[];
    accounts: readonly Account[];
    isExpense: boolean;
    now?: Date;
}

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
} as const;

interface EligibleRow {
    tx: Transaction;
    localDate: Date;
    deltaDays: number;
}
interface PatternCluster {
    category: string;
    account: string;
    currency: string;
    normalizedNote?: string;
    rows: EligibleRow[];
}

const SUPPORTED_CURRENCY_SET = new Set<string>(SUPPORTED_CURRENCIES);
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function partitionByNote(
    category: string,
    account: string,
    currency: string,
    groupRows: readonly EligibleRow[],
): PatternCluster[] {
    const noteBuckets = new Map<string, EligibleRow[]>();
    const remainder: EligibleRow[] = [];
    for (const row of groupRows) {
        const norm = normalizeQuickPatternNote(row.tx.note);
        if (!norm) {
            remainder.push(row);
            continue;
        }
        const bucket = noteBuckets.get(norm);
        if (bucket) bucket.push(row);
        else noteBuckets.set(norm, [row]);
    }
    const clusters: PatternCluster[] = [];
    for (const [norm, noteRows] of noteBuckets.entries()) {
        if (noteRows.length >= QUICK_PATTERN_DEFAULTS.minNoteOccurrences) {
            clusters.push({ category, account, currency, normalizedNote: norm, rows: noteRows });
        } else remainder.push(...noteRows);
    }
    if (remainder.length >= QUICK_PATTERN_DEFAULTS.minBaseOccurrences) {
        clusters.push({ category, account, currency, rows: remainder });
    }
    return clusters;
}

/** Derive ranked on-device quick-entry patterns from synced transactions. */
export function deriveQuickPatterns(input: DeriveQuickPatternsInput): QuickPattern[] {
    const { transactions, categories, accounts, isExpense } = input;
    const now = input.now ?? new Date();
    const allowedCategories = new Set(categories.filter((c) => c.isExpense === isExpense).map((c) => c.name));
    const activeAccounts = new Set(accounts.map((a) => a.name));
    if (allowedCategories.size === 0 || activeAccounts.size === 0) return [];

    const eligible: EligibleRow[] = [];
    for (const tx of transactions) {
        if (tx.source !== "manual" && tx.source !== "csv_import") continue;
        if (tx.transferId || tx.excludeReport === true || tx.category === BALANCE_ADJUSTMENT_CATEGORY) continue;
        if (!Number.isFinite(tx.amount) || (isExpense ? tx.amount >= 0 : tx.amount <= 0)) continue;
        if (
            !allowedCategories.has(tx.category) ||
            !activeAccounts.has(tx.account) ||
            !SUPPORTED_CURRENCY_SET.has(tx.currency)
        )
            continue;
        const localDate = parseLocalIsoDate(tx.date);
        if (!localDate) continue;
        const deltaDays = diffCalendarDays(now, localDate);
        if (deltaDays > QUICK_PATTERN_DEFAULTS.windowDays) continue;
        eligible.push({ tx, localDate, deltaDays });
    }
    if (eligible.length < QUICK_PATTERN_DEFAULTS.minBaseOccurrences) return [];

    eligible.sort((a, b) => cmp(b.tx.date, a.tx.date) || cmp(b.tx.createdAt, a.tx.createdAt) || cmp(a.tx.id, b.tx.id));
    const recentRows = eligible.slice(0, QUICK_PATTERN_DEFAULTS.maxRows);

    const baseGroups = new Map<string, EligibleRow[]>();
    for (const row of recentRows) {
        const key = `${row.tx.category}\0${row.tx.account}\0${row.tx.currency}`;
        const bucket = baseGroups.get(key);
        if (bucket) bucket.push(row);
        else baseGroups.set(key, [row]);
    }

    const dir = isExpense ? "expense" : "income";
    const halfLife = isExpense ? QUICK_PATTERN_DEFAULTS.expenseHalfLifeDays : QUICK_PATTERN_DEFAULTS.incomeHalfLifeDays;
    const candidates: QuickPattern[] = [];

    for (const groupRows of baseGroups.values()) {
        const { category, account, currency } = groupRows[0].tx;
        for (const cluster of partitionByNote(category, account, currency, groupRows)) {
            const txs = cluster.rows.map((r) => r.tx);
            const dates = cluster.rows.map((r) => r.localDate);
            const recencySum = cluster.rows.reduce((sum, r) => sum + recencyWeight(r.deltaDays, halfLife), 0);
            const score =
                recencySum * dayOfWeekBoost(dates, now) * dayOfMonthBoost(dates, now) * timeOfDayBoost(txs, now);
            let lastUsedDate = cluster.rows[0].tx.date;
            for (const r of cluster.rows) if (r.tx.date > lastUsedDate) lastUsedDate = r.tx.date;
            candidates.push({
                id: [dir, category, account, currency, cluster.normalizedNote ?? ""].join("|"),
                isExpense,
                category,
                account,
                currency,
                note: estimateSuggestedNote(txs),
                suggestedAmount: estimateSuggestedAmount(txs, currency, now, halfLife),
                occurrenceCount: cluster.rows.length,
                score,
                lastUsedDate,
            });
        }
    }

    candidates.sort((a, b) => b.score - a.score || cmp(b.lastUsedDate, a.lastUsedDate) || cmp(a.id, b.id));

    const maxChips = isExpense ? QUICK_PATTERN_DEFAULTS.maxExpenseChips : QUICK_PATTERN_DEFAULTS.maxIncomeChips;
    const perCategory = new Map<string, number>();
    const result: QuickPattern[] = [];
    for (const pattern of candidates) {
        const count = perCategory.get(pattern.category) ?? 0;
        if (count >= QUICK_PATTERN_DEFAULTS.maxPerCategory) continue;
        perCategory.set(pattern.category, count + 1);
        result.push(pattern);
        if (result.length >= maxChips) break;
    }
    return result;
}
