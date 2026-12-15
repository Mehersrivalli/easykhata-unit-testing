import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditBill from "@client/pages/bills/EditBill";
import { customerAPI, billAPI } from "@client/api/client";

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

let currentBillData = sampleBill;
let currentBillLoading = false;
let currentBillError = null;
let currentProducts = [
  { _id: "p1", name: "Shampoo 200ml", rate: 100, variants: [] },
  { _id: "p2", name: "Conditioner 150ml", rate: 120, variants: [] },
];
let currentSalespersons = [
  {
    _id: "sp1",
    id: "sp1",
    name: "Shop Alpha Central",
    role: "salesperson",
    assignedProducts: ["p1"],
  },
  {
    _id: "sp_empty",
    id: "sp_empty",
    name: "Shop Empty",
    role: "salesperson",
    assignedProducts: [],
  },
];
let currentCustomers = [
  { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
];

const mockMutateAsync = vi.fn();

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({ data: currentBillData, isLoading: currentBillLoading, error: currentBillError }),
  useProducts: () => ({ data: currentProducts, isLoading: false }),
  useSalespersons: () => ({ data: currentSalespersons }),
  useCustomers: () => ({ data: currentCustomers }),
  useUpdateBillMutation: () => ({ mutateAsync: mockMutateAsync }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    BILL: (id) => ["bill", id],
    CUSTOMERS: ["customers"],
  },
}));

vi.mock("@client/api/client", () => ({
  customerAPI: {
    create: vi.fn(),
    getByPhone: vi.fn(),
    searchByPhone: vi.fn(),
  },
  billAPI: {
    update: vi.fn(),
  },
}));

describe("EditBill - Roles, Shop Assignments & Validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocation = { state: null };
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
    currentBillData = { ...sampleBill };
    currentBillLoading = false;
    currentBillError = null;
    currentProducts = [
      { _id: "p1", name: "Shampoo 200ml", rate: 100, variants: [] },
      { _id: "p2", name: "Conditioner 150ml", rate: 120, variants: [] },
    ];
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

  test("shows loading indicator when bill query is loading", () => {
    currentBillLoading = true;
    renderComponent();
    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  test("shows error page with link back to orders when bill query fails", () => {
    currentBillData = null;
    currentBillError = new Error("Failed to load bill");
    renderComponent();

    expect(screen.getByText(/common\.error|Error/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back Orders/i })).toHaveAttribute("href", "/bills");
  });

  test("displays warning notice for salesperson role when no products are assigned to their shop", () => {
    mockUser = { id: "sp1", role: "salesperson", name: "Shop Staff" };
    currentProducts = []; // Salesperson has 0 products
    renderComponent();

    expect(
      screen.getByText(/No products are assigned to your shop/i)
    ).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    expect(submitBtn).toBeDisabled();
  });

  test("blocks submit for salesperson role when an unassigned product is in order", async () => {
    mockUser = { id: "sp1", role: "salesperson", name: "Shop Staff" };
    // Only Shampoo (p1) is assigned; order has Conditioner
    currentProducts = [{ _id: "p1", name: "Shampoo 200ml", rate: 100, variants: [] }];
    currentBillData = {
      ...sampleBill,
      items: [{ productId: "p2", name: "Unassigned Oil", quantity: 1, rate: 80, amount: 80 }],
    };

    renderComponent();

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText(/Product .* is not assigned to your shop/i)
    ).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("displays warning for Admin when selecting a shop that has 0 assigned products", () => {
    renderComponent();

    // Select the empty shop
    const shopSelect = screen.getByRole("combobox");
    fireEvent.change(shopSelect, { target: { value: "sp_empty" } });

    expect(
      screen.getByText(/This shop has no assigned products/i)
    ).toBeInTheDocument();
  });

  test("blocks submit for Admin when selected shop does not have the product assigned", async () => {
    // Bill has Shampoo (p1). Select sp1 which only has p1? sp1 has p1.
    // Let's have items have p2 (Conditioner), and select sp1 (which only has p1).
    currentBillData = {
      ...sampleBill,
      items: [{ productId: "p2", name: "Conditioner 150ml", quantity: 1, rate: 120, amount: 120 }],
    };

    renderComponent();

    const shopSelect = screen.getByRole("combobox");
    fireEvent.change(shopSelect, { target: { value: "sp1" } });

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText(/Product .* is not assigned to/i)
    ).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("validates required customer on submit if customer was cleared", () => {
    renderComponent();

    // Deselect customer
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText(/Please search and select a customer/i)
    ).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("validates at least one valid product item on submit if all items have empty names", () => {
    currentBillData = {
      ...sampleBill,
      items: [{ productId: "", name: "", quantity: 1, rate: "", amount: 0 }],
    };

    renderComponent();

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText(/Please add at least one product with name, quantity, and price/i)
    ).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("displays error message if update mutation fails on submit", async () => {
    mockMutateAsync.mockRejectedValueOnce({
      response: { data: { message: "Internal server error 500" } },
    });

    renderComponent();

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText("Internal server error 500")).toBeInTheDocument();
  });

  test("auto-creates customer on submit when customer was selected as a local contact", async () => {
    // Simulate customer having isContact: true and phone not in DB
    currentBillData = {
      ...sampleBill,
      customerId: "NEW_CONTACT",
      customer: { name: "Local Contact User", phone: "9870011223", isContact: true },
    };
    currentCustomers = []; // not in allCustomers

    customerAPI.getByPhone.mockRejectedValueOnce(new Error("Not found"));
    customerAPI.create.mockResolvedValueOnce({
      _id: "c_created_auto",
      id: "c_created_auto",
      name: "Local Contact User",
      phone: "9870011223",
    });
    mockMutateAsync.mockResolvedValueOnce({ success: true });

    renderComponent();

    const submitBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Local Contact User",
          phone: "9870011223",
        })
      );
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "bill101",
          data: expect.objectContaining({
            customerId: "c_created_auto",
          }),
        })
      );
    });
  });

  test("handles back button navigation fallback to `/bills/:id`", () => {
    mockLocation = { state: null };
    renderComponent();

    const backBtn = screen.getByRole("button", { name: /Back/i });
    fireEvent.click(backBtn);

    expect(mockNavigate).toHaveBeenCalled();
  });
});
