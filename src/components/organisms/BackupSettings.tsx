import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Upload,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle, Button } from "../atoms";
import {
  formatMoneyInsightBackupFilename,
  getBackupSummary,
  parseBackup,
  type BackupSummaryCounts,
  type MoneyInsightBackupV1,
} from "../../lib/money-insight-backup-format";
import * as backupService from "../../services/backup-service";

interface PendingImportPreview {
  filename: string;
  backup: MoneyInsightBackupV1;
  counts: BackupSummaryCounts;
}

export const BackupSettings: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [localHasData, setLocalHasData] = useState(false);
  const [preview, setPreview] = useState<PendingImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);

  const refreshLocalStatus = async () => {
    try {
      const status = await backupService.getLocalBackupGuardStatus();
      setLocalHasData(status.hasExistingData);
    } catch {
      // DB might not be initialized yet in isolated renders
    }
  };

  useEffect(() => {
    refreshLocalStatus();
  }, []);

  const handleExport = async () => {
    setIsExporting(true);
    setError(null);
    setSuccessMessage(null);
    setImportWarnings([]);
    try {
      const backup = await backupService.exportBackup();
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = formatMoneyInsightBackupFilename();
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      const counts = getBackupSummary(backup);
      setSuccessMessage(
        `Exported ${counts.accounts} accounts, ${counts.categories} categories, ${counts.categoryGroups} category groups, ${counts.categoryMappings} category mappings, and ${counts.transactions} transactions.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export backup");
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setSuccessMessage(null);
    setImportWarnings([]);

    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      setPreview({
        filename: file.name,
        backup: parsed,
        counts: getBackupSummary(parsed),
      });
      await refreshLocalStatus();
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Invalid backup file");
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;

    setIsImporting(true);
    setError(null);
    setSuccessMessage(null);
    setImportWarnings([]);
    try {
      const result = await backupService.importBackup(preview.backup);
      setPreview(null);
      setImportWarnings(result.warnings);
      setSuccessMessage(
        `Imported ${result.counts.accounts} accounts, ${result.counts.categories} categories, ${result.counts.categoryGroups} category groups, ${result.counts.categoryMappings} category mappings, and ${result.counts.transactions} transactions. Trigger Cloud Sync to push synced tables.`,
      );
      await refreshLocalStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import backup");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Alert variant="warning">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Partial backup scope</AlertTitle>
        <AlertDescription className="space-y-1">
          <p>
            <strong>Excluded:</strong> <code>debts</code>,{" "}
            <code>debtSettlements</code>, and <code>budgets</code> are omitted
            from this backup (debt-linked transactions import as plain
            transactions without debt rows).
          </p>
          <p>
            <strong>Local-only:</strong> <code>categoryGroups</code> and{" "}
            <code>categoryMappings</code> are restored locally only and do not
            sync to the server.
          </p>
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={handleExport}
          disabled={isExporting || isImporting}
        >
          <Download className="h-4 w-4 mr-2" />
          {isExporting ? "Exporting..." : "Export backup (JSON)"}
        </Button>

        <Button
          type="button"
          variant="secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={isExporting || isImporting}
        >
          <Upload className="h-4 w-4 mr-2" />
          Import backup
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {localHasData && (
        <p className="text-xs text-muted-foreground">
          Local database already contains accounts or transactions. Import is
          blocked unless the local database is empty.
        </p>
      )}

      {preview && (
        <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <FileJson className="h-4 w-4 text-primary" />
            <span>Preview: {preview.filename}</span>
          </div>

          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-muted-foreground">
            <li>Accounts: {preview.counts.accounts}</li>
            <li>Categories: {preview.counts.categories}</li>
            <li>Category groups: {preview.counts.categoryGroups}</li>
            <li>Category mappings: {preview.counts.categoryMappings}</li>
            <li>Transactions: {preview.counts.transactions}</li>
          </ul>

          <p className="text-xs text-muted-foreground">
            All row IDs and transfer pair IDs will be regenerated with new
            UUIDs. Account names and transfer notes remain unchanged.
          </p>

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmImport}
              disabled={isImporting}
            >
              {isImporting ? "Importing..." : "Confirm import"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setPreview(null)}
              disabled={isImporting}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {importWarnings.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Import warnings</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4 space-y-0.5">
              {importWarnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {successMessage && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}
    </div>
  );
};
