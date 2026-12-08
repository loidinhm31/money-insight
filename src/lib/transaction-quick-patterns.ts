import type { Account, Category, Transaction } from "../types";
import { isQuickPatternLearnableTransaction, QUICK_PATTERN_DEFAULTS } from "./transaction-quick-fill-suggestions";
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

/** Primary chips are shown up-front; `more` holds stale/overflow patterns behind a toggle. */
export interface QuickPatternGroups {
    primary: QuickPattern[];
    more: QuickPattern[];
}

export interface DeriveQuickPatternsInput {
    transactions: readonly Transaction[];
    categories: readonly Category[];
    accounts: readonly Account[];
    isExpense: boolean;
    now?: Date;
}

export { QUICK_PATTERN_DEFAULTS };
const D = QUICK_PATTERN_DEFAULTS;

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
        if (noteRows.length >= D.minNoteOccurrences) {
            clusters.push({
                category,
                account,
                currency,
                normalizedNote: norm,
                rows: noteRows,
            });
        } else remainder.push(...noteRows);
    }
    if (remainder.length >= D.minBaseOccurrences) {
        clusters.push({ category, account, currency, rows: remainder });
    }
    return clusters;
}

/** Derive ranked on-device quick-entry patterns, split into primary and "More" groups. */
export function deriveQuickPatternGroups(input: DeriveQuickPatternsInput): QuickPatternGroups {
    const { transactions, categories, accounts, isExpense } = input;
    const now = input.now ?? new Date();
    const allowedCategories = new Set(categories.filter((c) => c.isExpense === isExpense).map((c) => c.name));
    const activeAccounts = new Set(accounts.map((a) => a.name));
    if (allowedCategories.size === 0 || activeAccounts.size === 0) return { primary: [], more: [] };

    const eligible: EligibleRow[] = [];
    for (const tx of transactions) {
        if (!isQuickPatternLearnableTransaction(tx, isExpense)) continue;
        if (!allowedCategories.has(tx.category) || !activeAccounts.has(tx.account)) continue;
        const localDate = parseLocalIsoDate(tx.date);
        if (!localDate) continue;
        const deltaDays = diffCalendarDays(now, localDate);
        if (deltaDays > D.windowDays) continue;
        eligible.push({ tx, localDate, deltaDays });
    }
    if (eligible.length < D.minBaseOccurrences) return { primary: [], more: [] };

    eligible.sort((a, b) => cmp(b.tx.date, a.tx.date) || cmp(b.tx.createdAt, a.tx.createdAt) || cmp(a.tx.id, b.tx.id));
    const recentRows = eligible.slice(0, D.maxRows);

    const baseGroups = new Map<string, EligibleRow[]>();
    for (const row of recentRows) {
        const key = `${row.tx.category}\0${row.tx.account}\0${row.tx.currency}`;
        const bucket = baseGroups.get(key);
        if (bucket) bucket.push(row);
        else baseGroups.set(key, [row]);
    }

    const dir = isExpense ? "expense" : "income";
    const halfLife = isExpense ? D.expenseHalfLifeDays : D.incomeHalfLifeDays;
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
            const id = `${dir}|${category}|${account}|${currency}|${cluster.normalizedNote ?? ""}`;
            candidates.push({
                id,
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
    return splitQuickPatternGroups(candidates, isExpense ? D.maxExpenseChips : D.maxIncomeChips, halfLife);
}

/**
 * A pattern is stale when a sibling (same category/account/currency, e.g. an older note
 * cluster) was used at least one half-life more recently: it moves to "More".
 */
function findStalePatternIds(candidates: readonly QuickPattern[], halfLife: number): Set<string> {
    const siblingKey = (p: QuickPattern) => `${p.category}\0${p.account}\0${p.currency}`;
    const newestBySibling = new Map<string, string>();
    for (const p of candidates) {
        const key = siblingKey(p);
        const newest = newestBySibling.get(key);
        if (!newest || p.lastUsedDate > newest) newestBySibling.set(key, p.lastUsedDate);
    }
    const stale = new Set<string>();
    for (const p of candidates) {
        const newest = parseLocalIsoDate(newestBySibling.get(siblingKey(p)) ?? "");
        const own = parseLocalIsoDate(p.lastUsedDate);
        if (newest && own && diffCalendarDays(newest, own) >= halfLife) stale.add(p.id);
    }
    return stale;
}

function splitQuickPatternGroups(
    ranked: readonly QuickPattern[],
    maxPrimary: number,
    halfLife: number,
): QuickPatternGroups {
    const stale = findStalePatternIds(ranked, halfLife);
    const perCategory = new Map<string, number>();
    const primary: QuickPattern[] = [];
    const more: QuickPattern[] = [];
    for (const pattern of ranked) {
        const count = perCategory.get(pattern.category) ?? 0;
        if (count >= D.maxPerCategory) continue;
        if (!stale.has(pattern.id) && primary.length < maxPrimary) primary.push(pattern);
        else if (more.length < D.maxMoreChips) more.push(pattern);
        else continue;
        perCategory.set(pattern.category, count + 1);
        if (primary.length >= maxPrimary && more.length >= D.maxMoreChips) break;
    }
    return { primary, more };
}

/** Derive ranked on-device quick-entry patterns (primary chips only). */
export function deriveQuickPatterns(input: DeriveQuickPatternsInput): QuickPattern[] {
    return deriveQuickPatternGroups(input).primary;
}
