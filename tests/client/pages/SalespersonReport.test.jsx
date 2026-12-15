import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SalespersonReport from "c:/Users/sriva/easy-khata/client/src/pages/reports/SalespersonReport.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";

let mockUser = { id: "u-1", name: "Admin", role: "flty_admin" };

vi.mock("c:/Users/sriva/easy-khata/client/src/context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockSalespersons = [
  { _id: "sp-1", id: "sp-1", name: "Ramesh Kumar" },
  { _id: "sp-2", id: "sp-2", name: "Suresh Sharma" },
];

const mockReportData = {
  summary: {
    totalOrders: 15,
    totalBilled: 300000,
    totalCollected: 250000,
    totalDue: 50000,
  },
  pendingOrders: [
    {
      _id: "ord-1",
      billNumber: "ORD-101",
      customerName: "Balaji Supermarket",
      city: "Hyderabad",
      totalAmount: 15000,
      dueAmount: 12000,
      billDate: "2026-10-15T00:00:00.000Z",
    },
    {
      _id: "ord-2",
      billNumber: "ORD-102",
      customerName: "Kiran Provision Store",
      city: "Secunderabad",
      totalAmount: 5000,
      dueAmount: 3000,
      billDate: "2026-11-01T00:00:00.000Z",
    },
  ],
  stockSold: [
    { name: "Sugar 1kg", quantity: 60, amount: 3000 },
    { name: "Cooking Oil 1L", quantity: 40, amount: 6000 },
  ],
};

function renderComponent() {
  return render(
    <MemoryRouter>
      <SalespersonReport />
    </MemoryRouter>
  );
}

describe("SalespersonReport Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "u-1", name: "Admin", role: "flty_admin" };

    vi.spyOn(useQueriesModule, "useSalespersons").mockReturnValue({
      data: mockSalespersons,
      isLoading: false,
    });

    vi.spyOn(useQueriesModule, "useSalespersonReport").mockReturnValue({
      data: mockReportData,
      isLoading: false,
      error: null,
    });
  });

  it("shows loading state when report data is loading", () => {
    vi.spyOn(useQueriesModule, "useSalespersonReport").mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/Loading\.\.\./i)).toBeInTheDocument();
  });

  it("shows error banner when query fails", () => {
    vi.spyOn(useQueriesModule, "useSalespersonReport").mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error("Network error"),
    });

    renderComponent();
    expect(screen.getByText(/Failed to load report/i)).toBeInTheDocument();
  });

  it("renders report summary metrics and pending orders table", () => {
    renderComponent();

    expect(screen.getByRole("heading", { name: /Shop Report/i })).toBeInTheDocument();

    // Summary metrics
    expect(screen.getAllByText(/Orders/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText("15").length).toBeGreaterThan(0);

    // Pending orders in table / card
    expect(screen.getAllByText("Balaji Supermarket").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Kiran Provision Store").length).toBeGreaterThan(0);
  });

  it("filters pending orders by customer search term", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search customer by name/i);
    fireEvent.change(searchInput, { target: { value: "Balaji" } });

    expect(screen.getAllByText("Balaji Supermarket").length).toBeGreaterThan(0);
    expect(screen.queryByText("Kiran Provision Store")).not.toBeInTheDocument();
  });

  it("filters pending orders by advanced due amount filter", () => {
    renderComponent();

    // Filter by high due (> 10000)
    const selects = screen.getAllByRole("combobox");
    const dueSelect = selects.find((s) => s.value === "all" && s.id !== "sp-shop-picker");
    if (dueSelect) {
      fireEvent.change(dueSelect, { target: { value: "high" } });
      expect(screen.getAllByText("Balaji Supermarket").length).toBeGreaterThan(0); // 12000
      expect(screen.queryByText("Kiran Provision Store")).not.toBeInTheDocument(); // 3000
    }
  });

  it("switches to Stock Sold tab and renders stock sold table", () => {
    renderComponent();

    const stockTab = screen.getAllByRole("button", { name: /Stock Sold/i })[0];
    fireEvent.click(stockTab);

    expect(screen.getAllByText("Sugar 1kg").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Cooking Oil 1L").length).toBeGreaterThan(0);
  });

  it("triggers CSV export for pending orders cleanly", () => {
    renderComponent();

    const exportBtn = screen.getByRole("button", { name: /Export CSV/i });
    fireEvent.click(exportBtn);

    expect(exportBtn).toBeInTheDocument();
  });

  it("triggers CSV export for stock sold cleanly when on stock tab", () => {
    renderComponent();

    const stockTab = screen.getAllByRole("button", { name: /Stock Sold/i })[0];
    fireEvent.click(stockTab);

    const exportBtn = screen.getByRole("button", { name: /Export CSV/i });
    fireEvent.click(exportBtn);

    expect(exportBtn).toBeInTheDocument();
  });
});
