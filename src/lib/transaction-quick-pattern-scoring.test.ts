import { describe, expect, it } from "vitest";
import {
    clamp01,
    dayOfMonthBoost,
    dayOfWeekBoost,
    normalizeQuickPatternNote,
    parseLocalIsoDate,
    recencyWeight,
    timeOfDayBoost,
} from "./transaction-quick-pattern-scoring";

describe("normalizeQuickPatternNote & clamp01", () => {
    it("trims, lowercases, and collapses whitespace", () => {
        expect(normalizeQuickPatternNote("  Morning   Coffee\tLatte ")).toBe("morning coffee latte");
        expect(normalizeQuickPatternNote(undefined)).toBe("");
    });

    it("clamps finite numbers to [0, 1] and handles NaN", () => {
        expect(clamp01(-0.5)).toBe(0);
        expect(clamp01(0.42)).toBe(0.42);
        expect(clamp01(2.3)).toBe(1);
        expect(clamp01(Number.NaN)).toBe(0);
    });

    it("parses valid YYYY-MM-DD as local calendar date and rejects invalid dates", () => {
        const d = parseLocalIsoDate("2026-12-04");
        expect(d?.getFullYear()).toBe(2026);
        expect(d?.getMonth()).toBe(11);
        expect(d?.getDate()).toBe(4);
        expect(parseLocalIsoDate("2026-02-30")).toBeNull();
        expect(parseLocalIsoDate("not-a-date")).toBeNull();
    });
});

describe("recencyWeight", () => {
    it("returns 1 at delta 0, 0.5 at one half-life, and clamps negative deltas to 1", () => {
        expect(recencyWeight(0, 30)).toBe(1);
        expect(recencyWeight(30, 30)).toBeCloseTo(0.5, 10);
        expect(recencyWeight(60, 30)).toBeCloseTo(0.25, 10);
        expect(recencyWeight(-5, 30)).toBe(1);
    });
});

describe("temporal boosts", () => {
    const fridayNow = new Date(2026, 11, 4, 8, 30, 0); // Fri Dec 4 2026, 08:30 local

    it("returns exactly 1 for empty input across all boosts", () => {
        expect(dayOfWeekBoost([], fridayNow)).toBe(1);
        expect(dayOfMonthBoost([], fridayNow)).toBe(1);
        expect(timeOfDayBoost([], fridayNow)).toBe(1);
    });

    it("raises dayOfWeekBoost for matching weekday/weekend and bounds to [1, 1.35]", () => {
        const fridays = ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27"];
        const sundays = ["2026-11-08", "2026-11-15", "2026-11-22", "2026-11-29"];
        const boostMatch = dayOfWeekBoost(fridays, fridayNow);
        const boostMismatch = dayOfWeekBoost(sundays, fridayNow);
        expect(boostMatch).toBeGreaterThan(1);
        expect(boostMatch).toBeLessThanOrEqual(1.35);
        expect(boostMismatch).toBe(1);
    });

    it("wraps dayOfMonthBoost across month boundaries (+/-3 days on 31-day circle)", () => {
        const nov30 = new Date(2026, 10, 30, 12, 0, 0); // day 30
        const nearDates = ["2026-10-02", "2026-11-01", "2026-10-30", "2026-09-02"];
        const farDates = ["2026-10-15", "2026-11-15", "2026-09-15", "2026-08-15"];
        const nearBoost = dayOfMonthBoost(nearDates, nov30);
        const farBoost = dayOfMonthBoost(farDates, nov30);
        expect(nearBoost).toBeGreaterThan(1);
        expect(nearBoost).toBeLessThanOrEqual(1.5);
        expect(farBoost).toBe(1);
    });

    it("ignores non-manual rows and <2 manual rows in timeOfDayBoost, bounded to [1, 1.25]", () => {
        const oneManualManyCsv = [
            { source: "manual" as const, createdAt: new Date(2026, 11, 1, 8, 0, 0) },
            { source: "csv_import" as const, createdAt: new Date(2026, 11, 2, 8, 5, 0) },
            { source: "csv_import" as const, createdAt: new Date(2026, 11, 3, 8, 10, 0) },
        ];
        expect(timeOfDayBoost(oneManualManyCsv, fridayNow)).toBe(1);

        const morningManuals = [
            { source: "manual" as const, createdAt: new Date(2026, 11, 1, 7, 15, 0) },
            { source: "manual" as const, createdAt: new Date(2026, 11, 2, 9, 45, 0) },
            { source: "manual" as const, createdAt: new Date(2026, 11, 3, 10, 0, 0) },
            { source: "csv_import" as const, createdAt: new Date(2026, 11, 3, 23, 0, 0) },
        ];
        const boost = timeOfDayBoost(morningManuals, fridayNow);
        expect(boost).toBeGreaterThan(1);
        expect(boost).toBeLessThanOrEqual(1.25);
    });

    it("parses real ISO Z createdAt strings in timeOfDayBoost", () => {
        const zMorning1 = new Date(2026, 11, 1, 8, 15, 0).toISOString();
        const zMorning2 = new Date(2026, 11, 2, 9, 45, 0).toISOString();
        const zNight = new Date(2026, 11, 3, 23, 0, 0).toISOString();
        expect(zMorning1.endsWith("Z")).toBe(true);

        const matched = timeOfDayBoost(
            [
                { source: "manual", createdAt: zMorning1 },
                { source: "manual", createdAt: zMorning2 },
            ],
            fridayNow,
        );
        const mismatched = timeOfDayBoost(
            [
                { source: "manual", createdAt: zNight },
                { source: "manual", createdAt: zNight },
            ],
            fridayNow,
        );
        expect(matched).toBeGreaterThan(1);
        expect(mismatched).toBe(1);
    });
});
