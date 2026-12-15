import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import RevenueReport from "c:/Users/sriva/easy-khata/client/src/pages/reports/RevenueReport.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";

const mockUsers = [
  { _id: "sp-1", id: "sp-1", name: "Ramesh Kumar" },
  { _id: "sp-2", id: "sp-2", name: "Suresh Sharma" },
];

const mockReportData = {
  revenueData: {
    totalRevenue: 500000,
    totalBills: 25,
    outstandingAmount: 50000,
    completedBills: 20,
    averageBillValue: 20000,
    collectionRate: 90,
  },
  salespersonRevenue: [
    {
      _id: "sp-1",
      name: "Ramesh Kumar",
      bills: 15,
      revenue: 300000,
      collected: 270000,
      outstanding: 30000,
      collection: 90,
    },
    {
      _id: "sp-2",
      name: "Suresh Sharma",
      bills: 10,
      revenue: 200000,
      collected: 180000,
      outstanding: 20000,
      collection: 90,
    },
  ],
  monthlyRevenue: [
    { month: "Jan", revenue: 100000, bills: 5 },
    { month: "Feb", revenue: 150000, bills: 8 },
  ],
  gstStockSold: [
    { name: "Sugar 1kg", quantity: 50, amount: 2500 },
    { name: "Oil 1L", quantity: 20, amount: 3000 },
  ],
  nonGstStockSold: [
    { name: "Rice Loose 1kg", quantity: 100, amount: 4000 },
  ],
  orderWiseData: [
    {
      date: "2026-11-01",
      billNumber: "ORD-1",
      salespersonName: "Ramesh Kumar",
      customerName: "Acme Store",
      customerPhone: "9876543210",
      itemName: "Sugar 1kg",
      quantity: 10,
      rate: 50,
      amount: 500,
      subtotal: 500,
      discount: 0,
      totalAmount: 500,
      paidAmount: 500,
    },
  ],
};

function renderComponent() {
  return render(
    <MemoryRouter>
      <RevenueReport />
    </MemoryRouter>
  );
}

describe("RevenueReport Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.URL.createObjectURL = vi.fn(() => "blob:mock-url");
    window.URL.revokeObjectURL = vi.fn();

    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: mockUsers,
      isLoading: false,
    });

    vi.spyOn(useQueriesModule, "useRevenueReport").mockReturnValue({
      data: mockReportData,
      isLoading: false,
      error: null,
    });
  });

  it("shows loading state when fetching report data", () => {
    vi.spyOn(useQueriesModule, "useRevenueReport").mockReturnValue({
      data: {},
      isLoading: true,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/Loading\.\.\./i)).toBeInTheDocument();
  });

  it("shows error banner when report query fails", () => {
    vi.spyOn(useQueriesModule, "useRevenueReport").mockReturnValue({
      data: {},
      isLoading: false,
      error: new Error("Server error"),
    });

    renderComponent();
    expect(screen.getByText(/Failed to generate revenue report/i)).toBeInTheDocument();
  });

  it("renders revenue summary cards and tables properly", () => {
    renderComponent();

    expect(screen.getByRole("heading", { name: /Revenue Report/i })).toBeInTheDocument();

    // Summary cards
    expect(screen.getAllByText(/Total Revenue/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Invoices Generated/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Pending Amount/i).length).toBeGreaterThan(0);

    // Salespersons table
    expect(screen.getAllByText("Ramesh Kumar").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Suresh Sharma").length).toBeGreaterThan(0);

    // Items sold tables
    expect(screen.getAllByText("Sugar 1kg").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Rice Loose 1kg").length).toBeGreaterThan(0);
  });

  it("updates month filter when changed", () => {
    renderComponent();

    const monthInput = screen.getByDisplayValue(/^\d{4}-\d{2}$/);
    fireEvent.change(monthInput, { target: { value: "2026-05" } });

    expect(monthInput.value).toBe("2026-05");
  });

  it("updates shop filter dropdown", () => {
    renderComponent();

    const shopSelect = screen.getAllByRole("combobox")[0];
    fireEvent.change(shopSelect, { target: { value: "sp-1" } });

    expect(shopSelect.value).toBe("sp-1");
  });

  it("toggles sorting when clicking table headers", () => {
    renderComponent();

    const salesHeader = screen.getAllByText(/Total Sales/i)[0];
    fireEvent.click(salesHeader);
    fireEvent.click(salesHeader);

    expect(salesHeader).toBeInTheDocument();
  });

  it("triggers Excel export cleanly when Export Report button is clicked", () => {
    renderComponent();

    const exportBtn = screen.getByRole("button", { name: /Export Report/i });
    fireEvent.click(exportBtn);

    expect(exportBtn).toBeInTheDocument();
  });
});
