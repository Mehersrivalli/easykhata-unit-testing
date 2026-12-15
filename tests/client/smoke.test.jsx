import React from "react";
import { describe, test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { formatCurrency, formatDate } from "@client/utils/helpers";
import { AuthProvider, useAuth } from "@client/context/AuthContext";
import DashboardFilterBar from "@client/components/dashboard/DashboardFilterBar";
import { I18nextProvider } from "react-i18next";
import i18n from "@client/i18n/i18n";
import api from "@client/api/client";

// Mock API calls so AuthProvider warmup ping doesn't make unhandled real network requests
vi.spyOn(api, "get").mockImplementation(() => Promise.resolve({ data: {} }));
vi.spyOn(api, "post").mockImplementation(() => Promise.resolve({ data: {} }));

// Helper component that consumes useAuth hook
function AuthStatusConsumer() {
  const { user, loading } = useAuth();
  return (
    <div>
      <span data-testid="auth-loading">{loading ? "Loading" : "Ready"}</span>
      <span data-testid="auth-user">{user ? user.name : "Guest"}</span>
    </div>
  );
}

describe("Client Smoke Tests", () => {
  test("(a) Import helper from @client/utils/helpers.js and call formatCurrency", () => {
    const formatted = formatCurrency(21991);
    expect(formatted).toBeDefined();
    expect(formatted).toMatch(/21,991/);

    const dateFormatted = formatDate("2026-10-31T00:00:00.000Z");
    expect(dateFormatted).toBeDefined();
  });

  test("(3) Render hook-using components from app to prove single React instance", () => {
    // 1. Render AuthProvider with useAuth consumer
    render(
      <AuthProvider>
        <AuthStatusConsumer />
      </AuthProvider>
    );

    // Verify component rendered and hooks executed without "Invalid hook call"
    expect(screen.getByTestId("auth-loading")).toBeInTheDocument();
    expect(screen.getByTestId("auth-user")).toHaveTextContent("Guest");

    // 2. Render DashboardFilterBar with i18n provider
    const setTimeFilter = vi.fn();
    const setCustomStartDate = vi.fn();
    const setCustomEndDate = vi.fn();

    render(
      <I18nextProvider i18n={i18n}>
        <DashboardFilterBar
          timeFilter="current_month"
          setTimeFilter={setTimeFilter}
          customStartDate=""
          setCustomStartDate={setCustomStartDate}
          customEndDate=""
          setCustomEndDate={setCustomEndDate}
          monthStartDate="2026-10-01"
          monthEndDate="2026-10-31"
          allStartDate=""
          allEndDate=""
        />
      </I18nextProvider>
    );

    // Confirm buttons rendered through React and i18n
    expect(screen.getByRole("button", { name: /This Month/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /All/i })).toBeInTheDocument();
  });
});
