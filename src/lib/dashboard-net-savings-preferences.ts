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
  const defaults = getDefaultDashboardNetSavingsPreferences();

  if (typeof localStorage === "undefined") {
    return defaults;
  }

  try {
    const raw = localStorage.getItem(
      DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
    );
    if (!raw) {
      return defaults;
    }

    const parsed: unknown = JSON.parse(raw);
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      "includeDebtInNetSavings" in parsed &&
      typeof (parsed as { includeDebtInNetSavings: unknown })
        .includeDebtInNetSavings === "boolean"
    ) {
      return {
        includeDebtInNetSavings: (
          parsed as { includeDebtInNetSavings: boolean }
        ).includeDebtInNetSavings,
      };
    }

    return defaults;
  } catch {
    return defaults;
  }
}

/**
 * Saves Dashboard Net Savings preferences to `localStorage`, ignoring storage failures.
 */
export function saveDashboardNetSavingsPreferences(
  preferences: DashboardNetSavingsPreferences,
): void {
  if (typeof localStorage === "undefined") {
    return;
  }

  try {
    localStorage.setItem(
      DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
      JSON.stringify(preferences),
    );
  } catch {
    // Ignore storage failures (e.g., restricted embeds or quota errors).
  }
}
