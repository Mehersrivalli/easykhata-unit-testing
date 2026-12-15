import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditBill from "@client/pages/bills/EditBill";
import { customerAPI } from "@client/api/client";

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

const sampleProducts = [
  { _id: "p1", name: "Shampoo 200ml", rate: 100, variants: [] },
  {
    _id: "p2",
    name: "Conditioner",
    rate: 120,
    variants: [
      { _id: "v1", name: "100ml" },
      { _id: "v2", name: "200ml" },
    ],
  },
];

const sampleCustomers = [
  { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
];

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({ data: sampleBill, isLoading: false, error: null }),
  useProducts: () => ({ data: sampleProducts, isLoading: false }),
  useSalespersons: () => ({ data: [] }),
  useCustomers: () => ({ data: sampleCustomers }),
  useUpdateBillMutation: () => ({ mutateAsync: vi.fn() }),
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

describe("EditBill - Customer Prompt & Line Items", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  test("opens prompt modal with phone prefilled when typing digits into customer search", async () => {
    renderComponent();

    // CONFIRM: current behavior: t("common.change") renders as "🔄 common.change"
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "9988776655" } });

    const addCustomerOption = await screen.findByText(/Add Customer \(9988776655\)/i);
    fireEvent.mouseDown(addCustomerOption);

    // Modal should now be open with phone pre-populated
    expect(screen.getByRole("heading", { level: 3, name: /Add Customer/i })).toBeInTheDocument();
    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);
    expect(phoneInput).toHaveValue("9988776655");

    // Close with ✕ button
    const closeBtn = screen.getByRole("button", { name: "✕" });
    fireEvent.click(closeBtn);
    expect(screen.queryByPlaceholderText(/10-digit mobile number/i)).not.toBeInTheDocument();
  });

  test("validates required name when submitting phone prompt customer modal", async () => {
    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "9988776655" } });

    const addCustomerOption = await screen.findByText(/Add Customer \(9988776655\)/i);
    fireEvent.mouseDown(addCustomerOption);

    const nameInput = screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i);
    fireEvent.change(nameInput, { target: { value: "" } });

    // Submit the modal form directly
    const modalForm = nameInput.closest("form");
    fireEvent.submit(modalForm);

    expect(await screen.findByText(/Please enter customer name/i)).toBeInTheDocument();
  });

  test("opens prompt modal with name prefilled and validates phone when submitting", async () => {
    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Manish Malhotra" } });

    const addCustomerOption = await screen.findByText(/Add Customer \("Manish Malhotra"\)/i);
    fireEvent.mouseDown(addCustomerOption);

    const nameInput = screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i);
    expect(nameInput).toHaveValue("Manish Malhotra");

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);
    fireEvent.change(phoneInput, { target: { value: "" } });

    const modalForm = phoneInput.closest("form");
    fireEvent.submit(modalForm);

    expect(await screen.findByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument();
  });

  test("successfully creates and selects new customer from prompt modal", async () => {
    customerAPI.create.mockResolvedValueOnce({
      customer: {
        _id: "c_manish_1",
        name: "Manish Malhotra",
        phone: "9123456780",
        address: "Linking Road",
        city: "Mumbai",
      },
    });

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Manish Malhotra" } });

    const addCustomerOption = await screen.findByText(/Add Customer \("Manish Malhotra"\)/i);
    fireEvent.mouseDown(addCustomerOption);

    const nameInput = screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i);
    fireEvent.change(nameInput, { target: { value: "Manish Malhotra" } });

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);
    fireEvent.change(phoneInput, { target: { value: "9123456780" } });

    const addressInput = screen.getByPlaceholderText(/e\.g\. Flat\/House No, Street, Locality/i);
    fireEvent.change(addressInput, { target: { value: "Linking Road, Mumbai" } });

    const modalForm = phoneInput.closest("form");
    fireEvent.submit(modalForm);

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Manish Malhotra",
          phone: "9123456780",
          city: "Linking Road, Mumbai",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Customer "Manish Malhotra" added & selected!/i)
      );
      expect(screen.getByText("Manish Malhotra")).toBeInTheDocument();
    });
  });

  test("displays error message when prompt customer creation fails", async () => {
    customerAPI.create.mockRejectedValueOnce({
      response: { data: { message: "Database connection timeout" } },
    });

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Fail Customer" } });

    const addCustomerOption = await screen.findByText(/Add Customer \("Fail Customer"\)/i);
    fireEvent.mouseDown(addCustomerOption);

    const nameInput = screen.getByPlaceholderText(/e\.g\. ABC Enterprises/i);
    fireEvent.change(nameInput, { target: { value: "Fail Customer" } });

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number/i);
    fireEvent.change(phoneInput, { target: { value: "9898989898" } });

    const modalForm = phoneInput.closest("form");
    fireEvent.submit(modalForm);

    expect(await screen.findByText("Database connection timeout")).toBeInTheDocument();

    const cancelBtn = modalForm.querySelector(".btn-secondary");
    fireEvent.click(cancelBtn);
    expect(screen.queryByText("Database connection timeout")).not.toBeInTheDocument();
  });

  test("allows searching and selecting variant products in line item rows", async () => {
    renderComponent();

    const desktopTable = document.querySelector(".bill-items-desktop-table");
    const firstRowSearch = desktopTable.querySelector("input[type='text']");
    fireEvent.focus(firstRowSearch);
    fireEvent.change(firstRowSearch, { target: { value: "Conditioner" } });

    const variantChips = await screen.findAllByText("100ml");
    expect(variantChips.length).toBeGreaterThan(0);

    const variantOption = variantChips[0].closest(".product-search-dropdown-row");
    fireEvent.mouseDown(variantOption);

    expect(firstRowSearch).toHaveValue("Conditioner");
  });

  test("handles removing all rows by resetting to an empty row", () => {
    renderComponent();

    const desktopTable = document.querySelector(".bill-items-desktop-table");
    const removeBtn = desktopTable.querySelector("button[aria-label='Remove']");
    fireEvent.click(removeBtn);

    const searchInputs = desktopTable.querySelectorAll("input[type='text']");
    expect(searchInputs.length).toBe(1);
    expect(searchInputs[0]).toHaveValue("");
  });

  test("recalculates line item amounts, grand total, and due amounts when quantity changes", () => {
    renderComponent();

    const desktopTable = document.querySelector(".bill-items-desktop-table");
    const qtyInput = desktopTable.querySelector("input[type='number']");
    fireEvent.change(qtyInput, { target: { value: "5" } });

    // Rate was 100, qty 5 -> Total 500, Paid 50 -> Due 450
    expect(screen.getAllByText("₹500").length).toBeGreaterThan(0);
    expect(screen.getAllByText("₹450").length).toBeGreaterThan(0);
  });
});
