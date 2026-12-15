import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import DashboardPaymentModal from "@client/components/dashboard/DashboardPaymentModal";
import { billAPI } from "@client/api/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as ToastModule from "@client/context/ToastContext";

vi.mock("@client/api/client", () => ({
  billAPI: {
    recordCustomerPayment: vi.fn(),
  },
}));

describe("DashboardPaymentModal Component", () => {
  let queryClient;
  const mockToast = {
    success: vi.fn(),
    error: vi.fn(),
  };

  const mockCustomers = [
    { _id: "c1", name: "Rahul Sharma", phone: "9876543210" },
    { _id: "c2", name: "Pooja Patel", phone: "9812345678" },
  ];

  const mockBills = [
    {
      _id: "b1",
      billNumber: "FLTY001",
      customerId: "c1",
      status: "Due",
      totalAmount: 1000,
      paidAmount: 400,
      dueAmount: 600,
      billDate: "2026-10-15T00:00:00.000Z",
    },
    {
      _id: "b2",
      billNumber: "FLTY002",
      customerId: "c1",
      status: "Due",
      totalAmount: 500,
      paidAmount: 0,
      dueAmount: 500,
      billDate: "2026-10-20T00:00:00.000Z",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient();
    vi.spyOn(ToastModule, "useToast").mockReturnValue(mockToast);
  });

  const renderModal = (props = {}) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <DashboardPaymentModal
          isOpen={true}
          onClose={vi.fn()}
          customers={mockCustomers}
          bills={mockBills}
          {...props}
        />
      </QueryClientProvider>
    );
  };

  it("returns null when isOpen is false", () => {
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <DashboardPaymentModal
          isOpen={false}
          onClose={vi.fn()}
          customers={mockCustomers}
          bills={mockBills}
        />
      </QueryClientProvider>
    );

    expect(container.firstChild).toBeNull();
  });

  it("renders modal dialog, active customer, and displays total outstanding due", () => {
    const { container } = renderModal();

    expect(container.querySelector(".dash-pay-modal-card")).toBeInTheDocument();
    expect(screen.getByText("Rahul Sharma")).toBeInTheDocument();
    // Total due for c1 is 600 + 500 = 1100
    expect(screen.getByText(/1,100/i)).toBeInTheDocument();
  });

  it("allows entering payment amount and previews FIFO auto-allocation breakdown", () => {
    const { container } = renderModal();

    const amountInput = container.querySelector("input[type='number']");
    fireEvent.change(amountInput, { target: { value: "800" } });

    // Open allocation breakdown accordion
    const toggleBreakdownBtn = container.querySelector(".dash-pay-breakdown-box-header");
    fireEvent.click(toggleBreakdownBtn);

    expect(screen.getByText("#FLTY001")).toBeInTheDocument();
    expect(screen.getByText("#FLTY002")).toBeInTheDocument();
  });

  it("submits payment successfully via billAPI.recordCustomerPayment and calls onClose", async () => {
    billAPI.recordCustomerPayment.mockResolvedValueOnce({
      success: true,
      allocatedPayments: [{ billId: "b1", amount: 600 }],
    });
    const onCloseMock = vi.fn();

    const { container } = renderModal({ onClose: onCloseMock });

    const amountInput = container.querySelector("input[type='number']");
    fireEvent.change(amountInput, { target: { value: "600" } });

    const submitBtn = container.querySelector("button[type='submit']");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(billAPI.recordCustomerPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: "c1",
          amount: 600,
        })
      );
    });

    expect(mockToast.success).toHaveBeenCalled();
    expect(onCloseMock).toHaveBeenCalled();
  });

  it("handles payment submission failure gracefully with error toast", async () => {
    billAPI.recordCustomerPayment.mockRejectedValueOnce(new Error("Database timeout"));
    const { container } = renderModal();

    const amountInput = container.querySelector("input[type='number']");
    fireEvent.change(amountInput, { target: { value: "500" } });

    const submitBtn = container.querySelector("button[type='submit']");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalled();
    });
  });
});
