import {
  loadBooleanPreference,
  saveBooleanPreference,
} from "./client-preference-storage";

/**
 * LocalStorage key for client-only Dashboard Net Savings preferences.
 */
export const DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY =
  "money-insight:dashboard-net-savings-preferences";

/**
 * Client-persisted Dashboard Net Savings options.
 */
export interface DashboardNetSavingsPreferences {
  includeDebtInNetSavings: boolean;
}

/**
 * Returns default client preferences for Net Savings debt handling (`true` / ON by default).
 */
export function getDefaultDashboardNetSavingsPreferences(): DashboardNetSavingsPreferences {
  return {
    includeDebtInNetSavings: true,
  };
}

/**
 * Loads Dashboard Net Savings preferences from `localStorage`, falling back to defaults on
 * missing, malformed, wrong-typed, or inaccessible storage.
 */
export function loadDashboardNetSavingsPreferences(): DashboardNetSavingsPreferences {
  return {
    includeDebtInNetSavings: loadBooleanPreference(
      DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
      "includeDebtInNetSavings",
      getDefaultDashboardNetSavingsPreferences().includeDebtInNetSavings,
    ),
  };
}

/**
 * Saves Dashboard Net Savings preferences to `localStorage`, ignoring storage failures.
 */
export function saveDashboardNetSavingsPreferences(
  preferences: DashboardNetSavingsPreferences,
): void {
  saveBooleanPreference(
    DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
    "includeDebtInNetSavings",
    preferences.includeDebtInNetSavings,
  );
}
