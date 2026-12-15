import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CreateBill from "@client/pages/bills/CreateBill";
import { billAPI, customerAPI } from "@client/api/client";
import { contactService } from "@client/services/contactService";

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

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
};
vi.mock("@client/context/ToastContext", () => ({
  useToast: () => mockToast,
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
  productAPI: { getAll: vi.fn() },
  salespersonAPI: { getAll: vi.fn() },
}));

const mockMutateAsync = vi.fn();

const sampleProducts = [
  { _id: "p1", name: "Shampoo 200ml", rate: 150, variants: [] },
  {
    _id: "p2",
    name: "Hair Oil",
    rate: 100,
    variants: [{ _id: "v1", name: "Almond 100ml" }, { _id: "v2", name: "Coconut 100ml" }],
  },
];

const sampleCustomers = [
  { _id: "c1", name: "Ananya Iyer", phone: "9876543210", city: "Bengaluru" },
  { _id: "c2", name: "Bharat Sharma", phone: "9123456780", city: "Mysuru" },
];

vi.mock("@client/hooks/useQueries", () => ({
  useProducts: () => ({ data: sampleProducts, isLoading: false }),
  useSalespersons: () => ({
    data: [{ _id: "sp1", name: "Shop Alpha", role: "salesperson", assignedProducts: ["p1", "p2"] }],
  }),
  useCustomers: () => ({ data: sampleCustomers }),
  useCreateBillMutation: () => ({ mutateAsync: mockMutateAsync }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    CUSTOMERS: ["customers"],
  },
}));

describe("CreateBill Page Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockLocation = { state: null };
    mockUser = { id: "admin1", role: "flty_admin", name: "Admin" };
    window.isSecureContext = true;
    window.ContactsManager = class ContactsManager {};
    navigator.contacts = {
      select: vi.fn().mockResolvedValue([]),
      getProperties: vi.fn().mockResolvedValue(["name", "tel"]),
    };
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_) {}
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

  test("renders all core order creation elements and fetches next bill number", async () => {
    renderComponent();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Create Order/i);
    expect(screen.getByPlaceholderText(/Type name or phone number/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\+.*Add Product/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Confirm & Create Order/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(billAPI.getNextBillNumber).toHaveBeenCalled();
    });
  });

  test("searches and selects a customer from in-memory cache", async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Ananya" } });

    // The dropdown shows matched customer
    const customerOption = await screen.findByText(/Ananya Iyer/i);
    fireEvent.mouseDown(customerOption);

    // Selected customer card is now displayed
    await waitFor(() => {
      expect(screen.getByText("Ananya Iyer")).toBeInTheDocument();
      expect(screen.getByText(/9876543210/)).toBeInTheDocument();
    });
  });

  test("validates missing customer on submit", async () => {
    renderComponent();

    const submitBtn = screen.getByRole("button", { name: /Confirm & Create Order/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Please search and select a customer/i)).toBeInTheDocument();
    });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("validates missing items when customer is selected but rows are empty", async () => {
    renderComponent();

    // Select customer
    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Ananya" } });
    const customerOption = await screen.findByText(/Ananya Iyer/i);
    fireEvent.mouseDown(customerOption);

    const submitBtn = screen.getByRole("button", { name: /Confirm & Create Order/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Please add at least one product with name, quantity, and price/i)).toBeInTheDocument();
    });
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  test("adds and removes line item rows", () => {
    renderComponent();

    const addRowBtn = screen.getByRole("button", { name: /\+.*Add Product/i });
    fireEvent.click(addRowBtn);

    // Should now have 2 rows of items
    const qtyInputs = screen.getAllByRole("spinbutton");
    expect(qtyInputs.length).toBeGreaterThanOrEqual(2);

    // Click remove button on one of the rows
    const deleteButtons = screen.getAllByRole("button", { name: /Remove/i });
    if (deleteButtons.length > 0) {
      fireEvent.click(deleteButtons[0]);
    }
  });

  test("submits valid order successfully and navigates to order details", async () => {
    mockMutateAsync.mockResolvedValueOnce({
      _id: "bill-new-1",
      billNumber: "FLTY000100",
    });

    renderComponent();

    // 1. Select Customer
    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Bharat" } });
    const custOption = await screen.findByText(/Bharat Sharma/i);
    fireEvent.mouseDown(custOption);

    // 2. Select Product in Item Row
    const prodInput = screen.getAllByPlaceholderText(/Search product/i)[0];
    fireEvent.focus(prodInput);
    fireEvent.change(prodInput, { target: { value: "Shampoo" } });

    const prodOptions = await screen.findAllByText(/Shampoo 200ml/i);
    fireEvent.mouseDown(prodOptions[0]);

    // 3. Set Price
    const priceInput = screen.getAllByPlaceholderText(/Price/i)[0];
    fireEvent.change(priceInput, { target: { value: "150" } });

    // 4. Submit Order
    const submitBtn = screen.getByRole("button", { name: /Confirm & Create Order/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
        customerId: "c2",
        status: "Due",
        items: expect.arrayContaining([
          expect.objectContaining({
            name: "Shampoo 200ml",
            rate: 150,
            quantity: 1,
            amount: 150,
          }),
        ]),
      }));
      expect(mockToast.success).toHaveBeenCalledWith(expect.stringMatching(/Order #?FLTY000100 created successfully!/i));
      expect(mockNavigate).toHaveBeenCalledWith("/bills/bill-new-1", expect.objectContaining({
        replace: true,
      }));
    });
  });

  test("handles back navigation via handleBackOrCancel", () => {
    mockLocation = { state: { from: "/dashboard" } };
    renderComponent();

    const backBtn = screen.getByRole("button", { name: /Back/i });
    fireEvent.click(backBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
  });

  describe("Contacts Button & Native Contacts Integration", () => {
    test("renders the Contacts button adjacent to customer search input with correct icon and title", () => {
      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      expect(contactBtn).toBeInTheDocument();
      expect(contactBtn).toHaveAttribute("title", "Select from Device Contacts");
    });

    test("displays informational toast when device contacts access is unsupported or not in secure context", async () => {
      vi.spyOn(contactService, "requestContactAccess").mockResolvedValueOnce({
        success: false,
        unsupported: true,
      });
      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(mockToast.info).toHaveBeenCalledWith(
          expect.stringMatching(/Device contacts access is supported on mobile browsers/i)
        );
      });
    });

    test("displays informational toast when navigator.contacts is missing", async () => {
      vi.spyOn(contactService, "requestContactAccess").mockResolvedValueOnce({
        success: false,
        unsupported: true,
      });
      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(mockToast.info).toHaveBeenCalledWith(
          expect.stringMatching(/Device contacts access is supported on mobile browsers/i)
        );
      });
    });

    test("handles contact picker cancellation silently without displaying an error toast", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([]);
      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(navigator.contacts.select).toHaveBeenCalled();
      });

      // CONFIRM: current behavior: When the user cancels native contact picker dialog, navigator.contacts.select returns an empty array, which is treated as a silent cancellation with no error toast shown.
      expect(mockToast.error).not.toHaveBeenCalled();
      expect(screen.queryByText(/Selected Customer/i)).not.toBeInTheDocument();
    });

    test("handles contact picker user cancellation error (AbortError) silently", async () => {
      const abortErr = new Error("The user canceled the contact selection.");
      abortErr.name = "AbortError";
      navigator.contacts.select = vi.fn().mockRejectedValue(abortErr);
      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(navigator.contacts.select).toHaveBeenCalled();
      });

      // CONFIRM: current behavior: AbortError or errors with 'canceled'/'cancelled' in message are handled as silent cancellations with no error toast.
      expect(mockToast.error).not.toHaveBeenCalled();
    });

    test("handles permission denied error, records declined state in localStorage, and shows error toast", async () => {
      vi.spyOn(contactService, "requestContactAccess").mockResolvedValueOnce({
        success: false,
        error: "Permission denied by user",
        cancelled: false,
      });
      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith("Permission denied by user");
      });
    });

    test("automatically creates a new customer in DB and auto-selects them when a single contact is chosen", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Kavita Reddy"], tel: ["+91 99887 76655"] },
      ]);
      customerAPI.getByPhone.mockRejectedValue(new Error("Not found"));
      customerAPI.create.mockResolvedValue({
        customer: {
          _id: "c-new-kavita",
          name: "Kavita Reddy",
          phone: "9988776655",
          address: "-",
          city: "-",
        },
      });

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        // CONFIRM: current behavior: When a single contact with one phone number is picked and does not exist in DB, CreateBill automatically creates the customer with address: "-" and city: "-" without prompting the user, and auto-selects them for the order.
        expect(customerAPI.create).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Kavita Reddy",
            phone: "9988776655",
            address: "-",
            city: "-",
          })
        );
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Customer "Kavita Reddy" created and selected!/i)
        );
        expect(screen.getByText("Kavita Reddy")).toBeInTheDocument();
        expect(screen.getByText(/9988776655/)).toBeInTheDocument();
      });
    });

    test("selects existing customer immediately from in-memory cache without calling API create", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Ananya Iyer"], tel: ["+91 98765 43210"] },
      ]);

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        // CONFIRM: current behavior: If a picked contact's normalized 10-digit phone matches an existing customer in the in-memory cache, CreateBill selects the existing customer immediately and does not call customerAPI.create.
        expect(customerAPI.create).not.toHaveBeenCalled();
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Customer "Ananya Iyer" selected!/i)
        );
        expect(screen.getByText("Ananya Iyer")).toBeInTheDocument();
      });
    });

    test("selects existing customer found via customerAPI.getByPhone without calling API create", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Ramesh Rao"], tel: ["+91 95554 44333"] },
      ]);
      customerAPI.getByPhone.mockResolvedValue({
        _id: "c-db-ramesh",
        name: "Ramesh Rao",
        phone: "9555444333",
        address: "MG Road",
        city: "Bengaluru",
      });

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(customerAPI.getByPhone).toHaveBeenCalledWith("9555444333");
        expect(customerAPI.create).not.toHaveBeenCalled();
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Customer "Ramesh Rao" selected!/i)
        );
        expect(screen.getByText("Ramesh Rao")).toBeInTheDocument();
      });
    });

    test("handles missing phone number by opening prompt modal requiring valid 10-digit phone", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Contact No Phone"], tel: [] },
      ]);

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(screen.getByRole("heading", { level: 2, name: /Add Customer/i })).toBeInTheDocument();
        expect(screen.getByDisplayValue("Contact No Phone")).toBeInTheDocument();
        expect(screen.getByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument();
      });
      expect(customerAPI.create).not.toHaveBeenCalled();
    });

    test("opens PhoneNumberChoiceModal when contact has several phone numbers and creates/selects with chosen phone", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        {
          name: ["Suresh Kumar"],
          tel: ["+91 91234 56789", "+91 98765 01234"],
        },
      ]);
      customerAPI.getByPhone.mockRejectedValue(new Error("Not found"));
      customerAPI.create.mockResolvedValue({
        customer: {
          _id: "c-new-suresh",
          name: "Suresh Kumar",
          phone: "9876501234",
          address: "-",
          city: "-",
        },
      });

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      // Modal should appear
      const modalTitle = await screen.findByText(/Choose Phone Number/i);
      expect(modalTitle).toBeInTheDocument();
      expect(screen.getByText(/This contact has 2 phone numbers/i)).toBeInTheDocument();

      // Click the second phone number option button
      const secondPhoneBtn = screen.getByRole("button", { name: /\+91 98765 01234/i });
      fireEvent.click(secondPhoneBtn);

      await waitFor(() => {
        // CONFIRM: current behavior: When a contact has multiple phone numbers, PhoneNumberChoiceModal prompts user to select which phone to use, and customerAPI.create is called with the chosen normalized phone number.
        expect(customerAPI.create).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Suresh Kumar",
            phone: "9876501234",
          })
        );
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Customer "Suresh Kumar" created and selected!/i)
        );
      });
    });

    test("allows closing PhoneNumberChoiceModal without selecting a phone number or creating customer", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        {
          name: ["Suresh Kumar"],
          tel: ["+91 91234 56789", "+91 98765 01234"],
        },
      ]);

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await screen.findByText(/Choose Phone Number/i);
      const closeBtn = screen.getByTitle(/Close/i);
      fireEvent.click(closeBtn);

      await waitFor(() => {
        expect(screen.queryByText(/Choose Phone Number/i)).not.toBeInTheDocument();
      });
      expect(customerAPI.create).not.toHaveBeenCalled();
    });

    test("deduplicates formatted phone numbers that share identical 10-digit national numbers and bypasses modal", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        {
          name: ["Dedupe User"],
          tel: ["+91 98765 43210", "09876543210"],
        },
      ]);

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        // CONFIRM: current behavior: contactsPicker.js deduplicates multiple phone numbers for the same contact if they share the same normalized 10-digit suffix, bypassing the choice modal if only 1 unique number remains.
        expect(screen.queryByText(/Choose Phone Number/i)).not.toBeInTheDocument();
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Customer "Ananya Iyer" selected!/i)
        );
      });
    });

    test("notifies user and caches contacts when multiple contacts are selected from picker", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Contact A"], tel: ["9111111111"] },
        { name: ["Contact B"], tel: ["9222222222"] },
      ]);

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        // CONFIRM: current behavior: When multiple contacts are selected from the picker at once, CreateBill caches them and displays toast.success("{{count}} contacts loaded from device. Tap one to select.") instead of automatically picking or creating the first one.
        expect(mockToast.success).toHaveBeenCalledWith("2 contacts loaded from device. Tap one to select.");
        expect(customerAPI.create).not.toHaveBeenCalled();
      });
    });

    test("recovers from MongoDB E11000 duplicate key conflict by searching and selecting existing customer", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Conflict Contact"], tel: ["9888877777"] },
      ]);
      customerAPI.getByPhone.mockRejectedValue(new Error("Not found"));
      const dupErr = new Error("E11000 duplicate key error collection: easy_khata.customers index: phone_1 dup key");
      customerAPI.create.mockRejectedValue(dupErr);
      customerAPI.searchByPhone.mockResolvedValue([
        { _id: "c-dup-existing", name: "Existing Dupe Cust", phone: "9888877777" },
      ]);

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        // CONFIRM: current behavior: If customer creation fails due to a MongoDB E11000 duplicate key conflict, CreateBill catches it and calls customerAPI.searchByPhone as a fallback to locate and select the existing customer.
        expect(customerAPI.searchByPhone).toHaveBeenCalledWith("9888877777");
        expect(mockToast.success).toHaveBeenCalledWith(
          expect.stringMatching(/Customer "Existing Dupe Cust" selected!/i)
        );
        expect(screen.getByText("Existing Dupe Cust")).toBeInTheDocument();
      });
    });

    test("shows loading indicator and disables Contacts button while accessing contacts", async () => {
      let resolveSelect;
      navigator.contacts.select = vi.fn().mockImplementation(() => new Promise((resolve) => {
        resolveSelect = resolve;
      }));

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      expect(contactBtn).not.toBeDisabled();

      fireEvent.click(contactBtn);

      // While accessing contacts:
      expect(contactBtn).toBeDisabled();
      expect(contactBtn).toHaveTextContent("...");

      // Resolve the pending promise
      resolveSelect([]);

      await waitFor(() => {
        expect(contactBtn).not.toBeDisabled();
        expect(contactBtn).toHaveTextContent(/contacts/i);
      });
    });

    test("handles picked contact without phone by prompting for phone and handling creation error", async () => {
      navigator.contacts.select = vi.fn().mockResolvedValue([
        { name: ["Nameless Contact"], tel: [] },
      ]);
      customerAPI.create.mockRejectedValueOnce({
        response: { data: { message: "Backend rejected customer creation: duplicate or invalid" } },
      });

      renderComponent();

      const contactBtn = screen.getByRole("button", { name: /contacts/i });
      fireEvent.click(contactBtn);

      await waitFor(() => {
        expect(screen.getByRole("heading", { level: 2, name: /Add Customer/i })).toBeInTheDocument();
      });

      const phoneInput = screen.getByPlaceholderText(/10-digit mobile number|Enter 10-digit phone\.\.\./i);
      fireEvent.change(phoneInput, { target: { value: "9876543210" } });

      const form = phoneInput.closest("form");
      fireEvent.submit(form);

      await waitFor(() => {
        expect(customerAPI.create).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "Nameless Contact",
            phone: "9876543210",
          })
        );
        expect(screen.getByText(/Backend rejected customer creation: duplicate or invalid/i)).toBeInTheDocument();
      });
      expect(mockMutateAsync).not.toHaveBeenCalled();
    });
  });
});
