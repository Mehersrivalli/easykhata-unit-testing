import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import BulkAssignProductsModal from "c:/Users/sriva/easy-khata/client/src/pages/users/BulkAssignProductsModal.jsx";
import { salespersonAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
};

vi.mock("c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx", () => ({
  useToast: () => mockToast,
}));

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  salespersonAPI: {
    bulkAssignProducts: vi.fn(),
  },
}));

describe("BulkAssignProductsModal Component", () => {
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
      description: "Premium grain",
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

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnClose = vi.fn();
    mockOnSuccess = vi.fn();

    salespersonAPI.bulkAssignProducts.mockResolvedValue({
      success: true,
    });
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

  it("renders target shops tags and catalog products", () => {
    renderComponent();

    expect(screen.getByText("Shop Alpha")).toBeInTheDocument();
    expect(screen.getByText("Shop Beta")).toBeInTheDocument();
    expect(screen.getByText(/Basmati Rice 25kg/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Sunflower Oil/i).length).toBeGreaterThan(0);
  });

  it("allows removing a shop from target selection when more than 1 shop is present", () => {
    renderComponent();

    const removeBtns = screen.getAllByTitle(/Remove/i);
    // Remove first shop
    fireEvent.click(removeBtns[0]);
    expect(screen.queryByText("Shop Alpha")).not.toBeInTheDocument();
    expect(screen.getByText("Shop Beta")).toBeInTheDocument();
  });

  it("filters products by search input", () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(searchInput, { target: { value: "Wheat" } });

    expect(screen.getByText(/Wheat Flour 10kg/i)).toBeInTheDocument();
    expect(screen.queryByText(/Basmati Rice 25kg/i)).not.toBeInTheDocument();
  });

  it("disables save button when 0 products are selected", () => {
    renderComponent();

    const saveBtn = screen.getByRole("button", { name: /Apply Bulk Assignment/i });
    expect(saveBtn).toBeDisabled();
  });

  it("selects products, changes assignment mode, and successfully saves", async () => {
    renderComponent();

    // Select Basmati Rice
    const riceCard = screen.getByText(/Basmati Rice 25kg/i);
    fireEvent.click(riceCard);

    // Switch mode to Replace
    const replaceRadio = screen.getByRole("radio", { name: /Replace/i });
    fireEvent.click(replaceRadio);

    // Save
    const saveBtn = screen.getByRole("button", { name: /Apply Bulk Assignment/i });
    expect(saveBtn).not.toBeDisabled();
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.bulkAssignProducts).toHaveBeenCalledWith({
        shopIds: ["shop-1", "shop-2"],
        productIds: ["prod-1"],
        mode: "replace",
      });
      expect(mockToast.success).toHaveBeenCalled();
      expect(mockOnSuccess).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it("supports Select All Filtered and Deselect All Filtered", () => {
    renderComponent();

    const selectAllBtn = screen.getByRole("button", { name: /Select All Filtered/i });
    fireEvent.click(selectAllBtn);

    const saveBtn = screen.getByRole("button", { name: /Apply Bulk Assignment/i });
    expect(saveBtn).not.toBeDisabled();
    expect(screen.getByText("4")).toBeInTheDocument();

    const deselectAllBtn = screen.getByRole("button", { name: /Deselect All Filtered/i });
    fireEvent.click(deselectAllBtn);

    expect(saveBtn).toBeDisabled();
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("handles API failure gracefully with error toast", async () => {
    salespersonAPI.bulkAssignProducts.mockRejectedValue(
      new Error("Bulk write failure")
    );

    renderComponent();

    // Select product
    fireEvent.click(screen.getByText(/Basmati Rice 25kg/i));

    const saveBtn = screen.getByRole("button", { name: /Apply Bulk Assignment/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Bulk write failure");
      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });

  it("calls onClose when close icon or cancel is clicked", () => {
    renderComponent();

    const closeBtn = screen.getAllByRole("button", { name: /Close|Cancel/i })[0];
    fireEvent.click(closeBtn);

    expect(mockOnClose).toHaveBeenCalled();
  });
});
