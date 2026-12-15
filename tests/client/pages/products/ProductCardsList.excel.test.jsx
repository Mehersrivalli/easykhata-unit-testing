import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProductCardsList from "@client/pages/products/ProductCardsList";
import { productAPI } from "@client/api/client";
import "@client/i18n/i18n";

const mockSuccessToast = vi.fn();
const mockErrorToast = vi.fn();
const mockRefetch = vi.fn();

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

vi.mock("@client/api/client", () => ({
  productAPI: {
    exportExcel: vi.fn(),
    importExcel: vi.fn(),
  },
}));

vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({ data: [], isLoading: false, refetch: mockRefetch }),
  useBills: () => ({ data: [], isLoading: false }),
  useSalespersons: () => ({ data: [] }),
  useCreateProductMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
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

describe("ProductCardsList - Excel Export & Import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("handles Excel export successfully", async () => {
    const fakeBlobData = new ArrayBuffer(8);
    productAPI.exportExcel.mockResolvedValueOnce(fakeBlobData);

    // Mock URL.createObjectURL and URL.revokeObjectURL
    const mockCreateObjectURL = vi.fn().mockReturnValue("blob:http://localhost/dummy-excel-url");
    const mockRevokeObjectURL = vi.fn();
    window.URL.createObjectURL = mockCreateObjectURL;
    window.URL.revokeObjectURL = mockRevokeObjectURL;

    const user = userEvent.setup();
    renderComponent();

    const downloadBtn = screen.getByRole("button", { name: /Download Excel/i });
    await user.click(downloadBtn);

    await waitFor(() => {
      expect(productAPI.exportExcel).toHaveBeenCalled();
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockRevokeObjectURL).toHaveBeenCalled();
      expect(mockSuccessToast).toHaveBeenCalledWith("Excel file downloaded successfully!");
    });
  });

  it("handles Excel export error with error toast", async () => {
    productAPI.exportExcel.mockRejectedValueOnce(new Error("Export failed"));
    const user = userEvent.setup();
    renderComponent();

    const downloadBtn = screen.getByRole("button", { name: /Download Excel/i });
    await user.click(downloadBtn);

    await waitFor(() => {
      expect(mockErrorToast).toHaveBeenCalledWith("Failed to download Excel file.");
    });
  });

  it("triggers hidden file input when 'Upload Excel' button is clicked", async () => {
    renderComponent();

    const fileInput = document.getElementById("excel-file-input");
    const clickSpy = vi.spyOn(fileInput, "click");

    const uploadBtn = screen.getByRole("button", { name: /Upload Excel/i });
    fireEvent.click(uploadBtn);

    expect(clickSpy).toHaveBeenCalled();
  });

  it("reads file and imports Excel data successfully with summary toast and refetch", async () => {
    productAPI.importExcel.mockResolvedValueOnce({
      created: 3,
      updated: 2,
      message: "Products imported",
    });

    renderComponent();

    const fileInput = document.getElementById("excel-file-input");
    const fakeFile = new File(["dummy content"], "catalog.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    // Mock FileReader behavior
    const originalFileReader = window.FileReader;
    class MockFileReader {
      readAsDataURL() {
        setTimeout(() => {
          this.result = "data:application/octet-stream;base64,ZmFrZWV4Y2VsZGF0YQ==";
          this.onload({ target: { result: this.result } });
        }, 10);
      }
    }
    window.FileReader = MockFileReader;

    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(productAPI.importExcel).toHaveBeenCalledWith({ file: "ZmFrZWV4Y2VsZGF0YQ==" });
      expect(mockSuccessToast).toHaveBeenCalledWith(
        "Products imported (3 products added, 2 products updated)"
      );
      expect(mockRefetch).toHaveBeenCalled();
    });

    window.FileReader = originalFileReader;
  });

  it("handles Excel import failure with error toast", async () => {
    productAPI.importExcel.mockRejectedValueOnce({
      response: { data: { message: "Invalid column format in spreadsheet" } },
    });

    renderComponent();

    const fileInput = document.getElementById("excel-file-input");
    const fakeFile = new File(["corrupted content"], "catalog.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const originalFileReader = window.FileReader;
    class MockFileReader {
      readAsDataURL() {
        setTimeout(() => {
          this.result = "data:application/octet-stream;base64,YmFkZGF0YQ==";
          this.onload({ target: { result: this.result } });
        }, 10);
      }
    }
    window.FileReader = MockFileReader;

    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockErrorToast).toHaveBeenCalledWith("Invalid column format in spreadsheet");
    });

    window.FileReader = originalFileReader;
  });
});
