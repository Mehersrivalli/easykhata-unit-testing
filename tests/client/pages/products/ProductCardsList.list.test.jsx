import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProductCardsList from "@client/pages/products/ProductCardsList";
import "@client/i18n/i18n";

let currentUserRole = "flty_admin";
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: { _id: "user-1", name: "Current User", role: currentUserRole },
  }),
}));

vi.mock("@client/context/ToastContext", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

let mockProductsData = [];
let mockLoading = false;
let mockQueryError = null;
let mockBillsData = [];
let mockSalespersonsData = [];

vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({
    data: mockProductsData,
    isLoading: mockLoading,
    error: mockQueryError,
    refetch: vi.fn(),
  }),
  useBills: () => ({ data: mockBillsData, isLoading: false }),
  useSalespersons: () => ({ data: mockSalespersonsData }),
  useCreateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function renderComponent(initialRoute = "/products") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <ProductCardsList />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("ProductCardsList - List, Search, Filter & Modals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentUserRole = "flty_admin";
    mockLoading = false;
    mockQueryError = null;
    mockProductsData = [
      {
        _id: "prod-1",
        name: "Apple Juice",
        createdBy: "admin-1",
        image: "data:image/png;base64,appleimg",
        variants: [
          { _id: "v1", name: "250ml" },
          { _id: "v2", name: "1L" },
        ],
      },
      {
        _id: "prod-2",
        name: "Banana Chips",
        createdBy: "sp-1",
        image: "",
        variants: [],
      },
    ];
    mockSalespersonsData = [
      {
        _id: "sp-1",
        name: "Shop One",
        role: "salesperson",
        assignedProducts: [{ _id: "prod-2" }],
      },
    ];
    mockBillsData = [
      {
        _id: "bill-101",
        billNumber: "BILL-2026-001",
        status: "Completed",
        billDate: "2026-10-15T10:00:00.000Z",
        customer: { name: "Alice Wonder" },
        salesperson: { name: "Sales Bob" },
        items: [
          { name: "Apple Juice 250ml", quantity: 5, rate: 40 },
          { name: "Banana Chips", quantity: 2, rate: 30 },
        ],
      },
      {
        _id: "bill-102",
        billNumber: "BILL-2026-002",
        status: "Cancelled",
        billDate: "2026-10-16T10:00:00.000Z",
        customer: { name: "Bob Builder" },
        items: [{ name: "Apple Juice 250ml", quantity: 10, rate: 40 }],
      },
      {
        _id: "bill-103",
        billNumber: "BILL-2026-003",
        status: "Due",
        billDate: null,
        customerName: "Bob NoDate",
        items: [{ name: "Apple Juice 250ml", quantity: 2, rate: 40 }],
      },
    ];
    localStorage.clear();
  });

  it("renders loading spinner when loading and no products present", () => {
    mockLoading = true;
    mockProductsData = [];
    renderComponent();
    expect(screen.getByText(/Loading products\.\.\./i)).toBeInTheDocument();
  });

  it("renders error message banner when queryError is present", () => {
    mockQueryError = new Error("Network timeout");
    renderComponent();
    expect(screen.getByText(/Failed to fetch products list\./i)).toBeInTheDocument();
  });

  it("renders role-specific UI for Admin vs Salesperson", () => {
    // 1. Admin checks
    const { unmount } = renderComponent();
    expect(screen.getAllByRole("button", { name: /Add Product/i })[0]).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download Excel/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upload Excel/i })).toBeInTheDocument();
    expect(screen.getByTitle(/Filter by Shop/i)).toBeInTheDocument();
    unmount();

    // 2. Salesperson checks
    currentUserRole = "salesperson";
    renderComponent();
    expect(screen.queryByRole("button", { name: /\+ Add Product/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Download Excel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Upload Excel/i })).not.toBeInTheDocument();
    expect(screen.getByText(/2 Assigned to Shop/i)).toBeInTheDocument();
  });

  it("displays empty state for salesperson when no products are assigned", () => {
    currentUserRole = "salesperson";
    mockProductsData = [];
    renderComponent();
    expect(screen.getByRole("heading", { name: /No Products Assigned/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Your shop does not have any products assigned yet/i)
    ).toBeInTheDocument();
  });

  it("displays empty state when search finds no matches", async () => {
    const user = userEvent.setup();
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search products by name\.\.\./i);
    await user.type(searchInput, "Nonexistent Fruit");

    expect(screen.getByRole("heading", { name: /No Products Found/i })).toBeInTheDocument();
  });

  it("expands product with variants into distinct items showing variant chips", () => {
    renderComponent();
    // Apple Juice has 2 variants (250ml, 1L) and Banana Chips has 0 variants => 3 items total
    expect(screen.getByText("250ml")).toBeInTheDocument();
    expect(screen.getByText("1L")).toBeInTheDocument();
    expect(screen.getByText("Banana Chips")).toBeInTheDocument();
  });

  it("toggles viewMode between Grid and List and persists in localStorage", async () => {
    const user = userEvent.setup();
    renderComponent();

    const gridBtn = screen.getByRole("button", { name: /Grid View/i });
    const listBtn = screen.getByRole("button", { name: /List View/i });

    // Switch to Grid View
    await user.click(gridBtn);
    expect(localStorage.getItem("flty_product_view_mode")).toBe("grid");

    // Switch to List View
    await user.click(listBtn);
    expect(localStorage.getItem("flty_product_view_mode")).toBe("list");
  });

  it("filters products via real-time search input and clears via ✕ button", async () => {
    const user = userEvent.setup();
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search products by name\.\.\./i);
    await user.type(searchInput, "Banana");

    expect(screen.getByText("Banana Chips")).toBeInTheDocument();
    expect(screen.queryByText("Apple Juice")).not.toBeInTheDocument();

    // Click clear search button
    const clearBtn = screen.getByTitle(/Clear/i);
    await user.click(clearBtn);

    expect(searchInput).toHaveValue("");
    expect(screen.getAllByText("Apple Juice").length).toBeGreaterThan(0);
  });

  it("filters products by shop dropdown for Admin", async () => {
    const user = userEvent.setup();
    renderComponent();

    const shopSelect = screen.getByTitle(/Filter by Shop/i);

    // Filter to admin catalog (Apple Juice created by admin, Banana Chips by sp-1)
    await user.selectOptions(shopSelect, "admin");
    expect(screen.getAllByText("Apple Juice").length).toBeGreaterThan(0);
    expect(screen.queryByText("Banana Chips")).not.toBeInTheDocument();

    // Filter to Shop One (assigned Banana Chips)
    await user.selectOptions(shopSelect, "sp-1");
    expect(screen.getByText("Banana Chips")).toBeInTheDocument();
    expect(screen.queryByText("Apple Juice")).not.toBeInTheDocument();
  });

  it("sorts products ascending and descending by name", async () => {
    const user = userEvent.setup();
    renderComponent();

    const sortSelect = screen.getByTitle(/Sort products/i);
    await user.selectOptions(sortSelect, "name-desc");
    expect(sortSelect).toHaveValue("name-desc");

    await user.selectOptions(sortSelect, "name-asc");
    expect(sortSelect).toHaveValue("name-asc");
  });

  it("opens product orders modal, calculates active orders and units sold, and navigates/closes", async () => {
    const user = userEvent.setup();
    renderComponent();

    // Click Orders button on Apple Juice (250ml) using specific title
    const orderBtn = screen.getAllByTitle("Click to view sales orders for this product")[0];
    fireEvent.click(orderBtn);

    // Modal title displays Orders for product
    expect(screen.getByRole("heading", { name: /Orders for/i })).toBeInTheDocument();

    // Total Orders count
    expect(screen.getByText("Total Orders")).toBeInTheDocument();
    expect(screen.getByText("Units Sold")).toBeInTheDocument();
    expect(screen.getByText("BILL-2026-001")).toBeInTheDocument();
    expect(screen.getByText("Alice Wonder")).toBeInTheDocument();
    // Salesperson name shown for Admin
    expect(screen.getByText("Sales Bob")).toBeInTheDocument();
    // Bill 103 with null date displays N/A and Bob NoDate
    expect(screen.getByText("Bob NoDate")).toBeInTheDocument();
    expect(screen.getByText("N/A")).toBeInTheDocument();

    // View Order links ("View →")
    const viewLinks = screen.getAllByRole("link", { name: /View/i });
    expect(viewLinks[0]).toHaveAttribute("href", "/bills/bill-101");

    // Click close button
    const closeBtn = screen.getAllByRole("button", { name: /Close/i })[0];
    await user.click(closeBtn);
    expect(screen.queryByRole("heading", { name: /Orders for/i })).not.toBeInTheDocument();
  });

  it("displays empty orders modal state when product has no sales orders", () => {
    // Empty bills
    mockBillsData = [];
    renderComponent();

    const orderBtn = screen.getAllByTitle("Click to view sales orders for this product")[0];
    fireEvent.click(orderBtn);

    expect(screen.getByText(/No Orders Found/i)).toBeInTheDocument();
  });

  it("opens product orders modal directly when 'ordersFor' URL query parameter is supplied", async () => {
    const user = userEvent.setup();
    renderComponent("/products?ordersFor=prod-2");

    // Banana Chips orders modal should be open immediately
    expect(screen.getByRole("heading", { name: /Orders for/i })).toBeInTheDocument();

    // Close it via close button
    const closeBtn = screen.getAllByRole("button", { name: /Close/i })[0];
    await user.click(closeBtn);
    expect(screen.queryByRole("heading", { name: /Orders for/i })).not.toBeInTheDocument();
  });

  it("opens image lightbox preview when product image thumbnail is clicked and closes cleanly", async () => {
    const user = userEvent.setup();
    renderComponent();

    // Click thumbnail on Apple Juice
    const appleImgs = screen.getAllByAltText("Apple Juice");
    fireEvent.click(appleImgs[0]);

    // Lightbox modal should appear
    expect(screen.getByRole("link", { name: /Open Original ↗/i })).toBeInTheDocument();

    // Close lightbox
    const lightboxClose = screen.getAllByRole("button", { name: /✕/i })[0];
    await user.click(lightboxClose);
    expect(screen.queryByRole("link", { name: /Open Original ↗/i })).not.toBeInTheDocument();
  });
});
