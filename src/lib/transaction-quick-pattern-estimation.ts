import {
    diffCalendarDays,
    normalizeQuickPatternNote,
    parseLocalIsoDate,
    recencyWeight,
} from "./transaction-quick-pattern-scoring";

export interface AmountEstimationRow {
    amount: number;
    date: string;
}

export interface NoteEstimationRow {
    note?: string;
    date: string;
    createdAt?: string;
}

function quantile(sorted: readonly number[], p: number): number {
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function weightedMedian(items: readonly { amount: number; weight: number }[]): number {
    const sorted = [...items].sort((a, b) => a.amount - b.amount);
    const totalWeight = sorted.reduce((acc, item) => acc + item.weight, 0);
    if (totalWeight <= 0) {
        return quantile(
            sorted.map((item) => item.amount),
            0.5,
        );
    }
    const half = totalWeight / 2;
    let cumulative = 0;
    for (let i = 0; i < sorted.length; i += 1) {
        cumulative += sorted[i].weight;
        if (cumulative > half) return sorted[i].amount;
        if (cumulative === half) {
            return i + 1 < sorted.length ? (sorted[i].amount + sorted[i + 1].amount) / 2 : sorted[i].amount;
        }
    }
    return sorted[sorted.length - 1].amount;
}

/** Estimate suggested amount via recency-weighted exact mode (>=40%, count >=2) or tight-IQR weighted median. */
export function estimateSuggestedAmount(
    rows: readonly AmountEstimationRow[],
    currency: string,
    now: Date = new Date(),
    halfLifeDays = 30,
): number | undefined {
    const valid = rows
        .map((row) => ({ amount: Math.abs(row.amount), date: row.date }))
        .filter((row) => Number.isFinite(row.amount) && row.amount > 0);
    const n = valid.length;
    if (n === 0) return undefined;

    const weighted = valid.map((row) => {
        const parsed = parseLocalIsoDate(row.date);
        return {
            amount: row.amount,
            date: row.date,
            weight: parsed ? recencyWeight(diffCalendarDays(now, parsed), halfLifeDays) : 1,
        };
    });

    const freq = new Map<number, { count: number; weight: number; latestDate: string }>();
    let totalWeight = 0;
    for (const row of weighted) {
        totalWeight += row.weight;
        const prev = freq.get(row.amount);
        if (!prev)
            freq.set(row.amount, {
                count: 1,
                weight: row.weight,
                latestDate: row.date,
            });
        else {
            prev.count += 1;
            prev.weight += row.weight;
            if (row.date > prev.latestDate) prev.latestDate = row.date;
        }
    }

    let bestMode: {
        amount: number;
        count: number;
        weight: number;
        latestDate: string;
    } | null = null;
    for (const [amount, info] of freq.entries()) {
        // Single occurrences cannot win the mode branch; totalWeight still includes all valid rows.
        if (info.count < 2) continue;
        const betterWeight = !bestMode || info.weight > bestMode.weight;
        const tieWinner =
            bestMode &&
            info.weight === bestMode.weight &&
            (info.latestDate > bestMode.latestDate ||
                (info.latestDate === bestMode.latestDate && amount < bestMode.amount));
        if (betterWeight || tieWinner) bestMode = { amount, ...info };
    }
    if (bestMode && totalWeight > 0 && bestMode.weight / totalWeight >= 0.4) return bestMode.amount;

    const sortedAmounts = valid.map((row) => row.amount).sort((a, b) => a - b);
    const median = quantile(sortedAmounts, 0.5);
    const iqr = quantile(sortedAmounts, 0.75) - quantile(sortedAmounts, 0.25);
    if (median <= 0 || iqr / median > 0.15) return undefined;

    const wMedian = weightedMedian(weighted);
    const rounded =
        currency === "VND"
            ? wMedian >= 1000
                ? Math.round(wMedian / 1000) * 1000
                : Math.round(wMedian)
            : Math.round(wMedian * 100) / 100;
    return rounded > 0 ? rounded : undefined;
}

/** Return the most recent original-cased note if one normalized note covers >=60%. */
export function estimateSuggestedNote(rows: readonly NoteEstimationRow[]): string | undefined {
    const n = rows.length;
    if (n === 0) return undefined;
    const groups = new Map<string, { count: number; latestKey: string; text: string }>();
    for (const row of rows) {
        const norm = normalizeQuickPatternNote(row.note);
        if (!norm) continue;
        const trimmed = (row.note ?? "").trim();
        const recencyKey = `${row.date}\0${row.createdAt ?? ""}`;
        const prev = groups.get(norm);
        if (!prev) groups.set(norm, { count: 1, latestKey: recencyKey, text: trimmed });
        else {
            prev.count += 1;
            if (recencyKey > prev.latestKey) {
                prev.latestKey = recencyKey;
                prev.text = trimmed;
            }
        }
    }
    let best: { count: number; latestKey: string; text: string } | null = null;
    for (const group of groups.values()) {
        if (!best || group.count > best.count || (group.count === best.count && group.latestKey > best.latestKey)) {
            best = group;
        }
    }
    return best && best.count / n >= 0.6 ? best.text : undefined;
}
