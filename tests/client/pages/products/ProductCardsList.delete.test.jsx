import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProductCardsList from "@client/pages/products/ProductCardsList";
import "@client/i18n/i18n";

const mockSuccessToast = vi.fn();
const mockErrorToast = vi.fn();
const mockDeleteProduct = vi.fn();

const sampleProducts = [
  {
    _id: "prod-del-1",
    name: "Obsolescent Item",
    variants: [],
  },
];

vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({
    user: { _id: "admin-1", name: "Admin", role: "flty_admin" },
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
  useUpdateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteProductMutation: () => ({
    mutateAsync: mockDeleteProduct,
    isPending: false,
  }),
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

describe("ProductCardsList - Delete Product Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("aborts deletion when user clicks Cancel on window.confirm", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    renderComponent();

    // Open edit modal
    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    await user.click(editBtns[0]);

    // Click Delete button
    const deleteBtn = screen.getByRole("button", { name: /Delete/i });
    await user.click(deleteBtn);

    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to delete product "Obsolescent Item"?');
    expect(mockDeleteProduct).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("deletes product when user confirms, shows success toast, and closes modal", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    mockDeleteProduct.mockResolvedValueOnce({ success: true });
    const user = userEvent.setup();
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    await user.click(editBtns[0]);

    const deleteBtn = screen.getByRole("button", { name: /Delete/i });
    await user.click(deleteBtn);

    await waitFor(() => {
      expect(mockDeleteProduct).toHaveBeenCalledWith("prod-del-1");
      expect(mockSuccessToast).toHaveBeenCalledWith('Product "Obsolescent Item" deleted successfully!');
    });
    expect(screen.queryByRole("heading", { name: /Edit Product Details/i })).not.toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("handles mutation failure during product deletion gracefully with error toast", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    mockDeleteProduct.mockRejectedValueOnce({
      response: { data: { message: "Cannot delete product linked to outstanding bills" } },
    });
    const user = userEvent.setup();
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /Edit/i });
    await user.click(editBtns[0]);

    const deleteBtn = screen.getByRole("button", { name: /Delete/i });
    await user.click(deleteBtn);

    await waitFor(() => {
      expect(mockErrorToast).toHaveBeenCalledWith("Cannot delete product linked to outstanding bills");
    });
    confirmSpy.mockRestore();
  });
});
