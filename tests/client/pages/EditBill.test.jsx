import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditBill from "@client/pages/bills/EditBill";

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

const mockToast = { success: vi.fn(), error: vi.fn() };
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => mockToast,
}));

const mockMutateAsync = vi.fn();

const sampleBill = {
  _id: "bill101",
  billNumber: "FLTY000101",
  billDate: "2026-10-25T10:00:00.000Z",
  status: "Due",
  customer: { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
  items: [{ productId: "p1", name: "Shampoo 200ml", quantity: 2, rate: 100, amount: 200 }],
  totalAmount: 200,
  paidAmount: 50,
  dueAmount: 150,
  discount: 0,
};

let mockBillData = sampleBill;
let mockLoadingBill = false;

const sampleProducts = [
  { _id: "p1", name: "Shampoo 200ml", rate: 100, variants: [] },
  { _id: "p2", name: "Conditioner 150ml", rate: 120, variants: [] },
];

const sampleCustomers = [
  { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
  { _id: "c2", name: "Divya Nair", phone: "9123456789" },
];

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({ data: mockBillData, isLoading: mockLoadingBill, error: null }),
  useProducts: () => ({ data: sampleProducts, isLoading: false }),
  useSalespersons: () => ({
    data: [{ _id: "sp1", name: "Shop Alpha", role: "salesperson", assignedProducts: ["p1", "p2"] }],
  }),
  useCustomers: () => ({ data: sampleCustomers }),
  useUpdateBillMutation: () => ({ mutateAsync: mockMutateAsync }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    BILL: (id) => ["bill", id],
    CUSTOMERS: ["customers"],
  },
}));

describe("EditBill Page Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBillData = { ...sampleBill };
    mockLoadingBill = false;
    mockLocation = { state: null };
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
  });

  const renderComponent = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <EditBill />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  test("renders loading state when bill is loading", () => {
    mockLoadingBill = true;
    renderComponent();
    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  test("renders edit bill form with pre-populated bill data", async () => {
    renderComponent();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Edit Order/i);
    expect(screen.getByText("Aarav Sharma")).toBeInTheDocument();
    expect(screen.getByText(/9876543210/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save Changes/i })).toBeInTheDocument();
  });

  test("adds a new item row and removes it", () => {
    renderComponent();

    const addRowBtn = screen.getByRole("button", { name: /\+.*Add Products/i });
    fireEvent.click(addRowBtn);

    const removeBtns = screen.getAllByRole("button", { name: /Remove/i });
    expect(removeBtns.length).toBeGreaterThanOrEqual(2);

    fireEvent.click(removeBtns[removeBtns.length - 1]);
  });

  test("successfully submits updated bill and navigates back", async () => {
    mockMutateAsync.mockResolvedValueOnce({ success: true });
    renderComponent();

    // Change rate on existing item
    const priceInputs = screen.getAllByPlaceholderText(/Price/i);
    fireEvent.change(priceInputs[0], { target: { value: "120" } });

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
        id: "bill101",
        data: expect.objectContaining({
          customerId: "c1",
          items: expect.arrayContaining([
            expect.objectContaining({
              name: "Shampoo 200ml",
              rate: 120,
            }),
          ]),
        }),
      }));
      expect(mockToast.success).toHaveBeenCalledWith(expect.stringMatching(/Order #?FLTY000101 updated successfully!/i));
      expect(mockNavigate).toHaveBeenCalledWith("/bills/bill101", { replace: true });
    });
  });

  test("handles back/cancel navigation", () => {
    mockLocation = { state: { from: "/bills" } };
    renderComponent();

    const cancelBtn = screen.getByRole("button", { name: /Cancel/i });
    fireEvent.click(cancelBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/bills");
  });
});
