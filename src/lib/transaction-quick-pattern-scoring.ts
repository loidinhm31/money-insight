import type { TransactionSource } from "../types";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface TimeOfDayEntry {
    source: TransactionSource;
    createdAt: string | Date;
}

/** Clamp a finite number into [0, 1]. */
export function clamp01(value: number): number {
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/** Normalize a transaction note for sub-clustering and equality checks. */
export function normalizeQuickPatternNote(note?: string | null): string {
    return (note ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Parse a YYYY-MM-DD string into a local calendar Date without UTC shift. */
export function parseLocalIsoDate(value: string): Date | null {
    const match = ISO_DATE_RE.exec(value);
    if (!match) return null;
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

/** Compute whole calendar days (later - earlier) in local calendar space. */
export function diffCalendarDays(later: Date, earlier: Date): number {
    const laterUtc = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
    const earlierUtc = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
    return (laterUtc - earlierUtc) / MS_PER_DAY;
}

function resolveLocalDates(dates: readonly (Date | string)[]): Date[] {
    const result: Date[] = [];
    for (const item of dates) {
        const parsed = item instanceof Date ? item : parseLocalIsoDate(item);
        if (parsed && Number.isFinite(parsed.getTime())) result.push(parsed);
    }
    return result;
}

/** Exponential recency decay weight; negative deltas clamp to 1. */
export function recencyWeight(deltaDays: number, halfLifeDays: number): number {
    if (!Number.isFinite(deltaDays) || !Number.isFinite(halfLifeDays) || halfLifeDays <= 0) return 0;
    return 0.5 ** (Math.max(0, deltaDays) / halfLifeDays);
}

/** Day-of-week & weekday/weekend affinity boost in [1, 1.35]. */
export function dayOfWeekBoost(dates: readonly (Date | string)[], now: Date = new Date()): number {
    const valid = resolveLocalDates(dates);
    const n = valid.length;
    if (n === 0) return 1;
    const nowDow = now.getDay();
    const nowIsWeekend = nowDow === 0 || nowDow === 6;
    const share = nowIsWeekend ? 2 / 7 : 5 / 7;
    let cDow = 0;
    let cClass = 0;
    for (const d of valid) {
        const dow = d.getDay();
        if (dow === nowDow) cDow += 1;
        if ((dow === 0 || dow === 6) === nowIsWeekend) cClass += 1;
    }
    const sExact = clamp01(((cDow + 1) / (n + 7) - 1 / 7) / (1 - 1 / 7));
    const sClass = clamp01(((cClass + 1) / (n + 2) - share) / (1 - share));
    return 1 + 0.35 * Math.max(sExact, sClass);
}

/** Circular +/-3 day-of-month affinity boost in [1, 1.5]. */
export function dayOfMonthBoost(dates: readonly (Date | string)[], now: Date = new Date()): number {
    const valid = resolveLocalDates(dates);
    const n = valid.length;
    if (n === 0) return 1;
    const nowDom = now.getDate();
    const c = valid.filter(
        (d) => Math.min(Math.abs(d.getDate() - nowDom), 31 - Math.abs(d.getDate() - nowDom)) <= 3,
    ).length;
    return 1 + 0.5 * clamp01(((c + 1) / (n + 2) - 7 / 31) / (1 - 7 / 31));
}

function getTimeOfDayBucket(hour: number): number {
    if (hour >= 5 && hour <= 10) return 0; // morning
    if (hour >= 11 && hour <= 15) return 1; // midday
    if (hour >= 16 && hour <= 21) return 2; // evening
    return 3; // night (22-04)
}

/** Time-of-day affinity boost in [1, 1.25], using manual timestamps only. */
export function timeOfDayBoost(entries: readonly TimeOfDayEntry[], now: Date = new Date()): number {
    const buckets: number[] = [];
    for (const entry of entries) {
        if (entry.source !== "manual") continue;
        const dt = entry.createdAt instanceof Date ? entry.createdAt : new Date(entry.createdAt);
        if (Number.isFinite(dt.getTime())) buckets.push(getTimeOfDayBucket(dt.getHours()));
    }
    const m = buckets.length;
    if (m < 2) return 1;
    const nowBucket = getTimeOfDayBucket(now.getHours());
    const c = buckets.filter((b) => b === nowBucket).length;
    return 1 + 0.25 * clamp01(((c + 1) / (m + 4) - 0.25) / 0.75);
}
