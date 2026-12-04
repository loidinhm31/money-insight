import { describe, expect, it } from "vitest";
import { BALANCE_ADJUSTMENT_CATEGORY, type TransactionSource } from "../shared/types";
import type { Account, Category, Transaction } from "../types";
import { deriveQuickPatterns } from "./transaction-quick-patterns";

const NOW = new Date(2026, 11, 4, 9, 0, 0);
let seq = 0;

function makeTx(partial: Partial<Transaction> = {}): Transaction {
    seq += 1;
    const amount = partial.amount ?? -50000;
    const date = partial.date ?? "2026-12-03";
    return {
        id: partial.id ?? `tx-${seq}`,
        source: partial.source ?? "manual",
        note: partial.note ?? "",
        amount,
        category: partial.category ?? "Food",
        account: partial.account ?? "Cash",
        currency: partial.currency ?? "VND",
        date,
        excludeReport: partial.excludeReport ?? false,
        expense: amount < 0 ? Math.abs(amount) : 0,
        income: amount > 0 ? amount : 0,
        yearMonth: date.slice(0, 7),
        year: Number(date.slice(0, 4)),
        month: Number(date.slice(5, 7)),
        createdAt: partial.createdAt ?? `${date}T09:00:00`,
        updatedAt: partial.updatedAt ?? `${date}T09:00:00`,
        syncVersion: 1,
        syncedAt: null,
        ...partial,
    };
}

const cat = (name: string, isExpense: boolean): Category => ({
    id: name,
    name,
    isExpense,
    syncVersion: 1,
    syncedAt: null,
});
const CATEGORIES: Category[] = [
    ...["Food", "Transport", "Bills", "Shopping", "Health"].map((n) => cat(n, true)),
    ...["Salary", "Bonus", "Freelance"].map((n) => cat(n, false)),
];
const ACCOUNTS: Account[] = ["Cash", "Card", "Bank"].map((name, i) => ({
    id: `a${i + 1}`,
    name,
    initialBalance: 0,
    currency: "VND",
    createdAt: "",
    updatedAt: "",
    syncVersion: 1,
    syncedAt: null,
}));

const repeat = (n: number, p: Partial<Transaction> = {}) => Array.from({ length: n }, () => makeTx(p));
const derive = (transactions: Transaction[], isExpense = true, now = NOW) =>
    deriveQuickPatterns({ transactions, categories: CATEGORIES, accounts: ACCOUNTS, isExpense, now });

describe("deriveQuickPatterns", () => {
    it("returns empty array on cold start (<2 eligible rows)", () => {
        expect(derive([makeTx({ category: "Food" })])).toEqual([]);
    });

    it("separates expense (<0) and income (>0) patterns and enforces strict category direction", () => {
        const txs = [
            ...repeat(2, { category: "Food", amount: -40000 }),
            ...repeat(2, { category: "Salary", amount: 20000000, account: "Bank" }),
            makeTx({ category: "Salary", amount: -100000, account: "Bank" }),
            makeTx({ category: "Food", amount: 100000, account: "Cash" }),
        ];
        expect(derive(txs, true).map((p) => p.category)).toEqual(["Food"]);
        expect(derive(txs, false).map((p) => p.category)).toEqual(["Salary"]);
    });

    it("excludes ineligible sources, transfers, excludeReport, balance adj, deleted entities, unsupported currency, and >365d rows", () => {
        const excluded: TransactionSource[] = [
            "transfer",
            "balance_adjustment",
            "debt_initialization",
            "debt_settlement",
        ];
        const txs = [
            ...excluded.flatMap((source) => repeat(2, { source })),
            makeTx({ transferId: "tr-1" }),
            makeTx({ transferId: "tr-2" }),
            ...repeat(2, { excludeReport: true }),
            ...repeat(2, { category: BALANCE_ADJUSTMENT_CATEGORY }),
            ...repeat(2, { category: "DeletedCat" }),
            ...repeat(2, { account: "ClosedWallet" }),
            ...repeat(2, { currency: "JPY" }),
            ...repeat(2, { date: "2025-12-03" }),
            makeTx({ category: "Bills", date: "2025-12-04" }),
            makeTx({ category: "Bills", date: "2026-12-06" }),
        ];
        expect(derive(txs).map((p) => p.category)).toEqual(["Bills"]);
    });

    it("promotes note sub-clusters at >=3 and partitions without double-counting remainder", () => {
        const txs = [
            makeTx({ category: "Food", note: "  Morning Coffee ", date: "2026-12-01" }),
            makeTx({ category: "Food", note: "Morning Coffee", date: "2026-12-02" }),
            makeTx({ category: "Food", note: "morning   coffee", date: "2026-12-03" }),
            makeTx({ category: "Food", note: "", date: "2026-12-01" }),
            makeTx({ category: "Food", note: "Snack", date: "2026-12-02" }),
            makeTx({ category: "Transport", note: "Grab", date: "2026-12-01" }),
            makeTx({ category: "Transport", note: "Grab", date: "2026-12-02" }),
            makeTx({ category: "Transport", note: "Grab", date: "2026-12-03" }),
            makeTx({ category: "Transport", note: "Bus", date: "2026-12-01" }),
        ];
        const res = derive(txs);
        const food = res.filter((p) => p.category === "Food");
        expect(food).toHaveLength(2);
        expect(food.find((p) => p.note === "morning   coffee")?.occurrenceCount).toBe(3);
        expect(food.find((p) => !p.note)?.occurrenceCount).toBe(2);
        expect(res.filter((p) => p.category === "Transport")).toHaveLength(1);
    });

    it("lets recent manual rows outrank an older CSV-import cluster", () => {
        const txs = [
            makeTx({ category: "Food", source: "csv_import", date: "2026-08-01", createdAt: "2026-08-01T12:00:00" }),
            makeTx({ category: "Food", source: "csv_import", date: "2026-08-02", createdAt: "2026-08-01T12:00:00" }),
            makeTx({ category: "Food", source: "csv_import", date: "2026-08-03", createdAt: "2026-08-01T12:00:00" }),
            makeTx({ category: "Transport", source: "manual", date: "2026-12-02", createdAt: "2026-12-02T08:30:00" }),
            makeTx({ category: "Transport", source: "manual", date: "2026-12-03", createdAt: "2026-12-03T08:45:00" }),
        ];
        expect(derive(txs).map((p) => p.category)).toEqual(["Transport", "Food"]);
    });

    it("enforces diversity cap, backfills dropped slots, and stays deterministic", () => {
        const expTxs = [
            ...["Cash", "Card", "Bank"].flatMap((account) =>
                repeat(2, { category: "Food", account, date: "2026-12-03" }),
            ),
            ...["Cash", "Card"].flatMap((account) => repeat(2, { category: "Transport", account, date: "2026-12-01" })),
            ...["Bills", "Shopping", "Health"].flatMap((category) => repeat(2, { category, date: "2026-11-20" })),
        ];
        const expA = derive(expTxs, true);
        expect(expA).toEqual(derive(expTxs, true));
        expect(expA).toHaveLength(6);
        expect(expA.filter((p) => p.category === "Food")).toHaveLength(2);
        expect(expA.map((p) => p.category)).toContain("Health");

        const incTxs = [
            ...["Cash", "Card", "Bank"].flatMap((account) =>
                repeat(2, { category: "Salary", account, amount: 1000, date: "2026-12-03" }),
            ),
            ...["Bonus", "Freelance"].flatMap((category) => repeat(2, { category, amount: 1000, date: "2026-11-20" })),
        ];
        const inc = derive(incTxs, false);
        expect(inc).toHaveLength(4);
        expect(inc.filter((p) => p.category === "Salary")).toHaveLength(2);
        expect(inc.map((p) => p.category)).toEqual(expect.arrayContaining(["Bonus", "Freelance"]));
    });

    it("breaks equal-score ties by lastUsedDate desc then id asc", () => {
        const satNow = new Date(2026, 11, 5, 9, 0, 0);
        const txs = [
            makeTx({ category: "Food", source: "csv_import", date: "2026-11-20" }),
            ...repeat(2, { category: "Food", source: "csv_import", date: "2026-09-21" }),
            ...["Bills", "Health"].flatMap((category) =>
                repeat(3, { category, source: "csv_import", date: "2026-10-21" }),
            ),
        ];
        const res = derive(txs, true, satNow);
        expect(res[0].score).toBe(res[1].score);
        expect(res[1].score).toBe(res[2].score);
        expect(res.map((p) => p.category)).toEqual(["Food", "Bills", "Health"]);
    });

    it("keeps 2-occurrence notes in base cluster and applies >=60% base note estimation", () => {
        const txs = [
            ...repeat(2, { category: "Food", note: "Boba" }),
            ...repeat(2, { category: "Food", note: "" }),
            ...repeat(3, { category: "Transport", note: "Coffee" }),
            ...repeat(2, { category: "Transport", note: "Tea" }),
            makeTx({ category: "Transport", note: "" }),
        ];
        const res = derive(txs);
        expect(res.filter((p) => p.category === "Food")).toMatchObject([
            { id: "expense|Food|Cash|VND|", occurrenceCount: 4, note: undefined },
        ]);
        expect(res.find((p) => p.id === "expense|Transport|Cash|VND|")).toMatchObject({
            occurrenceCount: 3,
            note: "Tea",
        });
    });

    it("uses 90-day half-life for income while expense uses 30-day half-life", () => {
        const txs = [
            ...repeat(4, { category: "Food", source: "csv_import", date: "2026-10-10" }),
            ...repeat(2, { category: "Transport", source: "csv_import", date: "2026-11-28" }),
            ...repeat(4, { category: "Salary", source: "csv_import", amount: 1000, date: "2026-10-10" }),
            ...repeat(2, { category: "Bonus", source: "csv_import", amount: 1000, date: "2026-11-28" }),
        ];
        expect(derive(txs, true).map((p) => p.category)).toEqual(["Transport", "Food"]);
        expect(derive(txs, false).map((p) => p.category)).toEqual(["Salary", "Bonus"]);
    });

    it("caps eligible corpus at most recent 2,000 rows and runs within sanity perf bound", () => {
        const txs = repeat(2, { category: "Health", date: "2026-01-01" });
        for (let i = 0; i < 2000; i += 1) {
            txs.push(
                makeTx({
                    category: "Food",
                    date: "2026-12-01",
                    createdAt: `2026-12-01T09:00:${String(i % 60).padStart(2, "0")}`,
                }),
            );
        }
        const start = performance.now();
        const res = derive(txs);
        expect(res.some((p) => p.category === "Health")).toBe(false);
        expect(performance.now() - start).toBeLessThan(100);
    });
});
