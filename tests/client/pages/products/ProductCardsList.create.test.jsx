import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProductCardsList from "@client/pages/products/ProductCardsList";
import "@client/i18n/i18n";

const mockSuccessToast = vi.fn();
const mockErrorToast = vi.fn();

vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: { _id: "admin-1", name: "Catalog Admin", role: "flty_admin" },
  }),
}));

vi.mock("@client/context/ToastContext", () => ({
  useToast: () => ({
    success: mockSuccessToast,
    error: mockErrorToast,
  }),
}));

const mockCreateProduct = vi.fn();
const existingProducts = [
  { _id: "prod-1", name: "FLTY Cap", variants: [] },
  { _id: "prod-2", name: "Premium T-Shirt", variants: [{ _id: "v-1", name: "Blue - M" }] },
];

vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({ data: existingProducts, isLoading: false, refetch: vi.fn() }),
  useBills: () => ({ data: [], isLoading: false }),
  useSalespersons: () => ({ data: [] }),
  useCreateProductMutation: () => ({
    mutateAsync: mockCreateProduct,
    isPending: false,
  }),
  useUpdateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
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

describe("ProductCardsList - Create Product Modal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens modal and displays form fields, variant hint, and cancels cleanly", async () => {
    const user = userEvent.setup();
    renderComponent();

    // Open Register modal
    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);

    expect(screen.getByRole("heading", { name: /Register New Product/i })).toBeInTheDocument();
    const nameInput = screen.getByPlaceholderText(/e\.g\. FLTY Cotton Cap/i);
    expect(nameInput).toBeInTheDocument();
    expect(nameInput).toHaveValue("");

    // Variant hint when empty
    expect(screen.getByText(/No variant added/i)).toBeInTheDocument();

    // Cancel closes modal
    const cancelBtn = screen.getByRole("button", { name: /Cancel/i });
    await user.click(cancelBtn);
    expect(screen.queryByRole("heading", { name: /Register New Product/i })).not.toBeInTheDocument();
  });

  it("validates empty name and duplicate name against existing products", async () => {
    const user = userEvent.setup();
    renderComponent();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);
    const nameInput = screen.getByPlaceholderText(/e\.g\. FLTY Cotton Cap/i);
    const saveBtn = screen.getByRole("button", { name: /Save Product/i });

    // Try submitting with only spaces
    await user.type(nameInput, "   ");
    await user.click(saveBtn);
    expect(screen.getByText(/Product name is required\./i)).toBeInTheDocument();
    expect(mockCreateProduct).not.toHaveBeenCalled();

    // Try submitting duplicate name (case-insensitive)
    await user.clear(nameInput);
    await user.type(nameInput, "flty cap");
    await user.click(saveBtn);
    expect(screen.getByText(/A product with the name "flty cap" already exists\./i)).toBeInTheDocument();
    expect(mockCreateProduct).not.toHaveBeenCalled();
  });

  it("handles adding, editing, and removing variant rows", async () => {
    const user = userEvent.setup();
    renderComponent();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);

    // Add 3 variant rows querying button each time
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));

    const variantInputs = screen.getAllByPlaceholderText(/e\.g\. 500g, 1kg, Red, XL/i);
    expect(variantInputs).toHaveLength(3);

    await user.type(variantInputs[0], "Small");
    await user.type(variantInputs[1], "Medium");
    await user.type(variantInputs[2], "Large");

    // Remove middle row (Medium)
    const removeButtons = screen.getAllByTitle(/^Remove/i);
    await user.click(removeButtons[1]);

    const remaining = screen.getAllByPlaceholderText(/e\.g\. 500g, 1kg, Red, XL/i);
    expect(remaining).toHaveLength(2);
    expect(remaining[0]).toHaveValue("Small");
    expect(remaining[1]).toHaveValue("Large");
  });

  it("handles image file validation: rejects non-image and oversized files", async () => {
    renderComponent();

    fireEvent.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);
    const fileInput = document.getElementById("product-image");

    // 1. Non-image file
    const textFile = new File(["dummy text"], "doc.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [textFile] } });
    expect(screen.getByText(/Please select a valid image file\./i)).toBeInTheDocument();

    // 2. Oversized file (> 5MB)
    const hugeBlob = new Array(6 * 1024 * 1024).fill("a").join("");
    const hugeFile = new File([hugeBlob], "huge.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [hugeFile] } });
    expect(screen.getByText(/exceeds the 5 MB limit/i)).toBeInTheDocument();
  });

  it("creates product successfully with name, valid variants (filtering out empties), and closes modal", async () => {
    mockCreateProduct.mockResolvedValueOnce({ _id: "new-prod-1", name: "Handmade Mug" });
    const user = userEvent.setup();
    renderComponent();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);
    const nameInput = screen.getByPlaceholderText(/e\.g\. FLTY Cotton Cap/i);
    await user.type(nameInput, "Handmade Mug");

    // Add 2 variants, leave second empty
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    await user.click(screen.getByRole("button", { name: /\+ Add Variant/i }));
    const inputs = screen.getAllByPlaceholderText(/e\.g\. 500g, 1kg, Red, XL/i);
    await user.type(inputs[0], "Blue Glaze");

    await user.click(screen.getByRole("button", { name: /Save Product/i }));

    await waitFor(() => {
      expect(mockCreateProduct).toHaveBeenCalledWith({
        name: "Handmade Mug",
        image: "",
        variants: [{ name: "Blue Glaze" }],
      });
      expect(mockSuccessToast).toHaveBeenCalledWith('Product "Handmade Mug" created successfully!');
    });
    expect(screen.queryByRole("heading", { name: /Register New Product/i })).not.toBeInTheDocument();
  });

  it("displays server error message when create mutation fails", async () => {
    mockCreateProduct.mockRejectedValueOnce({
      response: { data: { message: "Database connection failed during insert" } },
    });
    const user = userEvent.setup();
    renderComponent();

    await user.click(screen.getAllByRole("button", { name: /Add Product/i })[0]);
    await user.type(screen.getByPlaceholderText(/e\.g\. FLTY Cotton Cap/i), "Novel Product");
    await user.click(screen.getByRole("button", { name: /Save Product/i }));

    await waitFor(() => {
      expect(mockErrorToast).toHaveBeenCalledWith("Database connection failed during insert");
      expect(screen.getByText("Database connection failed during insert")).toBeInTheDocument();
    });
    // Form remains open for editing
    expect(screen.getByRole("heading", { name: /Register New Product/i })).toBeInTheDocument();
  });
});
