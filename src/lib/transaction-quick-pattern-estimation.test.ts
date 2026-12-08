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

    it("breaks equal-weight mode ties by latest date then smaller amount", () => {
        const sameDateRows = [
            { amount: -60000, date: "2026-12-03" },
            { amount: -60000, date: "2026-12-03" },
            { amount: -45000, date: "2026-12-03" },
            { amount: -45000, date: "2026-12-03" },
            { amount: -90000, date: "2026-11-01" },
        ];
        expect(estimateSuggestedAmount(sameDateRows, "VND", now, 30)).toBe(45000);
    });

    it("picks newer regime-shift cluster over larger older cluster (Mortgage repro)", () => {
        const reproNow = new Date(2026, 11, 8, 10, 0, 0);
        const rows = ["2026-01-05", "2026-02-05", "2026-03-05", "2026-04-05", "2026-05-05", "2026-06-05", "2026-07-05"]
            .map((date) => ({ amount: -3300000, date }))
            .concat(
                ["2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05", "2026-12-05"].map((date) => ({
                    amount: -3500000,
                    date,
                })),
            );
        expect(estimateSuggestedAmount(rows, "VND", reproNow, 30)).toBe(3500000);
    });

    it("picks recent multi-row cluster in mixed series (5x3.3M older + 4x3.5M newer + 1x3.6M newest)", () => {
        const reproNow = new Date(2026, 11, 8, 10, 0, 0);
        const rows = [
            ...["2026-03-05", "2026-04-05", "2026-05-05", "2026-06-05", "2026-07-05"].map((date) => ({
                amount: -3300000,
                date,
            })),
            ...["2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05"].map((date) => ({
                amount: -3500000,
                date,
            })),
            { amount: -3600000, date: "2026-12-05" },
        ];
        expect(estimateSuggestedAmount(rows, "VND", reproNow, 30)).toBe(3500000);
    });

    it("does not allow a single newest occurrence (count=1) to win the mode branch", () => {
        const reproNow = new Date(2026, 11, 8, 10, 0, 0);
        // 7x 3.3M monthly (May..Nov) hold >=40% weighted share vs 1x 3.5M (Dec), so 3.3M wins mode;
        // 3.5M (count=1) cannot win mode even though its single weight is slightly higher than any individual older row.
        const monthlyRows = [
            ...["2026-05-05", "2026-06-05", "2026-07-05", "2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05"].map(
                (date) => ({ amount: -3300000, date }),
            ),
            { amount: -3500000, date: "2026-12-05" },
        ];
        expect(estimateSuggestedAmount(monthlyRows, "VND", reproNow, 30)).toBe(3300000);

        // When 3.5M (count=1) carries >80% of total weight over old spread-out rows (IQR/median > 0.15),
        // mode still rejects 3.5M (count < 2) and IQR fallback rejects too -> undefined.
        const wideOldRows = [
            ...["2026-01-05", "2026-02-05", "2026-03-05"].map((date) => ({
                amount: -1000000,
                date,
            })),
            ...["2026-04-05", "2026-05-05", "2026-06-05"].map((date) => ({
                amount: -5000000,
                date,
            })),
            { amount: -3500000, date: "2026-12-05" },
        ];
        expect(estimateSuggestedAmount(wideOldRows, "VND", reproNow, 30)).toBeUndefined();
    });
});

describe("estimateSuggestedNote", () => {
    it("returns most recent original casing when one normalized note covers >= 60%", () => {
        const rows = [
            {
                note: "  morning coffee ",
                date: "2026-12-01",
                createdAt: "2026-12-01T08:00:00Z",
            },
            {
                note: "Morning Coffee",
                date: "2026-12-03",
                createdAt: "2026-12-03T08:00:00Z",
            },
            {
                note: "Morning   COFFEE",
                date: "2026-12-02",
                createdAt: "2026-12-02T08:00:00Z",
            },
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
