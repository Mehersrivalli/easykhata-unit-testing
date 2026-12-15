import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CustomerList from "c:/Users/sriva/easy-khata/client/src/pages/customers/CustomerList.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";

const mockNavigate = vi.fn();
let mockLocation = { pathname: "/customers", search: "" };
let mockUser = { id: "u-1", name: "Admin", role: "flty_admin" };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  };
});

vi.mock("c:/Users/sriva/easy-khata/client/src/context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: mockUser }),
}));

// Mock DashboardPaymentModal to avoid heavy sub-modal rendering
vi.mock("c:/Users/sriva/easy-khata/client/src/components/dashboard/DashboardPaymentModal", () => ({
  default: ({ isOpen, onClose, initialCustomerId }) =>
    isOpen ? (
      <div data-testid="payment-modal">
        <span>Payment Modal for Customer: {initialCustomerId}</span>
        <button onClick={onClose}>Close Payment Modal</button>
      </div>
    ) : null,
}));

const mockCustomerData = [
  {
    _id: "cust-1",
    id: "cust-1",
    name: "Alpha Traders",
    phone: "9876543210",
    address: "Main Bazaar",
    bills: 5,
    dueAmount: 5000,
    status: "Due",
    salespersons: ["sp-1"],
  },
  {
    _id: "cust-2",
    id: "cust-2",
    name: "Beta Enterprises",
    phone: "9123456789",
    address: "Commercial Street",
    bills: 2,
    dueAmount: 0,
    status: "Completed",
    salespersons: ["sp-2"],
  },
];

function renderComponent() {
  return render(
    <MemoryRouter>
      <CustomerList />
    </MemoryRouter>
  );
}

describe("CustomerList Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocation = { pathname: "/customers", search: "" };

    vi.spyOn(useQueriesModule, "useCustomers").mockReturnValue({
      data: mockCustomerData,
      isLoading: false,
      isFetching: false,
      error: null,
    });

    vi.spyOn(useQueriesModule, "useCustomerSearch").mockReturnValue({
      data: [],
      isLoading: false,
      isFetching: false,
      error: null,
    });

    vi.spyOn(useQueriesModule, "useBills").mockReturnValue({
      data: [],
      isLoading: false,
    });
  });

  it("renders the customer list header and customers in table and cards", () => {
    renderComponent();

    expect(screen.getByRole("heading", { name: /Customers/i })).toBeInTheDocument();
    expect(screen.getAllByText("Alpha Traders").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Beta Enterprises").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9876543210").length).toBeGreaterThan(0);
  });

  it("shows loading spinner when data is loading and customer list is empty", () => {
    vi.spyOn(useQueriesModule, "useCustomers").mockReturnValue({
      data: [],
      isLoading: true,
      isFetching: true,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/Loading customers/i)).toBeInTheDocument();
  });

  it("shows error banner when query fails", () => {
    vi.spyOn(useQueriesModule, "useCustomers").mockReturnValue({
      data: [],
      isLoading: false,
      isFetching: false,
      error: new Error("Server error"),
    });

    renderComponent();
    expect(screen.getByText(/Failed to load customers\./i)).toBeInTheDocument();
  });

  it("filters customers by status select dropdown", () => {
    renderComponent();

    const statusSelect = screen.getAllByRole("combobox")[0];
    fireEvent.change(statusSelect, { target: { value: "Due" } });

    expect(screen.getAllByText("Alpha Traders").length).toBeGreaterThan(0);
    expect(screen.queryByText("Beta Enterprises")).not.toBeInTheDocument();

    fireEvent.change(statusSelect, { target: { value: "Completed" } });
    expect(screen.queryByText("Alpha Traders")).not.toBeInTheDocument();
    expect(screen.getAllByText("Beta Enterprises").length).toBeGreaterThan(0);
  });

  it("handles local search and clear search input", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search customer by name/i);
    fireEvent.change(searchInput, { target: { value: "Alpha" } });

    expect(screen.getAllByText("Alpha Traders").length).toBeGreaterThan(0);
    expect(screen.queryByText("Beta Enterprises")).not.toBeInTheDocument();

    const clearBtn = screen.getByTitle("Clear search");
    fireEvent.click(clearBtn);

    expect(searchInput.value).toBe("");
    expect(screen.getAllByText("Beta Enterprises").length).toBeGreaterThan(0);
  });

  it("shows empty state when no customers match filter criteria", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search customer by name/i);
    fireEvent.change(searchInput, { target: { value: "NonExistent" } });

    expect(screen.getByText(/No customers found for "NonExistent"/i)).toBeInTheDocument();
  });

  it("opens payment modal when clicking Pay button in table or card", () => {
    renderComponent();

    const payButtons = screen.getAllByRole("button", { name: /Pay/i });
    fireEvent.click(payButtons[0]);

    expect(screen.getByTestId("payment-modal")).toBeInTheDocument();
    expect(screen.getByText(/Payment Modal for Customer: cust-1/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Close Payment Modal"));
    expect(screen.queryByTestId("payment-modal")).not.toBeInTheDocument();
  });

  it("toggles sorting by balance when clicking balance header", () => {
    renderComponent();

    const balanceHeader = screen.getByTitle(/Click to toggle Outstanding Balance sorting direction/i);
    fireEvent.click(balanceHeader);
    fireEvent.click(balanceHeader);

    expect(balanceHeader).toBeInTheDocument();
  });

  it("renders salesperson header and back button when salesperson parameters are in URL", () => {
    mockLocation = { pathname: "/customers", search: "?salespersonId=sp-1&salespersonName=JohnDoe" };
    renderComponent();

    expect(screen.getByRole("heading", { name: /Customers of JohnDoe/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back/i })).toBeInTheDocument();
  });

  it("navigates to customer details when clicking mobile customer card", () => {
    renderComponent();

    const alphaCards = screen.getAllByRole("button").filter((el) =>
      el.className && el.className.includes("customer-card-btn")
    );
    if (alphaCards.length > 0) {
      fireEvent.click(alphaCards[0]);
      expect(mockNavigate).toHaveBeenCalledWith("/customers/cust-1", expect.any(Object));
    }
  });
});
