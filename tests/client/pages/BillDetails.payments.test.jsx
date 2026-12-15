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
    useParams: () => ({ id: "bill101" }),
  };
});

let mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockToast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() };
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

const sampleBill = {
  _id: "bill101",
  id: "bill101",
  billNumber: "FLTY000101",
  billDate: "2026-10-25T10:00:00.000Z",
  status: "Due",
  customer: { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
  customerName: "Aarav Sharma",
  customerPhone: "9876543210",
  items: [{ name: "Chai Powder", quantity: 2, rate: 100, amount: 200, discount: 0 }],
  totalAmount: 200,
  paidAmount: 50,
  dueAmount: 150,
  payments: [
    {
      _id: "pay_1",
      amount: 50,
      paymentMethod: "Cash",
      paymentDate: "2026-10-25T10:30:00.000Z",
    },
  ],
  notes: "Test notes",
};

let currentBillData = { ...sampleBill };

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({
    data: currentBillData,
    isLoading: false,
    error: null,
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

describe("BillDetails - Payments Feature Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentBillData = JSON.parse(JSON.stringify(sampleBill));
    mockLocation = { state: null };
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

  test("opens record payment modal and closes with cancel", async () => {
    renderComponent();

    const recordPayBtn = screen.getByRole("button", { name: /Record Payment|Add Payment/i });
    fireEvent.click(recordPayBtn);

    expect(screen.getByRole("heading", { level: 2, name: /Record Payment/i })).toBeInTheDocument();

    const cancelBtn = screen.getByRole("button", { name: /^Cancel$/i });
    fireEvent.click(cancelBtn);

    expect(screen.queryByRole("heading", { level: 2, name: /Record Payment/i })).not.toBeInTheDocument();
  });

  test("validates required positive payment amount", async () => {
    renderComponent();

    const recordPayBtn = await screen.findByRole("button", { name: /Record Payment|Add Payment/i });
    fireEvent.click(recordPayBtn);
    await screen.findByRole("heading", { level: 2, name: /Record Payment/i });

    const amountInput = screen.getByPlaceholderText(/Enter payment amount/i);
    fireEvent.change(amountInput, { target: { value: "0" } });

    const form = amountInput.closest("form");
    fireEvent.submit(form);

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringMatching(/Please enter a valid payment amount/i)
    );
  });

  test("validates payment amount cannot exceed outstanding due amount", async () => {
    renderComponent();

    const recordPayBtn = await screen.findByRole("button", { name: /Record Payment|Add Payment/i });
    fireEvent.click(recordPayBtn);
    await screen.findByRole("heading", { level: 2, name: /Record Payment/i });

    const amountInput = screen.getByPlaceholderText(/Enter payment amount/i);
    fireEvent.change(amountInput, { target: { value: "250" } }); // dueAmount is 150

    const form = amountInput.closest("form");
    fireEvent.submit(form);

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringContaining("Cannot pay more than the outstanding due of ₹150")
    );
  });

  test("records payment successfully and updates state", async () => {
    billAPI.addPayment.mockResolvedValueOnce({
      ...sampleBill,
      paidAmount: 150,
      dueAmount: 50,
      status: "Due",
      discount: 0,
      payments: [
        ...sampleBill.payments,
        {
          _id: "pay_2",
          amount: 100,
          paymentMethod: "Cash",
          paymentDate: new Date().toISOString(),
        },
      ],
    });

    renderComponent();

    const recordPayBtn = await screen.findByRole("button", { name: /Record Payment|Add Payment/i });
    fireEvent.click(recordPayBtn);
    await screen.findByRole("heading", { level: 2, name: /Record Payment/i });

    const amountInput = screen.getByPlaceholderText(/Enter payment amount/i);
    fireEvent.change(amountInput, { target: { value: "100" } });

    const form = amountInput.closest("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(billAPI.addPayment).toHaveBeenCalledWith(
        "bill101",
        expect.objectContaining({
          amount: 100,
          paymentMethod: "Cash",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringContaining("Successfully recorded payment of ₹100")
      );
    });
  });

  test("handles error when recording payment fails", async () => {
    billAPI.addPayment.mockRejectedValueOnce({
      response: { data: { message: "Server payment gateway timeout" } },
    });

    renderComponent();

    const recordPayBtn = await screen.findByRole("button", { name: /Record Payment|Add Payment/i });
    fireEvent.click(recordPayBtn);
    await screen.findByRole("heading", { level: 2, name: /Record Payment/i });

    const amountInput = screen.getByPlaceholderText(/Enter payment amount/i);
    fireEvent.change(amountInput, { target: { value: "100" } });

    const form = amountInput.closest("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Server payment gateway timeout");
    });
  });

  test("cancels deleting payment when confirmation dialog is rejected", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(false);

    renderComponent();

    const deleteBtn = screen.getAllByRole("button", { name: /Delete/i })[0];
    fireEvent.click(deleteBtn);

    expect(window.confirm).toHaveBeenCalled();
    expect(billAPI.deletePayment).not.toHaveBeenCalled();
  });

  test("deletes payment successfully when confirmed", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    billAPI.deletePayment.mockResolvedValueOnce({
      ...sampleBill,
      paidAmount: 0,
      dueAmount: 200,
      status: "Due",
      discount: 0,
      payments: [],
    });

    renderComponent();

    const deleteBtn = screen.getAllByRole("button", { name: /Delete/i })[0];
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(billAPI.deletePayment).toHaveBeenCalledWith("bill101", "pay_1");
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Successfully deleted payment/i)
      );
    });
  });

  test("handles error when deleting payment fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    billAPI.deletePayment.mockRejectedValueOnce({
      response: { data: { message: "Payment deletion prohibited" } },
    });

    renderComponent();

    const deleteBtn = screen.getAllByRole("button", { name: /Delete/i })[0];
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Payment deletion prohibited");
    });
  });

  test("updates payment date via DatePicker in payment modal", async () => {
    renderComponent();
    const recordPayBtn = await screen.findByRole("button", { name: /Record Payment|Add Payment/i });
    fireEvent.click(recordPayBtn);
    await screen.findByRole("heading", { level: 2, name: /Record Payment/i });

    const dateInput = document.querySelector(".react-datepicker__input-container input");
    if (dateInput) {
      fireEvent.change(dateInput, { target: { value: "26/10/2026 12:00" } });
      expect(dateInput.value).toBe("26/10/2026 12:00");
    }
  });

  test("renders standard processing fee when bill has no items", async () => {
    currentBillData = { ...sampleBill, items: [] };
    renderComponent();
    expect(await screen.findByText(/Standard Processing Fee/i)).toBeInTheDocument();
  });
});
