import { describe, expect, it } from "vitest";
import { estimateSuggestedAmount, estimateSuggestedNote } from "./transaction-quick-pattern-estimation";

describe("estimateSuggestedAmount", () => {
    const now = new Date(2026, 11, 4, 10, 0, 0);

    it("returns exact mode when mode share >= 40% and mode count >= 2", () => {
        const rows = [
            { amount: -45000, date: "2026-12-01" },
            { amount: -45000, date: "2026-12-02" },
            { amount: -10000, date: "2026-11-10" },
            { amount: -80000, date: "2026-11-11" },
            { amount: -120000, date: "2026-11-12" },
        ];
        expect(estimateSuggestedAmount(rows, "VND", now, 30)).toBe(45000);
    });

    it("breaks exact mode ties by latest date ([a,a,b,b,c])", () => {
        const rows = [
            { amount: -45000, date: "2026-12-01" },
            { amount: -45000, date: "2026-12-02" },
            { amount: -60000, date: "2026-12-03" },
            { amount: -60000, date: "2026-12-04" },
            { amount: -90000, date: "2026-11-10" },
        ];
        expect(estimateSuggestedAmount(rows, "VND", now, 30)).toBe(60000);
    });

    it("falls back to weighted median for a tight 2-row close pair (50k/52k)", () => {
        const rows = [
            { amount: -50000, date: "2026-12-01" },
            { amount: -52000, date: "2026-12-03" },
        ];
        expect(estimateSuggestedAmount(rows, "VND", now, 30)).toBe(52000);
    });

    it("returns rounded recency-weighted median when IQR/median <= 0.15", () => {
        const vndRows = [
            { amount: -95000, date: "2026-09-01" },
            { amount: -98000, date: "2026-10-01" },
            { amount: -101200, date: "2026-11-28" },
            { amount: -102400, date: "2026-12-03" },
        ];
        expect(estimateSuggestedAmount(vndRows, "VND", now, 30)).toBe(101000);

        const smallVnd = [
            { amount: -501, date: "2026-11-20" },
            { amount: -504, date: "2026-12-01" },
            { amount: -506, date: "2026-12-03" },
        ];
        expect(estimateSuggestedAmount(smallVnd, "VND", now, 30)).toBe(504);

        const usdRows = [
            { amount: -10.0, date: "2026-10-01" },
            { amount: -10.5, date: "2026-11-01" },
            { amount: -11.246, date: "2026-12-02" },
            { amount: -11.4, date: "2026-12-03" },
        ];
        expect(estimateSuggestedAmount(usdRows, "USD", now, 30)).toBe(11.25);
    });

    it("returns undefined for inconsistent amounts (IQR/median > 0.15 and no >=40% mode)", () => {
        const rows = [
            { amount: -10000, date: "2026-12-01" },
            { amount: -50000, date: "2026-12-02" },
            { amount: -120000, date: "2026-12-03" },
            { amount: -300000, date: "2026-12-04" },
        ];
        expect(estimateSuggestedAmount(rows, "VND", now, 30)).toBeUndefined();
        expect(
            estimateSuggestedAmount(
                [
                    { amount: -15000, date: "2026-12-01" },
                    { amount: -90000, date: "2026-12-02" },
                ],
                "VND",
                now,
                30,
            ),
        ).toBeUndefined();
    });
});

describe("estimateSuggestedNote", () => {
    it("returns most recent original casing when one normalized note covers >= 60%", () => {
        const rows = [
            { note: "  morning coffee ", date: "2026-12-01", createdAt: "2026-12-01T08:00:00Z" },
            { note: "Morning Coffee", date: "2026-12-03", createdAt: "2026-12-03T08:00:00Z" },
            { note: "Morning   COFFEE", date: "2026-12-02", createdAt: "2026-12-02T08:00:00Z" },
            { note: "Tea", date: "2026-12-01", createdAt: "2026-12-01T09:00:00Z" },
            { note: "", date: "2026-12-01", createdAt: "2026-12-01T10:00:00Z" },
        ];
        expect(estimateSuggestedNote(rows)).toBe("Morning Coffee");
    });

    it("returns undefined when dominant non-empty note is below 60%", () => {
        const rows = [
            { note: "Coffee", date: "2026-12-01" },
            { note: "Coffee", date: "2026-12-02" },
            { note: "", date: "2026-12-03" },
            { note: "Tea", date: "2026-12-04" },
        ];
        expect(estimateSuggestedNote(rows)).toBeUndefined();
    });
});
