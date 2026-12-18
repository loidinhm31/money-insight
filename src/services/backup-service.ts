import { getDb } from "../adapters/web/database";
import {
  buildMoneyInsightBackup,
  parseBackup,
  type BackupSummaryCounts,
  type MoneyInsightBackupV1,
} from "../lib/money-insight-backup-format";
import { remapBackup } from "../lib/money-insight-backup-remap";

export interface LocalBackupGuardStatus {
  hasExistingData: boolean;
  accountsCount: number;
  transactionsCount: number;
}

export interface ImportBackupResult {
  counts: BackupSummaryCounts;
  warnings: string[];
}

/**
 * Check whether the local database already contains accounts or transactions.
 */
export async function getLocalBackupGuardStatus(): Promise<LocalBackupGuardStatus> {
  const db = getDb();
  const [accountsCount, transactionsCount] = await Promise.all([
    db.accounts.count(),
    db.transactions.count(),
  ]);
  return {
    hasExistingData: accountsCount > 0 || transactionsCount > 0,
    accountsCount,
    transactionsCount,
  };
}

/**
 * Export accounts, categories, categoryGroups, categoryMappings, and transactions
 * as a raw MoneyInsightBackupV1 payload with sync metadata stripped.
 */
export async function exportBackup(): Promise<MoneyInsightBackupV1> {
  const db = getDb();
  const [
    accounts,
    categories,
    categoryGroups,
    categoryMappings,
    transactions,
  ] = await db.transaction(
    "r",
    [
      db.accounts,
      db.categories,
      db.categoryGroups,
      db.categoryMappings,
      db.transactions,
    ],
    async () =>
      Promise.all([
        db.accounts.toArray(),
        db.categories.toArray(),
        db.categoryGroups.toArray(),
        db.categoryMappings.toArray(),
        db.transactions.toArray(),
      ]),
  );

  return buildMoneyInsightBackup({
    accounts,
    categories,
    categoryGroups,
    categoryMappings,
    transactions,
  });
}

async function resolveBackupInput(
  input: File | string | MoneyInsightBackupV1,
): Promise<MoneyInsightBackupV1> {
  if (typeof input === "string") {
    return parseBackup(input);
  }
  if (typeof File !== "undefined" && input instanceof File) {
    const text = await input.text();
    return parseBackup(text);
  }
  return parseBackup(JSON.stringify(input));
}

async function refreshStoresAfterImport(): Promise<string[]> {
  const warnings: string[] = [];
  try {
    const { useSpendingStore, useCategoryGroupStore } = await import(
      "../stores"
    );
    const spendingStore = useSpendingStore.getState();
    const categoryGroupStore = useCategoryGroupStore.getState();

    if (spendingStore.isDbReady) {
      // initFromDatabase() already reloads useCategoryGroupStore internally.
      await spendingStore.initFromDatabase();
      const spendingError = useSpendingStore.getState().error;
      const groupError = useCategoryGroupStore.getState().error;
      if (spendingError || groupError) {
        warnings.push(
          `Backup was saved to local storage, but refreshing the UI state failed (${spendingError ?? groupError}). Reload the page to view imported data.`,
        );
      }
    } else if (categoryGroupStore.isLoaded) {
      await categoryGroupStore.loadFromDatabase();
      const groupError = useCategoryGroupStore.getState().error;
      if (groupError) {
        warnings.push(
          `Backup was saved to local storage, but refreshing category groups failed (${groupError}). Reload the page to view imported data.`,
        );
      }
    }
  } catch (error) {
    console.error("[backup] Failed to refresh local stores after import:", error);
    const message =
      error instanceof Error ? error.message : "unknown refresh error";
    warnings.push(
      `Backup was saved to local storage, but refreshing the UI state failed (${message}). Reload the page to view imported data.`,
    );
  }
  return warnings;
}

/**
 * Import a Money Insight JSON backup into an empty local database.
 * Refuses if any account or transaction already exists, remaps all IDs,
 * and writes all 5 tables inside a single all-or-nothing Dexie transaction.
 */
export async function importBackup(
  input: File | string | MoneyInsightBackupV1,
): Promise<ImportBackupResult> {
  const parsed = await resolveBackupInput(input);
  const remapped = remapBackup(parsed);
  const db = getDb();

  await db.transaction(
    "rw",
    [
      db.accounts,
      db.categories,
      db.categoryGroups,
      db.categoryMappings,
      db.transactions,
    ],
    async () => {
      const [accountsCount, transactionsCount] = await Promise.all([
        db.accounts.count(),
        db.transactions.count(),
      ]);

      if (accountsCount > 0 || transactionsCount > 0) {
        throw new Error(
          `Import refused: local database already contains ${accountsCount} account(s) and ${transactionsCount} transaction(s). Import is only allowed into an empty database.`,
        );
      }

      if (remapped.accounts.length > 0) {
        await db.accounts.bulkAdd(remapped.accounts);
      }
      if (remapped.categories.length > 0) {
        await db.categories.bulkAdd(remapped.categories);
      }
      if (remapped.categoryGroups.length > 0) {
        await db.categoryGroups.bulkAdd(remapped.categoryGroups);
      }
      if (remapped.categoryMappings.length > 0) {
        await db.categoryMappings.bulkAdd(remapped.categoryMappings);
      }
      if (remapped.transactions.length > 0) {
        await db.transactions.bulkAdd(remapped.transactions);
      }
    },
  );

  const refreshWarnings = await refreshStoresAfterImport();

  return {
    counts: {
      accounts: remapped.accounts.length,
      categories: remapped.categories.length,
      categoryGroups: remapped.categoryGroups.length,
      categoryMappings: remapped.categoryMappings.length,
      transactions: remapped.transactions.length,
    },
    warnings: [...remapped.warnings, ...refreshWarnings],
  };
}
