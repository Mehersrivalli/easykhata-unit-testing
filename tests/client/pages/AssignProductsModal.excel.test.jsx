import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AssignProductsModal from "@client/pages/users/AssignProductsModal.jsx";
import { salespersonAPI } from "@client/api/client";
import * as XLSX from "xlsx-js-style";

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
};

vi.mock("@client/context/ToastContext.jsx", () => ({
  useToast: () => mockToast,
}));

vi.mock("@client/api/client", () => ({
  salespersonAPI: {
    getAssignedProducts: vi.fn(),
    updateAssignedProducts: vi.fn(),
  },
}));

vi.mock("xlsx-js-style", () => {
  const read = vi.fn();
  const utils = {
    sheet_to_json: vi.fn(),
    book_new: vi.fn(() => ({ SheetNames: [], Sheets: {} })),
    aoa_to_sheet: vi.fn(() => ({})),
    book_append_sheet: vi.fn(),
  };
  const writeFile = vi.fn();
  return {
    read,
    utils,
    writeFile,
    default: { read, utils, writeFile },
  };
});

describe("AssignProductsModal - Excel & Advanced Edge Cases", () => {
  const mockShop = {
    _id: "shop-1",
    id: "shop-1",
    name: "Shop Alpha",
    referenceNumber: "SP-001",
  };

  const mockMasterProducts = [
    {
      _id: "prod-1",
      id: "prod-1",
      name: "Basmati Rice 25kg",
      price: 2500,
      image: "https://example.com/rice.png",
      variants: [],
    },
    {
      _id: "prod-2",
      id: "prod-2",
      name: "Sunflower Oil",
      price: 150,
      variants: [
        { _id: "var-1", name: "1 Litre", price: 150 },
        { _id: "var-2", name: "5 Litre", price: 720 },
      ],
    },
    {
      _id: "prod-3",
      id: "prod-3",
      name: "Wheat Flour 10kg",
      price: 450,
      variants: [],
    },
  ];

  let mockOnClose;
  let mockOnSuccess;
  let originalFileReader;
  let originalClipboard;

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnClose = vi.fn();
    mockOnSuccess = vi.fn();

    salespersonAPI.getAssignedProducts.mockResolvedValue({
      assignedProductIds: ["prod-1"],
    });
    salespersonAPI.updateAssignedProducts.mockResolvedValue({
      success: true,
    });

    originalFileReader = window.FileReader;
    originalClipboard = navigator.clipboard;

    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    window.FileReader = originalFileReader;
    if (originalClipboard) {
      Object.assign(navigator, { clipboard: originalClipboard });
    }
  });

  const renderComponent = (props = {}) =>
    render(
      <AssignProductsModal
        shop={mockShop}
        masterProducts={mockMasterProducts}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
        {...props}
      />
    );

  const setupMockFileReader = (arrayBufferData = new ArrayBuffer(8)) => {
    class MockFileReader {
      readAsArrayBuffer() {
        setTimeout(() => {
          this.result = arrayBufferData;
          if (this.onload) {
            this.onload({ target: { result: this.result } });
          }
        }, 10);
      }
    }
    window.FileReader = MockFileReader;
  };

  it("handles Excel upload matching products by name and id, displaying matched and unmatched items", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    // Mock sheet_to_json for jsonRows (first call) and rawRows (second call)
    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([
        { "Product Name": "Basmati Rice 25kg" },
        { "Product Name": "Wheat Flour 10kg" },
        { "Product Name": "Unknown Spices 500g" },
      ])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "products.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    // Excel preview modal should appear
    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();
    expect(screen.getByText("products.xlsx")).toBeInTheDocument();
    expect(screen.getByText("Found in Catalog")).toBeInTheDocument();
    expect(screen.getByText("Not in Catalog")).toBeInTheDocument();
    expect(screen.getByText("Unknown Spices 500g")).toBeInTheDocument();
  });

  it("copies unmatched product names to clipboard", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([
        { "Product Name": "Basmati Rice 25kg" },
        { "Product Name": "Missing Item A" },
        { "Product Name": "Missing Item B" },
      ])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "import.xlsx", { type: "application/vnd.ms-excel" });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    const copyBtn = screen.getByRole("button", { name: /Copy Names/i });
    fireEvent.click(copyBtn);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("Missing Item A\nMissing Item B");
    expect(mockToast.success).toHaveBeenCalledWith("Missing product names copied to clipboard!");
  });

  it("applies Excel in merge mode to list without auto-saving immediately", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    // Mode is merge by default ("Add to existing")
    const applyToListBtn = screen.getByRole("button", { name: /Apply to List/i });
    fireEvent.click(applyToListBtn);

    await waitFor(() => {
      expect(screen.queryByText("Assign Products from Excel")).not.toBeInTheDocument();
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Applied 1 products from Excel! Click 'Save Assignments' to persist\./i)
      );
    });

    // Check that both prod-1 (previously assigned) and prod-3 (wheat) are now assigned
    const saveBtn = screen.getByRole("button", { name: /Save Assignments/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.updateAssignedProducts).toHaveBeenCalledWith(
        "shop-1",
        expect.arrayContaining(["prod-1", "prod-3"])
      );
    });
  });

  it("applies Excel in replace mode to list", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    expect(await screen.findByText("Basmati Rice 25kg")).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    // Switch to replace mode via radio button
    const radios = screen.getAllByRole("radio");
    fireEvent.click(radios[1]); // Replace mode

    const applyToListBtn = screen.getByRole("button", { name: /Apply to List/i });
    fireEvent.click(applyToListBtn);

    await waitFor(() => {
      expect(screen.queryByText("Assign Products from Excel")).not.toBeInTheDocument();
    });

    // Save and verify prod-1 was replaced by prod-3
    const saveBtn = screen.getByRole("button", { name: /Save Assignments/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.updateAssignedProducts).toHaveBeenCalledWith("shop-1", ["prod-3"]);
    });
  });

  it("applies Excel and auto-saves immediately with 'Apply & Save Now'", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    const applyAndSaveBtn = screen.getByRole("button", { name: /Apply & Save Now/i });
    fireEvent.click(applyAndSaveBtn);

    await waitFor(() => {
      expect(salespersonAPI.updateAssignedProducts).toHaveBeenCalledWith(
        "shop-1",
        expect.arrayContaining(["prod-1", "prod-3"])
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Products assigned successfully to Shop Alpha!/i)
      );
      expect(mockOnSuccess).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it("allows cancelling the Excel preview dialog", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    const cancelPreviewBtn = screen.getAllByRole("button", { name: /Cancel/i })[1];
    fireEvent.click(cancelPreviewBtn);

    expect(screen.queryByText("Assign Products from Excel")).not.toBeInTheDocument();
  });

  it("falls back to rawRows text column when headers do not match", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    // jsonRows has unrecognized headers
    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Some Custom Col": "Val" }])
      .mockReturnValueOnce([
        ["Product Header"],
        ["Basmati Rice 25kg"],
      ]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "raw.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();
    expect(screen.getAllByText("Basmati Rice 25kg").length).toBeGreaterThan(1);
  });

  it("shows error toast when 0 products match catalog", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Completely Unknown Product" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "unknown.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        expect.stringMatching(/None of the 1 products in Excel matched your catalog\./i)
      );
    });
  });

  it("shows error toast when Excel sheet is empty or has no products", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json.mockReturnValueOnce([]).mockReturnValueOnce([]);

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "empty.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("No valid products found in the uploaded file");
    });
  });

  it("shows error toast when Excel parsing throws an exception", async () => {
    setupMockFileReader();

    XLSX.read.mockImplementationOnce(() => {
      throw new Error("Corrupted zip structure");
    });

    const { container } = renderComponent();
    await screen.findByText("Shop Alpha");

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["corrupted"], "bad.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        expect.stringMatching(/Failed to parse Excel file: Corrupted zip structure/i)
      );
    });
  });

  it("exports current catalog assignments to Excel with status", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    const exportBtn = screen.getByRole("button", { name: /Export/i });
    fireEvent.click(exportBtn);

    expect(XLSX.utils.book_new).toHaveBeenCalled();
    expect(XLSX.utils.aoa_to_sheet).toHaveBeenCalledWith(
      expect.arrayContaining([
        ["Product Name", "Rate", "Status"],
        ["Basmati Rice 25kg", 0, "Assigned"],
      ])
    );
    expect(XLSX.writeFile).toHaveBeenCalledWith(
      expect.anything(),
      "Shop_Alpha_products.xlsx"
    );
    expect(mockToast.success).toHaveBeenCalledWith("Exported 3 products!");
  });

  it("handles error during catalog export gracefully", async () => {
    XLSX.writeFile.mockImplementationOnce(() => {
      throw new Error("Disk full");
    });

    renderComponent();
    await screen.findByText("Shop Alpha");

    const exportBtn = screen.getByRole("button", { name: /Export/i });
    fireEvent.click(exportBtn);

    expect(mockToast.error).toHaveBeenCalledWith("Failed to export products: Disk full");
  });

  it("handles product thumbnail error fallback", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    // Basmati rice has an image
    const img = screen.getByAltText("Basmati Rice 25kg");
    expect(img).toBeInTheDocument();

    // Trigger image error
    fireEvent.error(img);
    expect(img.style.display).toBe("none");
  });

  it("renders empty state when search finds no products", async () => {
    renderComponent();
    expect(await screen.findByText("Basmati Rice 25kg")).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(searchInput, { target: { value: "NonExistentItem999" } });

    expect(screen.getByText(/No Products Found/i)).toBeInTheDocument();
    expect(screen.getByText(/Try adjusting your search query or filter tab\./i)).toBeInTheDocument();
  });

  it("renders shop without referenceNumber gracefully", async () => {
    const shopWithoutRef = { _id: "shop-2", id: "shop-2", name: "Shop No Ref" };
    renderComponent({ shop: shopWithoutRef });

    expect(await screen.findByText("Shop No Ref")).toBeInTheDocument();
    expect(screen.queryByText(/ID: SP-001/i)).not.toBeInTheDocument();
  });
});
