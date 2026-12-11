/**
 * Reads a boolean flag field from a JSON object in `localStorage`, falling back to
 * `defaultValue` on missing, malformed, wrong-typed, or inaccessible storage.
 */
export function loadBooleanPreference(
  storageKey: string,
  field: string,
  defaultValue: boolean,
): boolean {
  try {
    if (typeof localStorage === "undefined") {
      return defaultValue;
    }

    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return defaultValue;
    }

    const parsed: unknown = JSON.parse(raw);
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      Object.prototype.hasOwnProperty.call(parsed, field)
    ) {
      const value = (parsed as Record<string, unknown>)[field];
      if (typeof value === "boolean") {
        return value;
      }
    }

    return defaultValue;
  } catch {
    return defaultValue;
  }
}

/**
 * Persists a single boolean preference field as JSON in `localStorage`, ignoring storage failures.
 */
export function saveBooleanPreference(
  storageKey: string,
  field: string,
  value: boolean,
): void {
  try {
    if (typeof localStorage === "undefined") {
      return;
    }

    localStorage.setItem(storageKey, JSON.stringify({ [field]: value }));
  } catch {
    // Ignore storage failures (e.g., restricted embeds or quota errors).
  }
}
