import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DASHBOARD_BALANCE_PREFERENCES_STORAGE_KEY,
  getDefaultDashboardBalancePreferences,
  loadDashboardBalancePreferences,
  saveDashboardBalancePreferences,
} from "./dashboard-balance-preferences";

function createStorageMock(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key) {
      return store.get(key) ?? null;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key) {
      store.delete(key);
    },
    setItem(key, value) {
      store.set(key, value);
    },
  };
}

describe("dashboardBalancePreferences", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createStorageMock());
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("defaults includeDebtInTotalBalance to true", () => {
    expect(getDefaultDashboardBalancePreferences()).toEqual({
      includeDebtInTotalBalance: true,
    });
    expect(loadDashboardBalancePreferences()).toEqual({
      includeDebtInTotalBalance: true,
    });
  });

  it("round-trips false and true values through localStorage", () => {
    saveDashboardBalancePreferences({ includeDebtInTotalBalance: false });
    expect(loadDashboardBalancePreferences()).toEqual({
      includeDebtInTotalBalance: false,
    });

    saveDashboardBalancePreferences({ includeDebtInTotalBalance: true });
    expect(loadDashboardBalancePreferences()).toEqual({
      includeDebtInTotalBalance: true,
    });
  });

  it("falls back to true on corrupt JSON or wrong-typed payloads", () => {
    for (const payload of [
      "{invalid",
      JSON.stringify({ includeDebtInTotalBalance: "false" }),
      JSON.stringify({ includeDebtInTotalBalance: 0 }),
      JSON.stringify([]),
      JSON.stringify(null),
    ]) {
      localStorage.setItem(DASHBOARD_BALANCE_PREFERENCES_STORAGE_KEY, payload);
      expect(loadDashboardBalancePreferences()).toEqual({
        includeDebtInTotalBalance: true,
      });
    }
  });

  it("handles unavailable or throwing localStorage getter safely", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(loadDashboardBalancePreferences()).toEqual({
      includeDebtInTotalBalance: true,
    });
    expect(() =>
      saveDashboardBalancePreferences({ includeDebtInTotalBalance: false }),
    ).not.toThrow();

    const originalDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "localStorage",
    );
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    try {
      expect(loadDashboardBalancePreferences()).toEqual({
        includeDebtInTotalBalance: true,
      });
      expect(() =>
        saveDashboardBalancePreferences({ includeDebtInTotalBalance: false }),
      ).not.toThrow();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "localStorage", originalDescriptor);
      } else {
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
    }
  });
});
