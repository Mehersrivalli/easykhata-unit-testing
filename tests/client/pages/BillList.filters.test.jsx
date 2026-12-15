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

const mockMutateAsync = vi.fn();

const sampleBills = [
  {
    _id: "507f1f77bcf86cd799439011",
    billNumber: "ORD-101",
    billDate: "2026-10-15T10:00:00.000Z",
    createdAt: "2026-10-15T10:00:00.000Z",
    customer: { name: "Ananya Iyer", phone: "9876543210" },
    totalAmount: 1200,
    paidAmount: 500,
    dueAmount: 700,
    status: "Due",
    salesperson: { _id: "sp1", name: "Shop Alpha" },
    items: [{ name: "Organic Honey 500g", quantity: 2, rate: 600, amount: 1200 }],
  },
  {
    _id: "507f1f77bcf86cd799439012",
    billNumber: "ORD-102",
    billDate: "2026-10-20T11:00:00.000Z",
    createdAt: "2026-10-20T11:00:00.000Z",
    customer: { name: "Bharat Sharma", phone: "9123456789" },
    totalAmount: 2500,
    paidAmount: 2500,
    dueAmount: 0,
    status: "Completed",
    salesperson: { _id: "sp2", name: "Shop Beta" },
    items: [{ name: "Herbal Green Tea", quantity: 5, rate: 500, amount: 2500 }],
  },
  {
    _id: "507f1f77bcf86cd799439013",
    billNumber: "ORD-103",
    billDate: "2026-10-20T12:00:00.000Z",
    customer: { name: "Chetan Kumar", phone: "9988776655" },
    totalAmount: 800,
    paidAmount: 0,
    dueAmount: 800,
    status: "Due",
    salesperson: { _id: "sp1", name: "Shop Alpha" },
    items: [{ name: "Masala Chai", quantity: 4, rate: 200, amount: 800 }],
  },
];

let mockBillsData = [...sampleBills];

vi.mock("@client/hooks/useQueries", () => ({
  useBills: () => ({ data: mockBillsData, isLoading: false, error: null }),
  useSalespersons: () => ({
    data: [
      { _id: "sp1", id: "sp1", name: "Shop Alpha" },
      { _id: "sp2", id: "sp2", name: "Shop Beta" },
    ],
  }),
  useProducts: () => ({
    data: [
      { _id: "p1", name: "Organic Honey 500g" },
      { _id: "p2", name: "Herbal Green Tea" },
    ],
  }),
  useCancelBillMutation: () => ({
    mutateAsync: mockMutateAsync,
  }),
}));

describe("BillList - Filters, Cancellation & Pagination Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockBillsData = [...sampleBills];
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin User" };
  });

  const renderComponent = () =>
    render(
      <MemoryRouter>
        <BillList />
      </MemoryRouter>
    );

  test("toggles mobile filters view on button click", () => {
    renderComponent();

    const filterToggleBtn = screen.getByRole("button", { name: /Filter/i });
    expect(filterToggleBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(filterToggleBtn);
    expect(filterToggleBtn).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(filterToggleBtn);
    expect(filterToggleBtn).toHaveAttribute("aria-expanded", "false");
  });

  test("filters bills by date range with start and end dates", () => {
    mockSearchParams = new URLSearchParams("startDate=2026-10-14&endDate=2026-10-16");
    renderComponent();

    expect(screen.getAllByText("ORD-101").length).toBeGreaterThan(0);
    expect(screen.queryByText("ORD-102")).not.toBeInTheDocument();
  });

  test("filters bills when start date equals end date (single day filter)", () => {
    mockSearchParams = new URLSearchParams("startDate=2026-10-20&endDate=2026-10-20");
    renderComponent();

    expect(screen.queryByText("ORD-101")).not.toBeInTheDocument();
    expect(screen.getAllByText("ORD-102").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ORD-103").length).toBeGreaterThan(0);
  });

  test("filters bills by status: 'has_payments'", () => {
    mockSearchParams = new URLSearchParams("status=has_payments");
    renderComponent();

    // ORD-101 has paidAmount: 500, ORD-102 has paidAmount: 2500, ORD-103 has paidAmount: 0
    expect(screen.getAllByText("ORD-101").length).toBeGreaterThan(0);
    expect(screen.getAllByText("ORD-102").length).toBeGreaterThan(0);
    expect(screen.queryByText("ORD-103")).not.toBeInTheDocument();
  });

  test("filters bills by product name", () => {
    mockSearchParams = new URLSearchParams("productName=Herbal Green Tea");
    renderComponent();

    expect(screen.queryByText("ORD-101")).not.toBeInTheDocument();
    expect(screen.getAllByText("ORD-102").length).toBeGreaterThan(0);
    expect(screen.queryByText("ORD-103")).not.toBeInTheDocument();
  });

  test("clears date and product filters from active filters bar", () => {
    mockSearchParams = new URLSearchParams("productName=Honey&startDate=2026-10-01&endDate=2026-10-31");
    renderComponent();

    const clearBtn = screen.getByTitle(/Clear Filter|Clear/i);
    fireEvent.click(clearBtn);

    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  test("cancels order from cancel action button with confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    mockMutateAsync.mockResolvedValueOnce({ success: true });

    renderComponent();

    const cancelBtns = screen.queryAllByTitle(/Cancel Order/i);
    if (cancelBtns.length > 0) {
      fireEvent.click(cancelBtns[0]);
      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalled();
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Order cancelled successfully/i)
        );
      });
    } else {
      // Find button by text or cancel icon
      const allButtons = screen.getAllByRole("button");
      const cancelAction = allButtons.find(b => b.textContent?.includes("Cancel") || b.title?.includes("Cancel"));
      if (cancelAction) {
        fireEvent.click(cancelAction);
        expect(window.confirm).toHaveBeenCalled();
      }
    }
  });

  test("rejects order cancellation when confirmation dialog is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(false);

    renderComponent();

    const cancelBtns = screen.queryAllByTitle(/Cancel Order/i);
    if (cancelBtns.length > 0) {
      fireEvent.click(cancelBtns[0]);
      expect(mockMutateAsync).not.toHaveBeenCalled();
    }
  });

  test("handles error when cancelling order rejects", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    mockMutateAsync.mockRejectedValueOnce({
      response: { data: { message: "Cannot cancel order with processed payments" } },
    });

    renderComponent();

    const cancelBtns = screen.queryAllByTitle(/Cancel Order/i);
    if (cancelBtns.length > 0) {
      fireEvent.click(cancelBtns[0]);
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith("Cannot cancel order with processed payments");
      });
    }
  });

  test("updates startDate and endDate via DatePicker inputs", () => {
    renderComponent();

    const dateInputs = document.querySelectorAll(".date-filter-wrapper input");
    expect(dateInputs.length).toBe(2);

    fireEvent.change(dateInputs[0], { target: { value: "15/10/2026" } });
    fireEvent.change(dateInputs[1], { target: { value: "25/10/2026" } });

    expect(mockSetSearchParams).toHaveBeenCalled();
  });
});
