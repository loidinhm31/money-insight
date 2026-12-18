import type {
  Account,
  Category,
  CategoryGroup,
  CategoryMapping,
  Transaction,
} from "../shared/types";
import {
  stripSyncFields,
  type MoneyInsightBackupV1,
} from "./money-insight-backup-format";

export interface MoneyInsightIdMaps {
  accounts: Map<string, string>;
  categories: Map<string, string>;
  categoryGroups: Map<string, string>;
  categoryMappings: Map<string, string>;
  transactions: Map<string, string>;
  transfers: Map<string, string>;
}

export interface RemappedMoneyInsightData {
  accounts: Account[];
  categories: Category[];
  categoryGroups: CategoryGroup[];
  categoryMappings: CategoryMapping[];
  transactions: Transaction[];
  idMaps: MoneyInsightIdMaps;
  warnings: string[];
}

function remapRowId(
  oldId: string,
  map: Map<string, string>,
  newId: () => string,
): string {
  const existing = map.get(oldId);
  if (existing) return existing;
  const generated = newId();
  map.set(oldId, generated);
  return generated;
}

/**
 * Purely remap all row IDs, transferIds, and categoryMappings.parentGroupId in a Money Insight backup.
 * Account-name references and transfer JSON notes are preserved untouched.
 * Sync tracking is reset to syncVersion=1, syncedAt=null so synced tables queue for push.
 */
export function remapBackup(
  backup: MoneyInsightBackupV1,
  newId: () => string = () => crypto.randomUUID(),
): RemappedMoneyInsightData {
  const idMaps: MoneyInsightIdMaps = {
    accounts: new Map(),
    categories: new Map(),
    categoryGroups: new Map(),
    categoryMappings: new Map(),
    transactions: new Map(),
    transfers: new Map(),
  };
  const warnings: string[] = [];

  const accounts: Account[] = backup.accounts.map((row) => ({
    ...stripSyncFields(row),
    id: remapRowId(row.id, idMaps.accounts, newId),
    syncVersion: 1,
    syncedAt: null,
  }));

  const categories: Category[] = backup.categories.map((row) => ({
    ...stripSyncFields(row),
    id: remapRowId(row.id, idMaps.categories, newId),
    syncVersion: 1,
    syncedAt: null,
  }));

  const categoryGroups: CategoryGroup[] = backup.categoryGroups.map((row) => ({
    ...stripSyncFields(row),
    id: remapRowId(row.id, idMaps.categoryGroups, newId),
    syncVersion: 1,
    syncedAt: null,
  }));

  const categoryMappings: CategoryMapping[] = [];
  for (const row of backup.categoryMappings) {
    const remappedParentGroupId = idMaps.categoryGroups.get(row.parentGroupId);
    if (!remappedParentGroupId) {
      warnings.push(
        `Skipped category mapping "${row.subCategory}" because parent group "${row.parentGroupId}" is missing from backup.`,
      );
      continue;
    }
    categoryMappings.push({
      ...stripSyncFields(row),
      id: remapRowId(row.id, idMaps.categoryMappings, newId),
      parentGroupId: remappedParentGroupId,
      syncVersion: 1,
      syncedAt: null,
    });
  }

  const transactions: Transaction[] = backup.transactions.map((row) => {
    const cleanRow = stripSyncFields(row);
    const remappedTransferId =
      typeof cleanRow.transferId === "string" && cleanRow.transferId.length > 0
        ? remapRowId(cleanRow.transferId, idMaps.transfers, newId)
        : cleanRow.transferId;

    return {
      ...cleanRow,
      id: remapRowId(row.id, idMaps.transactions, newId),
      ...(remappedTransferId !== undefined
        ? { transferId: remappedTransferId }
        : {}),
      syncVersion: 1,
      syncedAt: null,
    };
  });

  return {
    accounts,
    categories,
    categoryGroups,
    categoryMappings,
    transactions,
    idMaps,
    warnings,
  };
}
