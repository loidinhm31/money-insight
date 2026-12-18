import type {
  Account,
  Category,
  CategoryGroup,
  CategoryMapping,
  Transaction,
} from "../shared/types";

export const MONEY_INSIGHT_BACKUP_FORMAT = "money-insight-backup" as const;
export const MONEY_INSIGHT_BACKUP_VERSION = 1 as const;

export type BackupAccount = Omit<Account, "syncVersion" | "syncedAt">;
export type BackupCategory = Omit<Category, "syncVersion" | "syncedAt">;
export type BackupCategoryGroup = Omit<
  CategoryGroup,
  "syncVersion" | "syncedAt"
>;
export type BackupCategoryMapping = Omit<
  CategoryMapping,
  "syncVersion" | "syncedAt"
>;
export type BackupTransaction = Omit<Transaction, "syncVersion" | "syncedAt">;

export interface MoneyInsightBackupV1 {
  format: typeof MONEY_INSIGHT_BACKUP_FORMAT;
  version: typeof MONEY_INSIGHT_BACKUP_VERSION;
  exportedAt: string;
  accounts: BackupAccount[];
  categories: BackupCategory[];
  categoryGroups: BackupCategoryGroup[];
  categoryMappings: BackupCategoryMapping[];
  transactions: BackupTransaction[];
}

export interface BackupSummaryCounts {
  accounts: number;
  categories: number;
  categoryGroups: number;
  categoryMappings: number;
  transactions: number;
}

type SyncFields = {
  syncVersion?: unknown;
  syncedAt?: unknown;
  serverVersion?: unknown;
};

/**
 * Remove sync metadata fields from a stored Dexie record before exporting or remapping.
 */
export function stripSyncFields<T extends object>(
  row: T,
): Omit<T, "syncVersion" | "syncedAt" | "serverVersion"> {
  const {
    syncVersion: _syncVersion,
    syncedAt: _syncedAt,
    serverVersion: _serverVersion,
    ...rest
  } = row as T & SyncFields;
  return rest as Omit<T, "syncVersion" | "syncedAt" | "serverVersion">;
}

/**
 * Build a MoneyInsightBackupV1 payload from raw database rows.
 */
export function buildMoneyInsightBackup(params: {
  accounts: Account[];
  categories: Category[];
  categoryGroups: CategoryGroup[];
  categoryMappings: CategoryMapping[];
  transactions: Transaction[];
  exportedAt?: string;
}): MoneyInsightBackupV1 {
  return {
    format: MONEY_INSIGHT_BACKUP_FORMAT,
    version: MONEY_INSIGHT_BACKUP_VERSION,
    exportedAt: params.exportedAt ?? new Date().toISOString(),
    accounts: params.accounts.map((row) => stripSyncFields(row)),
    categories: params.categories.map((row) => stripSyncFields(row)),
    categoryGroups: params.categoryGroups.map((row) => stripSyncFields(row)),
    categoryMappings: params.categoryMappings.map((row) =>
      stripSyncFields(row),
    ),
    transactions: params.transactions.map((row) => stripSyncFields(row)),
  };
}

const VALID_TRANSACTION_SOURCES = new Set<string>([
  "csv_import",
  "manual",
  "balance_adjustment",
  "transfer",
  "debt_initialization",
  "debt_settlement",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertFiniteNumber(
  value: unknown,
  tableName: string,
  index: number,
  field: string,
): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(
      `Invalid backup: "${tableName}[${index}].${field}" must be a finite number.`,
    );
  }
}

function assertInteger(
  value: unknown,
  tableName: string,
  index: number,
  field: string,
): void {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new Error(
      `Invalid backup: "${tableName}[${index}].${field}" must be an integer.`,
    );
  }
}

function assertString(
  value: unknown,
  tableName: string,
  index: number,
  field: string,
): void {
  if (typeof value !== "string") {
    throw new Error(
      `Invalid backup: "${tableName}[${index}].${field}" must be a string.`,
    );
  }
}

function assertBoolean(
  value: unknown,
  tableName: string,
  index: number,
  field: string,
): void {
  if (typeof value !== "boolean") {
    throw new Error(
      `Invalid backup: "${tableName}[${index}].${field}" must be a boolean.`,
    );
  }
}

function assertBackupRows<T extends { id: string }>(
  value: unknown,
  tableName: string,
  validateRow: (row: Record<string, unknown>, index: number) => void,
): T[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid backup: "${tableName}" must be an array.`);
  }

  const seenIds = new Set<string>();

  return value.map((item, index) => {
    if (!isPlainObject(item)) {
      throw new Error(
        `Invalid backup: "${tableName}[${index}]" must be an object.`,
      );
    }
    if (typeof item.id !== "string" || item.id.trim().length === 0) {
      throw new Error(
        `Invalid backup: "${tableName}[${index}].id" must be a non-empty string.`,
      );
    }
    if (seenIds.has(item.id)) {
      throw new Error(
        `Invalid backup: duplicate id "${item.id}" in "${tableName}[${index}]".`,
      );
    }
    seenIds.add(item.id);
    validateRow(item, index);
    return stripSyncFields(item) as unknown as T;
  });
}

/**
 * Parse and validate a Money Insight JSON backup string.
 */
export function parseBackup(json: string): MoneyInsightBackupV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Invalid backup file: content is not valid JSON.");
  }

  if (!isPlainObject(parsed)) {
    throw new Error("Invalid backup file: expected a JSON object.");
  }

  if (parsed.format !== MONEY_INSIGHT_BACKUP_FORMAT) {
    throw new Error(
      `Unsupported backup format: expected "${MONEY_INSIGHT_BACKUP_FORMAT}".`,
    );
  }

  if (parsed.version !== MONEY_INSIGHT_BACKUP_VERSION) {
    throw new Error(
      `Unsupported backup version: ${String(parsed.version)}. Expected version ${MONEY_INSIGHT_BACKUP_VERSION}.`,
    );
  }

  if (typeof parsed.exportedAt !== "string" || parsed.exportedAt.length === 0) {
    throw new Error('Invalid backup: "exportedAt" must be a string.');
  }

  const accounts = assertBackupRows<BackupAccount>(
    parsed.accounts,
    "accounts",
    (row, index) => {
      assertString(row.name, "accounts", index, "name");
      assertString(row.currency, "accounts", index, "currency");
      assertFiniteNumber(
        row.initialBalance,
        "accounts",
        index,
        "initialBalance",
      );
      assertString(row.createdAt, "accounts", index, "createdAt");
      assertString(row.updatedAt, "accounts", index, "updatedAt");
    },
  );

  const categories = assertBackupRows<BackupCategory>(
    parsed.categories,
    "categories",
    (row, index) => {
      assertString(row.name, "categories", index, "name");
      assertBoolean(row.isExpense, "categories", index, "isExpense");
    },
  );

  const categoryGroups = assertBackupRows<BackupCategoryGroup>(
    parsed.categoryGroups,
    "categoryGroups",
    (row, index) => {
      assertString(row.name, "categoryGroups", index, "name");
      assertBoolean(row.isExpense, "categoryGroups", index, "isExpense");
    },
  );

  const categoryMappings = assertBackupRows<BackupCategoryMapping>(
    parsed.categoryMappings,
    "categoryMappings",
    (row, index) => {
      assertString(row.subCategory, "categoryMappings", index, "subCategory");
      assertString(
        row.parentGroupId,
        "categoryMappings",
        index,
        "parentGroupId",
      );
    },
  );

  const transactions = assertBackupRows<BackupTransaction>(
    parsed.transactions,
    "transactions",
    (row, index) => {
      if (
        typeof row.source !== "string" ||
        !VALID_TRANSACTION_SOURCES.has(row.source)
      ) {
        throw new Error(
          `Invalid backup: "transactions[${index}].source" must be a valid transaction source.`,
        );
      }
      assertString(row.note, "transactions", index, "note");
      assertFiniteNumber(row.amount, "transactions", index, "amount");
      assertString(row.category, "transactions", index, "category");
      assertString(row.account, "transactions", index, "account");
      assertString(row.currency, "transactions", index, "currency");
      assertString(row.date, "transactions", index, "date");
      assertBoolean(row.excludeReport, "transactions", index, "excludeReport");
      assertFiniteNumber(row.expense, "transactions", index, "expense");
      assertFiniteNumber(row.income, "transactions", index, "income");
      assertString(row.yearMonth, "transactions", index, "yearMonth");
      assertInteger(row.year, "transactions", index, "year");
      assertInteger(row.month, "transactions", index, "month");
      assertString(row.createdAt, "transactions", index, "createdAt");
      assertString(row.updatedAt, "transactions", index, "updatedAt");
    },
  );

  return {
    format: MONEY_INSIGHT_BACKUP_FORMAT,
    version: MONEY_INSIGHT_BACKUP_VERSION,
    exportedAt: parsed.exportedAt,
    accounts,
    categories,
    categoryGroups,
    categoryMappings,
    transactions,
  };
}

/**
 * Return per-table record counts for previewing a backup.
 */
export function getBackupSummary(
  backup: MoneyInsightBackupV1,
): BackupSummaryCounts {
  return {
    accounts: backup.accounts.length,
    categories: backup.categories.length,
    categoryGroups: backup.categoryGroups.length,
    categoryMappings: backup.categoryMappings.length,
    transactions: backup.transactions.length,
  };
}

/**
 * Format export filename as money-insight-backup-YYMMDD.json.
 */
export function formatMoneyInsightBackupFilename(
  date: Date = new Date(),
): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `money-insight-backup-${yy}${mm}${dd}.json`;
}
