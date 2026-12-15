import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BillDetails from "@client/pages/bills/BillDetails";
import { billAPI } from "@client/api/client";

const mockNavigate = vi.fn();
let mockLocation = { state: null };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
    useParams: () => ({ id: "bill123" }),
  };
});

let mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockToast = { success: vi.fn(), error: vi.fn() };
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => mockToast,
}));

vi.mock("@client/api/client", () => ({
  billAPI: {
    addPayment: vi.fn(),
    deletePayment: vi.fn(),
    update: vi.fn(),
    getById: vi.fn(),
  },
  customerAPI: { getAll: vi.fn() },
  productAPI: { getAll: vi.fn() },
  salespersonAPI: { getAll: vi.fn() },
}));

let mockBill = null;
let mockLoading = false;
let mockError = null;

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({
    data: mockBill,
    isLoading: mockLoading,
    error: mockError,
    refetch: vi.fn(),
  }),
  useSalespersons: () => ({ data: [] }),
  useCustomers: () => ({ data: [] }),
  useProducts: () => ({ data: [] }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    BILL: (id) => ["bill", id],
    CUSTOMERS: ["customers"],
  },
}));

const sampleBill = {
  _id: "bill123",
  billNumber: "ORD-1234",
  billDate: "2026-10-25T10:00:00.000Z",
  status: "Due",
  customer: { _id: "c1", name: "Ramesh Sharma", phone: "9876543210" },
  customerName: "Ramesh Sharma",
  customerPhone: "9876543210",
  items: [{ name: "Shampoo 200ml", quantity: 2, rate: 100, amount: 200, discount: 0 }],
  totalAmount: 200,
  paidAmount: 50,
  dueAmount: 150,
  payments: [
    {
      _id: "p1",
      amount: 50,
      paymentMethod: "Cash",
      paymentDate: "2026-10-25T11:00:00.000Z",
    },
  ],
  notes: "Special delivery",
};

describe("BillDetails Page Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBill = { ...sampleBill };
    mockLoading = false;
    mockError = null;
    mockLocation = { state: null };
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
  });

  const renderComponent = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BillDetails />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  test("renders loading state when bill details are loading", () => {
    mockBill = null;
    mockLoading = true;
    renderComponent();
    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  test("renders error state when fetching bill details fails", () => {
    mockBill = null;
    mockError = new Error("Fetch failed");
    renderComponent();
    expect(screen.getByText("Failed to load order details.")).toBeInTheDocument();
  });

  test("renders complete bill details (header, customer, items, amounts, payments)", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/Ramesh Sharma/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Shampoo 200ml").length).toBeGreaterThan(0);
    expect(screen.getByText("Special delivery")).toBeInTheDocument();
  });

  test("navigates back using history or state when back button is clicked", async () => {
    mockLocation = { state: { from: "/bills" } };
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });

    const backBtn = screen.getByRole("button", { name: /Back/i });
    fireEvent.click(backBtn);
    expect(mockNavigate).toHaveBeenCalledWith("/bills");
  });

  test("opens payment modal and validates invalid payment amount", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });

    const recordPayBtn = screen.getByRole("button", { name: /Record Payment/i });
    fireEvent.click(recordPayBtn);

    const amountInput = await screen.findByPlaceholderText(/Enter payment amount/i);
    const form = amountInput.closest("form");

    // Empty amount
    fireEvent.change(amountInput, { target: { value: "" } });
    fireEvent.submit(form);
    expect(mockToast.error).toHaveBeenCalledWith("Please enter a valid payment amount");

    // Overpayment
    fireEvent.change(amountInput, { target: { value: "500" } });
    fireEvent.submit(form);
    expect(mockToast.error).toHaveBeenCalledWith("Cannot pay more than the outstanding due of ₹150");
  });

  test("submits payment successfully via billAPI.addPayment", async () => {
    billAPI.addPayment.mockResolvedValueOnce({
      ...sampleBill,
      paidAmount: 200,
      dueAmount: 0,
      status: "Completed",
      payments: [
        ...sampleBill.payments,
        { _id: "p2", amount: 150, paymentMethod: "Cash", paymentDate: new Date().toISOString() },
      ],
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });

    const recordPayBtn = screen.getByRole("button", { name: /Record Payment/i });
    fireEvent.click(recordPayBtn);

    const amountInput = await screen.findByPlaceholderText(/Enter payment amount/i);
    const saveBtn = screen.getByRole("button", { name: /^Save$/i });

    fireEvent.change(amountInput, { target: { value: "150" } });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(billAPI.addPayment).toHaveBeenCalledWith("bill123", expect.objectContaining({
        amount: 150,
      }));
      expect(mockToast.success).toHaveBeenCalledWith("Successfully recorded payment of ₹150");
    });
  });

  test("deletes payment transaction when confirmed", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    billAPI.deletePayment.mockResolvedValueOnce({
      ...sampleBill,
      paidAmount: 0,
      dueAmount: 200,
      payments: [],
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });

    const deleteBtn = screen.getAllByRole("button", { name: /^Delete$/i })[0];
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(billAPI.deletePayment).toHaveBeenCalledWith("bill123", "p1");
      expect(mockToast.success).toHaveBeenCalledWith("Successfully deleted payment.");
    });
  });

  test("cancels order when confirmed", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    billAPI.update.mockResolvedValueOnce({
      ...sampleBill,
      status: "Cancelled",
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });

    const cancelBtn = screen.getAllByRole("button", { name: /Cancel Order|Cancel/i })[0];
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(billAPI.update).toHaveBeenCalledWith("bill123", { status: "Cancelled" });
    });
  });

  test("confirms draft order when status is Draft", async () => {
    mockBill = {
      ...sampleBill,
      status: "Draft",
      paidAmount: 0,
      dueAmount: 200,
    };

    vi.spyOn(window, "confirm").mockReturnValue(true);
    billAPI.update.mockResolvedValueOnce({
      ...mockBill,
      status: "Due",
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText(/ORD-1234/)).toBeInTheDocument();
    });

    const confirmBtn = screen.getByRole("button", { name: /confirmOrder|Confirm/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(billAPI.update).toHaveBeenCalledWith("bill123", expect.objectContaining({
        status: "Due",
      }));
      expect(mockToast.success).toHaveBeenCalledWith("Order confirmed successfully.");
    });
  });
});
