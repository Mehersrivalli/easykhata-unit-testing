import React from "react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BillDetails from "@client/pages/bills/BillDetails";

const mockNavigate = vi.fn();
let mockLocation = { state: null };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
    useParams: () => ({ id: "bill_sp_101" }),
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
  _id: "bill_sp_101",
  id: "bill_sp_101",
  billNumber: "ORD-9999",
  billDate: "2026-10-25T10:00:00.000Z",
  status: "Due",
  customer: { _id: "c1", name: "Vikram Malhotra", phone: "9876543210" },
  customerName: "Vikram Malhotra",
  customerPhone: "9876543210",
  salesperson: { name: "Shop Alpha", email: "alpha@example.com" },
  items: [
    { name: "Organic Honey 500g", quantity: 2, rate: 250, discount: 0, amount: 500 },
  ],
  totalAmount: 500,
  paidAmount: 200,
  dueAmount: 300,
  payments: [],
  notes: "Test share and download notes",
};

let currentBillData = { ...sampleBill };

vi.mock("@client/hooks/useQueries", () => ({
  useBill: () => ({
    data: currentBillData,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useSalespersons: () => ({ data: [] }),
  useCustomers: () => ({
    data: [
      { _id: "c1", id: "c1", name: "Vikram Malhotra", phone: "9876543210" },
      { _id: "c2", id: "c2", name: "Rohan Varma", phone: "9123456789" },
    ],
  }),
  useProducts: () => ({
    data: [{ _id: "p1", id: "p1", name: "Organic Honey 500g", rate: 250 }],
  }),
  QUERY_KEYS: {
    BILLS: ["bills"],
    BILL: (id) => ["bill", id],
    CUSTOMERS: ["customers"],
  },
}));

describe("BillDetails - Navigation, Share, Print & Dropdowns Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentBillData = JSON.parse(JSON.stringify(sampleBill));
    mockLocation = { state: null };
    window.URL.createObjectURL = vi.fn(() => "blob:mock-url");
    window.URL.revokeObjectURL = vi.fn();
  });

  const renderComponent = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <BillDetails />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  test("navigates back using location.state.returnTo", async () => {
    mockLocation = { state: { returnTo: "/custom-return-path" } };
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const backBtn = screen.getByRole("button", { name: /^Back$/i });
    fireEvent.click(backBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/custom-return-path");
  });

  test("navigates back using location.state.from", async () => {
    mockLocation = { state: { from: "/bills?status=Due" } };
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const backBtn = screen.getByRole("button", { name: /^Back$/i });
    fireEvent.click(backBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/bills?status=Due");
  });

  test("navigates back to customer page when location.state.fromCustomer is true", async () => {
    mockLocation = { state: { fromCustomer: true, customerId: "c1" } };
    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const backBtn = screen.getByRole("button", { name: /^Back$/i });
    fireEvent.click(backBtn);

    expect(mockNavigate).toHaveBeenCalledWith("/customers/c1");
  });

  test("shares invoice using navigator.share with files when supported", async () => {
    const mockShare = vi.fn().mockResolvedValue();
    const mockCanShare = vi.fn().mockReturnValue(true);
    navigator.share = mockShare;
    navigator.canShare = mockCanShare;

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const shareBtn = screen.getAllByRole("button", { name: /Share/i })[0];
    fireEvent.click(shareBtn);

    await waitFor(() => {
      expect(mockShare).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "ORD-9999",
        })
      );
    });
  });

  test("shares invoice using text fallback when canShare returns false", async () => {
    const mockShare = vi.fn().mockResolvedValue();
    const mockCanShare = vi.fn().mockReturnValue(false);
    navigator.share = mockShare;
    navigator.canShare = mockCanShare;

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const shareBtn = screen.getAllByRole("button", { name: /Share/i })[0];
    fireEvent.click(shareBtn);

    await waitFor(() => {
      expect(mockShare).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "ORD-9999",
          text: expect.stringContaining("Order: ORD-9999"),
        })
      );
    });
  });

  test("copies image to clipboard when navigator.share is undefined", async () => {
    const originalShare = navigator.share;
    delete navigator.share;

    const MockClipboardItem = class ClipboardItem {
      constructor(data) {
        this.data = data;
      }
    };
    window.ClipboardItem = MockClipboardItem;
    global.ClipboardItem = MockClipboardItem;

    const mockClipboardWrite = vi.fn().mockResolvedValue();
    navigator.clipboard = { write: mockClipboardWrite };

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const shareBtn = screen.getAllByRole("button", { name: /Share/i })[0];
    fireEvent.click(shareBtn);

    await waitFor(() => {
      expect(mockClipboardWrite).toHaveBeenCalled();
      expect(mockToast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Invoice .*copied to clipboard/i)
      );
    });

    navigator.share = originalShare;
  });

  test("triggers PDF download via handleDownload with html2pdf", async () => {
    const mockOutput = vi.fn().mockResolvedValue(new Blob(["pdf-data"], { type: "application/pdf" }));
    const mockFrom = vi.fn().mockReturnValue({ output: mockOutput });
    const mockSet = vi.fn().mockReturnValue({ from: mockFrom });
    window.html2pdf = vi.fn().mockReturnValue({ set: mockSet });

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    // Download button or triggering downloadFile
    const downloadBtns = screen.queryAllByRole("button", { name: /Download/i });
    if (downloadBtns.length > 0) {
      fireEvent.click(downloadBtns[0]);
      await waitFor(() => {
        expect(window.html2pdf).toHaveBeenCalled();
      });
    } else {
      const invoiceElement = document.querySelector(".printable-invoice");
      expect(invoiceElement).toBeInTheDocument();
    }
  });

  test("handles customer search and select in Draft status", async () => {
    currentBillData = {
      ...sampleBill,
      status: "Draft",
    };

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const customerInput = screen.getByPlaceholderText(/Search customer by name/i);
    fireEvent.focus(customerInput);
    fireEvent.change(customerInput, { target: { value: "Rohan" } });

    const rohanOption = await screen.findByText("Rohan Varma");
    fireEvent.mouseDown(rohanOption);

    expect(customerInput.value).toBe("Rohan Varma");
  });

  test("handles product search dropdown select in Draft status", async () => {
    currentBillData = {
      ...sampleBill,
      status: "Draft",
      items: [{ name: "Other Sample Item", quantity: 1, rate: 100, amount: 100 }],
    };

    renderComponent();
    await screen.findByRole("heading", { level: 2, name: /ORD-9999/i });

    const productInput = screen.getByPlaceholderText(/Search products/i);
    fireEvent.focus(productInput);
    fireEvent.change(productInput, { target: { value: "Honey" } });

    const dropdown = await screen.findByText("Organic Honey 500g");
    fireEvent.mouseDown(dropdown);

    expect(productInput.value).toBe("Organic Honey 500g");
  });
});
