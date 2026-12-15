import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MergedOrderView from "c:/Users/sriva/easy-khata/client/src/pages/customers/MergedOrderView.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";

const mockNavigate = vi.fn();
let mockParams = { id: "cust-1" };
let mockSearchParams = new URLSearchParams("");
let mockLocation = { pathname: "/customers/cust-1/merged-orders", state: null };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => mockParams,
    useSearchParams: () => [mockSearchParams],
    useLocation: () => mockLocation,
  };
});

const mockCustomer = {
  _id: "cust-1",
  id: "cust-1",
  name: "Sharma General Store",
};

const mockBills = [
  {
    _id: "bill-1",
    billNumber: "ORD-001",
    status: "Due",
    createdAt: new Date().toISOString(),
    totalAmount: 1200,
    discount: 200,
    paidAmount: 500,
    dueAmount: 500,
    items: [
      { name: "Sugar 1kg", rate: 50, quantity: 10, amount: 500 },
      { name: "Oil 1L", rate: 150, quantity: 2, amount: 300 },
    ],
  },
  {
    _id: "bill-2",
    billNumber: "ORD-002",
    status: "Completed",
    createdAt: new Date().toISOString(),
    totalAmount: 500,
    discount: 0,
    paidAmount: 500,
    dueAmount: 0,
    items: [
      { name: "Sugar 1kg", rate: 50, quantity: 10, amount: 500 },
    ],
  },
  {
    _id: "bill-draft",
    billNumber: "ORD-DRAFT",
    status: "Draft",
    createdAt: new Date().toISOString(),
    totalAmount: 100,
    dueAmount: 100,
    items: [{ name: "Sugar 1kg", rate: 50, quantity: 2, amount: 100 }],
  },
];

function renderComponent() {
  return render(
    <MemoryRouter>
      <MergedOrderView />
    </MemoryRouter>
  );
}

describe("MergedOrderView Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { id: "cust-1" };
    mockSearchParams = new URLSearchParams("");
    mockLocation = { pathname: "/customers/cust-1/merged-orders", state: null };

    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: mockCustomer,
      isLoading: false,
      error: null,
    });

    vi.spyOn(useQueriesModule, "useCustomerBills").mockReturnValue({
      data: mockBills,
      isLoading: false,
      error: null,
    });
  });

  it("shows loading spinner when fetching customer or bills", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/Loading merged order view/i)).toBeInTheDocument();
  });

  it("shows error screen when customer is not found or fails to load", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error("Not found"),
    });

    renderComponent();
    expect(screen.getByText(/Failed to load customer details/i)).toBeInTheDocument();

    const goBackBtn = screen.getByRole("button", { name: /Back/i });
    fireEvent.click(goBackBtn);
    expect(mockNavigate).toHaveBeenCalledWith("/customers");
  });

  it("renders merged order view with aggregated products for default 'all' filter", () => {
    renderComponent();

    expect(screen.getByText("Sharma General Store")).toBeInTheDocument();
    expect(screen.getByText("Merged Orders")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Products Across Orders/i })).toBeInTheDocument();

    expect(screen.getAllByText(/Sugar 1kg/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Oil 1L/i)).toBeInTheDocument();
    expect(screen.getAllByText("All orders").length).toBeGreaterThan(0);
  });

  it("switches to 'due' status filter to aggregate only due orders", () => {
    renderComponent();

    const statusSelect = screen.getByDisplayValue(/All orders/i);
    fireEvent.change(statusSelect, { target: { value: "due" } });

    expect(screen.getAllByText("Due orders").length).toBeGreaterThan(0);
  });

  it("updates start month and end month filters", () => {
    renderComponent();

    const monthInputs = screen.getAllByDisplayValue(/^\d{4}-\d{2}$/);
    expect(monthInputs.length).toBe(2);

    fireEvent.change(monthInputs[0], { target: { value: "2026-01" } });
    fireEvent.change(monthInputs[1], { target: { value: "2026-12" } });

    expect(monthInputs[0].value).toBe("2026-01");
    expect(monthInputs[1].value).toBe("2026-12");
  });

  it("shows empty state when no orders match the selected filters", () => {
    // If all bills are in a different year
    vi.spyOn(useQueriesModule, "useCustomerBills").mockReturnValue({
      data: [
        {
          _id: "old-bill",
          status: "Due",
          createdAt: "2020-01-01T00:00:00.000Z",
          items: [{ name: "Old Item", rate: 10, quantity: 1, amount: 10 }],
        },
      ],
      isLoading: false,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/No completed or due orders found\./i)).toBeInTheDocument();
  });
});
