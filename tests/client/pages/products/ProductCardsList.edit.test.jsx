import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProductCardsList from "@client/pages/products/ProductCardsList";
import "@client/i18n/i18n";

const mockSuccessToast = vi.fn();
const mockErrorToast = vi.fn();
const mockUpdateProduct = vi.fn();

const sampleProducts = [
  {
    _id: "prod-101",
    name: "Classic Polo Shirt",
    image: "data:image/png;base64,poloimg",
    variants: [
      { _id: "var-1", name: "Red - S" },
      { _id: "var-2", name: "Red - M" },
    ],
  },
];

vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: { _id: "admin-1", name: "Finance Admin", role: "finance_admin" },
  }),
}));

vi.mock("@client/context/ToastContext", () => ({
  useToast: () => ({
    success: mockSuccessToast,
    error: mockErrorToast,
  }),
}));

vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({ data: sampleProducts, isLoading: false, refetch: vi.fn() }),
  useBills: () => ({ data: [], isLoading: false }),
  useSalespersons: () => ({ data: [] }),
  useCreateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateProductMutation: () => ({
    mutateAsync: mockUpdateProduct,
    isPending: false,
  }),
  useDeleteProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function renderComponent() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProductCardsList />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("ProductCardsList - Edit Product Modal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("flty_product_view_mode", "grid");
  });

  it("opens edit modal with pre-populated name, variants, and image preview", () => {
    renderComponent();

    // Click Edit button on the first card
    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    fireEvent.click(editBtns[0]);

    // Modal title
    expect(screen.getByRole("heading", { name: /Edit Product Details/i })).toBeInTheDocument();

    // Check pre-filled product name
    const nameInput = screen.getByPlaceholderText(/e\.g\. FLTY Cotton Cap/i);
    expect(nameInput).toHaveValue("Classic Polo Shirt");

    // Check pre-filled variants
    const variantInputs = screen.getAllByPlaceholderText(/e\.g\. 500g, 1kg, Red, XL/i);
    expect(variantInputs).toHaveLength(2);
    expect(variantInputs[0]).toHaveValue("Red - S");
    expect(variantInputs[1]).toHaveValue("Red - M");

    // Pre-filled image preview and Delete button presence in edit mode
    expect(screen.getByAltText(/Product preview/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Delete/i })).toBeInTheDocument();
  });

  it("allows updating product name, adding a variant, removing an existing variant, and saves successfully", async () => {
    mockUpdateProduct.mockResolvedValueOnce({ _id: "prod-101", name: "Premium Polo Shirt" });
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    fireEvent.click(editBtns[0]);

    // Update Name
    const nameInput = screen.getByPlaceholderText(/e\.g\. FLTY Cotton Cap/i);
    fireEvent.change(nameInput, { target: { value: "Premium Polo Shirt" } });

    // Add new variant
    fireEvent.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    const variantInputs = screen.getAllByPlaceholderText(/e\.g\. 500g, 1kg, Red, XL/i);
    expect(variantInputs).toHaveLength(3);
    fireEvent.change(variantInputs[2], { target: { value: "Red - L" } });

    // Remove first variant (Red - S)
    const removeBtns = screen.getAllByTitle(/^Remove/i);
    fireEvent.click(removeBtns[0]);

    // Submit form
    fireEvent.click(screen.getByRole("button", { name: /Save Product/i }));

    await waitFor(() => {
      expect(mockUpdateProduct).toHaveBeenCalledWith({
        id: "prod-101",
        data: {
          name: "Premium Polo Shirt",
          image: "data:image/png;base64,poloimg",
          variants: [{ name: "Red - M" }, { name: "Red - L" }],
        },
      });
      expect(mockSuccessToast).toHaveBeenCalledWith('Product "Premium Polo Shirt" updated successfully!');
    });
    expect(screen.queryByRole("heading", { name: /Edit Product Details/i })).not.toBeInTheDocument();
  });

  it("handles remove attachment button inside edit modal", async () => {
    const user = userEvent.setup();
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    fireEvent.click(editBtns[0]);

    expect(screen.getByAltText(/Product preview/i)).toBeInTheDocument();

    // Click "Remove Attachment"
    const removeImgBtn = screen.getByRole("button", { name: /Remove Attachment/i });
    await user.click(removeImgBtn);

    expect(screen.queryByAltText(/Product preview/i)).not.toBeInTheDocument();
  });

  it("supports keyboard accessibility (Enter/Space on product card opens edit modal)", async () => {
    renderComponent();

    // Select the product card element via title attribute
    const card = screen.getAllByTitle("Click to edit product details")[0];

    fireEvent.keyDown(card, { key: "Enter" });
    expect(screen.getByRole("heading", { name: /Edit Product Details/i })).toBeInTheDocument();

    // Close and test Space
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(screen.queryByRole("heading", { name: /Edit Product Details/i })).not.toBeInTheDocument();

    fireEvent.keyDown(card, { key: " " });
    expect(screen.getByRole("heading", { name: /Edit Product Details/i })).toBeInTheDocument();
  });

  it("displays error toast and error message when update mutation fails", async () => {
    mockUpdateProduct.mockRejectedValueOnce({
      response: { data: { message: "Permission denied or conflict" } },
    });
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    fireEvent.click(editBtns[0]);

    fireEvent.click(screen.getByRole("button", { name: /Save Product/i }));

    await waitFor(() => {
      expect(mockErrorToast).toHaveBeenCalledWith("Permission denied or conflict");
      expect(screen.getByText("Permission denied or conflict")).toBeInTheDocument();
    });
  });
});
