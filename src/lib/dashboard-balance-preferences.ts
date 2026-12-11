import {
  loadBooleanPreference,
  saveBooleanPreference,
} from "./client-preference-storage";

/**
 * LocalStorage key for client-only Dashboard Total Balance preferences.
 */
export const DASHBOARD_BALANCE_PREFERENCES_STORAGE_KEY =
  "money-insight:dashboard-balance-preferences";

/**
 * Client-persisted Dashboard Total Balance options.
 */
export interface DashboardBalancePreferences {
  includeDebtInTotalBalance: boolean;
}

/**
 * Returns default client preferences for Total Balance debt handling (`true` / ON by default).
 */
export function getDefaultDashboardBalancePreferences(): DashboardBalancePreferences {
  return {
    includeDebtInTotalBalance: true,
  };
}

/**
 * Loads Dashboard Total Balance preferences from `localStorage`, falling back to defaults on
 * missing, malformed, wrong-typed, or inaccessible storage.
 */
export function loadDashboardBalancePreferences(): DashboardBalancePreferences {
  return {
    includeDebtInTotalBalance: loadBooleanPreference(
      DASHBOARD_BALANCE_PREFERENCES_STORAGE_KEY,
      "includeDebtInTotalBalance",
      getDefaultDashboardBalancePreferences().includeDebtInTotalBalance,
    ),
  };
}

/**
 * Saves Dashboard Total Balance preferences to `localStorage`, ignoring storage failures.
 */
export function saveDashboardBalancePreferences(
  preferences: DashboardBalancePreferences,
): void {
  saveBooleanPreference(
    DASHBOARD_BALANCE_PREFERENCES_STORAGE_KEY,
    "includeDebtInTotalBalance",
    preferences.includeDebtInTotalBalance,
  );
}
