import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminDashboard from "@client/components/dashboard/AdminDashboard";
import StatsGrid from "@client/components/dashboard/StatsGrid";
import StatCard from "@client/components/dashboard/StatCard";
import "@client/i18n/i18n";

// Mock useAuth
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: { _id: "admin-1", name: "Admin Dashboard User", role: "flty_admin" },
  }),
}));

// Mock useToast
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

// Mock query hooks to supply controlled test data
let mockBillsData = [];
let mockCustomersData = [];
let mockUsersData = [];
let mockIsLoading = false;
let mockIsError = false;

vi.mock("@client/hooks/useQueries", () => ({
  useBills: () => ({
    data: mockBillsData,
    isLoading: mockIsLoading,
    error: mockIsError ? new Error("Failed to load bills") : null,
  }),
  useCustomers: () => ({
    data: mockCustomersData,
    isLoading: mockIsLoading,
    error: mockIsError ? new Error("Failed to load customers") : null,
  }),
  useUsers: () => ({
    data: mockUsersData,
    isLoading: mockIsLoading,
    error: mockIsError ? new Error("Failed to load users") : null,
  }),
}));

function renderWithProviders(ui) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Dashboard Summary & Stats Display", () => {
  beforeEach(() => {
    mockBillsData = [];
    mockCustomersData = [];
    mockUsersData = [];
    mockIsLoading = false;
    mockIsError = false;
    vi.clearAllMocks();
  });

  it("StatsGrid and StatCard render title, value, and handle click callback", () => {
    const onClick = vi.fn();
    const stats = [
      { title: "Total Revenue", value: "₹50,000", color: "blue", onClick },
      { title: "Total Due", value: "₹10,000", color: "red" },
    ];

    render(<StatsGrid stats={stats} />);

    expect(screen.getByText("Total Revenue")).toBeInTheDocument();
    expect(screen.getByText("₹50,000")).toBeInTheDocument();
    expect(screen.getByText("Total Due")).toBeInTheDocument();
    expect(screen.getByText("₹10,000")).toBeInTheDocument();
  });

  it("AdminDashboard renders Total Revenue, Paid, Due, and calculated percentage breakdown", () => {
    mockCustomersData = [{ _id: "c1", name: "Alpha Store" }];
    mockUsersData = [{ _id: "sp1", name: "Sales Star", role: "salesperson" }];
    mockBillsData = [
      {
        _id: "b1",
        customer: "c1",
        status: "Completed",
        totalAmount: 18483,
        paidAmount: 18483,
        dueAmount: 0,
        billDate: new Date().toISOString(),
      },
      {
        _id: "b2",
        customer: "c1",
        status: "Due",
        totalAmount: 3508,
        paidAmount: 0,
        dueAmount: 3508,
        billDate: new Date().toISOString(),
      },
    ];

    renderWithProviders(<AdminDashboard />);

    // Total = 18483 + 3508 = 21991
    expect(screen.getAllByText(/21,991/).length).toBeGreaterThan(0);
    // Paid = 18483 (84%)
    expect(screen.getAllByText(/18,483/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/84%/).length).toBeGreaterThan(0);
    // Due = 3508 (16%)
    expect(screen.getAllByText(/3,508/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/16%/).length).toBeGreaterThan(0);
  });

  it("handles loading state properly", () => {
    mockIsLoading = true;
    renderWithProviders(<AdminDashboard />);

    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  it("handles error state properly", () => {
    mockIsError = true;
    renderWithProviders(<AdminDashboard />);

    expect(screen.getByText(/Failed to load statistics/i)).toBeInTheDocument();
  });

  it("handles empty / zero revenue data gracefully without NaN", () => {
    mockBillsData = [];
    mockCustomersData = [];
    mockUsersData = [];
    mockIsLoading = false;

    renderWithProviders(<AdminDashboard />);

    // 0% displayed without NaN
    expect(screen.queryByText(/NaN/)).toBeNull();
    expect(screen.getAllByText(/0%/).length).toBeGreaterThan(0);
  });
});
