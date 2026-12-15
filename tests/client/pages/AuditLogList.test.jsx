import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AuditLogList from "c:/Users/sriva/easy-khata/client/src/pages/audit/AuditLogList.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";
import { auditAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  auditAPI: {
    exportLogs: vi.fn(),
  },
}));

// Mock AuditDiffModal
vi.mock("c:/Users/sriva/easy-khata/client/src/components/audit/AuditDiffModal", () => ({
  default: ({ log, onClose }) =>
    log ? (
      <div data-testid="audit-diff-modal">
        <span>Modal for action: {log.action}</span>
        <button onClick={onClose}>Close Diff Modal</button>
      </div>
    ) : null,
}));

describe("AuditLogList Component", () => {
  const mockRefetch = vi.fn();

  const mockLogs = [
    {
      _id: "log-1",
      action: "BILL_CREATE",
      operationType: "CREATE",
      category: "BILLING",
      severity: "INFO",
      createdAt: "2026-10-31T10:00:00.000Z",
      actor: { name: "Ravi Kumar", role: "salesperson" },
      target: { resourceType: "Order", identifier: "INV-001" },
      summary: "Created order INV-001",
    },
    {
      _id: "log-2",
      action: "CUSTOMER_DELETE",
      operationType: "DELETE",
      category: "CUSTOMERS",
      severity: "CRITICAL",
      createdAt: "2026-10-30T15:30:00.000Z",
      actor: { name: "Admin Boss", role: "flty_admin" },
      target: { resourceType: "Customer", identifier: "Acme Enterprises" },
      summary: "Deleted customer Acme Enterprises",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock window.URL methods for export test
    window.URL.createObjectURL = vi.fn(() => "blob:mock-export-url");
    window.URL.revokeObjectURL = vi.fn();

    vi.spyOn(useQueriesModule, "useAuditLogs").mockReturnValue({
      data: { logs: mockLogs, total: 2 },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: mockRefetch,
    });

    auditAPI.exportLogs.mockResolvedValue(new ArrayBuffer(100));
  });

  const renderComponent = () => render(<AuditLogList />);

  it("renders loading spinner while query is loading", () => {
    vi.spyOn(useQueriesModule, "useAuditLogs").mockReturnValue({
      data: null,
      isLoading: true,
      isFetching: false,
      isError: false,
      refetch: mockRefetch,
    });

    renderComponent();
    expect(screen.getByText(/Loading.../i)).toBeInTheDocument();
  });

  it("renders error state with retry button when query fails", () => {
    vi.spyOn(useQueriesModule, "useAuditLogs").mockReturnValue({
      data: null,
      isLoading: false,
      isError: true,
      error: { message: "Failed to connect to audit service" },
      refetch: mockRefetch,
    });

    renderComponent();
    expect(screen.getByText(/Failed to load audit logs/i)).toBeInTheDocument();
    expect(screen.getByText("Failed to connect to audit service")).toBeInTheDocument();

    const retryBtn = screen.getByRole("button", { name: /Retry/i });
    fireEvent.click(retryBtn);
    expect(mockRefetch).toHaveBeenCalled();
  });

  it("renders empty state when no audit logs are found", () => {
    vi.spyOn(useQueriesModule, "useAuditLogs").mockReturnValue({
      data: { logs: [], total: 0 },
      isLoading: false,
      isError: false,
      refetch: mockRefetch,
    });

    renderComponent();
    expect(screen.getByText(/No records found|No audit logs found/i)).toBeInTheDocument();
  });

  it("renders audit log items and details in table view", () => {
    renderComponent();

    expect(screen.getByRole("heading", { name: /Audit Logs/i })).toBeInTheDocument();
    expect(screen.getAllByText("Ravi Kumar").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Admin Boss").length).toBeGreaterThan(0);
  });

  it("handles search input and clear search button", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(searchInput, { target: { value: "INV-001" } });
    expect(searchInput.value).toBe("INV-001");

    // Clear search
    const clearBtn = screen.getByTitle(/Clear search/i);
    fireEvent.click(clearBtn);
    expect(searchInput.value).toBe("");
  });

  it("filters via quick filter pills", () => {
    renderComponent();

    // Click Orders quick filter pill
    const ordersPill = screen.getByRole("button", { name: "Orders" });
    fireEvent.click(ordersPill);
    expect(ordersPill).toHaveClass("active");

    // Click Delete quick filter pill
    const deletionsPill = screen.getByRole("button", { name: "Delete" });
    fireEvent.click(deletionsPill);
    expect(deletionsPill).toHaveClass("active");

    // Click All pill to reset
    const allPill = screen.getByRole("button", { name: "All" });
    fireEvent.click(allPill);
    expect(allPill).toHaveClass("active");
  });

  it("toggles advanced filters drawer and updates dropdown selections", () => {
    renderComponent();

    const toggleBtn = screen.getByTitle(/Toggle advanced filters/i);
    fireEvent.click(toggleBtn);

    // Advanced drawer is now visible
    expect(screen.getByText("Module")).toBeInTheDocument();

    const comboboxes = screen.getAllByRole("combobox");
    const moduleSelect = comboboxes[1]; // Action, Module, Severity, DateRange
    fireEvent.change(moduleSelect, { target: { value: "BILLING" } });
    expect(moduleSelect.value).toBe("BILLING");

    // Now activeFilterCount > 0, so Reset button appears
    const resetBtn = screen.getByRole("button", { name: /Reset/i });
    fireEvent.click(resetBtn);
    expect(moduleSelect.value).toBe("ALL");
  });

  it("opens AuditDiffModal on clicking a row and closes it", () => {
    renderComponent();

    const rows = screen.getAllByTitle(/Click to view full record details and visual diff/i);
    fireEvent.click(rows[0]);

    expect(screen.getByTestId("audit-diff-modal")).toBeInTheDocument();
    expect(screen.getByText(/Modal for action: BILL_CREATE/i)).toBeInTheDocument();

    // Close modal
    fireEvent.click(screen.getByText("Close Diff Modal"));
    expect(screen.queryByTestId("audit-diff-modal")).not.toBeInTheDocument();
  });

  it("handles Excel export click", async () => {
    renderComponent();

    const exportBtn = screen.getByRole("button", { name: /Export/i });
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(auditAPI.exportLogs).toHaveBeenCalled();
      expect(window.URL.createObjectURL).toHaveBeenCalled();
    });
  });
});
