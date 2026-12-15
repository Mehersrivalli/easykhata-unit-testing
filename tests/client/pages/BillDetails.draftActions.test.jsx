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
    useParams: () => ({ id: "bill_draft_101" }),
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
    update: vi.fn(),
    addPayment: vi.fn(),
    deletePayment: vi.fn(),
    getById: vi.fn(),
  },
  customerAPI: { getAll: vi.fn() },
  productAPI: { getAll: vi.fn() },
  salespersonAPI: { getAll: vi.fn() },
}));

const sampleProducts = [
  { _id: "p1", id: "p1", name: "Green Tea Leaves", rate: 100 },
  { _id: "p2", id: "p2", name: "Masala Chai Blend", rate: 150 },
];

const sampleDraftBill = {
  _id: "bill_draft_101",
  id: "bill_draft_101",
  billNumber: "DRAFT-001",
  billDate: "2026-10-25T10:00:00.000Z",
  status: "Draft",
  customer: { _id: "c1", name: "Kavita Rao", phone: "9876543210" },
  customerName: "Kavita Rao",
  customerPhone: "9876543210",
  items: [
    { _id: "it_1", name: "Green Tea Leaves", quantity: 2, rate: 120, discount: 10, amount: 220 },
  ],
  totalAmount: 240,
  paidAmount: 0,
  dueAmount: 220,
  discount: 20,
  payments: [],
  notes: "Draft for wholesale order",
};

let currentBillData = { ...sampleDraftBill };

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({
    data: currentBillData,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSalespersons: () => ({ data: [] }),
  useCustomers: () => ({
    data: [{ _id: "c1", id: "c1", name: "Kavita Rao", phone: "9876543210" }],
  }),
  useProducts: () => ({ data: sampleProducts }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    BILL: (id) => ["bill", id],
    CUSTOMERS: ["customers"],
  },
}));

describe("BillDetails - Draft Actions & Inline Editing Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentBillData = JSON.parse(JSON.stringify(sampleDraftBill));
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

  test("disables add product button when product description does not match a valid product", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const addProductBtn = screen.getByRole("button", { name: /\+ Add Product|Add Product/i });
    expect(addProductBtn).toBeDisabled();

    const descInput = screen.getByPlaceholderText(/Search products/i);
    fireEvent.change(descInput, { target: { value: "Unknown Coffee" } });

    expect(addProductBtn).toBeDisabled();
  });

  test("validates rate cannot be less than base rate when adding product", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const descInput = screen.getByPlaceholderText(/Search products/i);
    fireEvent.change(descInput, { target: { value: "Green Tea Leaves" } });

    const addProductBtn = screen.getByRole("button", { name: /\+ Add Product|Add Product/i });
    expect(addProductBtn).not.toBeDisabled();

    const adderForm = descInput.closest(".non-printable");
    const numInputs = adderForm.querySelectorAll('input[type="number"]');
    const rateInput = numInputs[1]; // Qty=0, Rate=1

    fireEvent.change(rateInput, { target: { value: "50" } }); // Less than 100 base rate
    fireEvent.click(addProductBtn);

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringContaining("Rate cannot be less than the product's base rate of ₹100")
    );
  });

  test("validates discount cannot exceed rate when adding product", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const descInput = screen.getByPlaceholderText(/Search products/i);
    fireEvent.change(descInput, { target: { value: "Green Tea Leaves" } });

    const adderForm = descInput.closest(".non-printable");
    const numInputs = adderForm.querySelectorAll('input[type="number"]');
    const rateInput = numInputs[1];
    const discountInput = numInputs[2];

    fireEvent.change(rateInput, { target: { value: "120" } });
    fireEvent.change(discountInput, { target: { value: "150" } });

    const addProductBtn = screen.getByRole("button", { name: /\+ Add Product|Add Product/i });
    fireEvent.click(addProductBtn);

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringMatching(/Discount per unit cannot exceed product rate/i)
    );
  });

  test("successfully adds a valid product to draft items", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const descInput = screen.getByPlaceholderText(/Search products/i);
    fireEvent.change(descInput, { target: { value: "Masala Chai Blend" } });

    const adderForm = descInput.closest(".non-printable");
    const numInputs = adderForm.querySelectorAll('input[type="number"]');
    fireEvent.change(numInputs[0], { target: { value: "3" } }); // qty
    fireEvent.change(numInputs[1], { target: { value: "160" } }); // rate (base is 150)
    fireEvent.change(numInputs[2], { target: { value: "10" } }); // discount

    const addProductBtn = screen.getByRole("button", { name: /\+ Add Product|Add Product/i });
    fireEvent.click(addProductBtn);

    const matchedElements = await screen.findAllByText("Masala Chai Blend");
    expect(matchedElements.length).toBeGreaterThanOrEqual(2);
  });

  test("updates item quantity and triggers rate blur validation", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const cardList = document.querySelector(".product-inputs-grid");
    const numInputs = cardList.querySelectorAll('input[type="number"]');

    // Change quantity
    fireEvent.change(numInputs[0], { target: { value: "5" } });
    expect(numInputs[0].value).toBe("5");

    // Change rate to lower than base rate (100) and blur
    fireEvent.change(numInputs[1], { target: { value: "80" } });
    fireEvent.blur(numInputs[1], { target: { value: "80" } });

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringContaining("Rate cannot be less than the product's base rate of ₹100")
    );
  });

  test("updates item discount and triggers discount blur validation", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const cardList = document.querySelector(".product-inputs-grid");
    const numInputs = cardList.querySelectorAll('input[type="number"]');

    // Change discount exceeding rate (120) and blur
    fireEvent.change(numInputs[2], { target: { value: "150" } });
    fireEvent.blur(numInputs[2], { target: { value: "150" } });

    expect(mockToast.error).toHaveBeenCalledWith(
      expect.stringMatching(/Discount per unit cannot exceed product rate/i)
    );
  });

  test("removes item from draft list", async () => {
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const removeBtn = screen.getAllByRole("button", { name: /Remove/i })[0];
    fireEvent.click(removeBtn);

    expect(await screen.findByText(/No items added yet/i)).toBeInTheDocument();
  });

  test("saves draft successfully via handleSaveDraft", async () => {
    billAPI.update.mockResolvedValueOnce({
      ...sampleDraftBill,
      notes: "Updated draft notes",
    });

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const saveDraftBtn = screen.getByRole("button", { name: /^Save$/i });
    fireEvent.click(saveDraftBtn);

    await waitFor(() => {
      expect(billAPI.update).toHaveBeenCalledWith(
        "bill_draft_101",
        expect.objectContaining({
          status: "Draft",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Draft updated successfully/i)
      );
    });
  });

  test("confirms order successfully via handleConfirmOrder", async () => {
    // CONFIRM: current behavior: In handleConfirmOrder line 560, window.confirm uses t("orders.cancelConfirm", "Are you sure you want to confirm this order?")
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    billAPI.update.mockResolvedValueOnce({
      ...sampleDraftBill,
      status: "Due",
    });

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const confirmBtn = screen.getByRole("button", { name: /Confirm & Create Order/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(billAPI.update).toHaveBeenCalledWith(
        "bill_draft_101",
        expect.objectContaining({
          status: "Due",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Order confirmed successfully/i)
      );
    });
  });

  test("cancels order successfully via handleCancelOrder", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    billAPI.update.mockResolvedValueOnce({
      ...sampleDraftBill,
      status: "Cancelled",
    });

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /DRAFT-001/i });

    const cancelOrderBtn = screen.getAllByRole("button", { name: /Cancel Order/i })[0];
    fireEvent.click(cancelOrderBtn);

    await waitFor(() => {
      expect(billAPI.update).toHaveBeenCalledWith(
        "bill_draft_101",
        expect.objectContaining({
          status: "Cancelled",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Order cancelled successfully/i)
      );
    });
  });
});
