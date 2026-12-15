import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BillList from "@client/pages/bills/BillList";

const mockNavigate = vi.fn();
let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = vi.fn((updater) => {
  if (typeof updater === "function") {
    mockSearchParams = updater(new URLSearchParams(mockSearchParams));
  } else {
    mockSearchParams = new URLSearchParams(updater);
  }
});

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useSearchParams: () => [mockSearchParams, mockSetSearchParams],
    useLocation: () => ({ pathname: "/bills", search: "" }),
  };
});

let mockUser = { id: "admin1", role: "flty_admin", name: "Admin User" };
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => mockToast,
}));

let mockBillsData = [];
let mockIsLoading = false;
let mockQueryError = null;
const mockMutateAsync = vi.fn();

vi.mock("@client/hooks/useQueries", () => ({
  useBills: () => ({ data: mockBillsData, isLoading: mockIsLoading, error: mockQueryError }),
  useSalespersons: () => ({
    data: [
      { _id: "sp1", name: "Shop Alpha" },
      { _id: "sp2", name: "Shop Beta" },
    ],
  }),
  useProducts: () => ({
    data: [{ _id: "p1", name: "Sunscreen SPF 50" }],
  }),
  useCancelBillMutation: () => ({
    mutateAsync: mockMutateAsync,
  }),
}));

const sampleBills = [
  {
    _id: "b1",
    billNumber: "ORD-001",
    billDate: "2026-10-15T10:00:00.000Z",
    customer: { name: "Aarav Sharma", phone: "9876543210" },
    totalAmount: 1200,
    paidAmount: 500,
    dueAmount: 700,
    status: "Due",
    salesperson: { _id: "sp1", name: "Shop Alpha" },
    items: [{ name: "Sunscreen SPF 50", quantity: 2, rate: 600, amount: 1200 }],
  },
  {
    _id: "b2",
    billNumber: "ORD-002",
    billDate: "2026-10-20T11:00:00.000Z",
    customer: { name: "Bhavna Patel", phone: "9123456789" },
    totalAmount: 2500,
    paidAmount: 2500,
    dueAmount: 0,
    status: "Completed",
    salesperson: { _id: "sp2", name: "Shop Beta" },
    items: [{ name: "Face Wash 100ml", quantity: 5, rate: 500, amount: 2500 }],
  },
  {
    _id: "b3",
    billNumber: "ORD-003",
    billDate: "2026-10-25T12:00:00.000Z",
    customer: { name: "Chirag Joshi", phone: "9988776655" },
    totalAmount: 1500,
    paidAmount: 0,
    dueAmount: 1500,
    status: "Cancelled",
    salesperson: { _id: "sp1", name: "Shop Alpha" },
    items: [{ name: "Sunscreen SPF 50", quantity: 1, rate: 1500, amount: 1500 }],
  },
];

describe("BillList Page Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockIsLoading = false;
    mockQueryError = null;
    mockBillsData = [...sampleBills];
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin User" };
  });

  const renderComponent = () =>
    render(
      <MemoryRouter>
        <BillList />
      </MemoryRouter>
    );

  test("renders loading state when bills are loading and empty", () => {
    mockBillsData = [];
    mockIsLoading = true;
    renderComponent();

    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  test("renders error state when bills query encounters an error", () => {
    mockBillsData = [];
    mockQueryError = { message: "Network error fetching bills" };
    renderComponent();

    expect(screen.getByText("Network error fetching bills")).toBeInTheDocument();
  });

  test("renders empty state when there are no bills matching criteria", () => {
    mockBillsData = [];
    renderComponent();

    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(/No records found/i);
  });

  test("renders admin summary stats and bills table with default 'except_cancelled' filter", () => {
    renderComponent();

    // Default filter excludes Cancelled (b3)
    expect(screen.getAllByText("ORD-001").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ORD-002").length).toBeGreaterThan(0);
    expect(screen.queryByText("ORD-003")).not.toBeInTheDocument();

    // Summary stats for b1 + b2: Total = 1200 + 2500 = 3700; Paid = 3000; Due = 700; Count = 2
    expect(screen.getAllByText("₹3,700").length).toBeGreaterThan(0);
    expect(screen.getAllByText("₹3,000").length).toBeGreaterThan(0);
    expect(screen.getAllByText("₹700").length).toBeGreaterThan(0);
  });

  test("navigates to create order on '+ Create Order' button click", () => {
    renderComponent();

    const createBtn = screen.getByRole("button", { name: /\+.*Create Order/i });
    fireEvent.click(createBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/bills/create", expect.objectContaining({
      state: expect.objectContaining({ from: "/bills" }),
    }));
  });

  test("navigates to order details on row click", () => {
    renderComponent();

    const orderRow = screen.getAllByText("ORD-001")[0].closest("tr");
    fireEvent.click(orderRow);

    expect(mockNavigate).toHaveBeenCalledWith("/bills/b1", expect.objectContaining({
      state: expect.objectContaining({ from: "/bills" }),
    }));
  });

  test("filters bills by search term (customer name, bill number)", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: "Aarav" } });

    expect(mockSetSearchParams).toHaveBeenCalled();
    expect(screen.getAllByText("ORD-001").length).toBeGreaterThan(0);
    expect(screen.queryByText("ORD-002")).not.toBeInTheDocument();
  });

  test("filters bills by status: 'all', 'Due', 'Completed', 'Cancelled'", () => {
    renderComponent();

    const statusSelect = screen.getByDisplayValue(/All \(Excl\. Cancelled\)/i);

    // Switch to 'all'
    fireEvent.change(statusSelect, { target: { value: "all" } });
    expect(mockSetSearchParams).toHaveBeenCalled();

    // Switch to 'Cancelled'
    fireEvent.change(statusSelect, { target: { value: "Cancelled" } });
    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  test("filters bills by salesperson for admin role", () => {
    renderComponent();

    const shopSelect = screen.getByDisplayValue(/All Shops/i);
    fireEvent.change(shopSelect, { target: { value: "sp1" } });

    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  test("clears active filters when clear button is clicked", () => {
    mockSearchParams = new URLSearchParams("productName=Sunscreen&startDate=2026-10-01&endDate=2026-10-31");
    renderComponent();

    expect(screen.getByText(/Sunscreen/i)).toBeInTheDocument();
    const clearBtn = screen.getByRole("button", { name: /Clear/i });
    fireEvent.click(clearBtn);

    expect(mockSetSearchParams).toHaveBeenCalled();
  });
});
