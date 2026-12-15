import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import UserList from "c:/Users/sriva/easy-khata/client/src/pages/users/UserList.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";
import { salespersonAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const mockNavigate = vi.fn();
let mockLocation = { pathname: "/users", search: "" };
let mockUser = { id: "admin-1", name: "FLTY Admin", role: "flty_admin" };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  };
});

vi.mock("c:/Users/sriva/easy-khata/client/src/context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
};

vi.mock("c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx", () => ({
  useToast: () => mockToast,
}));

// Mock sub-modals for focused testing of UserList
vi.mock("c:/Users/sriva/easy-khata/client/src/pages/users/AssignProductsModal", () => ({
  default: ({ shop, onClose, onSuccess }) => (
    <div data-testid="assign-products-modal">
      <span>Assign Products Modal for {shop.name}</span>
      <button onClick={onSuccess}>Trigger Success</button>
      <button onClick={onClose}>Close Assign Modal</button>
    </div>
  ),
}));

vi.mock("c:/Users/sriva/easy-khata/client/src/pages/users/BulkAssignProductsModal", () => ({
  default: ({ selectedShops, onClose, onSuccess }) => (
    <div data-testid="bulk-assign-modal">
      <span>Bulk Assign Modal ({selectedShops.length} shops)</span>
      <button onClick={onSuccess}>Trigger Bulk Success</button>
      <button onClick={onClose}>Close Bulk Modal</button>
    </div>
  ),
}));

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  salespersonAPI: {
    getLoginHistory: vi.fn(),
  },
}));

const mockUsersData = [
  {
    _id: "sp-1",
    id: "sp-1",
    name: "Shop One",
    email: "shop1@example.com",
    phone: "9876543210",
    role: "salesperson",
    referenceNumber: "SP-001",
    isActive: true,
    assignedProductsCount: 12,
    customersCount: 25,
    ordersCount: 40,
    dueAmount: 15000,
  },
  {
    _id: "sp-2",
    id: "sp-2",
    name: "Shop Two",
    email: "shop2@example.com",
    phone: "9123456789",
    role: "salesperson",
    referenceNumber: "SP-002",
    isActive: false,
    assignedProductsCount: 5,
    customersCount: 8,
    ordersCount: 12,
    dueAmount: 0,
  },
];

const mockRawProducts = [
  { _id: "p1", name: "Product A", price: 100 },
  { _id: "p2", name: "Product B", price: 200 },
];

describe("UserList Component", () => {
  let mockCreateUserMutate;
  let mockUpdateUserMutate;
  let mockToggleStatusMutate;
  let mockDeleteUserMutate;

  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "admin-1", name: "FLTY Admin", role: "flty_admin" };
    window.confirm = vi.fn(() => true);

    mockCreateUserMutate = vi.fn().mockResolvedValue({ success: true });
    mockUpdateUserMutate = vi.fn().mockResolvedValue({ success: true });
    mockToggleStatusMutate = vi.fn().mockResolvedValue({ success: true });
    mockDeleteUserMutate = vi.fn().mockResolvedValue({ success: true });

    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: mockUsersData,
      isLoading: false,
      error: null,
    });

    vi.spyOn(useQueriesModule, "useProducts").mockReturnValue({
      data: mockRawProducts,
    });

    vi.spyOn(useQueriesModule, "useCreateUserMutation").mockReturnValue({
      mutateAsync: mockCreateUserMutate,
    });
    vi.spyOn(useQueriesModule, "useUpdateUserMutation").mockReturnValue({
      mutateAsync: mockUpdateUserMutate,
    });
    vi.spyOn(useQueriesModule, "useToggleUserStatusMutation").mockReturnValue({
      mutateAsync: mockToggleStatusMutate,
    });
    vi.spyOn(useQueriesModule, "useDeleteUserMutation").mockReturnValue({
      mutateAsync: mockDeleteUserMutate,
    });

    salespersonAPI.getLoginHistory.mockResolvedValue([
      {
        _id: "log-1",
        loginTime: "2026-10-31T09:00:00.000Z",
        logoutTime: "2026-10-31T17:00:00.000Z",
      },
      {
        _id: "log-2",
        loginTime: "2026-11-01T08:30:00.000Z",
        logoutTime: null,
      },
    ]);
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UserList />
        </MemoryRouter>
      </QueryClientProvider>
    );

  it("renders loading spinner when users query is loading", () => {
    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: [],
      isLoading: true,
      error: null,
    });
    renderComponent();
    expect(screen.getByText(/Loading.../i)).toBeInTheDocument();
  });

  it("renders error message when query fails", () => {
    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: [],
      isLoading: false,
      error: new Error("Network error"),
    });
    renderComponent();
    expect(screen.getByText(/Failed to retrieve salesperson list/i)).toBeInTheDocument();
  });

  it("renders empty state when no users are found", () => {
    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    renderComponent();
    expect(screen.getByText(/No shops found|No users found/i)).toBeInTheDocument();
  });

  it("renders users list with desktop and mobile representations", () => {
    renderComponent();
    expect(screen.getByText(/Shops & Users/i)).toBeInTheDocument();
    expect(screen.getAllByText("Shop One").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Shop Two").length).toBeGreaterThan(0);
    expect(screen.getAllByText("SP-001").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9876543210").length).toBeGreaterThan(0);
  });

  it("supports selecting individual shops and select all toggle", () => {
    renderComponent();
    const checkboxes = screen.getAllByRole("checkbox");
    // First checkbox in header is select all
    const selectAllCheckbox = checkboxes[0];
    expect(selectAllCheckbox).not.toBeChecked();

    // Select all
    fireEvent.click(selectAllCheckbox);
    expect(screen.getAllByText(/Bulk Assign Products/i).length).toBeGreaterThan(0);

    // Uncheck select all
    fireEvent.click(selectAllCheckbox);
    expect(screen.queryByText(/Bulk Assign Products \(2\)/i)).not.toBeInTheDocument();

    // Select single shop
    fireEvent.click(checkboxes[1]);
    expect(screen.getByText(/1 Shops Selected/i)).toBeInTheDocument();

    // Clear selection
    const clearBtn = screen.getByText(/Clear/i);
    fireEvent.click(clearBtn);
    expect(screen.queryByText(/Shops Selected/i)).not.toBeInTheDocument();
  });

  it("opens bulk assign modal when bulk assign button is clicked", () => {
    renderComponent();
    const selectAllCheckbox = screen.getAllByRole("checkbox")[0];
    fireEvent.click(selectAllCheckbox);

    const bulkAssignBtns = screen.getAllByText(/Bulk Assign Products/i);
    fireEvent.click(bulkAssignBtns[0]);

    expect(screen.getByTestId("bulk-assign-modal")).toBeInTheDocument();
    expect(screen.getByText(/Bulk Assign Modal \(2 shops\)/i)).toBeInTheDocument();

    // Test close in modal
    fireEvent.click(screen.getByText("Close Bulk Modal"));
    expect(screen.queryByTestId("bulk-assign-modal")).not.toBeInTheDocument();
  });

  it("handles toggling user active/inactive status with confirmation", async () => {
    renderComponent();

    // Click deactivate on Shop One
    const deactivateBtns = screen.getAllByRole("button", { name: /Deactivate/i });
    fireEvent.click(deactivateBtns[0]);

    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/Are you sure you want to/i));
    await waitFor(() => {
      expect(mockToggleStatusMutate).toHaveBeenCalledWith("sp-1");
      expect(mockToast.success).toHaveBeenCalledWith("Shop deactivated successfully!");
    });

    // Test when cancel confirmation is clicked
    window.confirm.mockReturnValue(false);
    fireEvent.click(deactivateBtns[0]);
    expect(mockToggleStatusMutate).toHaveBeenCalledTimes(1);
  });

  it("handles user deletion with confirmation and toast", async () => {
    renderComponent();

    const deleteBtns = screen.getAllByRole("button", { name: /^Delete$/i });
    fireEvent.click(deleteBtns[0]);

    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/Are you sure you want to delete Shop One/i));
    await waitFor(() => {
      expect(mockDeleteUserMutate).toHaveBeenCalledWith("sp-1");
      expect(mockToast.success).toHaveBeenCalledWith("Shop Shop One deleted successfully!");
    });
  });

  it("opens login history modal and displays history records", async () => {
    renderComponent();

    const historyRow = screen.getByTitle(/Click to view login & logout history of Shop One/i);
    fireEvent.click(historyRow);

    expect(salespersonAPI.getLoginHistory).toHaveBeenCalledWith("sp-1");
    expect(await screen.findByRole("heading", { name: /Login History/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Active/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Logged Out")).toBeInTheDocument();

    // Close login history modal
    fireEvent.click(screen.getAllByRole("button", { name: /Close/i })[0]);
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /Login History/i })).not.toBeInTheDocument();
    });
  });

  it("handles login history error gracefully", async () => {
    salespersonAPI.getLoginHistory.mockRejectedValueOnce({
      response: { data: { message: "Failed to fetch logs" } },
    });
    renderComponent();

    const historyRow = screen.getByTitle(/Click to view login & logout history of Shop One/i);
    fireEvent.click(historyRow);

    expect(await screen.findByText(/Failed to fetch logs/i)).toBeInTheDocument();
  });

  it("validates and creates new user in Add User modal", async () => {
    renderComponent();

    // Open add user modal
    const addUserBtn = screen.getAllByRole("button", { name: /\+ Add User/i })[0];
    fireEvent.click(addUserBtn);

    expect(screen.getByRole("heading", { name: /Add Shop/i })).toBeInTheDocument();

    // Fill short OTP (<6 chars)
    const nameInput = screen.getByPlaceholderText(/Ravi Kumar|Enter full name/i);
    const phoneInput = screen.getByPlaceholderText(/\+91 XXXXXXXXXX/i);
    const otpInput = screen.getByPlaceholderText(/Min 6 characters/i);

    fireEvent.change(nameInput, { target: { value: "New Shop" } });
    fireEvent.change(phoneInput, { target: { value: "9999988888" } });
    fireEvent.change(otpInput, { target: { value: "123" } });

    const submitBtn = screen.getByRole("button", { name: /^Create$/i });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/OTP must be at least 6 characters/i)).toBeInTheDocument();

    // Valid submission
    fireEvent.change(otpInput, { target: { value: "123456" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockCreateUserMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "New Shop",
          phone: "9999988888",
          password: "123456",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith("Shop registered successfully!");
    });
  });

  it("opens edit modal, validates and updates user", async () => {
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /^Edit$/i });
    fireEvent.click(editBtns[0]);

    expect(screen.getByRole("heading", { name: /Edit User$/i })).toBeInTheDocument();
    const nameInput = screen.getByDisplayValue("Shop One");
    fireEvent.change(nameInput, { target: { value: "Shop One Updated" } });

    const saveBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockUpdateUserMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "sp-1",
          data: expect.objectContaining({
            name: "Shop One Updated",
            phone: "9876543210",
          }),
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith("Shop updated successfully!");
    });
  });

  it("opens single shop assign products modal when products count badge is clicked", () => {
    renderComponent();

    const assignProdBtns = screen.getAllByRole("button", { name: /Products/i });
    fireEvent.click(assignProdBtns[0]);

    expect(screen.getByTestId("assign-products-modal")).toBeInTheDocument();
    expect(screen.getByText(/Assign Products Modal for Shop One/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Close Assign Modal"));
    expect(screen.queryByTestId("assign-products-modal")).not.toBeInTheDocument();
  });
});
