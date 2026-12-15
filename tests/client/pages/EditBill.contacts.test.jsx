import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditBill from "@client/pages/bills/EditBill";
import { customerAPI } from "@client/api/client";
import { contactService } from "@client/services/contactService";

const mockNavigate = vi.fn();
let mockLocation = { state: null };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
    useParams: () => ({ id: "bill101" }),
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

const sampleBill = {
  _id: "bill101",
  billNumber: "FLTY000101",
  billDate: "2026-10-25T10:00:00.000Z",
  status: "Due",
  customer: { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
  items: [{ productId: "p1", name: "Shampoo 200ml", quantity: 2, rate: 100, amount: 200 }],
  totalAmount: 200,
  paidAmount: 50,
  dueAmount: 150,
  discount: 0,
};

const sampleProducts = [
  { _id: "p1", name: "Shampoo 200ml", rate: 100, variants: [] },
  { _id: "p2", name: "Conditioner 150ml", rate: 120, variants: [] },
];

const sampleCustomers = [
  { _id: "c1", name: "Aarav Sharma", phone: "9876543210" },
  { _id: "c2", name: "Divya Nair", phone: "9123456789" },
];

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({ data: sampleBill, isLoading: false, error: null }),
  useProducts: () => ({ data: sampleProducts, isLoading: false }),
  useSalespersons: () => ({ data: [] }),
  useCustomers: () => ({ data: sampleCustomers }),
  useUpdateBillMutation: () => ({ mutateAsync: vi.fn() }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    BILL: (id) => ["bill", id],
    CUSTOMERS: ["customers"],
  },
}));

vi.mock("@client/api/client", () => ({
  customerAPI: {
    create: vi.fn(),
    getByPhone: vi.fn(),
    searchByPhone: vi.fn(),
  },
  billAPI: {
    update: vi.fn(),
  },
}));

describe("EditBill - Contacts Feature", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.isSecureContext = true;
    window.ContactsManager = class ContactsManager {};
    navigator.contacts = {
      select: vi.fn().mockResolvedValue([]),
      getProperties: vi.fn().mockResolvedValue(["name", "tel"]),
    };
  });

  const renderComponent = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <EditBill />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  test("renders change customer button and switches to search input", () => {
    renderComponent();
    // CONFIRM: current behavior: t("common.change") missing in locales/en/translation.json, renders as "🔄 common.change"
    const changeBtn = screen.getByTitle(/common\.change|Change/i);
    expect(changeBtn).toBeInTheDocument();
    fireEvent.click(changeBtn);
    expect(screen.getByPlaceholderText(/Type name or phone number/i)).toBeInTheDocument();
    expect(screen.getByTitle(/Select from Device Contacts/i)).toBeInTheDocument();
  });

  test("shows info toast when Contacts picker is unsupported on browser", async () => {
    vi.spyOn(contactService, "requestContactAccess").mockResolvedValueOnce({
      success: false,
      unsupported: true,
    });
    renderComponent();

    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    await waitFor(() => {
      expect(mockToast.info).toHaveBeenCalledWith(
        expect.stringMatching(/Device contacts access is supported on mobile browsers/i)
      );
    });
  });

  test("shows error toast when Contacts picker returns an uncancelled error", async () => {
    vi.spyOn(contactService, "requestContactAccess").mockResolvedValueOnce({
      success: false,
      error: "Permission denied by user",
      cancelled: false,
    });
    renderComponent();

    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Permission denied by user");
    });
  });

  test("does not show error toast when Contacts picker was cancelled by user", async () => {
    vi.spyOn(contactService, "requestContactAccess").mockResolvedValueOnce({
      success: false,
      cancelled: true,
      error: "User cancelled",
    });
    renderComponent();

    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    await waitFor(() => {
      expect(mockToast.error).not.toHaveBeenCalled();
    });
  });

  test("handles single contact selection: creates customer in DB if not found", async () => {
    navigator.contacts.select = vi.fn().mockResolvedValueOnce([
      { name: ["Rohit Verma"], tel: ["9811122233"] }
    ]);
    customerAPI.getByPhone.mockRejectedValueOnce(new Error("Not found"));
    customerAPI.create.mockResolvedValueOnce({
      customer: {
        _id: "c_new_123",
        name: "Rohit Verma",
        phone: "9811122233",
        address: "-",
        city: "-",
      },
    });

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Rohit Verma",
          phone: "9811122233",
        })
      );
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Customer "Rohit Verma" created and selected!/i)
      );
      expect(screen.getByText("Rohit Verma")).toBeInTheDocument();
    });
  });

  test("handles single contact with multiple phone numbers by opening PhoneNumberChoiceModal and selecting one", async () => {
    navigator.contacts.select = vi.fn().mockResolvedValueOnce([
      { name: ["Pooja Hegde"], tel: ["9811122233", "9844455566"] }
    ]);

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    const modalTitle = await screen.findByText(/Choose Phone Number/i);
    expect(modalTitle).toBeInTheDocument();

    customerAPI.getByPhone.mockRejectedValueOnce(new Error("Not found"));
    customerAPI.create.mockResolvedValueOnce({
      customer: {
        _id: "c_new_pooja",
        name: "Pooja Hegde",
        phone: "9844455566",
        address: "-",
        city: "-",
      },
    });

    // Click the button for the second phone number
    const secondPhoneBtn = screen.getByText(/9844455566/).closest("button");
    fireEvent.click(secondPhoneBtn);

    await waitFor(() => {
      expect(customerAPI.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Pooja Hegde",
          phone: "9844455566",
        })
      );
    });
  });

  test("handles multiple selected contacts: caches contacts, opens dropdown and shows count toast", async () => {
    navigator.contacts.select = vi.fn().mockResolvedValueOnce([
      { name: ["Contact A"], tel: ["9800000001"] },
      { name: ["Contact B"], tel: ["9800000002"] },
    ]);

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    await waitFor(() => {
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/2 contacts loaded from device/i)
      );
    });
  });

  test("handles duplicate key E11000 conflict during contact auto-creation by searching existing customer", async () => {
    navigator.contacts.select = vi.fn().mockResolvedValueOnce([
      { name: ["Duplicate Dave"], tel: ["9998887776"] }
    ]);

    customerAPI.getByPhone.mockRejectedValueOnce(new Error("Not found"));
    const dupErr = new Error("E11000 duplicate key error");
    dupErr.response = { data: { message: "E11000 duplicate key collection" } };
    customerAPI.create.mockRejectedValueOnce(dupErr);

    customerAPI.searchByPhone.mockResolvedValueOnce([
      {
        _id: "c_dup_101",
        name: "Duplicate Dave",
        phone: "9998887776",
        address: "Existing Address",
      },
    ]);

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    await waitFor(() => {
      expect(customerAPI.searchByPhone).toHaveBeenCalledWith("9998887776");
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Customer "Duplicate Dave" selected!/i)
      );
      expect(screen.getByText("Duplicate Dave")).toBeInTheDocument();
    });
  });

  test("triggers contacts picker via dropdown shortcut item", async () => {
    navigator.contacts.select = vi.fn().mockResolvedValueOnce([]);
    renderComponent();

    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const searchInput = screen.getByPlaceholderText(/Type name or phone number/i);
    fireEvent.change(searchInput, { target: { value: "Unknown Contact" } });

    const shortcutItem = await screen.findByText(/Select from Device Contacts/i);
    fireEvent.mouseDown(shortcutItem);

    await waitFor(() => {
      expect(navigator.contacts.select).toHaveBeenCalled();
    });
  });

  test("closes PhoneNumberChoiceModal when clicking close button", async () => {
    navigator.contacts.select = vi.fn().mockResolvedValueOnce([
      { name: ["Pooja Hegde"], tel: ["9811122233", "9844455566"] }
    ]);

    renderComponent();
    fireEvent.click(screen.getByTitle(/common\.change|Change/i));
    const contactsBtn = screen.getByTitle(/Select from Device Contacts/i);
    fireEvent.click(contactsBtn);

    const modalTitle = await screen.findByText(/Choose Phone Number/i);
    expect(modalTitle).toBeInTheDocument();

    const closeBtn = screen.getByTitle(/Close/i);
    fireEvent.click(closeBtn);

    expect(screen.queryByText(/Choose Phone Number/i)).not.toBeInTheDocument();
  });

  test("handles mobile items row actions (quantity change and remove)", () => {
    renderComponent();

    const mobileList = document.querySelector(".bill-items-mobile-list");
    const mobileQtyInput = mobileList.querySelector("input[type='number']");
    fireEvent.change(mobileQtyInput, { target: { value: "3" } });

    const removeBtn = mobileList.querySelector(".bill-item-mobile-remove-btn");
    fireEvent.click(removeBtn);
    expect(mobileQtyInput).toBeInTheDocument();
  });

  test("handles searching and selecting product in mobile items card", () => {
    renderComponent();

    const mobileList = document.querySelector(".bill-items-mobile-list");
    const mobileSearchInput = mobileList.querySelector(".bill-item-mobile-product input");
    fireEvent.focus(mobileSearchInput);
    fireEvent.change(mobileSearchInput, { target: { value: "Conditioner" } });

    const mobileDropdownItem = mobileList.querySelector(".product-search-dropdown-row");
    fireEvent.mouseDown(mobileDropdownItem);

    expect(mobileSearchInput).toHaveValue("Conditioner 150ml");
  });

  test("handles price input changes in desktop item row", () => {
    renderComponent();

    const desktopTable = document.querySelector(".bill-items-desktop-table");
    const numberInputs = desktopTable.querySelectorAll("input[type='number']");
    // quantity is index 0, rate is index 1
    fireEvent.change(numberInputs[1], { target: { value: "150" } });

    expect(screen.getAllByText("₹300").length).toBeGreaterThan(0);
  });
});
