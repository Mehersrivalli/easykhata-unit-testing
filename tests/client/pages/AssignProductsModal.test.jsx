import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AssignProductsModal from "c:/Users/sriva/easy-khata/client/src/pages/users/AssignProductsModal.jsx";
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
    getAssignedProducts: vi.fn(),
    updateAssignedProducts: vi.fn(),
  },
}));

describe("AssignProductsModal Component", () => {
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

    salespersonAPI.getAssignedProducts.mockResolvedValue({
      assignedProductIds: ["prod-1"],
    });
    salespersonAPI.updateAssignedProducts.mockResolvedValue({
      success: true,
    });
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

  it("renders loading state initially while fetching assigned products", async () => {
    let resolvePromise;
    salespersonAPI.getAssignedProducts.mockReturnValue(
      new Promise((res) => {
        resolvePromise = res;
      })
    );

    renderComponent();
    expect(screen.getByText(/Loading.../i)).toBeInTheDocument();

    resolvePromise({ assignedProductIds: ["prod-1"] });
    expect(await screen.findByText("Shop Alpha")).toBeInTheDocument();
  });

  it("displays error message when initial fetch fails", async () => {
    salespersonAPI.getAssignedProducts.mockRejectedValue(
      new Error("Failed to load assigned products")
    );

    renderComponent();
    expect(
      await screen.findByText(/Failed to load assigned products/i)
    ).toBeInTheDocument();
  });

  it("renders product cards and tabs (All, Assigned, Unassigned)", async () => {
    renderComponent();

    expect(await screen.findByText("Shop Alpha")).toBeInTheDocument();
    expect(screen.getByText(/Basmati Rice 25kg/i)).toBeInTheDocument();
    // Sunflower Oil should be expanded into variants
    expect(screen.getAllByText(/Sunflower Oil/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/1 Litre/i)).toBeInTheDocument();
    expect(screen.getByText(/5 Litre/i)).toBeInTheDocument();
  });

  it("filters products by search input", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    const searchInput = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(searchInput, { target: { value: "Wheat" } });

    expect(screen.getByText(/Wheat Flour 10kg/i)).toBeInTheDocument();
    expect(screen.queryByText(/Basmati Rice/i)).not.toBeInTheDocument();
  });

  it("filters products by tabs (Assigned vs Unassigned)", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    // Click 'Assigned' tab button
    const assignedTab = screen.getByRole("button", { name: /^Assigned/i });
    fireEvent.click(assignedTab);

    expect(screen.getByText(/Basmati Rice 25kg/i)).toBeInTheDocument();
    expect(screen.queryByText(/Wheat Flour 10kg/i)).not.toBeInTheDocument();

    // Click 'Unassigned' tab button
    const unassignedTab = screen.getByRole("button", { name: /^Unassigned/i });
    fireEvent.click(unassignedTab);

    expect(screen.getByText(/Wheat Flour 10kg/i)).toBeInTheDocument();
    expect(screen.queryByText(/Basmati Rice 25kg/i)).not.toBeInTheDocument();
  });

  it("supports toggling individual product selection", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    // Click checkbox or card for Wheat Flour (prod-3)
    const wheatCard = screen.getByText(/Wheat Flour 10kg/i);
    fireEvent.click(wheatCard);

    // Save
    const saveBtn = screen.getByRole("button", { name: /Save Assignments/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.updateAssignedProducts).toHaveBeenCalledWith(
        "shop-1",
        expect.arrayContaining(["prod-1", "prod-3"])
      );
      expect(mockToast.success).toHaveBeenCalled();
      expect(mockOnSuccess).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it("supports Select All Filtered and Deselect All Filtered", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    // Select all filtered
    const selectAllBtn = screen.getByRole("button", { name: /Select All Filtered/i });
    fireEvent.click(selectAllBtn);

    // Deselect all filtered
    const deselectAllBtn = screen.getByRole("button", { name: /Deselect All Filtered/i });
    fireEvent.click(deselectAllBtn);

    // Save empty
    const saveBtn = screen.getByRole("button", { name: /Save Assignments/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(salespersonAPI.updateAssignedProducts).toHaveBeenCalledWith(
        "shop-1",
        []
      );
    });
  });

  it("handles save error gracefully with toast", async () => {
    salespersonAPI.updateAssignedProducts.mockRejectedValue(
      new Error("Network write error")
    );

    renderComponent();
    await screen.findByText("Shop Alpha");

    const saveBtn = screen.getByRole("button", { name: /Save Assignments/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Network write error");
      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });

  it("calls onClose when close icon or cancel is clicked", async () => {
    renderComponent();
    await screen.findByText("Shop Alpha");

    const closeBtn = screen.getAllByRole("button", { name: /Close|Cancel/i })[0];
    fireEvent.click(closeBtn);

    expect(mockOnClose).toHaveBeenCalled();
  });
});
