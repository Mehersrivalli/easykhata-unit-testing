import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import BulkAssignProductsModal from "@client/pages/users/BulkAssignProductsModal.jsx";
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
    bulkAssignProducts: vi.fn(),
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

describe("BulkAssignProductsModal - Excel & Edge Cases", () => {
  const mockSelectedShops = [
    { _id: "shop-1", id: "shop-1", name: "Shop Alpha", referenceNumber: "SP-001" },
    { _id: "shop-2", id: "shop-2", name: "Shop Beta", referenceNumber: "SP-002" },
  ];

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

    salespersonAPI.bulkAssignProducts.mockResolvedValue({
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
      <BulkAssignProductsModal
        selectedShops={mockSelectedShops}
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

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([
        { "Product Name": "Basmati Rice 25kg" },
        { "Product Name": "Wheat Flour 10kg" },
        { "Product Name": "Unknown Spices 500g" },
      ])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "bulk_products.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();
    expect(screen.getByText("bulk_products.xlsx")).toBeInTheDocument();
    expect(screen.getByText("Found in Catalog")).toBeInTheDocument();
    expect(screen.getByText("Not in Catalog")).toBeInTheDocument();
    expect(screen.getByText("Unknown Spices 500g")).toBeInTheDocument();
  });

  it("copies unmatched names to clipboard in bulk modal", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([
        { "Product Name": "Basmati Rice 25kg" },
        { "Product Name": "Unknown A" },
        { "Product Name": "Unknown B" },
      ])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "bulk.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    const copyBtn = screen.getByRole("button", { name: /Copy Names/i });
    fireEvent.click(copyBtn);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("Unknown A\nUnknown B");
    expect(mockToast.success).toHaveBeenCalledWith("Missing product names copied to clipboard!");
  });

  it("applies Excel in merge mode to selected products", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();

    // Select Basmati Rice manually first
    fireEvent.click(screen.getByText("Basmati Rice 25kg"));

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    const applyToListBtn = screen.getByRole("button", { name: /Apply to List/i });
    fireEvent.click(applyToListBtn);

    await waitFor(() => {
      expect(screen.queryByText("Assign Products from Excel")).not.toBeInTheDocument();
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Applied 1 products from Excel! Click 'Apply Bulk Assignment' to save\./i)
      );
    });

    // Save and verify both prod-1 and prod-3 are sent
    const saveBtn = screen.getByRole("button", { name: /Apply Bulk Assignment/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.bulkAssignProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          productIds: expect.arrayContaining(["prod-1", "prod-3"]),
        })
      );
    });
  });

  it("applies Excel in replace mode to selected products", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();

    // Select Basmati Rice manually first
    fireEvent.click(screen.getByText("Basmati Rice 25kg"));

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    // Select replace mode in Excel preview (modal has bulkExcelMode radios)
    const radios = screen.getAllByRole("radio");
    const replaceRadio = radios.find((r) => r.name === "bulkExcelMode" && !r.checked);
    expect(replaceRadio).toBeDefined();
    fireEvent.click(replaceRadio);

    const applyToListBtn = screen.getByRole("button", { name: /Apply to List/i });
    fireEvent.click(applyToListBtn);

    await waitFor(() => {
      expect(screen.queryByText("Assign Products from Excel")).not.toBeInTheDocument();
    });

    const saveBtn = screen.getByRole("button", { name: /Apply Bulk Assignment/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.bulkAssignProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          productIds: ["prod-3"],
        })
      );
    });
  });

  it("cancels Excel preview modal without applying", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Product Name": "Wheat Flour 10kg" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "wheat.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    expect(await screen.findByText("Assign Products from Excel")).toBeInTheDocument();

    const cancelBtn = screen.getAllByRole("button", { name: /Cancel/i })[1];
    fireEvent.click(cancelBtn);

    expect(screen.queryByText("Assign Products from Excel")).not.toBeInTheDocument();
  });

  it("falls back to rawRows when headers do not match in bulk modal", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json
      .mockReturnValueOnce([{ "Unknown Header": "Val" }])
      .mockReturnValueOnce([
        ["Title Row"],
        ["Basmati Rice 25kg"],
      ]);

    const { container } = renderComponent();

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
      .mockReturnValueOnce([{ "Product Name": "Non Existing Item" }])
      .mockReturnValueOnce([]);

    const { container } = renderComponent();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "none.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        expect.stringMatching(/None of the 1 products in Excel matched your catalog\./i)
      );
    });
  });

  it("shows error toast when file has no products or sheets", async () => {
    setupMockFileReader();

    XLSX.read.mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: { Sheet1: {} },
    });

    XLSX.utils.sheet_to_json.mockReturnValueOnce([]).mockReturnValueOnce([]);

    const { container } = renderComponent();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "empty.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("No valid products found in the uploaded file");
    });
  });

  it("shows error toast when Excel parsing throws", async () => {
    setupMockFileReader();

    XLSX.read.mockImplementationOnce(() => {
      throw new Error("Invalid zip file");
    });

    const { container } = renderComponent();

    const fileInput = container.querySelector('input[type="file"]');
    const fakeFile = new File(["dummy"], "bad.xlsx");
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        expect.stringMatching(/Failed to parse Excel file: Invalid zip file/i)
      );
    });
  });

  // Note: handleDownloadTemplate is defined in BulkAssignProductsModal but has no trigger button in the JSX.
  // CONFIRM: current behavior - BulkAssignProductsModal defines handleDownloadTemplate (lines 356-382) but renders no download template button.

  it("removes a shop from target shops list when remove button clicked", () => {
    renderComponent({
      selectedShops: [
        { _id: "shop-1", id: "shop-1", name: "Shop Alpha" },
        { _id: "shop-2", id: "shop-2", name: "Shop Beta" },
      ],
    });

    expect(screen.getByText("Shop Alpha")).toBeInTheDocument();
    expect(screen.getByText("Shop Beta")).toBeInTheDocument();

    const removeBtns = screen.getAllByTitle(/Remove/i);
    expect(removeBtns.length).toBe(2);
    fireEvent.click(removeBtns[1]); // Remove Shop Beta

    expect(screen.queryByText("Shop Beta")).not.toBeInTheDocument();
    expect(screen.getByText("Shop Alpha")).toBeInTheDocument();
  });

  it("handles product thumbnail error fallback", () => {
    renderComponent();

    const img = screen.getByAltText("Basmati Rice 25kg");
    expect(img).toBeInTheDocument();

    fireEvent.error(img);
    expect(img.style.display).toBe("none");
  });

  it("renders empty state when search finds no products", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(searchInput, { target: { value: "UnknownSearchQueryXYZ" } });

    expect(screen.getByText(/No Products Found/i)).toBeInTheDocument();
  });
});

