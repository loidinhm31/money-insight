import { describe, expect, it } from "vitest";
import { BALANCE_ADJUSTMENT_CATEGORY, type TransactionSource } from "../shared/types";
import type { Category, Transaction } from "../types";
import {
    isQuickPatternLearnableTransaction,
    isTransferLikeCategory,
    suggestAmountForCategory,
    suggestCategoryForAmount,
} from "./transaction-quick-fill-suggestions";

const NOW = new Date(2026, 11, 8, 10, 0, 0);
let seq = 0;

function makeTx(partial: Partial<Transaction> = {}): Transaction {
    seq += 1;
    const amount = partial.amount ?? -50000;
    const date = partial.date ?? "2026-12-05";
    return {
        id: partial.id ?? `tx-${seq}`,
        source: partial.source ?? "manual",
        note: partial.note ?? "",
        amount,
        category: partial.category ?? "Mortgage",
        account: partial.account ?? "Bank",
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
    cat("Mortgage", true),
    cat("Food", true),
    cat("Coffee", true),
    cat("Salary", false),
    cat("Freelance", false),
];

describe("isQuickPatternLearnableTransaction", () => {
    it("accepts manual and csv_import rows matching direction, currency, and ISO date", () => {
        expect(isQuickPatternLearnableTransaction(makeTx({ source: "manual", amount: -1000 }), true)).toBe(true);
        expect(isQuickPatternLearnableTransaction(makeTx({ source: "csv_import", amount: 5000 }), false)).toBe(true);
    });

    it("rejects non-learnable sources, transfers, excluded rows, balance adj, bad amounts/dates/currencies", () => {
        const badSources: TransactionSource[] = [
            "transfer",
            "balance_adjustment",
            "debt_initialization",
            "debt_settlement",
        ];
        for (const source of badSources) {
            expect(isQuickPatternLearnableTransaction(makeTx({ source }), true)).toBe(false);
        }
        expect(isQuickPatternLearnableTransaction(makeTx({ transferId: "tr-1" }), true)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ excludeReport: true }), true)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ category: BALANCE_ADJUSTMENT_CATEGORY }), true)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ amount: Number.NaN }), true)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ amount: 5000 }), true)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ amount: -5000 }), false)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ currency: "JPY" }), true)).toBe(false);
        expect(isQuickPatternLearnableTransaction(makeTx({ date: "2026-02-30" }), true)).toBe(false);
    });
});

describe("isTransferLikeCategory / transfer exclusion", () => {
    it("matches transfer-like category names case-insensitively (EN + VI) and the internal sentinel", () => {
        for (const name of [
            "Transfer",
            "Outgoing Transfer",
            "Incoming Transfer",
            "  bank TRANSFER ",
            "Chuyển khoản",
            "__transfer__",
        ]) {
            expect(isTransferLikeCategory(name)).toBe(true);
        }
        for (const name of ["Mortgage", "Food", "Transport", "Salary"]) {
            expect(isTransferLikeCategory(name)).toBe(false);
        }
    });

    it("never learns or suggests transfer-named rows even without transferId (csv_import/manual)", () => {
        const rows = ["2026-10-05", "2026-11-05", "2026-12-05"].flatMap((date) => [
            makeTx({ source: "csv_import", category: "Transfer", amount: -3500000, date }),
            makeTx({ source: "manual", category: "Outgoing Transfer", amount: -3500000, date }),
        ]);
        const categories = [...CATEGORIES, cat("Transfer", true), cat("Outgoing Transfer", true)];
        expect(rows.every((tx) => !isQuickPatternLearnableTransaction(tx, true))).toBe(true);
        expect(
            suggestAmountForCategory({
                transactions: rows,
                category: "Transfer",
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBeUndefined();
        expect(
            suggestCategoryForAmount({
                transactions: rows,
                categories,
                amount: 3500000,
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBeUndefined();
    });
});

describe("suggestAmountForCategory", () => {
    it("returns 3500000 for Mortgage regime shift (7x3.3M older + 5x3.5M newer)", () => {
        const transactions = [
            ...["2026-01-05", "2026-02-05", "2026-03-05", "2026-04-05", "2026-05-05", "2026-06-05", "2026-07-05"].map(
                (date) => makeTx({ category: "Mortgage", amount: -3300000, date }),
            ),
            ...["2026-08-05", "2026-09-05", "2026-10-05", "2026-11-05", "2026-12-05"].map((date) =>
                makeTx({ category: "Mortgage", amount: -3500000, date }),
            ),
        ];
        expect(
            suggestAmountForCategory({
                transactions,
                category: "Mortgage",
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBe(3500000);
    });

    it("prefers account rows when >=2 match and falls back to all accounts when <2 match", () => {
        const transactions = [
            makeTx({
                category: "Food",
                account: "Cash",
                amount: -45000,
                date: "2026-12-01",
            }),
            makeTx({
                category: "Food",
                account: "Cash",
                amount: -45000,
                date: "2026-12-02",
            }),
            makeTx({
                category: "Food",
                account: "Bank",
                amount: -90000,
                date: "2026-12-03",
            }),
            makeTx({
                category: "Food",
                account: "Bank",
                amount: -90000,
                date: "2026-12-04",
            }),
            makeTx({
                category: "Food",
                account: "Bank",
                amount: -90000,
                date: "2026-12-05",
            }),
        ];
        expect(
            suggestAmountForCategory({
                transactions,
                category: "Food",
                isExpense: true,
                currency: "VND",
                account: "Cash",
                now: NOW,
            }),
        ).toBe(45000);
        expect(
            suggestAmountForCategory({
                transactions,
                category: "Food",
                isExpense: true,
                currency: "VND",
                account: "Card",
                now: NOW,
            }),
        ).toBe(90000);
    });

    it("isolates currencies, excludes ineligible rows and >365d rows, and requires >=2 rows", () => {
        const transactions = [
            makeTx({
                category: "Mortgage",
                currency: "USD",
                amount: -150,
                date: "2026-12-01",
            }),
            makeTx({
                category: "Mortgage",
                currency: "USD",
                amount: -150,
                date: "2026-12-02",
            }),
            makeTx({
                category: "Mortgage",
                currency: "VND",
                amount: -3500000,
                date: "2026-12-05",
            }),
            makeTx({
                category: "Mortgage",
                currency: "VND",
                amount: -9999999,
                transferId: "t1",
                date: "2026-12-05",
            }),
            makeTx({
                category: "Mortgage",
                currency: "VND",
                amount: -9999999,
                excludeReport: true,
                date: "2026-12-05",
            }),
            makeTx({
                category: "Mortgage",
                currency: "VND",
                amount: 3500000,
                date: "2026-12-05",
            }),
            makeTx({
                category: "Mortgage",
                currency: "VND",
                amount: -3500000,
                date: "2025-12-01",
            }),
        ];
        expect(
            suggestAmountForCategory({
                transactions,
                category: "Mortgage",
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBeUndefined();
        expect(
            suggestAmountForCategory({
                transactions,
                category: "",
                isExpense: true,
                currency: "USD",
                now: NOW,
            }),
        ).toBeUndefined();
        expect(
            suggestAmountForCategory({
                transactions,
                category: "Mortgage",
                isExpense: true,
                currency: "USD",
                now: NOW,
            }),
        ).toBe(150);
    });
});

describe("suggestCategoryForAmount", () => {
    it("suggests Mortgage for 3500000 and ignores wrong direction or other currencies", () => {
        const transactions = [
            makeTx({
                category: "Mortgage",
                amount: -3500000,
                currency: "VND",
                date: "2026-11-05",
            }),
            makeTx({
                category: "Mortgage",
                amount: -3500000,
                currency: "VND",
                date: "2026-12-05",
            }),
            makeTx({
                category: "Salary",
                amount: 3500000,
                currency: "VND",
                date: "2026-12-05",
            }),
            makeTx({
                category: "Food",
                amount: -3500000,
                currency: "USD",
                date: "2026-12-05",
            }),
            makeTx({
                category: "DeletedCat",
                amount: -3500000,
                currency: "VND",
                date: "2026-12-05",
            }),
        ];
        expect(
            suggestCategoryForAmount({
                transactions,
                categories: CATEGORIES,
                amount: 3500000,
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBe("Mortgage");
    });

    it("returns undefined when amount is shared ambiguously (~evenly) across categories", () => {
        const transactions = [
            makeTx({ category: "Food", amount: -50000, date: "2026-12-01" }),
            makeTx({ category: "Food", amount: -50000, date: "2026-12-04" }),
            makeTx({ category: "Coffee", amount: -50000, date: "2026-12-01" }),
            makeTx({ category: "Coffee", amount: -50000, date: "2026-12-04" }),
        ];
        expect(
            suggestCategoryForAmount({
                transactions,
                categories: CATEGORIES,
                amount: 50000,
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBeUndefined();
    });

    it("returns undefined for single occurrence, non-positive amounts, or expired rows", () => {
        const transactions = [
            makeTx({ category: "Mortgage", amount: -3500000, date: "2026-12-05" }),
            makeTx({ category: "Mortgage", amount: -3500000, date: "2025-12-01" }),
        ];
        expect(
            suggestCategoryForAmount({
                transactions,
                categories: CATEGORIES,
                amount: 3500000,
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBeUndefined();
        expect(
            suggestCategoryForAmount({
                transactions,
                categories: CATEGORIES,
                amount: 0,
                isExpense: true,
                currency: "VND",
                now: NOW,
            }),
        ).toBeUndefined();
    });
});
