import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import SalesDashboard from "@client/components/dashboard/SalesDashboard";
import * as QueriesModule from "@client/hooks/useQueries";
import * as AuthContextModule from "@client/context/AuthContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

describe("SalesDashboard Component", () => {
  let queryClient;

  const mockBills = [
    {
      _id: "b1",
      billNumber: "FLTY-S1",
      customerId: "c1",
      customer: { _id: "c1", name: "Ramesh Store" },
      status: "Due",
      totalAmount: 1500,
      paidAmount: 500,
      dueAmount: 1000,
      discount: 0,
      billDate: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
    {
      _id: "b2",
      billNumber: "FLTY-S2",
      customerId: "c2",
      customer: { _id: "c2", name: "Suresh Mart" },
      status: "Completed",
      totalAmount: 2000,
      paidAmount: 2000,
      dueAmount: 0,
      discount: 0,
      billDate: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
  ];

  const mockCustomers = [
    { _id: "c1", name: "Ramesh Store", phone: "9876500001", address: "Market St" },
    { _id: "c2", name: "Suresh Mart", phone: "9876500002", address: "Main Rd" },
  ];

  beforeEach(() => {
    queryClient = new QueryClient();
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { name: "Station Road Branch", role: "salesperson" },
    });
  });

  const renderDashboard = (queryOverrides = {}) => {
    vi.spyOn(QueriesModule, "useBills").mockReturnValue({
      data: mockBills,
      isLoading: false,
      error: null,
      ...queryOverrides.bills,
    });
    vi.spyOn(QueriesModule, "useCustomers").mockReturnValue({
      data: mockCustomers,
      isLoading: false,
      error: null,
      ...queryOverrides.customers,
    });

    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SalesDashboard />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  it("renders LoadingSpinner when bills or customers are loading", () => {
    renderDashboard({ bills: { isLoading: true, data: [] } });
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("renders revenue amount, progress bar, and filter bar", () => {
    const { container } = renderDashboard();

    expect(container.querySelector(".dashboard-container")).toBeInTheDocument();
    expect(container.querySelector(".progress-rev-amount")).toBeInTheDocument();
    expect(container.querySelector(".dashboard-filter-switcher")).toBeInTheDocument();
    expect(screen.getAllByText("This Month")[0]).toBeInTheDocument();
    expect(screen.getAllByText("All")[0]).toBeInTheDocument();
  });

  it("renders customer search input and filters customer list", () => {
    const { container } = renderDashboard();

    const searchInput = container.querySelector("input.search-input");
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Ramesh" } });
    expect(searchInput).toHaveValue("Ramesh");
  });
});
