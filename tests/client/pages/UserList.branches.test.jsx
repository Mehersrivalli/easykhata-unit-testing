import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import UserList from "c:/Users/sriva/easy-khata/client/src/pages/users/UserList.jsx";
import * as useQueriesModule from "c:/Users/sriva/easy-khata/client/src/hooks/useQueries";
import { salespersonAPI } from "c:/Users/sriva/easy-khata/client/src/api/client";

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

const mockNavigate = vi.fn();
let mockLocation = { pathname: "/users", search: "" };
let mockCurrentUser = { id: "admin-1", name: "FLTY Admin", role: "flty_admin" };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  };
});

vi.mock("c:/Users/sriva/easy-khata/client/src/context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: mockCurrentUser }),
}));

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
};

vi.mock("c:/Users/sriva/easy-khata/client/src/context/ToastContext.jsx", () => ({
  useToast: () => mockToast,
}));

vi.mock("c:/Users/sriva/easy-khata/client/src/api/client", () => ({
  salespersonAPI: {
    getLoginHistory: vi.fn(),
    assignProducts: vi.fn(),
    bulkAssignProducts: vi.fn(),
  },
}));

describe("UserList - Branches & Edge Cases", () => {
  let queryClient;
  let mockCreateUserMutate;
  let mockUpdateUserMutate;
  let mockToggleStatusMutate;
  let mockDeleteUserMutate;

  const sampleUsers = [
    {
      _id: "sp-finance",
      id: "sp-finance",
      name: "Finance Manager",
      email: "fin@example.com",
      phone: "9876543210",
      role: "finance_admin",
      referenceNumber: "FIN-01",
      isActive: true,
      assignedProductsCount: 15,
      customers: 20,
      bills: 50,
      revenue: 100000,
      collected: 80000,
      outstanding: 20000,
    },
    {
      _id: "sp-admin",
      id: "sp-admin",
      name: "System Administrator",
      email: "admin@example.com",
      phone: "9123456780",
      role: "flty_admin",
      referenceNumber: "SYS-01",
      isActive: false,
      assignedProductsCount: 0,
      customers: 5,
      bills: 10,
      revenue: 50000,
      collected: 50000,
      outstanding: 0,
    },
    {
      _id: "sp-sales",
      id: "sp-sales",
      name: "Field Salesperson",
      email: "sales@example.com",
      phone: "",
      role: "salesperson",
      referenceNumber: "",
      isActive: false,
      assignedProductsCount: 3,
      customers: 2,
      bills: 4,
      revenue: 10000,
      collected: 10000,
      outstanding: 0,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = createTestQueryClient();
    mockCurrentUser = { id: "admin-1", name: "FLTY Admin", role: "flty_admin" };
    window.confirm = vi.fn(() => true);

    mockCreateUserMutate = vi.fn().mockResolvedValue({ success: true });
    mockUpdateUserMutate = vi.fn().mockResolvedValue({ success: true });
    mockToggleStatusMutate = vi.fn().mockResolvedValue({ success: true });
    mockDeleteUserMutate = vi.fn().mockResolvedValue({ success: true });

    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: sampleUsers,
      isLoading: false,
      error: null,
    });

    vi.spyOn(useQueriesModule, "useProducts").mockReturnValue({
      data: [{ _id: "p1", name: "Item 1" }],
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

    salespersonAPI.getLoginHistory.mockResolvedValue([]);
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UserList />
        </MemoryRouter>
      </QueryClientProvider>
    );

  it("renders role badges for finance_admin and flty_admin in table and mobile views", () => {
    renderComponent();

    // Finance Admin badges (rendered in desktop table and mobile card)
    const finBadges = screen.getAllByText("Finance Admin");
    expect(finBadges.length).toBeGreaterThanOrEqual(1);

    // Admin badges (users.admin translates to "Admin")
    const adminBadges = screen.getAllByText("Admin");
    expect(adminBadges.length).toBeGreaterThanOrEqual(1);
  });

  it("activates an inactive shop account with success toast", async () => {
    renderComponent();

    // Shop 2 (sp-admin) is inactive, so its button is 'Activate'
    const activateBtns = screen.getAllByRole("button", { name: /^Activate$/i });
    expect(activateBtns.length).toBeGreaterThan(0);
    fireEvent.click(activateBtns[0]);

    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/Are you sure you want to activate/i));
    await waitFor(() => {
      expect(mockToggleStatusMutate).toHaveBeenCalledWith("sp-admin");
      expect(mockToast.success).toHaveBeenCalledWith("Shop activated successfully!");
    });
  });

  it("handles status toggle failure with error toast", async () => {
    mockToggleStatusMutate.mockRejectedValueOnce({
      response: { data: { message: "Server connection timeout" } },
    });

    renderComponent();
    const activateBtns = screen.getAllByRole("button", { name: /^Activate$/i });
    fireEvent.click(activateBtns[0]);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Server connection timeout");
    });
  });

  it("handles delete failure with error toast", async () => {
    mockDeleteUserMutate.mockRejectedValueOnce({
      response: { data: { message: "Cannot delete user with active orders" } },
    });

    renderComponent();
    const deleteBtns = screen.getAllByRole("button", { name: /^Delete$/i });
    fireEvent.click(deleteBtns[0]);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Cannot delete user with active orders");
    });
  });

  it("hides Add User and Delete buttons when logged-in user is not flty_admin", () => {
    mockCurrentUser = { id: "user-2", name: "Standard Salesperson", role: "salesperson" };
    renderComponent();

    expect(screen.queryByRole("button", { name: /\+ Add User/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Delete$/i })).not.toBeInTheDocument();
    expect(screen.queryByTitle(/Add Shop/i)).not.toBeInTheDocument();
  });

  it("opens Add User modal from floating mobile FAB button", () => {
    renderComponent();

    const fabBtn = screen.getByTitle(/Add Shop/i);
    expect(fabBtn).toBeInTheDocument();
    fireEvent.click(fabBtn);

    expect(screen.getByRole("heading", { name: /Add Shop/i })).toBeInTheDocument();
  });

  it("displays empty state in login history when no records returned", async () => {
    salespersonAPI.getLoginHistory.mockResolvedValueOnce([]);
    renderComponent();

    const historyRow = screen.getByTitle(/Click to view login & logout history of Finance Manager/i);
    fireEvent.click(historyRow);

    expect(await screen.findByText(/No records found/i)).toBeInTheDocument();
  });

  it("validates required fields on Add User submission", async () => {
    renderComponent();

    const addUserBtn = screen.getAllByRole("button", { name: /\+ Add User/i })[0];
    fireEvent.click(addUserBtn);

    const submitBtn = screen.getByRole("button", { name: /^Create/i });
    fireEvent.submit(submitBtn.closest("form"));

    expect(screen.getByText(/Please fill in all required fields/i)).toBeInTheDocument();
  });

  it("validates required fields on Edit User submission", async () => {
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /^Edit$/i });
    fireEvent.click(editBtns[0]);

    // Clear name
    const nameInput = screen.getByDisplayValue("Finance Manager");
    fireEvent.change(nameInput, { target: { value: "" } });

    const saveBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.submit(saveBtn.closest("form"));

    expect(screen.getByText(/Name and Phone Number are required/i)).toBeInTheDocument();
  });

  it("validates password length on Edit User when provided", async () => {
    renderComponent();

    const editBtns = screen.getAllByRole("button", { name: /^Edit$/i });
    fireEvent.click(editBtns[0]);

    const otpInput = screen.getByPlaceholderText(/Leave blank to keep/i);
    fireEvent.change(otpInput, { target: { value: "123" } });

    const saveBtn = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveBtn);

    expect(screen.getByText(/OTP must be at least 6 characters/i)).toBeInTheDocument();
  });

  it("shows error toast when create user API call fails", async () => {
    mockCreateUserMutate.mockRejectedValueOnce({
      response: { data: { message: "Phone number already exists" } },
    });

    renderComponent();
    fireEvent.click(screen.getAllByRole("button", { name: /\+ Add User/i })[0]);

    fireEvent.change(screen.getByPlaceholderText(/Ravi Kumar|Enter full name/i), {
      target: { value: "Duplicate User" },
    });
    fireEvent.change(screen.getByPlaceholderText(/\+91 XXXXXXXXXX/i), {
      target: { value: "9876543210" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Min 6 characters/i), {
      target: { value: "123456" },
    });

    fireEvent.click(screen.getByRole("button", { name: /^Create$/i }));

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Phone number already exists");
    });
  });

  it("navigates to bills list when View button is clicked", () => {
    renderComponent();

    const viewBtns = screen.getAllByRole("button", { name: /^View$/i });
    fireEvent.click(viewBtns[0]);

    expect(mockNavigate).toHaveBeenCalledWith(
      expect.stringContaining("/bills?salespersonId=sp-finance"),
      expect.anything()
    );
  });

  it("exercises mobile card buttons: products, orders, history, edit, toggle, delete", async () => {
    const { container } = renderComponent();

    // Mobile avatar click
    const avatars = container.querySelectorAll(".shop-avatar");
    if (avatars.length > 0) fireEvent.click(avatars[0]);

    // Mobile shop name click
    const mobileNames = container.querySelectorAll(".shop-card-name");
    if (mobileNames.length > 0) fireEvent.click(mobileNames[0]);

    // Mobile history action button
    const historyBtns = container.querySelectorAll(".shop-btn-history");
    if (historyBtns.length > 0) fireEvent.click(historyBtns[0]);

    // Mobile products button
    const prodBtns = container.querySelectorAll(".shop-btn-products");
    if (prodBtns.length > 0) fireEvent.click(prodBtns[0]);

    // Mobile view orders button
    const orderBtns = container.querySelectorAll(".shop-btn-view");
    if (orderBtns.length > 0) fireEvent.click(orderBtns[0]);

    // Mobile edit button
    const editBtns = container.querySelectorAll(".shop-btn-edit");
    if (editBtns.length > 0) fireEvent.click(editBtns[0]);

    // Mobile toggle button
    const toggleBtns = container.querySelectorAll(".shop-btn-toggle");
    if (toggleBtns.length > 0) fireEvent.click(toggleBtns[0]);

    // Mobile delete button
    const deleteBtns = container.querySelectorAll(".shop-btn-delete");
    if (deleteBtns.length > 0) fireEvent.click(deleteBtns[0]);

    expect(mockNavigate).toHaveBeenCalled();
  });

  it("exercises initials fallback for single-word shop names and empty name", () => {
    const singleWordUsers = [
      {
        _id: "sp-single",
        id: "sp-single",
        name: "ShopOnly",
        phone: "1111111111",
        role: "salesperson",
        isActive: true,
      },
      {
        _id: "sp-empty",
        id: "sp-empty",
        name: "",
        phone: "2222222222",
        role: "salesperson",
        isActive: true,
      },
    ];

    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: singleWordUsers,
      isLoading: false,
      error: null,
    });

    const { container } = renderComponent();
    const avatars = container.querySelectorAll(".shop-avatar");
    expect(avatars[0].textContent).toBe("SH");
    expect(avatars[1].textContent).toBe("S");
  });

  it("handles pagination when more than 10 users are present", () => {
    const manyUsers = Array.from({ length: 15 }, (_, i) => ({
      _id: `sp-${i + 1}`,
      id: `sp-${i + 1}`,
      name: `Shop ${i + 1}`,
      phone: `90000000${i.toString().padStart(2, "0")}`,
      role: "salesperson",
      isActive: true,
      revenue: 1000,
    }));

    vi.spyOn(useQueriesModule, "useUsers").mockReturnValue({
      data: manyUsers,
      isLoading: false,
      error: null,
    });

    renderComponent();

    // Page 1 should show Shop 1 and Shop 10
    expect(screen.getAllByText("Shop 1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Shop 10").length).toBeGreaterThan(0);
    // Shop 15 is on page 2
    expect(screen.queryByText("Shop 15")).not.toBeInTheDocument();
  });

  it("handles floating selection bar bulk assign button and clear", () => {
    renderComponent();

    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[1]); // select first shop

    const floatingBulkBtns = screen.getAllByRole("button", { name: /Bulk Assign Products/i });
    expect(floatingBulkBtns.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(floatingBulkBtns[floatingBulkBtns.length - 1]);

    // Modal appears, click close
    const closeBtn = screen.getByRole("button", { name: /Cancel/i });
    if (closeBtn) fireEvent.click(closeBtn);
  });
});
