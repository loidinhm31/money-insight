import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildMoneyInsightBackup,
  formatMoneyInsightBackupFilename,
  MONEY_INSIGHT_BACKUP_FORMAT,
  MONEY_INSIGHT_BACKUP_VERSION,
  parseBackup,
  type MoneyInsightBackupV1,
} from "./money-insight-backup-format";
import { remapBackup } from "./money-insight-backup-remap";
import { initDb, getDb } from "../adapters/web/database";
import { IndexedDBSyncStorage } from "../adapters/web/sync/IndexedDBSyncStorage";
import { exportBackup, importBackup } from "../services/backup-service";
import { useCategoryGroupStore, useSpendingStore } from "../stores";
import type {
  Account,
  Category,
  CategoryGroup,
  CategoryMapping,
  Transaction,
} from "../shared/types";

function makeSampleBackup(): MoneyInsightBackupV1 {
  const accounts: Account[] = [
    {
      id: "acc-cash-1",
      name: "Cash Wallet",
      accountType: "Cash",
      initialBalance: 1000,
      currency: "VND",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      syncVersion: 4,
      syncedAt: 1700000000,
    },
    {
      id: "acc-inv-1",
      name: "TCBS Investment",
      accountType: "Investment",
      initialBalance: 500,
      currency: "VND",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      syncVersion: 2,
      syncedAt: 1700000000,
    },
  ];

  const categories: Category[] = [
    {
      id: "cat-1",
      name: "Salary",
      isExpense: false,
      syncVersion: 3,
      syncedAt: 1700000000,
    },
    {
      id: "cat-2",
      name: "Food",
      isExpense: true,
      syncVersion: 2,
      syncedAt: 1700000000,
    },
  ];

  const categoryGroups: CategoryGroup[] = [
    {
      id: "grp-1",
      name: "Living",
      isExpense: true,
      syncVersion: 5,
      syncedAt: null,
    },
  ];

  const categoryMappings: CategoryMapping[] = [
    {
      id: "map-1",
      subCategory: "Food",
      parentGroupId: "grp-1",
      syncVersion: 3,
      syncedAt: null,
    },
  ];

  const transactions: Transaction[] = [
    {
      id: "tx-1",
      source: "manual",
      note: "Monthly pay",
      amount: 3000,
      category: "Salary",
      account: "Cash Wallet",
      currency: "VND",
      date: "2026-01-10",
      excludeReport: false,
      expense: 0,
      income: 3000,
      yearMonth: "2026-01",
      year: 2026,
      month: 1,
      createdAt: "2026-01-10T00:00:00.000Z",
      updatedAt: "2026-01-10T00:00:00.000Z",
      syncVersion: 2,
      syncedAt: 1700000000,
    },
    {
      id: "tx-xfer-out",
      source: "transfer",
      transferId: "xfer-pair-1",
      note: JSON.stringify({
        userNote: "Top up investment",
        toAccount: "TCBS Investment",
      }),
      amount: -1500,
      category: "__transfer_out__",
      account: "Cash Wallet",
      currency: "VND",
      date: "2026-01-15",
      excludeReport: true,
      expense: 1500,
      income: 0,
      yearMonth: "2026-01",
      year: 2026,
      month: 1,
      createdAt: "2026-01-15T00:00:00.000Z",
      updatedAt: "2026-01-15T00:00:00.000Z",
      syncVersion: 7,
      syncedAt: 1700000000,
    },
    {
      id: "tx-xfer-in",
      source: "transfer",
      transferId: "xfer-pair-1",
      note: JSON.stringify({
        userNote: "Top up investment",
        fromAccount: "Cash Wallet",
      }),
      amount: 1500,
      category: "__transfer_in__",
      account: "TCBS Investment",
      currency: "VND",
      date: "2026-01-15",
      excludeReport: true,
      expense: 0,
      income: 1500,
      yearMonth: "2026-01",
      year: 2026,
      month: 1,
      createdAt: "2026-01-15T00:00:00.000Z",
      updatedAt: "2026-01-15T00:00:00.000Z",
      syncVersion: 7,
      syncedAt: 1700000000,
    },
  ];

  return buildMoneyInsightBackup({
    accounts,
    categories,
    categoryGroups,
    categoryMappings,
    transactions,
    exportedAt: "2026-02-01T10:00:00.000Z",
  });
}

describe("money-insight backup format and remap", () => {
  it("strips sync fields when building a backup and round-trips through parseBackup", () => {
    const backup = makeSampleBackup();

    expect(backup.format).toBe(MONEY_INSIGHT_BACKUP_FORMAT);
    expect(backup.version).toBe(MONEY_INSIGHT_BACKUP_VERSION);
    expect("syncVersion" in backup.accounts[0]).toBe(false);
    expect("syncedAt" in backup.transactions[0]).toBe(false);

    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed).toEqual(backup);
  });

  it("rejects malformed JSON, wrong format, unknown version, and missing arrays", () => {
    expect(() => parseBackup("{not-json")).toThrow(/valid JSON/i);
    expect(() => parseBackup("[]")).toThrow(/JSON object/i);
    expect(() =>
      parseBackup(
        JSON.stringify({
          format: "other-app-backup",
          version: 1,
          exportedAt: "2026-01-01T00:00:00.000Z",
        }),
      ),
    ).toThrow(/Unsupported backup format/i);

    const valid = makeSampleBackup();
    expect(() =>
      parseBackup(JSON.stringify({ ...valid, version: 99 })),
    ).toThrow(/Unsupported backup version/i);

    expect(() =>
      parseBackup(JSON.stringify({ ...valid, transactions: "bad" })),
    ).toThrow(/"transactions" must be an array/i);

    expect(() =>
      parseBackup(
        JSON.stringify({
          ...valid,
          accounts: [{ id: "", name: "A", currency: "VND", initialBalance: 0 }],
        }),
      ),
    ).toThrow(/non-empty string/i);
  });

  it("remaps all ids uniquely, preserves transfer pairs, remaps parentGroupId, keeps account refs & notes, and resets sync tracking", () => {
    const backup = makeSampleBackup();
    const originalIds = new Set<string>([
      ...backup.accounts.map((a) => a.id),
      ...backup.categories.map((c) => c.id),
      ...backup.categoryGroups.map((g) => g.id),
      ...backup.categoryMappings.map((m) => m.id),
      ...backup.transactions.map((t) => t.id),
      ...backup.transactions
        .map((t) => t.transferId)
        .filter((id): id is string => Boolean(id)),
    ]);

    let seq = 0;
    const remapped = remapBackup(backup, () => `new-uuid-${++seq}`);

    expect(remapped.warnings).toEqual([]);

    const allNewIds = [
      ...remapped.accounts.map((a) => a.id),
      ...remapped.categories.map((c) => c.id),
      ...remapped.categoryGroups.map((g) => g.id),
      ...remapped.categoryMappings.map((m) => m.id),
      ...remapped.transactions.map((t) => t.id),
      ...remapped.transactions
        .map((t) => t.transferId)
        .filter((id): id is string => Boolean(id)),
    ];

    // No imported id equals any exported id
    for (const id of allNewIds) {
      expect(originalIds.has(id)).toBe(false);
    }

    // Row ids across all 5 tables are distinct
    const rowIds = [
      ...remapped.accounts.map((a) => a.id),
      ...remapped.categories.map((c) => c.id),
      ...remapped.categoryGroups.map((g) => g.id),
      ...remapped.categoryMappings.map((m) => m.id),
      ...remapped.transactions.map((t) => t.id),
    ];
    expect(new Set(rowIds).size).toBe(rowIds.length);

    // Transfer pair shares one new transferId and keeps source=transfer & note JSON untouched
    const xferOut = remapped.transactions.find(
      (t) => t.account === "Cash Wallet" && t.source === "transfer",
    );
    const xferIn = remapped.transactions.find(
      (t) => t.account === "TCBS Investment" && t.source === "transfer",
    );
    expect(xferOut).toBeDefined();
    expect(xferIn).toBeDefined();
    expect(xferOut!.transferId).toBe(xferIn!.transferId);
    expect(xferOut!.transferId).not.toBe("xfer-pair-1");
    expect(JSON.parse(xferOut!.note)).toEqual({
      userNote: "Top up investment",
      toAccount: "TCBS Investment",
    });
    expect(JSON.parse(xferIn!.note)).toEqual({
      userNote: "Top up investment",
      fromAccount: "Cash Wallet",
    });

    // categoryMappings.parentGroupId points to remapped categoryGroups.id
    expect(remapped.categoryMappings[0].parentGroupId).toBe(
      remapped.categoryGroups[0].id,
    );

    // All imported rows have syncVersion=1 and syncedAt=null
    for (const row of [
      ...remapped.accounts,
      ...remapped.categories,
      ...remapped.categoryGroups,
      ...remapped.categoryMappings,
      ...remapped.transactions,
    ]) {
      expect(row.syncVersion).toBe(1);
      expect(row.syncedAt).toBeNull();
    }
  });

  it("rejects duplicate row IDs and missing or invalid sync-schema fields", () => {
    const valid = makeSampleBackup();

    expect(() =>
      parseBackup(
        JSON.stringify({
          ...valid,
          accounts: [valid.accounts[0], { ...valid.accounts[0], name: "Dup" }],
        }),
      ),
    ).toThrow(/duplicate id "acc-cash-1"/i);

    expect(() =>
      parseBackup(
        JSON.stringify({
          ...valid,
          transactions: [
            { ...valid.transactions[0], source: "invalid_source" },
          ],
        }),
      ),
    ).toThrow(/valid transaction source/i);

    expect(() =>
      parseBackup(
        JSON.stringify({
          ...valid,
          transactions: [
            { ...valid.transactions[0], yearMonth: undefined },
          ],
        }),
      ),
    ).toThrow(/"transactions\[0\]\.yearMonth" must be a string/i);

    expect(() =>
      parseBackup(
        JSON.stringify({
          ...valid,
          transactions: [{ ...valid.transactions[0], year: 2026.5 }],
        }),
      ),
    ).toThrow(/"transactions\[0\]\.year" must be an integer/i);

    expect(() =>
      parseBackup(
        JSON.stringify({
          ...valid,
          accounts: [{ ...valid.accounts[0], createdAt: undefined }],
        }),
      ),
    ).toThrow(/"accounts\[0\]\.createdAt" must be a string/i);
  });

  it("skips orphaned categoryMappings whose parentGroupId is missing and emits a warning", () => {
    const backup = makeSampleBackup();
    backup.categoryMappings.push({
      id: "map-orphan",
      subCategory: "Mystery",
      parentGroupId: "missing-group-999",
    });

    let seq = 0;
    const remapped = remapBackup(backup, () => `new-uuid-${++seq}`);

    expect(remapped.categoryMappings).toHaveLength(1);
    expect(remapped.categoryMappings[0].subCategory).toBe("Food");
    expect(
      remapped.categoryMappings.some(
        (m) => m.parentGroupId === "missing-group-999",
      ),
    ).toBe(false);
    expect(remapped.warnings).toHaveLength(1);
    expect(remapped.warnings[0]).toMatch(/missing-group-999/);
  });

  it("formats filename with YYMMDD", () => {
    const filename = formatMoneyInsightBackupFilename(
      new Date(2026, 11, 19, 8, 30, 0),
    );
    expect(filename).toBe("money-insight-backup-261219.json");
  });
});

describe("money-insight backup-service Dexie round-trip", () => {
  const createdDbNames: string[] = [];

  afterEach(async () => {
    vi.restoreAllMocks();
    useSpendingStore.setState({ isDbReady: false, error: null });
    useCategoryGroupStore.setState({ isLoaded: false, error: null });
    for (const name of createdDbNames.splice(0)) {
      await Dexie.delete(name);
    }
  });

  it("exports, imports into an empty DB with identical counts & balances, queues pending sync changes, and refuses non-empty DB", async () => {
    const sourceUser = `src-${crypto.randomUUID()}`;
    const sourceDb = await initDb(sourceUser);
    createdDbNames.push(sourceDb.name);

    const sample = makeSampleBackup();
    await sourceDb.accounts.bulkAdd(
      sample.accounts.map((a) => ({ ...a, syncVersion: 3, syncedAt: 100 })),
    );
    await sourceDb.categories.bulkAdd(
      sample.categories.map((c) => ({ ...c, syncVersion: 2, syncedAt: 100 })),
    );
    await sourceDb.categoryGroups.bulkAdd(
      sample.categoryGroups.map((g) => ({
        ...g,
        syncVersion: 1,
        syncedAt: null,
      })),
    );
    await sourceDb.categoryMappings.bulkAdd(
      sample.categoryMappings.map((m) => ({
        ...m,
        syncVersion: 1,
        syncedAt: null,
      })),
    );
    await sourceDb.transactions.bulkAdd(
      sample.transactions.map((t) => ({ ...t, syncVersion: 4, syncedAt: 100 })),
    );

    const txSpy = vi.spyOn(sourceDb, "transaction");
    const exported = await exportBackup();
    expect(txSpy).toHaveBeenCalledWith(
      "r",
      expect.any(Array),
      expect.any(Function),
    );
    expect(exported.accounts).toHaveLength(2);
    expect(exported.categories).toHaveLength(2);
    expect(exported.categoryGroups).toHaveLength(1);
    expect(exported.categoryMappings).toHaveLength(1);
    expect(exported.transactions).toHaveLength(3);

    // Switch to a fresh empty user DB
    const targetUser = `dst-${crypto.randomUUID()}`;
    const targetDb = await initDb(targetUser);
    createdDbNames.push(targetDb.name);

    const result = await importBackup(JSON.stringify(exported));
    expect(result.counts).toEqual({
      accounts: 2,
      categories: 2,
      categoryGroups: 1,
      categoryMappings: 1,
      transactions: 3,
    });

    // Verify identical counts & per-account balances
    const importedAccounts = await getDb().accounts.toArray();
    const importedTxs = await getDb().transactions.toArray();
    expect(importedAccounts).toHaveLength(2);
    expect(importedTxs).toHaveLength(3);

    const balanceFor = (accountName: string) => {
      const acc = importedAccounts.find((a) => a.name === accountName)!;
      const txSum = importedTxs
        .filter((t) => t.account === accountName)
        .reduce((sum, t) => sum + t.amount, 0);
      return acc.initialBalance + txSum;
    };
    expect(balanceFor("Cash Wallet")).toBe(1000 + 3000 - 1500);
    expect(balanceFor("TCBS Investment")).toBe(500 + 1500);

    // Sync storage sees imported accounts, categories, transactions as pending changes (and NOT categoryGroups/categoryMappings)
    const syncStorage = new IndexedDBSyncStorage();
    const pending = await syncStorage.getPendingChanges();
    expect(pending).toHaveLength(2 + 2 + 3);
    expect(pending.every((r) => r.version === 1)).toBe(true);
    expect(
      pending.some(
        (r) =>
          r.tableName === "categoryGroups" ||
          r.tableName === "categoryMappings",
      ),
    ).toBe(false);

    // Refuses non-empty DB and writes nothing
    await expect(importBackup(exported)).rejects.toThrow(/Import refused/i);
    expect(await getDb().accounts.count()).toBe(2);
    expect(await getDb().transactions.count()).toBe(3);
  });

  it("avoids double-loading categoryGroupStore when spendingStore is ready and surfaces store refresh failures as warnings", async () => {
    const targetUser = `store-refresh-${crypto.randomUUID()}`;
    const targetDb = await initDb(targetUser);
    createdDbNames.push(targetDb.name);

    const initSpy = vi.fn(async () => {
      useSpendingStore.setState({ error: null });
    });
    const loadGroupSpy = vi.fn(async () => undefined);
    useSpendingStore.setState({
      isDbReady: true,
      error: null,
      initFromDatabase: initSpy,
    });
    useCategoryGroupStore.setState({
      isLoaded: true,
      error: null,
      loadFromDatabase: loadGroupSpy,
    });

    const sample = makeSampleBackup();
    const res1 = await importBackup(sample);
    expect(initSpy).toHaveBeenCalledTimes(1);
    expect(loadGroupSpy).not.toHaveBeenCalled();
    expect(res1.warnings).toEqual([]);

    // Next import into fresh DB where refresh reports a store error
    const targetUser2 = `store-refresh-err-${crypto.randomUUID()}`;
    const targetDb2 = await initDb(targetUser2);
    createdDbNames.push(targetDb2.name);

    const failingInitSpy = vi.fn(async () => {
      useSpendingStore.setState({ error: "Simulated store reload failure" });
    });
    useSpendingStore.setState({
      isDbReady: true,
      error: null,
      initFromDatabase: failingInitSpy,
    });

    const res2 = await importBackup(sample);
    expect(res2.warnings).toHaveLength(1);
    expect(res2.warnings[0]).toMatch(/Simulated store reload failure/);
  });
});
