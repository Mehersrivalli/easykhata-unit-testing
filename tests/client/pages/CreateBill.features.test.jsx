import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CreateBill from "@client/pages/bills/CreateBill";
import { customerAPI, billAPI } from "@client/api/client";

const mockNavigate = vi.fn();
let mockSearchParams = new URLSearchParams();
let mockLocation = { state: null };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useSearchParams: () => [mockSearchParams],
    useLocation: () => mockLocation,
  };
});

let mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
vi.mock("@client/context/AuthContext", () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockToast = { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() };
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => mockToast,
}));

const sampleProducts = [
  { _id: "p1", name: "Classic Chai Powder", rate: 100, variants: [] },
  {
    _id: "p2",
    name: "Ginger Green Tea",
    rate: 150,
    variants: [
      { _id: "v1", name: "100g Pouch" },
      { _id: "v2", name: "250g Jar" },
    ],
  },
  { _id: "p3", name: "Herbal Detox Tea", rate: 200, variants: [] },
];

const sampleSalespersons = [
  { _id: "sp1", name: "Shop Alpha Central", role: "salesperson", assignedProducts: ["p1", "p2"] },
  { _id: "sp_empty", name: "Shop Gamma (Empty)", role: "salesperson", assignedProducts: [] },
];

const sampleCustomers = [
  { _id: "c1", name: "Aarav Sharma", phone: "9876543210", city: "Indore" },
];

let mockProductsData = sampleProducts;
let mockSalespersonsData = sampleSalespersons;
let mockCustomersData = sampleCustomers;
const mockMutateAsync = vi.fn();

vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({ data: mockProductsData, isLoading: false }),
  useSalespersons: () => ({ data: mockSalespersonsData }),
  useCustomers: () => ({ data: mockCustomersData }),
  useCreateBillMutation: () => ({ mutateAsync: mockMutateAsync }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    CUSTOMERS: ["customers"],
  },
}));

vi.mock("@client/api/client", () => ({
  billAPI: {
    getNextBillNumber: vi.fn().mockResolvedValue({ nextBillNumber: "FLTY000100" }),
    create: vi.fn(),
  },
  customerAPI: {
    getAll: vi.fn(),
    create: vi.fn(),
    getByPhone: vi.fn(),
    searchByPhone: vi.fn(),
  },
}));

describe("CreateBill - Additional Features & Edge Cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockLocation = { state: null };
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
    mockProductsData = sampleProducts;
    mockSalespersonsData = sampleSalespersons;
    mockCustomersData = sampleCustomers;
    mockMutateAsync.mockResolvedValue({ _id: "new_b1", billNumber: "FLTY000100" });
  });

  const renderComponent = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CreateBill />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  test("opens prompt modal with phone prefilled when typing digits into customer search", async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "9988776655" } });

    const addOption = await screen.findByText(/Add Customer \(9988776655\)/i);
    fireEvent.mouseDown(addOption);

    expect(screen.getByRole("heading", { level: 2, name: /Add Customer/i })).toBeInTheDocument();

    // Close via ✕
    const closeBtn = screen.getByRole("button", { name: "✕" });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole("heading", { level: 2, name: /Add Customer/i })).not.toBeInTheDocument();
  });

  test("validates required name when saving prompt customer modal from phone search", async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "9988776655" } });

    const addOption = await screen.findByText(/Add Customer \(9988776655\)/i);
    fireEvent.mouseDown(addOption);

    const nameInput = screen.getByPlaceholderText(/Enter full name\.\.\.|e\.g\. ABC Enterprises/i);
    fireEvent.change(nameInput, { target: { value: "" } });

    const form = nameInput.closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/Please enter customer name\./i)).toBeInTheDocument();
  });

  test("validates required phone when saving prompt customer modal from name search", async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Karan Johar" } });

    const addOption = await screen.findByText(/Add Customer \("Karan Johar"\)/i);
    fireEvent.mouseDown(addOption);

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number|Enter 10-digit phone\.\.\./i);
    fireEvent.change(phoneInput, { target: { value: "" } });

    const form = phoneInput.closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument();
  });

  test("creates and auto-selects customer from prompt modal", async () => {
    customerAPI.create.mockResolvedValueOnce({
      customer: {
        _id: "c_karan",
        name: "Karan Johar",
        phone: "9876500000",
        city: "Mumbai",
      },
    });

    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Karan Johar" } });

    const addOption = await screen.findByText(/Add Customer \("Karan Johar"\)/i);
    fireEvent.mouseDown(addOption);

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number|Enter 10-digit phone\.\.\./i);
    fireEvent.change(phoneInput, { target: { value: "9876500000" } });

    const form = phoneInput.closest("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith({
        name: "Karan Johar",
        phone: "9876500000",
        address: "-",
        city: "-",
        street: "-",
      });
      expect(mockToast.success).toHaveBeenCalledWith(expect.stringContaining("Karan Johar"));
    });
  });

  test("handles error when creating customer in prompt modal", async () => {
    customerAPI.create.mockRejectedValueOnce({
      response: { data: { message: "Database connection failed" } },
    });

    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Karan Johar" } });

    const addOption = await screen.findByText(/Add Customer \("Karan Johar"\)/i);
    fireEvent.mouseDown(addOption);

    const phoneInput = screen.getByPlaceholderText(/10-digit mobile number|Enter 10-digit phone\.\.\./i);
    fireEvent.change(phoneInput, { target: { value: "9876500000" } });

    const form = phoneInput.closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText("Database connection failed")).toBeInTheDocument();
  });

  test("displays warning when salesperson user has no assigned products", () => {
    mockUser = { id: "sp_empty", role: "salesperson", name: "Empty Shop" };
    mockProductsData = [];

    renderComponent();

    expect(
      screen.getByText(/No products are assigned to your shop/i)
    ).toBeInTheDocument();
  });

  test("blocks submission if salesperson tries to order unassigned product", async () => {
    mockUser = { id: "sp1", role: "salesperson", name: "Shop Alpha" };
    mockProductsData = [sampleProducts[0], sampleProducts[1]];

    renderComponent();

    // Select customer
    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Aarav" } });
    const custOption = await screen.findByText(/Aarav Sharma/i);
    fireEvent.mouseDown(custOption);

    // Enter unassigned product in item row
    const productInputs = screen.getAllByPlaceholderText(/Search product\.\.\./i);
    fireEvent.change(productInputs[0], { target: { value: "Unassigned Chai" } });

    const form = document.querySelector("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText(/Product .* is not assigned to your shop/i)).toBeInTheDocument();
    });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("displays warning when admin selects a shop with no assigned products", async () => {
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };

    renderComponent();

    const shopSelect = document.querySelector("select");
    expect(shopSelect).toBeInTheDocument();
    fireEvent.change(shopSelect, { target: { value: "sp_empty" } });

    expect(
      screen.getByText(/This shop has no assigned products/i)
    ).toBeInTheDocument();
  });

  test("blocks submission when no customer is selected", async () => {
    renderComponent();

    const form = document.querySelector("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText(/Please search and select a customer/i)).toBeInTheDocument();
    });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("blocks submission when items are empty", async () => {
    renderComponent();

    // Select customer
    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Aarav" } });
    const custOption = await screen.findByText(/Aarav Sharma/i);
    fireEvent.mouseDown(custOption);

    // Leave item name blank and submit form
    const form = document.querySelector("form");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText(/Please add at least one product/i)).toBeInTheDocument();
    });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("handles submission error when createBillMutation rejects", async () => {
    mockMutateAsync.mockRejectedValueOnce({
      response: { data: { message: "Server error occurred during bill creation" } },
    });

    renderComponent();

    // Select customer
    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Aarav" } });
    const custOption = await screen.findByText(/Aarav Sharma/i);
    fireEvent.mouseDown(custOption);

    // Set item
    const productInputs = screen.getAllByPlaceholderText(/Search product\.\.\./i);
    fireEvent.change(productInputs[0], { target: { value: "Classic Chai Powder" } });
    const prodOption = await screen.findAllByText("Classic Chai Powder");
    fireEvent.mouseDown(prodOption[0]);

    const form = document.querySelector("form");
    fireEvent.submit(form);

    expect(
      await screen.findByText("Server error occurred during bill creation")
    ).toBeInTheDocument();
  });

  test("auto-creates customer from local contact on submission if customer is a contact", async () => {
    customerAPI.create.mockResolvedValueOnce({
      _id: "c_auto_created",
      name: "Local Contact User",
      phone: "9191919191",
    });

    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "9191919191" } });

    const addOption = await screen.findByText(/Add Customer \(9191919191\)/i);
    fireEvent.mouseDown(addOption);

    const nameInput = screen.getByPlaceholderText(/Enter full name\.\.\.|e\.g\. ABC Enterprises/i);
    fireEvent.change(nameInput, { target: { value: "Local Contact User" } });

    // Submit prompt modal
    const promptForm = nameInput.closest("form");
    fireEvent.submit(promptForm);

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalled();
    });

    // Fill item
    const productInputs = screen.getAllByPlaceholderText(/Search product\.\.\./i);
    fireEvent.change(productInputs[0], { target: { value: "Classic Chai Powder" } });
    const prodOption = await screen.findAllByText("Classic Chai Powder");
    fireEvent.mouseDown(prodOption[0]);

    // Submit main order form
    const mainForm = document.querySelector("form");
    fireEvent.submit(mainForm);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith(
        "/bills/new_b1",
        expect.objectContaining({ replace: true })
      );
    });
  });

  test("interacts with mobile item row inputs and removal", async () => {
    renderComponent();

    // Add row button
    const addRowBtn = screen.getByRole("button", { name: /\+ Add Products|\+ Add Product/i });
    fireEvent.click(addRowBtn);

    const mobileList = document.querySelector(".bill-items-mobile-list");
    expect(mobileList).toBeInTheDocument();

    const mobileInputs = mobileList.querySelectorAll("input");
    expect(mobileInputs.length).toBeGreaterThan(0);

    // Type in mobile product search (first text input in mobile list)
    const mobileSearchInput = mobileList.querySelector('input[type="text"]');
    if (mobileSearchInput) {
      fireEvent.focus(mobileSearchInput);
      fireEvent.change(mobileSearchInput, { target: { value: "Ginger" } });
      const mobileOption = mobileList.querySelector(".dropdown-item");
      if (mobileOption) {
        fireEvent.mouseDown(mobileOption);
      }
      fireEvent.blur(mobileSearchInput);
    }

    // Click remove button on second row
    const removeBtns = mobileList.querySelectorAll(".bill-item-mobile-remove-btn");
    expect(removeBtns.length).toBe(2);
    fireEvent.click(removeBtns[1]);

    // Quantity and Price changes
    const qtyInputs = mobileList.querySelectorAll('input[type="number"]');
    if (qtyInputs.length >= 2) {
      fireEvent.change(qtyInputs[0], { target: { value: "3" } });
      expect(qtyInputs[0].value).toBe("3");
      fireEvent.change(qtyInputs[1], { target: { value: "120" } });
      expect(qtyInputs[1].value).toBe("120");
    }
  });

  test("handles deselecting customer, customer search focus/blur, and prompt cancel", async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.focus(searchInput);

    // Select customer
    fireEvent.change(searchInput, { target: { value: "Aarav" } });
    const custOption = await screen.findByText(/Aarav Sharma/i);
    fireEvent.mouseDown(custOption);

    // Deselect via Change button
    const changeBtn = screen.getByTitle(/Change/i);
    fireEvent.click(changeBtn);

    // Prompt modal with address and city, and cancel button
    const restoredSearchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.focus(restoredSearchInput);
    fireEvent.change(restoredSearchInput, { target: { value: "Sunil Shetty" } });
    const addOption = await screen.findByText(/Add Customer \("Sunil Shetty"\)/i);
    fireEvent.mouseDown(addOption);

    await screen.findByRole("heading", { level: 2, name: /Add Customer/i });

    const addressInput = screen.getByPlaceholderText(/Flat\/House No|Enter address/i);
    fireEvent.change(addressInput, { target: { value: "Bandra West" } });

    const cityInput = screen.getByPlaceholderText(/Pedapadu|Enter city/i);
    fireEvent.change(cityInput, { target: { value: "Mumbai" } });

    const cancelButtons = screen.getAllByRole("button", { name: /Cancel/i });
    fireEvent.click(cancelButtons[cancelButtons.length - 1]);

    expect(screen.queryByPlaceholderText(/Pedapadu|Enter city/i)).not.toBeInTheDocument();
  });

  test("handles desktop quantity change, product input focus and blur", async () => {
    renderComponent();

    const desktopTable = document.querySelector(".bill-items-desktop-table");
    expect(desktopTable).toBeInTheDocument();

    const productInput = desktopTable.querySelector('input[type="text"]');
    fireEvent.focus(productInput);
    fireEvent.blur(productInput);

    const qtyInput = desktopTable.querySelector('input[type="number"]');
    fireEvent.change(qtyInput, { target: { value: "5" } });
    expect(qtyInput.value).toBe("5");
  });
});
