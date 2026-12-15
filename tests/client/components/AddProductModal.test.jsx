import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProductCardsList from "@client/pages/products/ProductCardsList";
import "@client/i18n/i18n";

// Mock useAuth to provide admin permissions
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: { _id: "admin-1", name: "Catalog Admin", role: "flty_admin" },
  }),
}));

// Mock useToast
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

// Mock query hooks to supply empty products and mutation handlers
const mockCreateProduct = vi.fn().mockResolvedValue({ _id: "prod-100" });
vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
  useBills: () => ({ data: [], isLoading: false }),
  useSalespersons: () => ({ data: [] }),
  useCreateProductMutation: () => ({
    mutateAsync: mockCreateProduct,
    isPending: false,
  }),
  useUpdateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function renderProductCards() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProductCardsList />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Add Product Modal ('Register New Product')", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens modal and displays title, required Product Name, initial variant hint, and buttons", async () => {
    const user = userEvent.setup();
    renderProductCards();

    // Click "Add Product" button
    const addBtn = screen.getAllByRole("button", { name: /Add Product/i })[0];
    await user.click(addBtn);

    // Modal Title
    expect(screen.getByRole("heading", { name: /Register New Product/i })).toBeInTheDocument();

    // Product Name input with placeholder
    const nameInput = screen.getByPlaceholderText(/e.g. FLTY Cotton Cap/i);
    expect(nameInput).toBeInTheDocument();
    expect(nameInput).toBeRequired();

    // Initial variant empty hint
    expect(screen.getByText(/No variant added/i)).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole("button", { name: /Cancel/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save Product/i })).toBeInTheDocument();
  });

  it("'+ Add Variant' adds input, hides empty hint; red ✕ removes row and restores empty hint", async () => {
    const user = userEvent.setup();
    renderProductCards();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);

    // Click "+ Add Variant"
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));

    // Empty text should now be hidden
    expect(screen.queryByText(/No variant added/i)).toBeNull();

    // Input with placeholder should appear
    const variantInput = screen.getByPlaceholderText(/e.g. 500g, 1kg, Red, XL/i);
    expect(variantInput).toBeInTheDocument();

    // Click remove (red ✕)
    const removeBtn = screen.getByTitle(/^Remove$/i);
    await user.click(removeBtn);

    // Row removed and empty hint returns
    expect(screen.queryByPlaceholderText(/e.g. 500g, 1kg, Red, XL/i)).toBeNull();
    expect(screen.getByText(/No variant added/i)).toBeInTheDocument();
  });

  it("removing the middle row of several rows preserves the others", async () => {
    const user = userEvent.setup();
    renderProductCards();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);

    // Add 3 variant rows (querying button each time as DOM re-renders)
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));

    const inputs = screen.getAllByPlaceholderText(/e.g. 500g, 1kg, Red, XL/i);
    expect(inputs.length).toBe(3);

    // Fill each row with distinct text
    await user.type(inputs[0], "Small");
    await user.type(inputs[1], "Medium");
    await user.type(inputs[2], "Large");

    // Remove middle row (index 1)
    const removeButtons = screen.getAllByTitle(/^Remove$/i);
    await user.click(removeButtons[1]);

    // Verify remaining rows are Small and Large
    const remaining = screen.getAllByPlaceholderText(/e.g. 500g, 1kg, Red, XL/i);
    expect(remaining.length).toBe(2);
    expect(remaining[0].value).toBe("Small");
    expect(remaining[1].value).toBe("Large");
  });

  it("Save calls mutation handler with { name, variants } and Cancel does not save", async () => {
    const user = userEvent.setup();
    renderProductCards();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);

    // Type product name
    const nameInput = screen.getByPlaceholderText(/e.g. FLTY Cotton Cap/i);
    await user.type(nameInput, "Premium FLTY Shirt");

    // Add a variant
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    const variantInput = screen.getByPlaceholderText(/e.g. 500g, 1kg, Red, XL/i);
    await user.type(variantInput, "XL Black");

    // Submit form
    await user.click(screen.getByRole("button", { name: /Save Product/i }));

    await waitFor(() => {
      expect(mockCreateProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Premium FLTY Shirt",
          variants: [{ name: "XL Black" }],
        })
      );
    });

    // Reopen and test Cancel
    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);
    await user.type(screen.getByPlaceholderText(/e.g. FLTY Cotton Cap/i), "Cancelled Product");
    await user.click(screen.getByRole("button", { name: /Cancel/i }));

    // Modal closed without calling createProduct again
    expect(mockCreateProduct).toHaveBeenCalledTimes(1);
  });
});
