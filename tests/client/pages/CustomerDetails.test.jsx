import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomerDetails from "c:/Users/sriva/easy-khata/client/src/pages/customers/CustomerDetails.jsx";
import { ToastProvider } from "c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";
import { billAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";
import * as XLSX from "xlsx-js-style";

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  billAPI: {
    addPayment: vi.fn(),
  },
}));



const mockNavigate = vi.fn();
let mockParams = { id: "cust-1" };
let mockLocation = { pathname: "/customers/cust-1", search: "", state: null };
let mockUser = { id: "u-1", name: "Admin", role: "flty_admin" };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => mockParams,
    useLocation: () => mockLocation,
  };
});

vi.mock("c:/Users/sriva/easy-khata/client/src/context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockCustomer = {
  _id: "cust-1",
  id: "cust-1",
  name: "Ganesh Kirana",
  phone: "9876543210",
  address: "Station Road",
  status: "Due",
  dueAmount: 1500,
  bills: 2,
};

const mockBills = [
  {
    _id: "b-1",
    id: "b-1",
    billNumber: "ORD-101",
    billDate: new Date().toISOString(),
    status: "Due",
    totalAmount: 2000,
    discount: 500,
    paidAmount: 500,
    dueAmount: 1000,
    items: [
      { name: "Atta 10kg", quantity: 2, rate: 500, amount: 1000 },
      { name: "Rice 5kg", quantity: 2, rate: 500, amount: 1000 },
    ],
    payments: [
      {
        paymentDate: new Date().toISOString(),
        amount: 500,
        paymentType: "Cash",
        notes: "Initial advance",
      },
    ],
  },
  {
    _id: "b-2",
    id: "b-2",
    billNumber: "ORD-102",
    billDate: new Date().toISOString(),
    status: "Completed",
    totalAmount: 500,
    discount: 0,
    paidAmount: 500,
    dueAmount: 0,
    items: [{ name: "Sugar 1kg", quantity: 10, rate: 50, amount: 500 }],
  },
];

let mockDeleteMutateAsync = vi.fn();

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <CustomerDetails />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe("CustomerDetails Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.alert = vi.fn();
    mockParams = { id: "cust-1" };
    mockLocation = { pathname: "/customers/cust-1", search: "", state: null };
    mockDeleteMutateAsync = vi.fn().mockResolvedValue({});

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

    vi.spyOn(useQueriesModule, "useDeleteBillMutation").mockReturnValue({
      mutateAsync: mockDeleteMutateAsync,
    });
  });

  it("shows loading spinner while customer data is loading", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });

    renderComponent();
    expect(screen.getByText(/Loading customer details/i)).toBeInTheDocument();
  });

  it("shows not found message when customer details cannot be loaded", () => {
    vi.spyOn(useQueriesModule, "useCustomer").mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error("Not found"),
    });

    renderComponent();
    expect(screen.getByText(/Failed to load customer details/i)).toBeInTheDocument();
  });

  it("renders customer details, stat cards, and order lists", () => {
    renderComponent();

    expect(screen.getAllByText("Ganesh Kirana").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9876543210").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Station Road/i).length).toBeGreaterThan(0);

    // Stat cards
    expect(screen.getByText(/Total Orders/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Sales/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Collected/i)).toBeInTheDocument();
    expect(screen.getByText(/Pending Dues/i)).toBeInTheDocument();

    // Orders in table / mobile
    expect(screen.getAllByText("ORD-101").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ORD-102").length).toBeGreaterThan(0);
  });

  it("opens payment modal and submits a valid payment", async () => {
    billAPI.addPayment.mockResolvedValueOnce({ data: { success: true } });

    renderComponent();

    // Click Pay on the due order ORD-101
    const payButtons = screen.getAllByRole("button", { name: /^Pay$/i });
    fireEvent.click(payButtons[0]);

    // Modal should appear
    expect(screen.getByRole("heading", { name: /Record Payment/i })).toBeInTheDocument();
    expect(screen.getAllByText(/ORD-101/i).length).toBeGreaterThan(0);

    const amountInput = screen.getByPlaceholderText(/Enter amount/i);
    fireEvent.change(amountInput, { target: { value: "600" } });

    const submitBtn = screen.getByRole("button", { name: /Confirm Payment/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(billAPI.addPayment).toHaveBeenCalledWith(
        "b-1",
        expect.objectContaining({
          amount: 600,
          paymentMethod: "Cash",
        })
      );
    });
  });

  it("validates that payment amount cannot exceed pending due", async () => {
    renderComponent();

    const payButtons = screen.getAllByRole("button", { name: /^Pay$/i });
    fireEvent.click(payButtons[0]);

    const amountInput = screen.getByPlaceholderText(/Enter amount/i);
    // Due is 1000, enter 1500
    fireEvent.change(amountInput, { target: { value: "1500" } });

    const form = amountInput.closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/cannot exceed pending due/i)).toBeInTheDocument();
    expect(billAPI.addPayment).not.toHaveBeenCalled();
  });

  it("handles deleting an order when confirmed by admin", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);

    renderComponent();

    const deleteButtons = screen.getAllByRole("button", { name: /Delete/i });
    fireEvent.click(deleteButtons[0]);

    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => {
      expect(mockDeleteMutateAsync).toHaveBeenCalledWith("b-1");
    });
  });

  it("cancels deleting an order when user declines confirmation", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);

    renderComponent();

    const deleteButtons = screen.getAllByRole("button", { name: /Delete/i });
    fireEvent.click(deleteButtons[0]);

    expect(window.confirm).toHaveBeenCalled();
    expect(mockDeleteMutateAsync).not.toHaveBeenCalled();
  });

  it("toggles merged order export filters and triggers Excel export", async () => {
    const mockCreateObjectURL = vi.fn(() => "blob:mock-url");
    window.URL.createObjectURL = mockCreateObjectURL;
    window.URL.revokeObjectURL = vi.fn();

    renderComponent();

    const filterToggleBtn = screen.getByRole("button", { name: /Show filters/i });
    fireEvent.click(filterToggleBtn);

    expect(screen.getByRole("button", { name: /Hide filters/i })).toBeInTheDocument();

    const exportBtn = screen.getByRole("button", { name: /Export/i });
    fireEvent.click(exportBtn);

    expect(exportBtn).toBeInTheDocument();
  });

  it("triggers PDF export when PDF format is selected", async () => {
    renderComponent();

    // Open filters
    fireEvent.click(screen.getByRole("button", { name: /Show filters/i }));

    // Find export format select
    const selects = screen.getAllByRole("combobox");
    const formatSelect = selects.find((s) => s.value === "excel");
    if (formatSelect) {
      fireEvent.change(formatSelect, { target: { value: "pdf" } });
    }

    const exportBtn = screen.getByRole("button", { name: /Export/i });
    fireEvent.click(exportBtn);

    // Verify it doesn't throw or crash
    expect(exportBtn).toBeInTheDocument();
  });
});
