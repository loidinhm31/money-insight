import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
  getDefaultDashboardNetSavingsPreferences,
  loadDashboardNetSavingsPreferences,
  saveDashboardNetSavingsPreferences,
} from "./dashboard-net-savings-preferences";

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

describe("dashboardNetSavingsPreferences", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createStorageMock());
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("defaults includeDebtInNetSavings to true when storage is empty", () => {
    expect(getDefaultDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: true,
    });
    expect(loadDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: true,
    });
  });

  it("round-trips false and true values through localStorage", () => {
    saveDashboardNetSavingsPreferences({ includeDebtInNetSavings: false });
    expect(loadDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: false,
    });

    saveDashboardNetSavingsPreferences({ includeDebtInNetSavings: true });
    expect(loadDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: true,
    });
  });

  it("falls back to default true on malformed JSON", () => {
    localStorage.setItem(
      DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
      "{invalid-json",
    );

    expect(loadDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: true,
    });
  });

  it("falls back to default true on non-boolean values", () => {
    for (const invalidPayload of [
      JSON.stringify({ includeDebtInNetSavings: "false" }),
      JSON.stringify({ includeDebtInNetSavings: 0 }),
      JSON.stringify({ includeDebtInNetSavings: null }),
      JSON.stringify({}),
      JSON.stringify(null),
      JSON.stringify("false"),
    ]) {
      localStorage.setItem(
        DASHBOARD_NET_SAVINGS_PREFERENCES_STORAGE_KEY,
        invalidPayload,
      );

      expect(loadDashboardNetSavingsPreferences()).toEqual({
        includeDebtInNetSavings: true,
      });
    }
  });

  it("handles undefined localStorage safely without throwing", () => {
    vi.stubGlobal("localStorage", undefined);

    expect(loadDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: true,
    });
    expect(() =>
      saveDashboardNetSavingsPreferences({ includeDebtInNetSavings: false }),
    ).not.toThrow();
  });

  it("handles throwing getItem and setItem safely without throwing", () => {
    const throwingStorage: Storage = {
      ...createStorageMock(),
      getItem() {
        throw new Error("SecurityError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };
    vi.stubGlobal("localStorage", throwingStorage);

    expect(loadDashboardNetSavingsPreferences()).toEqual({
      includeDebtInNetSavings: true,
    });
    expect(() =>
      saveDashboardNetSavingsPreferences({ includeDebtInNetSavings: false }),
    ).not.toThrow();
  });

  it("handles throwing localStorage property getter safely without throwing", () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "localStorage",
    );
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError: storage access denied");
      },
    });

    try {
      expect(loadDashboardNetSavingsPreferences()).toEqual({
        includeDebtInNetSavings: true,
      });
      expect(() =>
        saveDashboardNetSavingsPreferences({ includeDebtInNetSavings: false }),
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
